import { NextResponse } from 'next/server';
import { subscribeToNewsletter } from '@/lib/email/broadcast.service';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';
import { handleApiError } from '@/lib/errors/api-error';
import { withApiObservability } from '@/lib/observability/telemetry';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return withApiObservability('POST /api/newsletter', request, async () => {
    try {
      const ip = getClientIp(request);
      await enforceRateLimit(`newsletter:${ip}`, RATE_LIMIT_TIERS.STANDARD);

      const body = await request.json().catch(() => ({}));
      const email = String(body?.email || '').trim().toLowerCase();
      const name = String(body?.name || '').trim();
      const source = String(body?.source || 'footer_newsletter').trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
          { success: false, error: 'Please enter a valid email address.' },
          { status: 400 }
        );
      }

      const result = await subscribeToNewsletter({
        email,
        name,
        source,
        ipAddress: ip,
      });

      return NextResponse.json(
        {
          success: true,
          email: result.email,
          syncedToResend: result.syncedToResend,
          message: "You're subscribed to TIA Intelligence updates!",
        },
        { status: 201 }
      );
    } catch (error) {
      return handleApiError(error, 'POST /api/newsletter');
    }
  });
}
