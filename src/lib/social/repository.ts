import { clerkClient } from '@clerk/nextjs/server';
import prisma from '@/lib/db/prisma';
import { syncClerkUserToPrisma } from '@/lib/auth/clerk-sync';
import type {
  NormalizedContentItem,
  NormalizedSocialAnalytics,
  SupportedSocialProvider,
} from './types';

const PLATFORM_TO_DB: Record<SupportedSocialProvider, string> = {
  youtube: 'YOUTUBE',
  facebook: 'FACEBOOK',
  instagram: 'INSTAGRAM',
  x: 'X',
};

const DB_TO_PLATFORM: Record<string, SupportedSocialProvider> = {
  YOUTUBE: 'youtube',
  FACEBOOK: 'facebook',
  INSTAGRAM: 'instagram',
  X: 'x',
  TWITTER: 'x',
};

// Process-local fallback store used only if database persistence is temporarily unavailable
const fallbackMemoryStore = new Map<
  string,
  Partial<Record<SupportedSocialProvider, NormalizedSocialAnalytics>>
>();

async function ensureCreatorIdForClerkUser(clerkUserId: string): Promise<string | null> {
  try {
    // Fast path: Creator already provisioned in PostgreSQL (zero Clerk HTTP latency)
    const fastCreator = await prisma.creator.findFirst({
      where: { userId: clerkUserId },
      select: { id: true },
    });
    if (fastCreator?.id) {
      return fastCreator.id;
    }

    const client = await clerkClient();
    const clerkUser = await client.users.getUser(clerkUserId);
    const dbUser = await syncClerkUserToPrisma(clerkUser);
    if (!dbUser) {
      return null;
    }

    if (dbUser.creatorProfile?.id) {
      return dbUser.creatorProfile.id;
    }

    const baseHandle = (
      clerkUser.username ||
      dbUser.email.split('@')[0] ||
      `creator_${clerkUser.id.slice(-6)}`
    )
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .slice(0, 28);

    const existingByUsername = await prisma.creator.findUnique({
      where: { username: baseHandle },
      select: { id: true, userId: true },
    });

    if (existingByUsername && existingByUsername.userId === dbUser.id) {
      return existingByUsername.id;
    }

    const uniqueUsername = existingByUsername
      ? `${baseHandle}_${clerkUser.id.slice(-4).toLowerCase()}`
      : baseHandle;

    const created = await prisma.creator.create({
      data: {
        userId: dbUser.id,
        displayName: dbUser.name,
        username: uniqueUsername,
      },
      select: { id: true },
    });

    return created.id;
  } catch (err) {
    console.warn('[SocialRepository] Unable to resolve/create Creator record:', err);
    return null;
  }
}

export async function upsertSocialAnalyticsSnapshot(
  clerkUserId: string,
  snapshot: NormalizedSocialAnalytics
): Promise<NormalizedSocialAnalytics> {
  const existingMap = fallbackMemoryStore.get(clerkUserId) ?? {};
  existingMap[snapshot.platform] = snapshot;
  fallbackMemoryStore.set(clerkUserId, existingMap);

  if (
    snapshot.status !== 'connected' &&
    snapshot.status !== 'needs_reauthorization' &&
    snapshot.status !== 'pending_review'
  ) {
    return { ...snapshot, persisted: false };
  }

  const accountId = snapshot.accountId || snapshot.handle;
  if (
    !accountId ||
    accountId.toLowerCase() === 'not connected' ||
    snapshot.handle.toLowerCase() === 'not connected'
  ) {
    return { ...snapshot, persisted: false };
  }

  const dbConnectionStatus = snapshot.status === 'pending_review' ? 'PENDING' : 'CONNECTED';
  const dbPermissionStatus =
    snapshot.status === 'connected' ? 'AUTHORIZED' : 'LIMITED';

  try {
    const creatorId = await ensureCreatorIdForClerkUser(clerkUserId);
    if (!creatorId) {
      return { ...snapshot, persisted: false };
    }

    const dbPlatform = PLATFORM_TO_DB[snapshot.platform];
    const recentCount = Math.max(snapshot.recentContent.length, 1);
    const derivedAvgViews =
      snapshot.recentContent.length > 0
        ? Math.round(
            snapshot.recentContent.reduce((sum, item) => sum + item.views, 0) / recentCount
          )
        : Math.round(snapshot.totalViews);

    const metadataJson = JSON.stringify({
      displayName: snapshot.displayName ?? null,
      grantedScopes: snapshot.grantedScopes,
      engagementMetrics: snapshot.engagementMetrics,
      totalViews: snapshot.totalViews,
      warning: snapshot.warning ?? null,
      metadata: snapshot.metadata ?? null,
    });

    const savedAccount = await prisma.socialAccount.upsert({
      where: {
        platform_platformAccountId: {
          platform: dbPlatform,
          platformAccountId: accountId,
        },
      },
      create: {
        creatorId,
        platform: dbPlatform,
        platformAccountId: accountId,
        username: snapshot.handle,
        profileUrl: snapshot.profileUrl ?? null,
        profileImageUrl: snapshot.profileImageUrl ?? null,
        accountMetadata: metadataJson,
        connectionStatus: dbConnectionStatus,
        permissionStatus: dbPermissionStatus,
        audienceSize: Math.max(0, Math.round(snapshot.followers)),
        engagementRate: Number(snapshot.engagementMetrics.engagementRate.toFixed(2)),
        averageViews: Math.max(0, derivedAvgViews),
        contentCount: Math.max(
          0,
          Math.round(snapshot.contentCount ?? snapshot.recentContent.length)
        ),
        lastSyncedAt: new Date(snapshot.syncedAt),
      },
      update: {
        creatorId,
        username: snapshot.handle,
        profileUrl: snapshot.profileUrl ?? null,
        profileImageUrl: snapshot.profileImageUrl ?? null,
        accountMetadata: metadataJson,
        connectionStatus: dbConnectionStatus,
        permissionStatus: dbPermissionStatus,
        audienceSize: Math.max(0, Math.round(snapshot.followers)),
        engagementRate: Number(snapshot.engagementMetrics.engagementRate.toFixed(2)),
        averageViews: Math.max(0, derivedAvgViews),
        contentCount: Math.max(
          0,
          Math.round(snapshot.contentCount ?? snapshot.recentContent.length)
        ),
        lastSyncedAt: new Date(snapshot.syncedAt),
      },
      select: { id: true },
    });

    // Disconnect any stale duplicate rows for the same creator+platform so old handles never overwrite the newly linked channel
    await prisma.socialAccount.updateMany({
      where: {
        creatorId,
        platform: dbPlatform,
        id: { not: savedAccount.id },
        connectionStatus: { in: ['CONNECTED', 'PENDING'] },
      },
      data: { connectionStatus: 'DISCONNECTED' },
    });

    if (snapshot.recentContent.length > 0) {
      await prisma.contentMetric.deleteMany({
        where: { socialAccountId: savedAccount.id },
      });

      await prisma.contentMetric.createMany({
        data: snapshot.recentContent.slice(0, 10).map((item) => ({
          socialAccountId: savedAccount.id,
          externalContentId: item.id,
          title: item.title.slice(0, 240),
          contentType: item.mediaType ?? (snapshot.platform === 'youtube' ? 'VIDEO' : 'POST'),
          url: item.url ?? null,
          publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
          views: Math.max(0, Math.round(item.views)),
          likes: Math.max(0, Math.round(item.likes)),
          comments: Math.max(0, Math.round(item.comments)),
          shares: Math.max(0, Math.round(item.shares)),
          engagementRate: Number(item.engagementRate.toFixed(2)),
        })),
      });
    }

    return { ...snapshot, persisted: true };
  } catch (err) {
    console.warn('[SocialRepository] Prisma snapshot upsert skipped/failed:', err);
    return { ...snapshot, persisted: false };
  }
}

export async function getStoredSocialSnapshots(
  clerkUserId: string
): Promise<Partial<Record<SupportedSocialProvider, NormalizedSocialAnalytics>>> {
  const memorySnapshots = fallbackMemoryStore.get(clerkUserId) ?? {};

  try {
    // Fast DB-first lookup avoids Clerk HTTP round-trip on every dashboard load
    let creatorId = (
      await prisma.creator.findFirst({
        where: { userId: clerkUserId },
        select: { id: true },
      })
    )?.id;

    if (!creatorId) {
      const client = await clerkClient();
      const clerkUser = await client.users.getUser(clerkUserId);
      const dbUser = await syncClerkUserToPrisma(clerkUser);
      creatorId = dbUser?.creatorProfile?.id;
    }

    if (!creatorId) {
      return { ...memorySnapshots };
    }

    const accounts = await prisma.socialAccount.findMany({
      where: {
        creatorId,
        connectionStatus: { in: ['CONNECTED', 'PENDING'] },
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        contentMetrics: {
          orderBy: { publishedAt: 'desc' },
          take: 10,
        },
      },
    });

    // Only populate from PostgreSQL when DB query succeeds (never mix stale process-local memory on top of DB truth)
    const result: Partial<Record<SupportedSocialProvider, NormalizedSocialAnalytics>> = {};

    for (const account of accounts) {
      const platform = DB_TO_PLATFORM[account.platform.toUpperCase()];
      if (!platform) continue;

      const normalizedHandle = String(account.username || '').trim().toLowerCase();
      const normalizedAccountId = String(account.platformAccountId || '').trim().toLowerCase();
      if (!normalizedHandle || normalizedHandle === 'not connected' || normalizedAccountId === 'not connected') {
        continue;
      }

      // accounts are ordered by updatedAt desc: preserve the newest active record (prefer CONNECTED over PENDING)
      const existingEntry = result[platform];
      if (existingEntry && (existingEntry.status === 'connected' || account.connectionStatus === 'PENDING')) {
        continue;
      }

      let parsedMeta: Record<string, unknown> = {};
      if (account.accountMetadata) {
        try {
          parsedMeta = JSON.parse(account.accountMetadata) as Record<string, unknown>;
        } catch {
          parsedMeta = {};
        }
      }

      const recentContent: NormalizedContentItem[] = account.contentMetrics.map((c) => ({
        id: c.externalContentId,
        platform,
        title: c.title || 'Untitled Post',
        url: c.url ?? undefined,
        publishedAt: (c.publishedAt ?? account.updatedAt).toISOString(),
        views: c.views,
        likes: c.likes,
        comments: c.comments,
        shares: c.shares,
        engagementRate: c.engagementRate,
        mediaType: c.contentType ?? undefined,
      }));

      const metaEngagement =
        (parsedMeta.engagementMetrics as NormalizedSocialAnalytics['engagementMetrics'] | undefined) ?? {
          engagementRate: account.engagementRate,
        };

      result[platform] = {
        platform,
        status:
          account.connectionStatus === 'PENDING'
            ? 'pending_review'
            : account.permissionStatus === 'LIMITED'
              ? 'needs_reauthorization'
              : 'connected',
        accountId: account.platformAccountId,
        handle: account.username,
        displayName:
          typeof parsedMeta.displayName === 'string' ? parsedMeta.displayName : undefined,
        profileUrl: account.profileUrl ?? undefined,
        profileImageUrl: account.profileImageUrl ?? undefined,
        followers: account.audienceSize,
        totalViews:
          typeof parsedMeta.totalViews === 'number'
            ? parsedMeta.totalViews
            : account.averageViews,
        contentCount: account.contentCount,
        engagementMetrics: {
          ...metaEngagement,
          engagementRate: account.engagementRate,
        },
        recentContent,
        grantedScopes: Array.isArray(parsedMeta.grantedScopes)
          ? (parsedMeta.grantedScopes as string[])
          : [],
        syncedAt: (account.lastSyncedAt ?? account.updatedAt).toISOString(),
        persisted: true,
        warning: typeof parsedMeta.warning === 'string' ? parsedMeta.warning : undefined,
        metadata:
          parsedMeta.metadata && typeof parsedMeta.metadata === 'object'
            ? (parsedMeta.metadata as Record<string, unknown>)
            : undefined,
      };
    }

    return result;
  } catch (err) {
    console.warn('[SocialRepository] Failed loading snapshots from DB:', err);
    return { ...memorySnapshots };
  }
}

export async function clearStoredPlatformSnapshot(
  clerkUserId: string,
  platform: SupportedSocialProvider
): Promise<void> {
  const existingMap = fallbackMemoryStore.get(clerkUserId);
  if (existingMap) {
    delete existingMap[platform];
  }

  try {
    let creatorId = (
      await prisma.creator.findFirst({
        where: { userId: clerkUserId },
        select: { id: true },
      })
    )?.id;

    if (!creatorId) {
      const client = await clerkClient();
      const clerkUser = await client.users.getUser(clerkUserId);
      const dbUser = await syncClerkUserToPrisma(clerkUser);
      creatorId = dbUser?.creatorProfile?.id;
    }
    if (!creatorId) return;

    await prisma.socialAccount.updateMany({
      where: {
        creatorId,
        platform: PLATFORM_TO_DB[platform],
      },
      data: { connectionStatus: 'DISCONNECTED' },
    });
  } catch {
    // Non-fatal fallback
  }
}

export async function clearStoredMetaSnapshots(clerkUserId: string): Promise<void> {
  await Promise.all([
    clearStoredPlatformSnapshot(clerkUserId, 'facebook'),
    clearStoredPlatformSnapshot(clerkUserId, 'instagram'),
  ]);
}
