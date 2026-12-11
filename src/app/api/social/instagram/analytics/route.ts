import { NextResponse } from 'next/server';
import {
  requireAuthenticatedClerkUserId,
  SocialTokenError,
} from '@/lib/social/clerk-tokens';
import { fetchDirectInstagramAnalytics } from '@/lib/social/fetchers';
import { upsertSocialAnalyticsSnapshot } from '@/lib/social/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const snapshot = await fetchDirectInstagramAnalytics(userId);
    const saved = await upsertSocialAnalyticsSnapshot(userId, snapshot);

    if (saved.errorCode === 'NOT_CONNECTED') {
      return NextResponse.json(saved, { status: 404 });
    }

    return NextResponse.json(saved, { status: 200 });
  } catch (error) {
    if (error instanceof SocialTokenError) {
      return NextResponse.json(
        {
          platform: 'instagram',
          errorCode: error.code,
          errorMessage: error.message,
        },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        platform: 'instagram',
        errorCode: 'INTERNAL_ERROR',
        errorMessage: 'Unable to sync Instagram analytics.',
      },
      { status: 500 }
    );
  }
}
