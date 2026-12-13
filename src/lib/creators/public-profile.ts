import prisma from '@/lib/db/prisma';
import { sanitizeAvatarUrl } from '@/lib/auth/avatar';

function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
      }
    } catch {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function formatCount(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
}

export async function getPublicCreatorProfileByUsername(rawUsername: string): Promise<{
  profile: any | null;
  creatorUserId: string | null;
}> {
  const cleanUsername = decodeURIComponent(rawUsername).replace(/^@/, '').trim();
  if (!cleanUsername) {
    return { profile: null, creatorUserId: null };
  }

  const isSarah =
    cleanUsername.toLowerCase() === 'creator.official' ||
    cleanUsername.toLowerCase() === 'sarahjenkins';

  let creatorProfile: any = null;
  try {
    creatorProfile = await (prisma as any).creator?.findFirst({
      where: {
        OR: [
          { username: { equals: cleanUsername, mode: 'insensitive' } },
          {
            AND: [
              { user: { role: 'CREATOR' } },
              { user: { email: { startsWith: `${cleanUsername}@`, mode: 'insensitive' } } },
            ],
          },
        ],
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
            avatarUrl: true,
          },
        },
        socialAccounts: {
          where: {
            connectionStatus: 'CONNECTED',
            NOT: { username: 'Not connected' },
          },
          orderBy: { updatedAt: 'desc' },
          select: {
            platform: true,
            username: true,
            audienceSize: true,
            engagementRate: true,
          },
        },
        rateCard: {
          select: {
            startingPrice: true,
            currency: true,
            deliverableRates: true,
          },
        },
      },
    });
  } catch (err) {
    console.warn('[public-profile] DB lookup failed:', err);
  }

  if (!creatorProfile && !isSarah) {
    return { profile: null, creatorUserId: null };
  }

  const displayName =
    creatorProfile?.displayName ||
    creatorProfile?.user?.name ||
    (isSarah
      ? 'Sarah Jenkins'
      : cleanUsername.replace(/[._-]/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()));
  const displayHandle = creatorProfile?.username || cleanUsername;

  if (isSarah && !creatorProfile) {
    return {
      creatorUserId: null,
      profile: {
        id: `creator_${cleanUsername}`,
        isDemo: true,
        displayName,
        username: displayHandle,
        tagline: 'Tech Reviewer & AI Hardware Specialist • 615K+ Community',
        bio: 'Creating cinematic, deep-dive reviews and benchmark tests for consumer electronics, smartphones, audio gear, and emerging AI hardware tools. Known for uncompromising benchmark authenticity, prompt milestone delivery, and over 550,000+ verified cross-platform community members with consistent top-tier engagement.',
        location: 'Mumbai, Maharashtra, India',
        languages: ['English', 'Hindi'],
        nicheTags: ['Consumer Tech', 'AI SaaS', 'Lifestyle'],
        verificationStatus: 'IDENTITY_VERIFIED',
        rating: {
          score: 4.9,
          reviewsCount: 48,
          onTimeSla: '100%',
          botShieldScore: 98.4,
        },
        stats: {
          totalReach: '615K+',
          totalAudience: 615000,
          completedCampaigns: 48,
          repeatBrandRate: '94%',
        },
        socials: [
          { platform: 'YOUTUBE', handle: `@${displayHandle}`, followers: '185K', audienceSize: 185000, engagementRate: '5.8%', avgViews: '42K' },
          { platform: 'INSTAGRAM', handle: `@${displayHandle}`, followers: '320K', audienceSize: 320000, engagementRate: '4.2%', avgViews: '28K' },
          { platform: 'X_TWITTER', handle: `@${displayHandle}`, followers: '45K', audienceSize: 45000, engagementRate: '6.1%', avgViews: '15K' },
          { platform: 'LINKEDIN', handle: `@${displayHandle}`, followers: '65K', audienceSize: 65000, engagementRate: '7.4%', avgViews: '18K' },
        ],
        packages: [],
      },
    };
  }

  // Deduplicate connected social accounts by platform (keeping newest updated record)
  const rawSocials = Array.isArray(creatorProfile?.socialAccounts) ? creatorProfile.socialAccounts : [];
  const seenPlatforms = new Set<string>();
  const dbSocials: any[] = [];
  for (const s of rawSocials) {
    const plat = String(s?.platform || '').toUpperCase();
    const uname = String(s?.username || '').trim();
    if (!plat || !uname || uname.toLowerCase() === 'not connected') continue;
    if (seenPlatforms.has(plat)) continue;
    seenPlatforms.add(plat);
    dbSocials.push(s);
  }

  const totalAudience = dbSocials.reduce((sum: number, s: any) => sum + (Number(s.audienceSize) || 0), 0);
  const languages = parseJsonArray(creatorProfile?.languages);
  const categories = parseJsonArray(creatorProfile?.categories);
  const nicheTags =
    categories.length > 0
      ? categories
      : creatorProfile?.category && creatorProfile.category !== 'All'
      ? [creatorProfile.category]
      : [];
  const locationParts = [creatorProfile?.city, creatorProfile?.country].filter(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );

  const publicProfile = {
    id: creatorProfile?.id || `creator_${cleanUsername}`,
    isDemo: false,
    displayName,
    username: displayHandle,
    avatarUrl: sanitizeAvatarUrl(creatorProfile?.user?.avatarUrl) || null,
    tagline:
      nicheTags.length > 0
        ? `${nicheTags.slice(0, 2).join(' & ')} • Verified TIA Creator`
        : `${displayName} • Verified TIA Creator`,
    bio: typeof creatorProfile?.bio === 'string' && creatorProfile.bio.trim() ? creatorProfile.bio.trim() : null,
    location: locationParts.length > 0 ? locationParts.join(', ') : null,
    languages,
    nicheTags,
    verificationStatus: creatorProfile?.verificationStatus || 'VERIFIED_CREATOR',
    rating: {
      score: null,
      reviewsCount: 0,
      onTimeSla: null,
      botShieldScore: dbSocials.length > 0 ? Number(creatorProfile?.botShieldAuthenticity ?? 98) : null,
    },
    stats: {
      totalReach: formatCount(totalAudience),
      totalAudience,
      completedCampaigns: 0,
      repeatBrandRate: null,
    },
    socials: dbSocials.map((s: any) => ({
      platform: s.platform,
      handle: s.username?.startsWith('@') ? s.username : `@${s.username || displayHandle}`,
      followers: formatCount(Number(s.audienceSize) || 0),
      audienceSize: Number(s.audienceSize) || 0,
      engagementRate: s.engagementRate ? `${Number(s.engagementRate).toFixed(1)}%` : null,
    })),
    rateCard: creatorProfile?.rateCard
      ? {
          startingPrice: creatorProfile.rateCard.startingPrice,
          currency: creatorProfile.rateCard.currency || 'INR',
          deliverableRates: creatorProfile.rateCard.deliverableRates || null,
        }
      : null,
    packages: [],
  };

  return {
    profile: publicProfile,
    creatorUserId: creatorProfile?.user?.id || null,
  };
}
