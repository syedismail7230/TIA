// ===================================================
// TIA BACKEND - LIVE RAZORPAY GATEWAY CLIENT
// ===================================================

import Razorpay from 'razorpay';
import crypto from 'crypto';
import { circuitBreakers } from '@/lib/resilience/circuit-breaker';

const isProd = process.env.NODE_ENV === 'production';
const key_id = (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || (isProd ? '' : 'rzp_test_mock_key')).trim();
const key_secret = (process.env.RAZORPAY_KEY_SECRET || (isProd ? '' : 'test_mock_secret_key_tia_2026')).trim();
const webhook_secret = (process.env.RAZORPAY_WEBHOOK_SECRET || (isProd ? '' : 'test_mock_webhook_secret_2026')).trim();

if (isProd && (!key_secret || !webhook_secret)) {
  console.error('[CRITICAL] Missing RAZORPAY_KEY_SECRET or RAZORPAY_WEBHOOK_SECRET in production environment!');
}

export const razorpayClient = new Razorpay({
  key_id: key_id || 'rzp_test_mock_key',
  key_secret: key_secret || 'test_mock_secret_key_tia_2026',
});

export interface CreateOrderParams {
  amountInRupees: number;
  receipt: string;
  notes?: Record<string, string>;
}

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

/**
 * Creates a live Razorpay Order for upfront milestone lock or wallet deposit
 */
export async function createLiveRazorpayOrder(params: CreateOrderParams): Promise<RazorpayOrderResponse> {
  const options = {
    amount: Math.round(params.amountInRupees * 100), // convert to paise
    currency: 'INR',
    receipt: params.receipt,
    payment_capture: 1, // auto-capture immediately upon bank/UPI authorization
    notes: params.notes || {},
  };

  const order = await circuitBreakers.razorpay.execute<any>(() =>
    (razorpayClient.orders as any).create(options)
  );
  return {
    id: order.id,
    amount: typeof order.amount === 'number' ? order.amount : Number(order.amount),
    currency: order.currency,
    receipt: order.receipt || params.receipt,
    status: order.status,
  };
}

/**
 * Verifies the authenticity of Razorpay payment callback signature using constant-time comparison
 */
export function verifyPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  const secretToUse = params.secret || key_secret;
  if (!secretToUse || !params.signature) return false;

  const text = `${params.orderId}|${params.paymentId}`;
  const generatedSignature = crypto
    .createHmac('sha256', secretToUse)
    .update(text)
    .digest('hex');

  try {
    const a = Buffer.from(generatedSignature, 'utf8');
    const b = Buffer.from(params.signature, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Verifies the authenticity of incoming Razorpay Webhook payloads using constant-time comparison
 */
export function verifyWebhookSignature(rawBody: string, signature: string, secret?: string): boolean {
  const secretToUse = secret || webhook_secret;
  if (!secretToUse || !signature) return false; // Fails closed

  const expectedSignature = crypto
    .createHmac('sha256', secretToUse)
    .update(rawBody)
    .digest('hex');

  try {
    const a = Buffer.from(expectedSignature, 'utf8');
    const b = Buffer.from(signature, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Fetches live payment details from Razorpay API
 */
export async function getLivePaymentDetails(paymentId: string) {
  return await razorpayClient.payments.fetch(paymentId);
}
