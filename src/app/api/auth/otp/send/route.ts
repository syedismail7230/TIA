// ===================================================
// TIA BACKEND - DISPATCH EMAIL OTP API
// ===================================================

import { NextResponse } from 'next/server';
import { OtpService } from '@/lib/services/otp.service';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';
import { handleApiError } from '@/lib/errors/api-error';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await enforceRateLimit(`otp_send:${getClientIp(request)}`, RATE_LIMIT_TIERS.AUTH);
    const body = await request.json();
    const { email, purpose = 'SIGNUP' } = body;

    if (!email) {
      return NextResponse.json({ success: false, error: 'Email address is required' }, { status: 400 });
    }

    const result = await OtpService.sendOtp(email, purpose);
    return NextResponse.json(result);
  } catch (error: any) {
    if (error?.statusCode === 429) {
      return handleApiError(error, 'POST /api/auth/otp/send');
    }
    return NextResponse.json({ success: false, error: error.message || 'Failed to dispatch verification email' }, { status: 400 });
  }
}
