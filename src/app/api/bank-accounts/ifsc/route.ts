import { NextResponse } from 'next/server';
import { lookupRazorpayIfsc } from '@/lib/finance/razorpay-bank';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';
import { handleApiError } from '@/lib/errors/api-error';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await enforceRateLimit(`ifsc:${getClientIp(request)}`, RATE_LIMIT_TIERS.STANDARD);
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get('code') || '').trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ success: false, error: 'IFSC code is required' }, { status: 400 });
    }

    const details = await lookupRazorpayIfsc(code);
    return NextResponse.json({ success: true, details });
  } catch (err: any) {
    if (err?.statusCode === 429) {
      return handleApiError(err, 'GET /api/bank-accounts/ifsc');
    }
    const msg = err?.message || 'Unable to verify IFSC code';
    const status = msg.includes('not found') ? 404 : 400;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
