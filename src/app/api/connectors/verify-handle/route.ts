import { NextResponse } from 'next/server';
import {
  BIO_VERIFICATION_PLATFORMS,
  verifyBioOwnership,
} from '@/lib/social/bio-verification';
import {
  requireAuthenticatedClerkUserId,
  SocialTokenError,
} from '@/lib/social/clerk-tokens';
import { upsertSocialAnalyticsSnapshot } from '@/lib/social/repository';
import type { SupportedSocialProvider } from '@/lib/social/types';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const body = (await request.json().catch(() => null)) as {
      platform?: string;
      handle?: string;
      handleOrUrl?: string;
    } | null;

    const rawPlatform = body?.platform?.toLowerCase() as SupportedSocialProvider | undefined;
    if (
      !rawPlatform ||
      !(BIO_VERIFICATION_PLATFORMS as readonly string[]).includes(rawPlatform)
    ) {
      return NextResponse.json(
        { error: 'Platform must be instagram, facebook, youtube, or x.' },
        { status: 400 }
      );
    }

    const handleOrUrl = (body?.handleOrUrl || body?.handle || '').trim();
    if (!handleOrUrl) {
      return NextResponse.json(
        { error: 'Please provide your handle or profile URL.' },
        { status: 400 }
      );
    }

    const outcome = await verifyBioOwnership({
      userId,
      platform: rawPlatform,
      handleOrUrl,
    });

    if (!outcome.verified || !outcome.snapshot) {
      return NextResponse.json(
        {
          verified: false,
          platform: outcome.platform,
          expectedCode: outcome.expectedCode,
          errorCode: outcome.errorCode,
          error: outcome.errorMessage,
        },
        { status: 422 }
      );
    }

    const persisted = await upsertSocialAnalyticsSnapshot(userId, outcome.snapshot);
    return NextResponse.json({
      verified: true,
      platform: outcome.platform,
      expectedCode: outcome.expectedCode,
      handle: persisted.handle,
      followers: persisted.followers,
      engagementRate: persisted.engagementMetrics.engagementRate,
      profileUrl: persisted.profileUrl,
      verifiedAt: persisted.syncedAt,
    });
  } catch (err) {
    if (err instanceof SocialTokenError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Bio code verification failed.' },
      { status: 500 }
    );
  }
}
