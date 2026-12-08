import { NextResponse } from 'next/server';
import {
  requireAuthenticatedClerkUserId,
  SocialTokenError,
} from '@/lib/social/clerk-tokens';
import { fetchMetaAnalytics } from '@/lib/social/fetchers';
import { upsertSocialAnalyticsSnapshot } from '@/lib/social/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const bundle = await fetchMetaAnalytics(userId);

    const [facebook, instagram] = await Promise.all([
      upsertSocialAnalyticsSnapshot(userId, bundle.facebook),
      upsertSocialAnalyticsSnapshot(userId, bundle.instagram),
    ]);

    const result = {
      ...bundle,
      facebook,
      instagram,
    };

    if (
      facebook.errorCode === 'NOT_CONNECTED' &&
      instagram.errorCode === 'NOT_CONNECTED'
    ) {
      return NextResponse.json(result, { status: 404 });
    }

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof SocialTokenError) {
      return NextResponse.json(
        {
          platform: 'meta',
          errorCode: error.code,
          errorMessage: error.message,
        },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        platform: 'meta',
        errorCode: 'INTERNAL_ERROR',
        errorMessage: 'Unable to sync Meta (Facebook & Instagram) analytics.',
      },
      { status: 500 }
    );
  }
}
