import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { getCurrentUser } from '@/lib/auth/session';
import { logAuditEvent } from '@/lib/audit/logger';
import {
  reconcileVerificationByOrderId,
  serializeBankAccount,
  verifyAndRefundReversePennyDrop,
} from '@/lib/finance/razorpay-bank';
import {
  findBankAccountByCreatorId,
  findBankAccountByIdAndCreator,
  updateBankAccountById,
} from '@/lib/finance/bank-repo';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await getCurrentUser({ minimal: true });
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const creator = await prisma.creator.findFirst({
      where: { userId: session.id },
    });
    if (!creator) {
      return NextResponse.json({ success: false, error: 'Creator profile not found' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const bankAccountId = searchParams.get('bankAccountId');
    let record = bankAccountId
      ? await findBankAccountByIdAndCreator(bankAccountId, creator.id)
      : await findBankAccountByCreatorId(creator.id);

    if (!record) {
      return NextResponse.json({ success: false, error: 'Bank account record not found' }, { status: 404 });
    }

    if (record.verificationStatus === 'VERIFIED') {
      return NextResponse.json({
        success: true,
        verified: true,
        razorpayStatus: 'captured',
        bankAccount: serializeBankAccount(record),
      });
    }

    if (!record.verificationOrderId) {
      return NextResponse.json({
        success: true,
        verified: false,
        razorpayStatus: record.verificationStatus === 'FAILED' ? 'failed' : 'none',
        failureReason: record.failureReason || null,
        bankAccount: null,
        lastAttempt: serializeBankAccount(record),
      });
    }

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

      await prisma.notification
        .create({
          data: {
            userId: session.id,
            title: 'Bank Account Verified via Razorpay',
            message: `${record.bankName} (•••• ${record.accountNumberLast4}) passed ₹1 Razorpay verification (₹1 auto-refunded).`,
            tab: 'payments',
            type: 'APPROVED',
          },
        })
        .catch(() => {});

      await logAuditEvent({
        userId: session.id,
        userRole: session.role,
        action: 'BANK_ACCOUNT_VERIFIED',
        entityType: 'CREATOR_BANK_ACCOUNT',
        entityId: record.id,
        metadata: {
          method: 'RAZORPAY_REVERSE_PENNY_DROP_SYNC',
          paymentId: recon.verification.paymentId,
          refundId: recon.verification.refundId,
          utr: recon.verification.utr,
        },
      }).catch(() => {});

      return NextResponse.json({
        success: true,
        verified: true,
        razorpayStatus: 'captured',
        bankAccount: serializeBankAccount(record),
        verification: recon.verification,
      });
    }

    if (recon.state === 'failed') {
      record = await updateBankAccountById(record.id, {
        verificationStatus: 'FAILED',
        verificationPaymentId: recon.paymentId || record.verificationPaymentId || null,
        failureReason: recon.failureReason || 'Razorpay payment failed.',
      });
      return NextResponse.json({
        success: true,
        verified: false,
        razorpayStatus: 'failed',
        paymentId: recon.paymentId || null,
        failureReason: recon.failureReason || 'Payment failed in Razorpay.',
        bankAccount: null,
        lastAttempt: serializeBankAccount(record),
      });
    }

    return NextResponse.json({
      success: true,
      verified: false,
      razorpayStatus: recon.state,
      paymentId: recon.paymentId || null,
      bankAccount: null,
      lastAttempt: serializeBankAccount(record),
    });
  } catch (err: any) {
    console.error('GET /api/bank-accounts/verify error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to sync verification status' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser({ minimal: true });
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      bankAccountId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = body;

    if (!bankAccountId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { success: false, error: 'Missing Razorpay verification callback fields.' },
        { status: 400 },
      );
    }

    const creator = await prisma.creator.findFirst({
      where: { userId: session.id },
    });
    if (!creator) {
      return NextResponse.json({ success: false, error: 'Creator profile not found' }, { status: 404 });
    }

    const record = await findBankAccountByIdAndCreator(bankAccountId, creator.id);
    if (!record) {
      return NextResponse.json({ success: false, error: 'Bank account record not found' }, { status: 404 });
    }

    if (record.verificationOrderId && record.verificationOrderId !== razorpay_order_id) {
      return NextResponse.json({ success: false, error: 'Order ID mismatch for bank verification.' }, { status: 400 });
    }

    const verification = await verifyAndRefundReversePennyDrop({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
      creatorId: creator.id,
    });

    const updated = await updateBankAccountById(record.id, {
      verificationStatus: 'VERIFIED',
      verificationMethod: 'RAZORPAY_REVERSE_PENNY_DROP',
      verificationOrderId: razorpay_order_id,
      verificationPaymentId: verification.paymentId,
      verificationRefundId: verification.refundId,
      verificationUtr: verification.utr,
      verifiedVpa: verification.verifiedVpa,
      upiId: record.upiId || verification.verifiedVpa || null,
      registeredNameFromBank: record.accountHolderName,
      failureReason: null,
      verifiedAt: new Date(),
    });

    await prisma.notification
      .create({
        data: {
          userId: session.id,
          title: 'Bank Account Verified via Razorpay',
          message: `${updated.bankName} (•••• ${updated.accountNumberLast4}) passed ₹1 Razorpay Reverse Penny-Drop verification (₹1 auto-refunded).`,
          tab: 'payments',
          type: 'APPROVED',
        },
      })
      .catch(() => {});

    await logAuditEvent({
      userId: session.id,
      userRole: session.role,
      action: 'BANK_ACCOUNT_VERIFIED',
      entityType: 'CREATOR_BANK_ACCOUNT',
      entityId: updated.id,
      metadata: {
        method: 'RAZORPAY_REVERSE_PENNY_DROP',
        paymentId: verification.paymentId,
        refundId: verification.refundId,
        utr: verification.utr,
        bankName: updated.bankName,
        last4: updated.accountNumberLast4,
      },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      bankAccount: serializeBankAccount(updated),
      verification,
    });
  } catch (err: any) {
    console.error('POST /api/bank-accounts/verify error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Razorpay verification failed' },
      { status: 400 },
    );
  }
}
