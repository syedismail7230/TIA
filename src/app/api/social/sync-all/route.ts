import { NextResponse } from 'next/server';
import {
  getLinkedSocialProvidersForUser,
  requireAuthenticatedClerkUserId,
  SocialTokenError,
} from '@/lib/social/clerk-tokens';
import {
  fetchDirectInstagramAnalytics,
  fetchMetaAnalytics,
  fetchXAnalytics,
  fetchYouTubeAnalytics,
} from '@/lib/social/fetchers';
import { getStoredDirectInstagramToken } from '@/lib/social/instagram-oauth';
import {
  getStoredSocialSnapshots,
  upsertSocialAnalyticsSnapshot,
} from '@/lib/social/repository';
import type { SyncAllResult } from '@/lib/social/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const [{ providers }, snapshots] = await Promise.all([
      getLinkedSocialProvidersForUser(userId),
      getStoredSocialSnapshots(userId),
    ]);

    return NextResponse.json(
      {
        syncedAt: new Date().toISOString(),
        linkedProviders: providers,
        results: snapshots,
        errors: [],
      } satisfies SyncAllResult,
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof SocialTokenError) {
      return NextResponse.json(
        { errorCode: error.code, errorMessage: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { errorCode: 'INTERNAL_ERROR', errorMessage: 'Failed to load stored social analytics.' },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    const { providers, rawProviders } = await getLinkedSocialProvidersForUser(userId);
    const syncedAt = new Date().toISOString();

    const shouldSyncYouTube = providers.includes('youtube');
    const hasDirectIg =
      rawProviders.includes('instagram_direct') ||
      Boolean((await getStoredDirectInstagramToken(userId))?.accessToken);
    const shouldSyncMeta =
      providers.includes('facebook') ||
      (!hasDirectIg && providers.includes('instagram'));
    const shouldSyncDirectIg = hasDirectIg;
    const shouldSyncX = providers.includes('x');

    const [ytSettled, metaSettled, igSettled, xSettled] = await Promise.allSettled([
      shouldSyncYouTube ? fetchYouTubeAnalytics(userId) : Promise.resolve(null),
      shouldSyncMeta ? fetchMetaAnalytics(userId) : Promise.resolve(null),
      shouldSyncDirectIg ? fetchDirectInstagramAnalytics(userId) : Promise.resolve(null),
      shouldSyncX ? fetchXAnalytics(userId) : Promise.resolve(null),
    ]);

    const results: SyncAllResult['results'] = {};
    const errors: SyncAllResult['errors'] = [];

    if (ytSettled.status === 'fulfilled' && ytSettled.value) {
      const saved = await upsertSocialAnalyticsSnapshot(userId, ytSettled.value);
      results.youtube = saved;
      if (saved.errorCode && saved.status !== 'connected') {
        errors.push({
          platform: 'youtube',
          code: saved.errorCode,
          message: saved.errorMessage || 'YouTube sync warning.',
          needsReauthorization: saved.status === 'needs_reauthorization',
        });
      }
    } else if (ytSettled.status === 'rejected') {
      errors.push({
        platform: 'youtube',
        code: 'SYNC_FAILED',
        message:
          ytSettled.reason instanceof Error
            ? ytSettled.reason.message
            : 'YouTube sync failed.',
      });
    }

    if (metaSettled.status === 'fulfilled' && metaSettled.value) {
      const fbSaved = await upsertSocialAnalyticsSnapshot(
        userId,
        metaSettled.value.facebook
      );
      results.facebook = fbSaved;

      const itemsToReport = [fbSaved];
      if (!shouldSyncDirectIg && metaSettled.value.instagram.status !== 'not_connected') {
        const igSaved = await upsertSocialAnalyticsSnapshot(
          userId,
          metaSettled.value.instagram
        );
        results.instagram = igSaved;
        itemsToReport.push(igSaved);
      }

      for (const item of itemsToReport) {
        if (item.errorCode && item.status !== 'connected') {
          errors.push({
            platform: item.platform,
            code: item.errorCode,
            message: item.errorMessage || `${item.platform} sync warning.`,
            needsReauthorization: item.status === 'needs_reauthorization',
          });
        }
      }
    } else if (metaSettled.status === 'rejected') {
      errors.push({
        platform: 'meta',
        code: 'SYNC_FAILED',
        message:
          metaSettled.reason instanceof Error
            ? metaSettled.reason.message
            : 'Meta sync failed.',
      });
    }

    if (igSettled.status === 'fulfilled' && igSettled.value) {
      const igSaved = await upsertSocialAnalyticsSnapshot(userId, igSettled.value);
      results.instagram = igSaved;
      if (igSaved.errorCode && igSaved.status !== 'connected') {
        errors.push({
          platform: 'instagram',
          code: igSaved.errorCode,
          message: igSaved.errorMessage || 'Instagram sync warning.',
          needsReauthorization: igSaved.status === 'needs_reauthorization',
        });
      }
    } else if (igSettled.status === 'rejected') {
      errors.push({
        platform: 'instagram',
        code: 'SYNC_FAILED',
        message:
          igSettled.reason instanceof Error
            ? igSettled.reason.message
            : 'Instagram sync failed.',
      });
    }

    if (xSettled.status === 'fulfilled' && xSettled.value) {
      const saved = await upsertSocialAnalyticsSnapshot(userId, xSettled.value);
      results.x = saved;
      if (saved.errorCode && saved.status !== 'connected') {
        errors.push({
          platform: 'x',
          code: saved.errorCode,
          message: saved.errorMessage || 'X sync warning.',
          needsReauthorization: saved.status === 'needs_reauthorization',
        });
      }
    } else if (xSettled.status === 'rejected') {
      errors.push({
        platform: 'x',
        code: 'SYNC_FAILED',
        message:
          xSettled.reason instanceof Error ? xSettled.reason.message : 'X sync failed.',
      });
    }

    const payload: SyncAllResult = {
      syncedAt,
      linkedProviders: providers,
      results,
      errors,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    if (error instanceof SocialTokenError) {
      return NextResponse.json(
        { errorCode: error.code, errorMessage: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      { errorCode: 'INTERNAL_ERROR', errorMessage: 'Failed to sync connected accounts.' },
      { status: 500 }
    );
  }
}
