import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { getCurrentUser } from '@/lib/auth/session';
import { logAuditEvent } from '@/lib/audit/logger';
import { dispatchPayoutToVerifiedBank } from '@/lib/finance/razorpay-bank';
import { findBankAccountByCreatorId } from '@/lib/finance/bank-repo';

export const dynamic = 'force-dynamic';

function formatCreatorTransaction(tx: any) {
  const grossRupees = Math.round((tx.grossAmount || 0) / 100);
  const feeRupees = Math.round((tx.commissionAmount || 0) / 100);
  const tdsRupees = Math.round((tx.taxAmount || 0) / 100);
  const netRupees = Math.round((tx.netAmount || tx.creatorAllocationAmount || 0) / 100);
  const isSettled = tx.status === 'SETTLED' || tx.payoutRecord?.status === 'DISBURSED';

  let bankInfo: { bankName?: string; accountLast4?: string } = {};
  if (tx.payoutRecord?.destinationDetails) {
    try {
      bankInfo = JSON.parse(tx.payoutRecord.destinationDetails);
    } catch {}
  }

  return {
    id: tx.id,
    campaign: tx.campaign?.title || 'Brand Collaboration',
    mediaName: tx.organization?.name || 'Verified Brand Partner',
    mediaType: 'Campaign Payout',
    date: new Date(tx.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    rawDate: new Date(tx.createdAt).getTime(),
    amount: `₹${grossRupees.toLocaleString('en-IN')}`,
    grossAmount: grossRupees,
    platformFee: feeRupees,
    tdsDeduction: tdsRupees,
    netAmount: netRupees,
    status: isSettled ? 'PAID' : 'UNCLAIMED',
    statusLabel: isSettled ? 'Paid' : 'Pending Release',
    utrNumber: tx.payoutRecord?.referenceNumber || tx.providerTransactionId || null,
    bankName: bankInfo.bankName || null,
    accountLast4: bankInfo.accountLast4 || null,
    invoiceNumber: tx.invoice?.invoiceNumber || `INV-${tx.id.slice(0, 8).toUpperCase()}`,
    billedTo: tx.organization?.name || 'Brand Partner',
    currency: `${tx.currency || 'INR'} (₹ Indian Rupee)`,
    fromName: 'The Influencers Agency (TIA)',
    fromEmail: 'billing@theinfluencersagency.com',
    disbursedAt: tx.payoutRecord?.disbursedAt
      ? new Date(tx.payoutRecord.disbursedAt).toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : null,
  };
}

export async function GET() {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const creator = await prisma.creator.findFirst({
      where: { userId: session.id },
    });
    if (!creator) {
      return NextResponse.json({ success: true, transactions: [] });
    }

    const txs = await prisma.transaction.findMany({
      where: { creatorId: creator.id },
      orderBy: { createdAt: 'desc' },
      include: {
        organization: { select: { name: true } },
        campaign: { select: { title: true } },
        payoutRecord: true,
        invoice: { select: { invoiceNumber: true } },
      },
    });

    return NextResponse.json({
      success: true,
      transactions: txs.map(formatCreatorTransaction),
    });
  } catch (err: any) {
    console.error('GET /api/payments/payout error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load payouts' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { transactionId, grossAmount: reqGross } = body;

    const creator = await prisma.creator.findFirst({
      where: { userId: session.id },
    });
    if (!creator) {
      return NextResponse.json({ success: false, error: 'Creator profile not found' }, { status: 404 });
    }

    const bank = await findBankAccountByCreatorId(creator.id);
    if (!bank || bank.verificationStatus !== 'VERIFIED') {
      return NextResponse.json(
        {
          success: false,
          code: 'BANK_NOT_VERIFIED',
          error: 'Link and verify your bank account via Razorpay before claiming payouts.',
        },
        { status: 400 },
      );
    }

    let dbTx = transactionId
      ? await prisma.transaction.findFirst({
          where: { id: transactionId, creatorId: creator.id },
          include: {
            organization: { select: { name: true } },
            campaign: { select: { title: true } },
            payoutRecord: true,
            invoice: { select: { invoiceNumber: true } },
          },
        })
      : null;

    if (!dbTx) {
      // Allow claiming against an approved database milestone transaction only
      return NextResponse.json(
        { success: false, error: 'Transaction record not found for your creator account.' },
        { status: 404 },
      );
    }

    if (dbTx.status === 'SETTLED' && dbTx.payoutRecord) {
      return NextResponse.json({
        success: true,
        transaction: formatCreatorTransaction(dbTx),
        message: 'Payout has already been settled to your verified bank account.',
      });
    }

    const grossRupees = reqGross ? Number(reqGross) : Math.round(dbTx.grossAmount / 100);
    const feeRupees = Math.round(grossRupees * 0.05);
    const tdsRupees = Math.round(grossRupees * 0.01);
    const netRupees = grossRupees - feeRupees - tdsRupees;

    const destinationJson = JSON.stringify({
      bankName: bank.bankName,
      ifscCode: bank.ifscCode,
      accountLast4: bank.accountNumberLast4,
      accountHolderName: bank.accountHolderName,
      verificationMethod: bank.verificationMethod,
    });

    const payoutRecord = dbTx.payoutRecord
      ? dbTx.payoutRecord
      : await prisma.payoutRecord.create({
          data: {
            creatorId: creator.id,
            transactionId: dbTx.id,
            amount: Math.round(netRupees * 100),
            currency: 'INR',
            payoutMethod: 'BANK_TRANSFER',
            destinationDetails: destinationJson,
            status: 'PROCESSING',
          },
        });

    const dispatch = await dispatchPayoutToVerifiedBank({
      payoutRecordId: payoutRecord.id,
      amountInRupees: netRupees,
      fundAccountId: bank.razorpayFundAccountId,
      creatorName: bank.accountHolderName,
      bankName: bank.bankName,
      accountLast4: bank.accountNumberLast4,
    });

    const now = new Date();
    const updatedPayout = await prisma.payoutRecord.update({
      where: { id: payoutRecord.id },
      data: {
        status: dispatch.status,
        payoutMethod: dispatch.payoutMethod,
        destinationDetails: destinationJson,
        referenceNumber: dispatch.referenceNumber,
        disbursedAt: dispatch.status === 'DISBURSED' ? now : null,
      },
    });
    if (dispatch.razorpayPayoutId) {
      await prisma.$executeRaw`
        UPDATE "PayoutRecord" SET "razorpayPayoutId" = ${dispatch.razorpayPayoutId} WHERE "id" = ${payoutRecord.id}
      `.catch(() => {});
    }

    const updatedTx = await prisma.transaction.update({
      where: { id: dbTx.id },
      data: {
        status: dispatch.status === 'DISBURSED' ? 'SETTLED' : 'PROCESSING',
        taxAmount: Math.round(tdsRupees * 100),
        netAmount: Math.round(netRupees * 100),
        providerTransactionId: dispatch.referenceNumber,
        paymentProvider: dispatch.dispatchedLive ? 'RAZORPAY' : 'INTERNAL_LEDGER',
      },
      include: {
        organization: { select: { name: true } },
        campaign: { select: { title: true } },
        payoutRecord: true,
        invoice: { select: { invoiceNumber: true } },
      },
    });

    await prisma.notification
      .create({
        data: {
          userId: session.id,
          title: 'Payout Disbursement Initiated',
          message: `₹${netRupees.toLocaleString('en-IN')}.00 queued to ${bank.bankName} (•••• ${bank.accountNumberLast4}) • Ref: ${updatedPayout.referenceNumber}`,
          tab: 'payments',
          type: 'APPROVED',
        },
      })
      .catch(() => {});

    await logAuditEvent({
      userId: session.id,
      userRole: session.role,
      action: 'CREATOR_PAYOUT_CLAIMED',
      entityType: 'PAYOUT_RECORD',
      entityId: updatedPayout.id,
      metadata: {
        transactionId: dbTx.id,
        netRupees,
        bankName: bank.bankName,
        last4: bank.accountNumberLast4,
        referenceNumber: updatedPayout.referenceNumber,
        dispatchedLive: dispatch.dispatchedLive,
      },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      transaction: formatCreatorTransaction(updatedTx),
      referenceNumber: updatedPayout.referenceNumber,
      dispatchedLive: dispatch.dispatchedLive,
    });
  } catch (err: any) {
    console.error('POST /api/payments/payout error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to process payout' },
      { status: 500 },
    );
  }
}
