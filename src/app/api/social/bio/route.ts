import { NextResponse } from 'next/server';
import {
  BIO_VERIFICATION_PLATFORMS,
  buildPendingReviewSnapshot,
  generateBioVerificationCode,
  getAllBioVerificationCodes,
  refreshBioVerifiedSnapshot,
  verifyBioOwnership,
} from '@/lib/social/bio-verification';
import {
  requireAuthenticatedClerkUserId,
  SocialTokenError,
} from '@/lib/social/clerk-tokens';
import {
  clearStoredPlatformSnapshot,
  getStoredSocialSnapshots,
  upsertSocialAnalyticsSnapshot,
} from '@/lib/social/repository';
import type { SupportedSocialProvider } from '@/lib/social/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function isSupportedPlatform(value: unknown): value is SupportedSocialProvider {
  return (
    typeof value === 'string' &&
    (BIO_VERIFICATION_PLATFORMS as readonly string[]).includes(value.toLowerCase())
  );
}

/**
 * GET /api/social/bio
 * Returns the authenticated creator's unique per-platform Bio Verification Codes
 * (`TIA-XXXXXX`) and any stored channel snapshots.
 */
export async function GET() {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const [codes, snapshots] = await Promise.all([
      Promise.resolve(getAllBioVerificationCodes(userId)),
      getStoredSocialSnapshots(userId),
    ]);

    return NextResponse.json({
      codes,
      snapshots,
    });
  } catch (err) {
    if (err instanceof SocialTokenError) {
      return NextResponse.json(
        { errorCode: err.code, errorMessage: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { errorMessage: 'Failed to load Bio Verification codes.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/social/bio
 * Verifies ownership of an Instagram, Facebook, YouTube, or X account by fetching
 * the public profile and confirming the creator's `TIA-XXXXXX` Bio Code is present,
 * or refreshes public metrics for an already Bio-verified channel.
 */
export async function POST(request: Request) {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const body = (await request.json().catch(() => null)) as {
      platform?: string;
      handleOrUrl?: string;
      action?: 'verify' | 'refresh' | 'submit_review';
    } | null;

    const rawPlatform = body?.platform?.toLowerCase();
    if (!isSupportedPlatform(rawPlatform)) {
      return NextResponse.json(
        {
          verified: false,
          errorCode: 'INVALID_PLATFORM',
          errorMessage: 'Platform must be one of instagram, facebook, youtube, or x.',
        },
        { status: 400 }
      );
    }

    if (body?.action === 'refresh') {
      const stored = await getStoredSocialSnapshots(userId);
      const existing = stored[rawPlatform];
      if (!existing || existing.status !== 'connected') {
        return NextResponse.json(
          {
            verified: false,
            errorCode: 'NOT_CONNECTED',
            errorMessage: `No verified ${rawPlatform} channel found to refresh.`,
          },
          { status: 404 }
        );
      }

      const refreshed = await refreshBioVerifiedSnapshot({ existingSnapshot: existing });
      const persisted = await upsertSocialAnalyticsSnapshot(userId, refreshed);
      return NextResponse.json({
        verified: true,
        platform: rawPlatform,
        snapshot: persisted,
      });
    }

    const handleOrUrl = typeof body?.handleOrUrl === 'string' ? body.handleOrUrl.trim() : '';
    if (!handleOrUrl) {
      return NextResponse.json(
        {
          verified: false,
          errorCode: 'INVALID_HANDLE',
          errorMessage: 'Please enter your handle or full public profile URL.',
        },
        { status: 400 }
      );
    }

    if (body?.action === 'submit_review') {
      try {
        const expectedCode = generateBioVerificationCode(userId, rawPlatform);
        const pendingSnapshot = buildPendingReviewSnapshot({
          platform: rawPlatform,
          handleOrUrl,
          bioCode: expectedCode,
        });
        const persisted = await upsertSocialAnalyticsSnapshot(userId, pendingSnapshot);
        return NextResponse.json({
          verified: false,
          pendingReview: true,
          platform: rawPlatform,
          expectedCode,
          snapshot: persisted,
        });
      } catch (err) {
        return NextResponse.json(
          {
            verified: false,
            errorCode: 'INVALID_HANDLE',
            errorMessage:
              err instanceof Error ? err.message : 'Enter a valid handle or public URL.',
          },
          { status: 400 }
        );
      }
    }

    const outcome = await verifyBioOwnership({
      userId,
      platform: rawPlatform,
      handleOrUrl,
    });

    if (!outcome.verified || !outcome.snapshot) {
      const status =
        outcome.errorCode === 'INVALID_HANDLE'
          ? 400
          : outcome.errorCode === 'NOT_FOUND'
            ? 404
            : outcome.errorCode === 'RATE_LIMITED'
              ? 429
              : 422;

      const canFallbackToReview =
        outcome.errorCode === 'LOGIN_WALL' ||
        outcome.errorCode === 'RATE_LIMITED' ||
        outcome.errorCode === 'FETCH_FAILED';

      const retryAfterSeconds =
        outcome.errorCode === 'CODE_NOT_FOUND' ||
        outcome.errorCode === 'RATE_LIMITED' ||
        outcome.errorCode === 'LOGIN_WALL' ||
        outcome.errorCode === 'FETCH_FAILED'
          ? 60
          : 0;

      return NextResponse.json(
        {
          verified: false,
          canFallbackToReview,
          retryAfterSeconds,
          platform: outcome.platform,
          expectedCode: outcome.expectedCode,
          errorCode: outcome.errorCode,
          errorMessage: outcome.errorMessage,
        },
        { status }
      );
    }

    const persisted = await upsertSocialAnalyticsSnapshot(userId, outcome.snapshot);
    return NextResponse.json({
      verified: true,
      platform: outcome.platform,
      expectedCode: outcome.expectedCode,
      snapshot: persisted,
    });
  } catch (err) {
    if (err instanceof SocialTokenError) {
      return NextResponse.json(
        { verified: false, errorCode: err.code, errorMessage: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      {
        verified: false,
        errorMessage:
          err instanceof Error ? err.message : 'Unexpected error while verifying bio code.',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/social/bio?platform=youtube
 * Removes a Bio-Code verified channel connection from the creator profile.
 */
export async function DELETE(request: Request) {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const { searchParams } = new URL(request.url);
    let rawPlatform = searchParams.get('platform')?.toLowerCase();

    if (!rawPlatform) {
      const body = (await request.json().catch(() => null)) as { platform?: string } | null;
      rawPlatform = body?.platform?.toLowerCase();
    }

    if (!isSupportedPlatform(rawPlatform)) {
      return NextResponse.json(
        { errorMessage: 'Valid platform query parameter is required.' },
        { status: 400 }
      );
    }

    await clearStoredPlatformSnapshot(userId, rawPlatform);
    return NextResponse.json({ disconnected: true, platform: rawPlatform });
  } catch (err) {
    if (err instanceof SocialTokenError) {
      return NextResponse.json(
        { errorCode: err.code, errorMessage: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { errorMessage: 'Failed to disconnect channel.' },
      { status: 500 }
    );
  }
}
