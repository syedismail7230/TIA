import { NextResponse } from 'next/server';
import {
  BIO_VERIFICATION_PLATFORMS,
  refreshBioVerifiedSnapshot,
} from '@/lib/social/bio-verification';
import {
  requireAuthenticatedClerkUserId,
  SocialTokenError,
} from '@/lib/social/clerk-tokens';
import {
  getStoredSocialSnapshots,
  upsertSocialAnalyticsSnapshot,
} from '@/lib/social/repository';
import type { SupportedSocialProvider, SyncAllResult } from '@/lib/social/types';

export const dynamic = 'force-dynamic';

function collectConnectedProviders(
  snapshots: Awaited<ReturnType<typeof getStoredSocialSnapshots>>
): SupportedSocialProvider[] {
  const connected: SupportedSocialProvider[] = [];
  for (const platform of BIO_VERIFICATION_PLATFORMS) {
    const snap = snapshots[platform];
    if (snap && snap.status === 'connected') {
      connected.push(platform);
    }
  }
  return connected;
}

/**
 * GET /api/social/sync-all
 * Hydrates stored Bio-Code verified channel snapshots from PostgreSQL.
 */
export async function GET() {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const results = await getStoredSocialSnapshots(userId);
    const linkedProviders = collectConnectedProviders(results);

    return NextResponse.json({
      results,
      errors: [],
      linkedProviders,
      syncedAt: new Date().toISOString(),
    } satisfies SyncAllResult);
  } catch (err) {
    if (err instanceof SocialTokenError) {
      return NextResponse.json(
        {
          errorCode: err.code,
          errorMessage: err.message,
          results: {},
          errors: [],
          linkedProviders: [],
        },
        { status: err.status }
      );
    }
    return NextResponse.json(
      {
        errorMessage: 'Failed to load connected social channels.',
        results: {},
        errors: [],
        linkedProviders: [],
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/social/sync-all
 * Refreshes public metrics for all Bio-Code verified channels for the current creator.
 */
export async function POST() {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const stored = await getStoredSocialSnapshots(userId);
    const results: SyncAllResult['results'] = { ...stored };
    const errors: SyncAllResult['errors'] = [];

    for (const platform of BIO_VERIFICATION_PLATFORMS) {
      const existing = stored[platform];
      if (!existing || existing.status !== 'connected') continue;

      try {
        const refreshed = await refreshBioVerifiedSnapshot({
          existingSnapshot: existing,
        });
        const persisted = await upsertSocialAnalyticsSnapshot(userId, refreshed);
        results[platform] = persisted;
      } catch (err) {
        errors.push({
          platform,
          code: 'REFRESH_FAILED',
          message:
            err instanceof Error
              ? err.message
              : `Could not refresh ${platform} public metrics.`,
        });
      }
    }

    return NextResponse.json({
      results,
      errors,
      linkedProviders: collectConnectedProviders(results),
      syncedAt: new Date().toISOString(),
    } satisfies SyncAllResult);
  } catch (err) {
    if (err instanceof SocialTokenError) {
      return NextResponse.json(
        {
          errorCode: err.code,
          errorMessage: err.message,
          results: {},
          errors: [],
          linkedProviders: [],
        },
        { status: err.status }
      );
    }
    return NextResponse.json(
      {
        errorMessage:
          err instanceof Error ? err.message : 'Failed to sync connected channels.',
        results: {},
        errors: [],
        linkedProviders: [],
      },
      { status: 500 }
    );
  }
}
