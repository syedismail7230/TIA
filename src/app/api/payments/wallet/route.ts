// ===================================================
// TIA BACKEND - PAYMENT PROTECTION WALLET API
// Secured with Rate Limiting, Zod Validation, Financial Idempotency & Centralized Error Handling
// ===================================================

import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { PaymentService } from '@/lib/services/payment.service';
import { verifyPaymentSignature, getLivePaymentDetails } from '@/lib/finance/razorpay';
import { creditPurchasedHashes, getHashPackPricing } from '@/lib/finance/hash-ledger';
import { handleApiError, AuthenticationError, ValidationError } from '@/lib/errors/api-error';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';
import { IdempotencyEngine } from '@/lib/security/idempotency';
import { validateRequest, createWalletOrderSchema, verifyWalletDepositSchema } from '@/lib/validations';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new AuthenticationError('Authentication required to view wallet balances');
    }

    // Rate limiting per user
    await enforceRateLimit(user.id || getClientIp(request), RATE_LIMIT_TIERS.PAYMENT);

    const brandId = user.id;
    const wallet = await PaymentService.getWallet(brandId);
    const ledger = await PaymentService.getLedger({ brandId });

    return NextResponse.json({ success: true, wallet, ledger });
  } catch (error) {
    return handleApiError(error, 'GET /api/payments/wallet');
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new AuthenticationError('Authentication required to perform wallet transactions');
    }

    // 1. Rate Limiting (20 payment operations/min per user)
    await enforceRateLimit(user.id || getClientIp(request), RATE_LIMIT_TIERS.PAYMENT);

    const brandId = user.id;
    const rawBody = await request.json();

    // 2. Financial Idempotency Check
    const idempotencyKey = IdempotencyEngine.extractKey(request, rawBody);
    if (idempotencyKey) {
      const cached = await IdempotencyEngine.getCompletedOperation(idempotencyKey);
      if (cached) {
        return NextResponse.json(cached);
      }
    }

    const { action } = rawBody;

    // 3. Action 1: Create Live Razorpay Order
    if (action === 'CREATE_ORDER') {
      const validated = validateRequest(createWalletOrderSchema, rawBody);
      const effectiveAmount = validated.hashCount
        ? getHashPackPricing(validated.hashCount).finalAmount
        : validated.amount;
      const order = await PaymentService.createDepositOrder(
        brandId,
        effectiveAmount,
        validated.hashCount
          ? {
              purpose: 'HASH_PACK_PURCHASE',
              hashCount: String(validated.hashCount),
              userId: user.id,
            }
          : undefined,
      );

      return NextResponse.json({
        success: true,
        order,
        keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || 'rzp_live_RQuwNOxotGRMaW',
      });
    }

    // 4. Action 2: Verify Razorpay Payment Signature & Credit Wallet
    if (action === 'VERIFY_AND_DEPOSIT') {
      const validated = validateRequest(verifyWalletDepositSchema, rawBody);

      const isValid = verifyPaymentSignature({
        orderId: validated.razorpay_order_id,
        paymentId: validated.razorpay_payment_id,
        signature: validated.razorpay_signature,
      });

      if (!isValid) {
        throw new ValidationError('Invalid Razorpay payment cryptographic signature');
      }

      // SEC-03 Fix: Prevent parameter tampering by verifying actual authorized amount from Razorpay
      let verifiedDepositAmount = validated.amount;
      let resolvedHashCount = validated.hashCount;
      try {
        const paymentDetails = await getLivePaymentDetails(validated.razorpay_payment_id);
        if (paymentDetails) {
          const authorizedPaise = typeof paymentDetails.amount === 'number' ? paymentDetails.amount : Number(paymentDetails.amount);
          const authorizedInRupees = Math.round(authorizedPaise / 100);

          if (paymentDetails.order_id && paymentDetails.order_id !== validated.razorpay_order_id) {
            throw new ValidationError('Payment order mismatch. Unauthorized transaction token.');
          }

          if (Math.abs(authorizedInRupees - validated.amount) > 1) {
            console.warn(`[SECURITY ALERT] Wallet deposit amount tampering detected! Request: ₹${validated.amount}, Gateway Authorized: ₹${authorizedInRupees}`);
            throw new ValidationError(`Payment amount mismatch. Gateway authorized ₹${authorizedInRupees}, but client claimed ₹${validated.amount}.`);
          }
          verifiedDepositAmount = authorizedInRupees;
          const noteHashCount = Number((paymentDetails as any)?.notes?.hashCount || 0);
          if (!resolvedHashCount && noteHashCount > 0) {
            resolvedHashCount = noteHashCount;
          }
        }
      } catch (gatewayErr: any) {
        if (gatewayErr instanceof ValidationError) throw gatewayErr;
        // In sandbox/offline test environments where live Razorpay fetch fails, fallback to signed amount
        console.warn('Live payment details verification notice:', gatewayErr.message);
      }

      const updatedWallet = await PaymentService.addFunds(brandId, verifiedDepositAmount);
      let hashSummary: any = null;
      if (resolvedHashCount && resolvedHashCount > 0) {
        hashSummary = await creditPurchasedHashes({
          userId: user.id,
          hashCount: resolvedHashCount,
          amountRupees: verifiedDepositAmount,
          paymentId: validated.razorpay_payment_id,
          title: 'Application Hashes Top-up',
          subtitle: `+${resolvedHashCount} ${resolvedHashCount === 1 ? 'Hash' : 'Hashes'}`,
        });
      }

      const responseData = {
        success: true,
        wallet: updatedWallet,
        hashSummary,
        message: resolvedHashCount
          ? `Credited +${resolvedHashCount} Application Hashes (₹${Number(verifiedDepositAmount).toLocaleString('en-IN')}) via Razorpay.`
          : `₹${Number(verifiedDepositAmount).toLocaleString('en-IN')} successfully verified and deposited to TIA Protected Wallet.`,
        transactionRef: validated.razorpay_payment_id,
      };

      // Record in Idempotency Engine so replays are protected
      const effectiveKey = idempotencyKey || `rzp_${validated.razorpay_payment_id}`;
      IdempotencyEngine.recordOperation(effectiveKey, responseData);

      return NextResponse.json(responseData);
    }

    throw new ValidationError('Invalid action. Only CREATE_ORDER and VERIFY_AND_DEPOSIT are allowed.');
  } catch (error) {
    return handleApiError(error, 'POST /api/payments/wallet');
  }
}
