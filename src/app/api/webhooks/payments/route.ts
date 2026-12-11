// ===================================================
// TIA BACKEND - PAYMENT WEBHOOK RECONCILIATION API
// ===================================================

import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { PaymentService } from '@/lib/services/payment.service';
import { verifyWebhookSignature } from '@/lib/finance/razorpay';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature');
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    // SEC-01 & SEC-11 Fix: Mandatory signature verification with fail-closed semantics
    if (!signature) {
      return NextResponse.json({ error: 'Missing x-razorpay-signature header' }, { status: 401 });
    }

    if (!webhookSecret && process.env.NODE_ENV === 'production') {
      console.error('[CRITICAL] RAZORPAY_WEBHOOK_SECRET is not configured on the production server.');
      return NextResponse.json({ error: 'Payment gateway webhook configuration error' }, { status: 500 });
    }

    const isValid = verifyWebhookSignature(rawBody, signature, webhookSecret);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid cryptographic webhook signature' }, { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const eventType = event.event || event.type || 'payment.captured';
    console.log('Payment Webhook Reconciled:', eventType);

    // 1. Handle payment capture -> credit brand wallet or lock milestone protection
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentData = event.payload?.payment?.entity || event.data?.object;
      const brandId = paymentData?.notes?.brandId;
      const amount = paymentData?.amount ? paymentData.amount / 100 : 0; // Convert paise to INR

      if (brandId && amount > 0) {
        try {
          await PaymentService.addFunds(brandId, amount);
        } catch (err: any) {
          console.warn('Wallet deposit reconciliation note:', err.message);
        }
      }

      const contractId = paymentData?.notes?.contractId;
      if (contractId) {
        try {
          await prisma.transaction.updateMany({
            where: { contractId },
            data: { status: 'HELD_IN_PROTECTION' },
          });
        } catch (dbErr: any) {
          console.warn('Prisma transaction update note:', dbErr.message);
        }
      }
    }

    // 2. Handle payout transfer / creator bank release
    if (eventType === 'transfer.processed' || eventType === 'payout.paid' || eventType === 'payout.processed') {
      const payoutData = event.payload?.payout?.entity || event.payload?.transfer?.entity || event.data?.object;
      const transactionId = payoutData?.notes?.transactionId;
      const razorpayPayoutId = payoutData?.id;
      const utr = payoutData?.utr;

      if (razorpayPayoutId) {
        await prisma.payoutRecord.updateMany({
          where: { razorpayPayoutId },
          data: {
            status: 'DISBURSED',
            referenceNumber: utr || razorpayPayoutId,
            disbursedAt: new Date(),
          },
        }).catch(() => {});
      }

      if (transactionId) {
        try {
          await PaymentService.disbursePayout(transactionId);
        } catch (disburseErr: any) {
          console.warn('Payout disbursement reconciliation note:', disburseErr.message);
        }
      }
    }

    // 3. Handle RazorpayX Fund Account Validation (Penny Drop) webhooks
    if (eventType === 'fund_account.validation.completed' || eventType === 'fund_account.validation.failed') {
      const valEntity = event.payload?.['fund_account.validation']?.entity || event.data?.object;
      const validationId = valEntity?.id;
      if (validationId) {
        const active = eventType === 'fund_account.validation.completed' && valEntity?.results?.account_status === 'active';
        await prisma.creatorBankAccount.updateMany({
          where: { razorpayValidationId: validationId },
          data: {
            verificationStatus: active ? 'VERIFIED' : 'FAILED',
            registeredNameFromBank: valEntity?.results?.registered_name || undefined,
            verificationUtr: valEntity?.utr || undefined,
            verifiedAt: active ? new Date() : null,
            failureReason: active ? null : (valEntity?.results?.account_status || 'Validation failed'),
          },
        }).catch(() => {});
      }
    }

    return NextResponse.json({ received: true, status: 'processed' });
  } catch (error: any) {
    console.error('Payment Webhook Error:', error);
    return NextResponse.json(
      { error: error.message || 'Webhook processing failed' },
      { status: 400 }
    );
  }
}
