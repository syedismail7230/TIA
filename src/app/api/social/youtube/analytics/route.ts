import { NextResponse } from 'next/server';
import {
  requireAuthenticatedClerkUserId,
  SocialTokenError,
} from '@/lib/social/clerk-tokens';
import { fetchYouTubeAnalytics } from '@/lib/social/fetchers';
import { upsertSocialAnalyticsSnapshot } from '@/lib/social/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const rawSnapshot = await fetchYouTubeAnalytics(userId);
    const snapshot = await upsertSocialAnalyticsSnapshot(userId, rawSnapshot);

    if (snapshot.errorCode === 'NOT_CONNECTED') {
      return NextResponse.json(snapshot, { status: 404 });
    }
    if (snapshot.errorCode === 'MISSING_SCOPES') {
      return NextResponse.json(snapshot, { status: 403 });
    }

    return NextResponse.json(snapshot, { status: 200 });
  } catch (error) {
    if (error instanceof SocialTokenError) {
      return NextResponse.json(
        {
          platform: 'youtube',
          status: 'error',
          errorCode: error.code,
          errorMessage: error.message,
        },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        platform: 'youtube',
        status: 'error',
        errorCode: 'INTERNAL_ERROR',
        errorMessage: 'Unable to sync YouTube analytics.',
      },
      { status: 500 }
    );
  }
}
