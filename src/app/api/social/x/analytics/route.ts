import { NextResponse } from 'next/server';
import {
  requireAuthenticatedClerkUserId,
  SocialTokenError,
} from '@/lib/social/clerk-tokens';
import { fetchXAnalytics } from '@/lib/social/fetchers';
import { upsertSocialAnalyticsSnapshot } from '@/lib/social/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const rawSnapshot = await fetchXAnalytics(userId);
    const snapshot = await upsertSocialAnalyticsSnapshot(userId, rawSnapshot);

    if (snapshot.errorCode === 'NOT_CONNECTED') {
      return NextResponse.json(snapshot, { status: 404 });
    }

    // Always return structured payload gracefully for rate limits (429) or X tier 403s
    return NextResponse.json(snapshot, { status: 200 });
  } catch (error) {
    if (error instanceof SocialTokenError) {
      return NextResponse.json(
        {
          platform: 'x',
          status: 'error',
          errorCode: error.code,
          errorMessage: error.message,
        },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        platform: 'x',
        status: 'error',
        errorCode: 'INTERNAL_ERROR',
        errorMessage: 'Unable to sync X analytics.',
      },
      { status: 500 }
    );
  }
}
