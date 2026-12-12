import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { getCurrentUser } from '@/lib/auth/session';
import { logAuditEvent } from '@/lib/audit/logger';
import {
  attemptRazorpayXPennyDrop,
  createReversePennyDropOrder,
  encryptBankAccountNumber,
  ensureRazorpayCustomer,
  lookupRazorpayIfsc,
  maskAccountNumber,
  reconcileVerificationByOrderId,
  serializeBankAccount,
  validateAccountNumberFormat,
  validateIfscFormat,
  validatePanFormat,
  validateUpiFormat,
} from '@/lib/finance/razorpay-bank';
import {
  deleteBankAccountByCreatorId,
  findBankAccountByCreatorId,
  updateBankAccountById,
  upsertBankAccount,
} from '@/lib/finance/bank-repo';

export const dynamic = 'force-dynamic';

async function resolveOrCreateCreatorForSession(session: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>) {
  let creator = await prisma.creator.findFirst({
    where: { userId: session.id },
  });
  if (!creator) {
    const baseUsername = (session.email?.split('@')[0] || 'creator')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_');
    creator = await prisma.creator.create({
      data: {
        userId: session.id,
        displayName: session.name || 'Creator',
        username: `${baseUsername}_${session.id.slice(0, 6)}`,
      },
    });
  }
  return creator;
}

export async function GET() {
  try {
    const session = await getCurrentUser({ minimal: true });
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const creator = await prisma.creator.findFirst({
      where: { userId: session.id },
      select: { id: true },
    });
    if (!creator) {
      return NextResponse.json({ success: true, bankAccount: null });
    }

    let record = await findBankAccountByCreatorId(creator.id);

    // Auto-reconcile recent (< 20 min) PENDING orders against Razorpay live API (handles mobile UPI intent return)
    const pendingAgeMs = record?.updatedAt
      ? Date.now() - new Date(record.updatedAt).getTime()
      : Infinity;
    if (
      record &&
      record.verificationStatus === 'PENDING' &&
      record.verificationOrderId &&
      pendingAgeMs < 20 * 60 * 1000
    ) {
      const recon = await reconcileVerificationByOrderId(record.verificationOrderId, creator.id);
      if (recon.state === 'verified') {
        record = await updateBankAccountById(record.id, {
          verificationStatus: 'VERIFIED',
          verificationMethod: 'RAZORPAY_REVERSE_PENNY_DROP',
          verificationPaymentId: recon.verification.paymentId,
          verificationRefundId: recon.verification.refundId,
          verificationUtr: recon.verification.utr,
          verifiedVpa: recon.verification.verifiedVpa,
          upiId: record.upiId || recon.verification.verifiedVpa || null,
          registeredNameFromBank: record.accountHolderName,
          failureReason: null,
          verifiedAt: new Date(),
        });
      } else if (recon.state === 'failed') {
        record = await updateBankAccountById(record.id, {
          verificationStatus: 'FAILED',
          verificationPaymentId: recon.paymentId || record.verificationPaymentId || null,
          failureReason: recon.failureReason || 'Razorpay payment failed.',
        });
      }
    }

    const isVerified = record?.verificationStatus === 'VERIFIED';
    return NextResponse.json({
      success: true,
      bankAccount: isVerified ? serializeBankAccount(record) : null,
      lastAttempt: !isVerified && record ? serializeBankAccount(record) : null,
    });
  } catch (err: any) {
    console.error('GET /api/bank-accounts error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load bank account' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser({ minimal: true });
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const accountHolderName = String(body.accountHolderName || '').trim();
    const accountNumber = String(body.accountNumber || '').replace(/\s+/g, '');
    const confirmAccountNumber = String(body.confirmAccountNumber || '').replace(/\s+/g, '');
    const ifscCode = String(body.ifscCode || '').trim().toUpperCase();
    const accountType = body.accountType === 'CURRENT' ? 'CURRENT' : 'SAVINGS';
    const upiId = String(body.upiId || '').trim();
    const panNumber = String(body.panNumber || '').trim().toUpperCase();

    if (accountHolderName.length < 2) {
      return NextResponse.json({ success: false, error: 'Enter full account holder name as per bank records.' }, { status: 400 });
    }
    if (!validateAccountNumberFormat(accountNumber)) {
      return NextResponse.json({ success: false, error: 'Bank account number must be 9 to 18 digits.' }, { status: 400 });
    }
    if (accountNumber !== confirmAccountNumber) {
      return NextResponse.json({ success: false, error: 'Account numbers do not match.' }, { status: 400 });
    }
    if (!validateIfscFormat(ifscCode)) {
      return NextResponse.json({ success: false, error: 'Invalid IFSC format (e.g. HDFC0000128).' }, { status: 400 });
    }
    if (!validatePanFormat(panNumber)) {
      return NextResponse.json({ success: false, error: 'Enter a valid 10-character PAN (e.g. ABCDE1234F) for TDS compliance.' }, { status: 400 });
    }
    if (upiId && !validateUpiFormat(upiId)) {
      return NextResponse.json({ success: false, error: 'Enter a valid UPI ID (e.g. name@bank) or leave blank.' }, { status: 400 });
    }

    // 1. Resolve Creator record in PostgreSQL and enforce 1 verified bank account limit
    const creator = await resolveOrCreateCreatorForSession(session);
    let existingBank = await findBankAccountByCreatorId(creator.id);

    // If a prior unverified attempt had an order created (e.g. mobile UPI return), check if it actually succeeded first
    if (existingBank && existingBank.verificationStatus === 'PENDING' && existingBank.verificationOrderId) {
      const priorRecon = await reconcileVerificationByOrderId(existingBank.verificationOrderId, creator.id).catch(
        () => ({ state: 'pending' as const }),
      );
      if (priorRecon.state === 'verified') {
        existingBank = await updateBankAccountById(existingBank.id, {
          verificationStatus: 'VERIFIED',
          verificationMethod: 'RAZORPAY_REVERSE_PENNY_DROP',
          verificationPaymentId: priorRecon.verification.paymentId,
          verificationRefundId: priorRecon.verification.refundId,
          verificationUtr: priorRecon.verification.utr,
          verifiedVpa: priorRecon.verification.verifiedVpa,
          upiId: existingBank.upiId || priorRecon.verification.verifiedVpa || null,
          registeredNameFromBank: existingBank.accountHolderName,
          failureReason: null,
          verifiedAt: new Date(),
        });
      }
    }

    if (existingBank && existingBank.verificationStatus === 'VERIFIED') {
      return NextResponse.json(
        {
          success: false,
          code: 'BANK_ALREADY_LINKED',
          error: 'Only 1 verified bank account can be linked per creator profile. Unlink your current bank account first to switch.',
          bankAccount: serializeBankAccount(existingBank),
        },
        { status: 409 },
      );
    }

    // 2. Live RBI / Razorpay IFSC verification
    const ifscDetails = await lookupRazorpayIfsc(ifscCode);

    // 3. Link live Razorpay Customer
    const razorpayCustomerId = await ensureRazorpayCustomer({
      name: accountHolderName,
      email: session.email,
      phone: session.phone || creator.phone,
    });

    const last4 = accountNumber.slice(-4);
    const masked = maskAccountNumber(accountNumber);
    const encrypted = encryptBankAccountNumber(accountNumber);

    // 4. Persist pending bank account record in PostgreSQL
    const pendingRecord = await upsertBankAccount({
      creatorId: creator.id,
      accountHolderName,
      bankName: ifscDetails.bank,
      branchName: ifscDetails.branch || null,
      branchCity: ifscDetails.city || null,
      branchState: ifscDetails.state || null,
      accountNumberMasked: masked,
      accountNumberLast4: last4,
      accountNumberEncrypted: encrypted,
      ifscCode: ifscDetails.ifsc,
      accountType,
      upiId: upiId || null,
      panNumber,
      verificationStatus: 'PENDING',
      razorpayCustomerId: razorpayCustomerId || null,
    });

    // 5. Try RazorpayX Penny Drop if merchant has RazorpayX enabled
    const xResult = await attemptRazorpayXPennyDrop({
      name: accountHolderName,
      email: session.email,
      phone: session.phone || creator.phone,
      creatorId: creator.id,
      ifsc: ifscDetails.ifsc,
      accountNumber,
    });

    if (xResult.enabled) {
      const isCompletedActive =
        xResult.validationStatus === 'completed' && xResult.accountStatus === 'active';
      const isFailed =
        xResult.validationStatus === 'failed' || xResult.accountStatus === 'invalid';

      if (isFailed) {
        await updateBankAccountById(pendingRecord.id, {
          verificationStatus: 'FAILED',
          verificationMethod: 'RAZORPAYX_PENNY_DROP',
          razorpayContactId: xResult.contactId || null,
          razorpayFundAccountId: xResult.fundAccountId || null,
          razorpayValidationId: xResult.validationId || null,
          failureReason: 'Bank rejected penny-drop validation. Check account number and IFSC.',
        });
        return NextResponse.json(
          { success: false, error: 'Bank rejected account validation. Please verify your account number and IFSC.' },
          { status: 400 },
        );
      }

      const updated = await updateBankAccountById(pendingRecord.id, {
        verificationStatus: isCompletedActive ? 'VERIFIED' : 'PENDING',
        verificationMethod: 'RAZORPAYX_PENNY_DROP',
        razorpayContactId: xResult.contactId || null,
        razorpayFundAccountId: xResult.fundAccountId || null,
        razorpayValidationId: xResult.validationId || null,
        registeredNameFromBank: isCompletedActive ? (xResult.registeredName || accountHolderName) : null,
        verificationUtr: xResult.utr || null,
        verifiedAt: isCompletedActive ? new Date() : null,
      });

      if (isCompletedActive) {
        await logAuditEvent({
          userId: session.id,
          userRole: session.role,
          action: 'BANK_ACCOUNT_VERIFIED',
          entityType: 'CREATOR_BANK_ACCOUNT',
          entityId: updated.id,
          metadata: {
            method: 'RAZORPAYX_PENNY_DROP',
            bankName: ifscDetails.bank,
            ifsc: ifscDetails.ifsc,
            last4,
          },
        }).catch(() => {});
      }

      return NextResponse.json({
        success: true,
        verified: isCompletedActive,
        mode: 'RAZORPAYX_PENNY_DROP',
        bankAccount: isCompletedActive ? serializeBankAccount(updated) : null,
        pendingAttempt: isCompletedActive ? null : serializeBankAccount(updated),
        ifscDetails,
      });
    }

    // 6. Standard Razorpay PG: Create live ₹1.00 Reverse Penny-Drop Verification Order
    const order = await createReversePennyDropOrder({
      creatorId: creator.id,
      bankAccountId: pendingRecord.id,
      ifsc: ifscDetails.ifsc,
      last4,
    });

    const updatedPending = await updateBankAccountById(pendingRecord.id, {
      verificationMethod: 'RAZORPAY_REVERSE_PENNY_DROP',
      verificationOrderId: order.id,
    });

    return NextResponse.json({
      success: true,
      verified: false,
      mode: 'RAZORPAY_REVERSE_PENNY_DROP',
      order,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || '',
      bankAccount: null,
      pendingAttempt: serializeBankAccount(updatedPending),
      ifscDetails,
    });
  } catch (err: any) {
    console.error('POST /api/bank-accounts error:', err);
    const rawMsg = typeof err?.message === 'string' ? err.message : '';
    const isInternalDbErr = /prisma|invocation|constraint|sql|column|argument/i.test(rawMsg);
    return NextResponse.json(
      {
        success: false,
        error: isInternalDbErr
          ? 'Unable to save bank verification details right now. Please try again.'
          : rawMsg || 'Unable to link bank account with Razorpay',
      },
      { status: isInternalDbErr ? 500 : 400 },
    );
  }
}

export async function DELETE() {
  try {
    const session = await getCurrentUser({ minimal: true });
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const creator = await prisma.creator.findFirst({
      where: { userId: session.id },
    });
    if (!creator) {
      return NextResponse.json({ success: true });
    }

    await deleteBankAccountByCreatorId(creator.id);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('DELETE /api/bank-accounts error:', err);
    return NextResponse.json({ success: false, error: 'Failed to unlink bank account' }, { status: 500 });
  }
}
