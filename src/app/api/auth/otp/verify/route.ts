// ===================================================
// TIA BACKEND - VERIFY EMAIL OTP API
// ===================================================

import { NextResponse } from 'next/server';
import { OtpService } from '@/lib/services/otp.service';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';
import { handleApiError } from '@/lib/errors/api-error';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await enforceRateLimit(`otp_verify:${getClientIp(request)}`, RATE_LIMIT_TIERS.AUTH);
    const body = await request.json();
    const { email, code, purpose = 'SIGNUP' } = body;

    if (!email || !code) {
      return NextResponse.json({ success: false, error: 'Email and 6-digit code are required' }, { status: 400 });
    }

    const result = await OtpService.verifyOtp(email, code, purpose);
    return NextResponse.json(result);
  } catch (error: any) {
    if (error?.statusCode === 429) {
      return handleApiError(error, 'POST /api/auth/otp/verify');
    }
    return NextResponse.json({ success: false, error: error.message || 'OTP verification failed' }, { status: 400 });
  }
}
