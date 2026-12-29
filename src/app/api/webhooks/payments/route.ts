// ===================================================
// TIA BACKEND - PAYMENT WEBHOOK RECONCILIATION API
// ===================================================

import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { PaymentService } from '@/lib/services/payment.service';
import { verifyWebhookSignature } from '@/lib/finance/razorpay';
import { captureAndRefundVerificationPayment } from '@/lib/finance/razorpay-bank';
import { creditPurchasedHashes } from '@/lib/finance/hash-ledger';
import {
  findBankAccountByOrderIdOrId,
  updateBankAccountById,
  updateBankAccountByValidationId,
} from '@/lib/finance/bank-repo';
import { IdempotencyEngine } from '@/lib/security/idempotency';
import { logger } from '@/lib/logger/logger';
import { withApiObservability } from '@/lib/observability/telemetry';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return withApiObservability('POST /api/webhooks/payments', request, async () => {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature');
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    // SEC-01 & SEC-11 Fix: Mandatory signature verification with fail-closed semantics
    if (!signature) {
      return NextResponse.json({ error: 'Missing x-razorpay-signature header' }, { status: 401 });
    }

    if (!webhookSecret && process.env.NODE_ENV === 'production') {
      logger.error('[CRITICAL] RAZORPAY_WEBHOOK_SECRET is not configured on the production server.');
      return NextResponse.json({ error: 'Payment gateway webhook configuration error' }, { status: 500 });
    }

    const isValid = verifyWebhookSignature(rawBody, signature, webhookSecret);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid cryptographic webhook signature' }, { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const eventType = event.event || event.type || 'payment.captured';
    const webhookEventId =
      request.headers.get('x-razorpay-event-id') ||
      (event?.payload?.payment?.entity?.id ? `wh_${eventType}_${event.payload.payment.entity.id}` : '');

    if (webhookEventId) {
      const replay = await IdempotencyEngine.getCompletedOperation(webhookEventId);
      if (replay) {
        return NextResponse.json({ ...replay, duplicateWebhookIgnored: true });
      }
    }

    logger.info('Payment Webhook Reconciled', { eventType, webhookEventId });

    // 1. Handle payment capture/authorization -> creator bank verification, brand wallet, or milestone protection
    if (eventType === 'payment.authorized' || eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentData = event.payload?.payment?.entity || event.data?.object;
      const orderData = event.payload?.order?.entity;
      const orderId = paymentData?.order_id || orderData?.id;
      const notes = paymentData?.notes || orderData?.notes || {};

      if (notes?.purpose === 'BANK_ACCOUNT_VERIFICATION' || notes?.bankAccountId) {
        try {
          const bankRecord = await findBankAccountByOrderIdOrId(orderId, notes?.bankAccountId);
          if (bankRecord && bankRecord.verificationStatus !== 'VERIFIED' && paymentData?.id) {
            const verification = await captureAndRefundVerificationPayment(paymentData, bankRecord.creatorId);
            await updateBankAccountById(bankRecord.id, {
              verificationStatus: 'VERIFIED',
              verificationMethod: 'RAZORPAY_REVERSE_PENNY_DROP',
              verificationOrderId: orderId || bankRecord.verificationOrderId,
              verificationPaymentId: verification.paymentId,
              verificationRefundId: verification.refundId,
              verificationUtr: verification.utr,
              verifiedVpa: verification.verifiedVpa,
              upiId: bankRecord.upiId || verification.verifiedVpa || null,
              registeredNameFromBank: bankRecord.accountHolderName,
              failureReason: null,
              verifiedAt: new Date(),
            });
          }
        } catch (bankErr: any) {
          console.warn('Webhook bank verification note:', bankErr?.message);
        }
      }

      const brandId = notes?.brandId;
      const amount = paymentData?.amount ? paymentData.amount / 100 : 0; // Convert paise to INR

      if (brandId && amount > 0) {
        try {
          await PaymentService.addFunds(brandId, amount);
        } catch (err: any) {
          console.warn('Wallet deposit reconciliation note:', err.message);
        }
      }

      const noteHashCount = Number(notes?.hashCount || 0);
      const hashUserId = notes?.userId || brandId;
      if (noteHashCount > 0 && hashUserId && paymentData?.id) {
        try {
          await creditPurchasedHashes({
            userId: String(hashUserId),
            hashCount: noteHashCount,
            amountRupees: Math.round(amount),
            paymentId: String(paymentData.id),
            title: 'Application Hashes Top-up',
            subtitle: `+${noteHashCount} ${noteHashCount === 1 ? 'Hash' : 'Hashes'}`,
          });
        } catch (hashErr: any) {
          console.warn('Webhook hash credit note:', hashErr?.message);
        }
      }

      const contractId = notes?.contractId;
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

    if (eventType === 'payment.failed') {
      const paymentData = event.payload?.payment?.entity || event.data?.object;
      const orderId = paymentData?.order_id;
      const notes = paymentData?.notes || {};
      if (notes?.purpose === 'BANK_ACCOUNT_VERIFICATION' || notes?.bankAccountId || orderId) {
        const bankRecord = await findBankAccountByOrderIdOrId(orderId, notes?.bankAccountId);
        if (bankRecord && bankRecord.verificationStatus !== 'VERIFIED') {
          await updateBankAccountById(bankRecord.id, {
            verificationStatus: 'FAILED',
            verificationPaymentId: paymentData?.id || bankRecord.verificationPaymentId || null,
            failureReason: paymentData?.error_description || paymentData?.error_reason || 'Razorpay payment failed.',
          }).catch(() => {});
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
        await updateBankAccountByValidationId(validationId, {
          verificationStatus: active ? 'VERIFIED' : 'FAILED',
          registeredNameFromBank: valEntity?.results?.registered_name || undefined,
          verificationUtr: valEntity?.utr || undefined,
          verifiedAt: active ? new Date() : null,
          failureReason: active ? null : (valEntity?.results?.account_status || 'Validation failed'),
        }).catch(() => {});
      }
    }

    const successPayload = { received: true, status: 'processed', eventType };
    if (webhookEventId) {
      IdempotencyEngine.recordOperation(webhookEventId, successPayload);
    }

    return NextResponse.json(successPayload);
  } catch (error: any) {
    logger.error('Payment Webhook Error', { error });
    return NextResponse.json(
      { error: error.message || 'Webhook processing failed' },
      { status: 400 }
    );
  }
  });
}
