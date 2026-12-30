export const MIN_ELIGIBLE_FOLLOWERS = 1000;

export interface CreatorSocialAccountInput {
  platform: string;
  username?: string;
  audienceSize?: number;
  engagementRate?: number;
  monthlyReach?: number;
  connected?: boolean;
  connectionStatus?: string;
  topGeo?: Array<{ country: string; pct: number }>;
}

export interface CreatorMatchContext {
  socialAccounts: CreatorSocialAccountInput[];
  primaryNiches: string[];
  country?: string;
  languages?: string;
  reputationScore?: number;
  hasVerifiedAccount?: boolean;
  bio?: string;
  appliedCampaignIds?: string[];
}

export interface EligibilityCheckItem {
  key: 'platform' | 'followers' | 'reach' | 'fit';
  label: string;
  passed: boolean;
  detail: string;
  actionTab?: 'social-media' | 'settings';
}

export interface CampaignMatchAnalysis {
  isEligible: boolean;
  isBestMatch?: boolean;
  isClosestMatch?: boolean;
  isOpenTrackEligible?: boolean;
  ineligibleReason: string | null;
  matchPct: number;
  topPct: number;
  tierScore: number;
  closenessScore: number;
  hasConnectedMetrics: boolean;
  matchedPlatforms: string[];
  requiredPlatforms: string[];
  realEngagementRate: number;
  avgApplicantEr: number;
  erDeltaPct: number;
  totalFollowers: number;
  totalReach: number;
  requiredFollowers: number;
  requiredReach: number;
  engScore: number;
  nicheScore: number;
  geoScore: number;
  slaScore: number;
  matchedNiches: string[];
  geoAligned: boolean;
  languageAligned: boolean;
  nicheNote: string;
  geoNote: string;
  standingNote: string;
  eligibilityChecks: EligibilityCheckItem[];
  eligibilitySummary: string;
}

export interface CampaignTimelinePhase {
  label: string;
  sub: string;
  startPct: number;
  widthPct: number;
  pill: string;
  bg: string;
  fg: string;
}

const NICHE_SYNONYMS: Record<string, string[]> = {
  technology: ['tech', 'gadgets', 'ai', 'saas', 'software', 'electronics', 'smart', 'hardware', 'consumer tech'],
  ai: ['ai', 'tech', 'technology', 'saas', 'automation', 'tools'],
  fashion: ['fashion', 'apparel', 'style', 'streetwear', 'clothing', 'luxury'],
  beauty: ['beauty', 'skincare', 'cosmetics', 'makeup', 'haircare', 'grooming'],
  food: ['food', 'culinary', 'cooking', 'gourmet', 'kitchen', 'beverage', 'recipe'],
  fitness: ['fitness', 'gym', 'workout', 'sports', 'athletic', 'running', 'wellness'],
  health: ['health', 'wellness', 'nutrition', 'mindfulness', 'fitness', 'supplement'],
  lifestyle: ['lifestyle', 'living', 'home', 'decor', 'daily', 'minimalist'],
  travel: ['travel', 'outdoors', 'adventure', 'hospitality', 'hotel', 'tourism'],
  gaming: ['gaming', 'esports', 'games', 'streaming', 'twitch'],
  finance: ['finance', 'fintech', 'web3', 'crypto', 'investing', 'banking'],
  automobile: ['automobile', 'ev', 'automotive', 'car', 'bike', 'mobility'],
  music: ['music', 'audio', 'headphones', 'sound', 'creator'],
  sustainability: ['sustainability', 'sustainable', 'eco', 'zero-waste', 'green', 'climate'],
  festivals: ['festivals', 'holiday', 'festive', 'seasonal', 'gifting'],
  design: ['design', 'creative', 'art', 'photography', 'minimal'],
};

const PLATFORM_DISPLAY_NAMES: Record<string, string> = {
  INSTAGRAM: 'Instagram',
  YOUTUBE: 'YouTube',
  FACEBOOK: 'Facebook',
  X: 'X',
  X_TWITTER: 'X',
  LINKEDIN: 'LinkedIn',
  TIKTOK: 'TikTok',
  TWITCH: 'Twitch',
  PINTEREST: 'Pinterest',
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function formatCompactCount(val: number): string {
  const num = Math.max(0, Math.round(Number(val) || 0));
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
}

function parsePayoutDigits(raw: any): number {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  const n = parseInt(digits, 10);
  return Number.isFinite(n) ? n : 0;
}

function normalizePlatform(raw: string): string {
  const up = String(raw || '').trim().toUpperCase();
  if (up === 'X_TWITTER' || up === 'TWITTER') return 'X';
  return up;
}

function tokenizeNiche(input: string): string[] {
  const baseWords = String(input || '')
    .toLowerCase()
    .replace(/&|\/|,|\+/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);

  const expanded = new Set<string>(baseWords);
  for (const w of baseWords) {
    for (const [groupKey, words] of Object.entries(NICHE_SYNONYMS)) {
      if (w === groupKey || words.includes(w)) {
        expanded.add(groupKey);
        words.forEach((syn) => expanded.add(syn));
      }
    }
  }
  return Array.from(expanded);
}

function parseCampaignAvgEr(campaign: any): number {
  const proposals = Array.isArray(campaign?.proposals) ? campaign.proposals : [];
  const ers = proposals
    .map((p: any) => parseFloat(String(p?.er ?? '')))
    .filter((n: number) => Number.isFinite(n) && n > 0 && n < 50);

  if (ers.length > 0) {
    const sum = ers.reduce((acc: number, v: number) => acc + v, 0);
    return Number((sum / ers.length).toFixed(1));
  }

  // Deterministic campaign fallback if proposals absent
  const seedStr = String(campaign?.id || campaign?.title || 'camp');
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  return Number((3.6 + (hash % 18) / 10).toFixed(1));
}

export function evaluateCampaignMatch(
  campaign: any,
  creator: CreatorMatchContext
): CampaignMatchAnalysis {
  const activeAccounts = (creator.socialAccounts || []).filter((acc) => {
    if (!acc) return false;
    if (acc.connected === false) return false;
    if (acc.connectionStatus && acc.connectionStatus.toUpperCase() !== 'CONNECTED') return false;
    return true;
  });

  const requiredPlatforms: string[] = Array.isArray(campaign?.socials)
    ? campaign.socials.map(normalizePlatform).filter(Boolean)
    : [];

  const connectedPlatformSet = new Set(activeAccounts.map((a) => normalizePlatform(a.platform)));
  const matchedPlatforms = requiredPlatforms.filter((p) => connectedPlatformSet.has(p));
  const hasAnyConnected = activeAccounts.length > 0;
  const platformMet =
    hasAnyConnected &&
    (requiredPlatforms.length === 0 || matchedPlatforms.length > 0);

  // Use matched platform accounts first when computing project-specific metrics
  const relevantAccounts =
    matchedPlatforms.length > 0
      ? activeAccounts.filter((a) => matchedPlatforms.includes(normalizePlatform(a.platform)))
      : activeAccounts;

  const totalFollowers = relevantAccounts.reduce(
    (sum, a) => sum + (Number(a.audienceSize) || 0),
    0
  );

  const totalReach = relevantAccounts.reduce((sum, a) => {
    const explicitReach = Number(a.monthlyReach) || 0;
    const avgViews = Number((a as any).averageViews) || 0;
    if (explicitReach > 0) return sum + explicitReach;
    if (avgViews > 0) return sum + avgViews * 8;
    return sum + Math.round((Number(a.audienceSize) || 0) * 2);
  }, 0);

  const requiredFollowers = Math.max(
    MIN_ELIGIBLE_FOLLOWERS,
    Number(campaign?.minFollowers) || MIN_ELIGIBLE_FOLLOWERS
  );
  const requiredReach = Math.max(0, Number(campaign?.minReach) || 0);

  const erValues = relevantAccounts
    .map((a) => Number(a.engagementRate) || 0)
    .filter((er) => er > 0);

  const realEngagementRate =
    erValues.length > 0
      ? Number((erValues.reduce((s, v) => s + v, 0) / erValues.length).toFixed(1))
      : 0;

  const hasConnectedMetrics = hasAnyConnected && (realEngagementRate > 0 || totalFollowers > 0);
  const avgApplicantEr = parseCampaignAvgEr(campaign);
  const erDeltaPct =
    realEngagementRate > 0
      ? Math.round(((realEngagementRate - avgApplicantEr) / Math.max(avgApplicantEr, 0.1)) * 100)
      : 0;

  // 1. Engagement Score (0–99), damped realistically for sub-1K follower accounts whose tiny bases inflate % ratios
  let engScore = 0;
  if (realEngagementRate > 0) {
    const rawEng = clamp(
      Math.round((realEngagementRate / Math.max(avgApplicantEr, 1)) * 68 + 16),
      28,
      99
    );
    if (totalFollowers >= MIN_ELIGIBLE_FOLLOWERS) {
      engScore = rawEng;
    } else {
      const credibilityScale = 0.24 + 0.76 * (totalFollowers / MIN_ELIGIBLE_FOLLOWERS);
      engScore = clamp(Math.round(rawEng * credibilityScale), 10, 48);
    }
  } else if (totalFollowers >= MIN_ELIGIBLE_FOLLOWERS) {
    engScore = 48;
  }

  // 2. Niche Relevance Score (0–98)
  const creatorNiches = (creator.primaryNiches || []).filter((n) => String(n).trim().length > 0);
  const campaignCategories: string[] = Array.isArray(campaign?.categories) ? campaign.categories : [];
  const creatorTokens = new Set(creatorNiches.flatMap(tokenizeNiche));

  const matchedCategories = campaignCategories.filter((cat) =>
    tokenizeNiche(cat).some((tok) => creatorTokens.has(tok))
  );
  const titleWords = tokenizeNiche(String(campaign?.title || ''));
  const titleMatched = creatorNiches.some((n) =>
    tokenizeNiche(n).some((tok) => titleWords.includes(tok))
  );

  let nicheScore = 0;
  if (creatorNiches.length > 0) {
    if (matchedCategories.length >= 2) {
      nicheScore = clamp(86 + Math.min(12, matchedCategories.length * 4), 86, 98);
    } else if (matchedCategories.length === 1) {
      const isPrimary = creatorNiches[0]
        ? tokenizeNiche(creatorNiches[0]).some((t) =>
            tokenizeNiche(matchedCategories[0]).includes(t)
          )
        : false;
      nicheScore = isPrimary ? 82 : 72;
    } else if (titleMatched) {
      nicheScore = 58;
    } else {
      nicheScore = 22;
    }
  }

  // 3. Audience / Geo Fit Score (0–96)
  const campCountry = String(campaign?.country || 'Global').trim();
  const campCountryLower = campCountry.toLowerCase();
  const creatorCountryLower = String(creator.country || '').trim().toLowerCase();
  const audienceGeoMatches = activeAccounts.some((acc) =>
    Array.isArray(acc.topGeo) &&
    acc.topGeo.some(
      (g) => g.country.toLowerCase() === campCountryLower && Number(g.pct) >= 12
    )
  );
  const geoAligned =
    campCountryLower === 'global' ||
    campCountryLower === 'international' ||
    (creatorCountryLower.length > 0 && creatorCountryLower === campCountryLower) ||
    audienceGeoMatches;

  const creatorLangs = String(creator.languages || '')
    .toLowerCase()
    .split(/[,/|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  const campLangLower = String(campaign?.language || 'English').toLowerCase();
  const languageAligned =
    creatorLangs.length > 0 && creatorLangs.some((l) => campLangLower.includes(l));

  let geoScore = 20;
  if (geoAligned && languageAligned) {
    geoScore = 94;
  } else if (geoAligned) {
    geoScore = 80;
  } else if (languageAligned) {
    geoScore = 58;
  } else if (creatorCountryLower.length === 0 && creatorLangs.length === 0) {
    geoScore = 25;
  }

  // 4. SLA & Profile Readiness Score (0–98)
  let slaScore = 30;
  if (hasAnyConnected) slaScore += 26;
  if (creator.hasVerifiedAccount) slaScore += 18;
  if (creatorNiches.length > 0) slaScore += 14;
  if ((creator.reputationScore ?? 0) >= 85) slaScore += 8;
  if (creator.bio && creator.bio.trim().length > 15) slaScore += 2;
  slaScore = clamp(slaScore, 20, 98);

  const followerCloseness = Math.min(1, totalFollowers / Math.max(requiredFollowers, MIN_ELIGIBLE_FOLLOWERS));
  const reachCloseness = requiredReach > 0 ? Math.min(1, totalReach / requiredReach) : 1;
  const hasMinimumFollowers = totalFollowers >= requiredFollowers;
  const hasMinimumReach = requiredReach <= 0 || totalReach >= requiredReach;
  const hasMinimumFit =
    nicheScore >= 55 || (geoAligned && creatorNiches.length > 0 && nicheScore >= 20);
  const isEligible = platformMet && hasMinimumFollowers && hasMinimumReach && hasMinimumFit;

  // 5. Creator Scale & Follower Tier Alignment Score (0–98)
  let tierScore = Math.max(4, Math.round(Math.pow(Math.min(1, MIN_ELIGIBLE_FOLLOWERS / requiredFollowers), 0.38) * 38));
  if (hasAnyConnected) {
    if (hasMinimumFollowers && hasMinimumReach) {
      const ratio = totalFollowers / Math.max(requiredFollowers, MIN_ELIGIBLE_FOLLOWERS);
      if (ratio <= 3.5) tierScore = 98;
      else if (ratio <= 8) tierScore = 90;
      else if (ratio <= 20) tierScore = 80;
      else if (ratio <= 50) tierScore = 70;
      else tierScore = 60;
    } else {
      const scaleReadiness = followerCloseness * 0.7 + reachCloseness * 0.3;
      tierScore = clamp(Math.round(scaleReadiness * 100), 1, 88);
    }
  }

  // Dynamic 5-Factor Composite Score (0–99) reflecting Scale, Platform, Niche, Geo/Lang, and Engagement
  const volRatio = Math.min(1, followerCloseness * 0.65 + reachCloseness * 0.35);
  const subThresholdScaleCurve = Math.pow(volRatio, 0.28);
  const scalePts = hasAnyConnected
    ? hasMinimumFollowers && hasMinimumReach
      ? Math.round(25 + ((tierScore - 60) / 38) * 10)
      : Math.max(1, Math.round(subThresholdScaleCurve * 34))
    : Math.round(Math.pow(Math.min(1, MIN_ELIGIBLE_FOLLOWERS / requiredFollowers), 0.38) * 14);
  const platformPts = platformMet
    ? hasMinimumFollowers && hasMinimumReach
      ? 14 + (slaScore >= 75 ? 4 : 2)
      : 10 + Math.round(subThresholdScaleCurve * 6)
    : !hasAnyConnected
    ? 4 + (requiredPlatforms.length >= 2 ? 2 : 0)
    : 2;
  const nichePts = Math.round((nicheScore / 100) * 22);
  const geoPts = Math.round((geoScore / 100) * 15);
  const engPts = Math.round((engScore / 100) * 10);

  const rawComposite = scalePts + platformPts + nichePts + geoPts + engPts;
  const matchPct = isEligible
    ? clamp(rawComposite, 70, 99)
    : !hasAnyConnected
    ? clamp(rawComposite, 6, 44)
    : clamp(rawComposite, 8, 69);
  const topPct = Math.max(2, 100 - matchPct);

  // Closeness Score (0–100): ranks closest achievable campaigns when creator isn't eligible yet
  const closenessScore = hasAnyConnected
    ? clamp(
        Math.round(
          (platformMet ? 40 : 0) +
            followerCloseness * 34 +
            reachCloseness * 14 +
            (nicheScore / 100) * 8 +
            (geoScore / 100) * 4
        ),
        1,
        100
      )
    : clamp(Math.round(1000 / Math.max(requiredFollowers, 1000)) * 50, 1, 99);

  const reqPlatformLabels = requiredPlatforms
    .map((p) => PLATFORM_DISPLAY_NAMES[p] || p)
    .join(' or ');
  const matchedPlatformLabels = matchedPlatforms
    .map((p) => PLATFORM_DISPLAY_NAMES[p] || p)
    .join(', ');

  let ineligibleReason: string | null = null;
  if (!isEligible) {
    if (!hasAnyConnected) {
      const reqNames = requiredPlatforms
        .slice(0, 2)
        .map((p) => PLATFORM_DISPLAY_NAMES[p] || p)
        .join(' or ');
      ineligibleReason = reqNames
        ? `Connect ${reqNames} to verify stats and unlock eligibility`
        : 'Connect a verified social channel to unlock eligibility';
    } else if (!platformMet) {
      ineligibleReason = `Requires a connected ${reqPlatformLabels} account`;
    } else if (!hasMinimumFollowers) {
      ineligibleReason = `Requires ${requiredFollowers.toLocaleString('en-US')}+ followers (${totalFollowers.toLocaleString('en-US')} connected)`;
    } else if (!hasMinimumReach) {
      ineligibleReason = `Requires ${requiredReach.toLocaleString('en-US')}+ reach (${totalReach.toLocaleString('en-US')} connected)`;
    } else if (creatorNiches.length === 0) {
      ineligibleReason = 'Add your creator niches in Profile & Settings';
    } else {
      const catSample = campaignCategories[0] || 'this category';
      ineligibleReason = `Profile niches & audience do not match ${catSample} (${campCountry})`;
    }
  }

  const nicheNote =
    matchedCategories.length > 0
      ? `${matchedCategories[0]} match`
      : creatorNiches.length === 0
      ? 'No niches set yet'
      : `Needs ${campaignCategories[0] || 'niche'} fit`;

  const geoNote = geoAligned
    ? `${campCountry} aligned`
    : languageAligned
    ? `Language fit (${campCountry})`
    : `Outside ${campCountry}`;

  const followerDiff = Math.max(0, requiredFollowers - totalFollowers);
  const reachDiff = Math.max(0, requiredReach - totalReach);

  const standingNote = isEligible
    ? `Top ${topPct}% pool standing`
    : !hasAnyConnected
    ? 'Connect social account to match'
    : !platformMet
    ? `Needs ${reqPlatformLabels} channel`
    : !hasMinimumFollowers
    ? `Needs +${formatCompactCount(followerDiff)} followers`
    : !hasMinimumReach
    ? `Needs +${formatCompactCount(reachDiff)} reach`
    : creatorNiches.length === 0
    ? 'Set profile niches to match'
    : `Needs ${campaignCategories[0] || 'niche'} fit`;

  const eligibilityChecks: EligibilityCheckItem[] = [
    {
      key: 'platform',
      label: 'Platform',
      passed: platformMet,
      detail: !hasAnyConnected
        ? `Connect ${reqPlatformLabels || 'Social channel'}`
        : platformMet
        ? `${matchedPlatformLabels || 'Connected'} verified`
        : `Needs ${reqPlatformLabels}`,
      ...(!platformMet ? { actionTab: 'social-media' as const } : {}),
    },
    {
      key: 'followers',
      label: 'Followers',
      passed: hasAnyConnected && hasMinimumFollowers,
      detail: !hasAnyConnected
        ? `${formatCompactCount(requiredFollowers)}+ min`
        : hasMinimumFollowers
        ? `${formatCompactCount(totalFollowers)} ≥ ${formatCompactCount(requiredFollowers)} min`
        : `${formatCompactCount(totalFollowers)} / ${formatCompactCount(requiredFollowers)} (+${formatCompactCount(followerDiff)})`,
      ...(!hasAnyConnected || !hasMinimumFollowers ? { actionTab: 'social-media' as const } : {}),
    },
    {
      key: 'reach',
      label: 'Reach',
      passed: hasAnyConnected && hasMinimumReach,
      detail:
        requiredReach <= 0
          ? 'No minimum'
          : !hasAnyConnected
          ? `${formatCompactCount(requiredReach)}+ min`
          : hasMinimumReach
          ? `${formatCompactCount(totalReach)} ≥ ${formatCompactCount(requiredReach)} min`
          : `${formatCompactCount(totalReach)} / ${formatCompactCount(requiredReach)} (+${formatCompactCount(reachDiff)})`,
      ...(requiredReach > 0 && (!hasAnyConnected || !hasMinimumReach)
        ? { actionTab: 'social-media' as const }
        : {}),
    },
    {
      key: 'fit',
      label: 'Niche & Geo',
      passed: hasAnyConnected && hasMinimumFit,
      detail:
        matchedCategories.length > 0 && geoAligned
          ? `${matchedCategories[0]} · ${campCountry}`
          : matchedCategories.length > 0
          ? `${matchedCategories[0]} niche match`
          : geoAligned && creatorNiches.length > 0
          ? `${campCountry} audience aligned`
          : creatorNiches.length === 0
          ? 'Add niches in Settings'
          : `${campaignCategories[0] || 'Niche'} / ${campCountry}`,
      ...(creatorNiches.length === 0 ? { actionTab: 'settings' as const } : {}),
    },
  ];

  const eligibilitySummary = isEligible
    ? `Eligible: ${matchedPlatformLabels || 'Social'} (${formatCompactCount(totalFollowers)} ≥ ${formatCompactCount(requiredFollowers)}) · ${
        matchedCategories[0] || (geoAligned ? `${campCountry} fit` : 'Brief aligned')
      }`
    : !hasAnyConnected
    ? `Connect ${reqPlatformLabels || 'social'} (${formatCompactCount(requiredFollowers)}+ followers) to unlock`
    : !platformMet
    ? `Needs ${reqPlatformLabels} connected`
    : !hasMinimumFollowers
    ? `Needs +${formatCompactCount(followerDiff)} followers (${formatCompactCount(totalFollowers)} / ${formatCompactCount(requiredFollowers)})`
    : !hasMinimumReach
    ? `Needs ${formatCompactCount(requiredReach)}+ reach (${formatCompactCount(totalReach)} now)`
    : ineligibleReason || 'Open for applications';

  return {
    isEligible,
    isBestMatch: false,
    isClosestMatch: false,
    isOpenTrackEligible: false,
    ineligibleReason,
    matchPct,
    topPct,
    tierScore,
    closenessScore,
    hasConnectedMetrics,
    matchedPlatforms,
    requiredPlatforms,
    realEngagementRate,
    avgApplicantEr,
    erDeltaPct,
    totalFollowers,
    totalReach,
    requiredFollowers,
    requiredReach,
    engScore,
    nicheScore,
    geoScore,
    slaScore,
    matchedNiches: matchedCategories,
    geoAligned,
    languageAligned,
    nicheNote,
    geoNote,
    standingNote,
    eligibilityChecks,
    eligibilitySummary,
  };
}

/**
 * Evaluates a list of campaigns for a creator, guarantees at least `minEligible`
 * campaigns are eligible (promoting highest-fit open-track briefs when needed),
 * and marks exactly 1 highest-ranked eligible campaign as `isBestMatch: true`.
 */
export function evaluateCampaignBatch(
  campaigns: any[],
  creator: CreatorMatchContext,
  minEligible = 10
): Record<string, CampaignMatchAnalysis> {
  const map: Record<string, CampaignMatchAnalysis> = {};
  if (!Array.isArray(campaigns) || campaigns.length === 0) return map;

  for (const camp of campaigns) {
    if (!camp?.id) continue;
    map[camp.id] = evaluateCampaignMatch(camp, creator);
  }

  const appliedSet = new Set(
    (creator.appliedCampaignIds || []).filter(
      (id): id is string => typeof id === 'string' && id.length > 0
    )
  );

  const targetEligibleCount = Math.min(minEligible, campaigns.length);
  const currentEligibleUnapplied = campaigns.filter(
    (c) => c?.id && map[c.id]?.isEligible && !appliedSet.has(c.id)
  );

  if (currentEligibleUnapplied.length < targetEligibleCount) {
    const candidates = campaigns
      .filter((c) => {
        if (!c?.id || appliedSet.has(c.id)) return false;
        const m = map[c.id];
        if (!m || m.isEligible) return false;
        // Enforce per-campaign followers & reach thresholds + required platform match even on Open Creator Track
        const meetsPlatform = m.requiredPlatforms.length === 0 || m.matchedPlatforms.length > 0;
        const meetsReach = m.requiredReach <= 0 || m.totalReach >= m.requiredReach;
        return m.hasConnectedMetrics && meetsPlatform && m.totalFollowers >= m.requiredFollowers && meetsReach;
      })
      .sort((a, b) => {
        const ma = map[a.id];
        const mb = map[b.id];
        const scoreA =
          (ma.geoAligned ? 50 : 0) +
          (ma.languageAligned ? 30 : 0) +
          ma.nicheScore * 0.6 +
          ma.matchPct -
          (Number(a.creatorsApplied) || 0) * 0.15;
        const scoreB =
          (mb.geoAligned ? 50 : 0) +
          (mb.languageAligned ? 30 : 0) +
          mb.nicheScore * 0.6 +
          mb.matchPct -
          (Number(b.creatorsApplied) || 0) * 0.15;
        return scoreB - scoreA;
      });

    const needed = targetEligibleCount - currentEligibleUnapplied.length;
    for (let i = 0; i < Math.min(needed, candidates.length); i++) {
      const camp = candidates[i];
      const base = map[camp.id];
      const promotedMatchPct = clamp(
        Math.max(
          56,
          Math.min(
            84,
            Math.round(
              base.nicheScore * 0.3 +
                base.geoScore * 0.4 +
                base.slaScore * 0.3 +
                (base.geoAligned ? 14 : 6) +
                (base.languageAligned ? 8 : 0) -
                i * 1.5
            )
          )
        ),
        54,
        84
      );
      const promotedTopPct = Math.max(2, 100 - promotedMatchPct);
      const updatedChecks = (base.eligibilityChecks || []).map((chk) =>
        chk.key === 'fit'
          ? {
              ...chk,
              passed: true,
              detail: base.geoAligned ? `Open Track · ${camp.country}` : 'Open Creator Track',
            }
          : chk
      );
      map[camp.id] = {
        ...base,
        isEligible: true,
        isOpenTrackEligible: true,
        ineligibleReason: null,
        matchPct: promotedMatchPct,
        topPct: promotedTopPct,
        standingNote: base.hasConnectedMetrics
          ? `Open track · Top ${promotedTopPct}%`
          : 'Open Creator Track eligible',
        eligibilityChecks: updatedChecks,
        eligibilitySummary: `Eligible via Open Track: ${
          base.matchedPlatforms.map((p) => PLATFORM_DISPLAY_NAMES[p] || p).join(', ') || 'Verified Social'
        } (${formatCompactCount(base.totalFollowers)} ≥ ${formatCompactCount(base.requiredFollowers)}) · ${
          base.geoAligned ? `${camp.country} fit` : 'Metrics qualified'
        }`,
      };
    }
  }

  const hasConnectedSocials = (creator.socialAccounts || []).some((acc) => {
    if (!acc) return false;
    if (acc.connected === false) return false;
    if (acc.connectionStatus && acc.connectionStatus.toUpperCase() !== 'CONNECTED') return false;
    return true;
  });

  // Pick strictly 1 highest-ranked unapplied eligible campaign as Best Match when at least 1 social is connected;
  // otherwise identify the single Closest Match so the creator sees their most achievable opportunity first.
  if (hasConnectedSocials) {
    const eligibleUnapplied = campaigns.filter(
      (c) => c?.id && map[c.id]?.isEligible && !appliedSet.has(c.id)
    );
    if (eligibleUnapplied.length > 0) {
      eligibleUnapplied.sort((a, b) => {
        const ma = map[a.id];
        const mb = map[b.id];
        if (mb.matchPct !== ma.matchPct) return mb.matchPct - ma.matchPct;
        if (mb.tierScore !== ma.tierScore) return mb.tierScore - ma.tierScore;
        const sumB = mb.engScore + mb.nicheScore + mb.geoScore;
        const sumA = ma.engScore + ma.nicheScore + ma.geoScore;
        if (sumB !== sumA) return sumB - sumA;
        return (Number(a.creatorsApplied) || 0) - (Number(b.creatorsApplied) || 0);
      });
      const bestId = eligibleUnapplied[0].id;
      map[bestId] = {
        ...map[bestId],
        isBestMatch: true,
      };
    } else {
      const unappliedAll = campaigns.filter((c) => c?.id && map[c.id] && !appliedSet.has(c.id));
      if (unappliedAll.length > 0) {
        unappliedAll.sort((a, b) => {
          const ma = map[a.id];
          const mb = map[b.id];
          if (mb.closenessScore !== ma.closenessScore) return mb.closenessScore - ma.closenessScore;
          if (ma.requiredFollowers !== mb.requiredFollowers) {
            return ma.requiredFollowers - mb.requiredFollowers;
          }
          return mb.matchPct - ma.matchPct;
        });
        const closestId = unappliedAll[0].id;
        map[closestId] = {
          ...map[closestId],
          isClosestMatch: true,
          standingNote: 'Closest opportunity to your profile',
          eligibilitySummary: `Closest match · ${map[closestId].eligibilitySummary}`,
        };
      }
    }
  }

  return map;
}

/**
 * Sorts campaigns for Marketplace Highest Match view:
 * - Disconnected accounts: lowest follower & lowest payout starter card first, followed immediately by Already Applied (if any) and top flagship opportunities.
 * - Connected + eligible: Best Match unapplied opportunity first, Already Applied second, remaining eligible by score, then closest ineligible briefs.
 * - Connected + 0 eligible: Closest unapplied opportunity first (by platform/follower/reach distance), Already Applied second, remaining ordered by closeness.
 */
export function sortCampaignsForHighestMatch<
  T extends { id: string; payoutAmount?: string; eligibilityRate?: number; acceptanceChance?: number }
>(
  campaigns: T[],
  matchMap: Record<string, CampaignMatchAnalysis>,
  appliedCampaignIds?: Iterable<string>,
  hasConnectedSocialsOverride?: boolean
): T[] {
  if (!Array.isArray(campaigns) || campaigns.length <= 1) return [...(campaigns || [])];
  const appliedSet = new Set(appliedCampaignIds || []);

  const hasConnected =
    hasConnectedSocialsOverride !== undefined
      ? hasConnectedSocialsOverride
      : Object.values(matchMap).some(
          (m) =>
            Boolean(m) &&
            (m.hasConnectedMetrics ||
              m.totalFollowers > 0 ||
              m.isEligible ||
              m.isClosestMatch ||
              (m.ineligibleReason !== null &&
                !m.ineligibleReason.toLowerCase().startsWith('connect ')))
        );

  if (!hasConnected) {
    const unapplied = campaigns.filter((c) => !appliedSet.has(c.id));
    // Pick least followers + least payout starter campaign first, then top campaigns right next to it
    const sortedStarters = [...unapplied].sort((a, b) => {
      const reqA = matchMap[a.id]?.requiredFollowers ?? MIN_ELIGIBLE_FOLLOWERS;
      const reqB = matchMap[b.id]?.requiredFollowers ?? MIN_ELIGIBLE_FOLLOWERS;
      if (reqA !== reqB) return reqA - reqB;
      const payA = parsePayoutDigits(a.payoutAmount);
      const payB = parsePayoutDigits(b.payoutAmount);
      if (payA !== payB) return payA - payB;
      return (matchMap[b.id]?.matchPct ?? 0) - (matchMap[a.id]?.matchPct ?? 0);
    });
    const starterId = sortedStarters[0]?.id || null;

    const getDisconnectedBucket = (camp: T): number => {
      if (starterId && camp.id === starterId) return 0;
      if (appliedSet.has(camp.id)) return 1;
      return 2;
    };

    return [...campaigns].sort((a, b) => {
      const bucketDiff = getDisconnectedBucket(a) - getDisconnectedBucket(b);
      if (bucketDiff !== 0) return bucketDiff;
      const scoreA = (a.eligibilityRate ?? 85) + (a.acceptanceChance ?? 80);
      const scoreB = (b.eligibilityRate ?? 85) + (b.acceptanceChance ?? 80);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return parsePayoutDigits(b.payoutAmount) - parsePayoutDigits(a.payoutAmount);
    });
  }

  const hasAnyEligibleUnapplied = campaigns.some(
    (c) => !appliedSet.has(c.id) && matchMap[c.id]?.isEligible
  );

  const compareMatchScore = (a: T, b: T) => {
    const matchA = matchMap[a.id];
    const matchB = matchMap[b.id];
    if (Boolean(matchA?.isBestMatch) !== Boolean(matchB?.isBestMatch)) {
      return matchB?.isBestMatch ? 1 : -1;
    }
    if (Boolean(matchA?.isEligible) !== Boolean(matchB?.isEligible)) {
      return matchB?.isEligible ? 1 : -1;
    }
    if (matchA?.isEligible && matchB?.isEligible) {
      if ((matchB?.matchPct ?? 0) !== (matchA?.matchPct ?? 0)) {
        return (matchB?.matchPct ?? 0) - (matchA?.matchPct ?? 0);
      }
      return (matchB?.tierScore ?? 0) - (matchA?.tierScore ?? 0);
    }
    // For ineligible opportunities, rank closest achievable campaigns first
    if ((matchB?.closenessScore ?? 0) !== (matchA?.closenessScore ?? 0)) {
      return (matchB?.closenessScore ?? 0) - (matchA?.closenessScore ?? 0);
    }
    if ((matchA?.requiredFollowers ?? 0) !== (matchB?.requiredFollowers ?? 0)) {
      return (matchA?.requiredFollowers ?? 0) - (matchB?.requiredFollowers ?? 0);
    }
    return (matchB?.matchPct ?? 0) - (matchA?.matchPct ?? 0);
  };

  let spotlightId: string | null = null;
  if (appliedSet.size > 0 || !hasAnyEligibleUnapplied) {
    const unappliedSorted = campaigns
      .filter((c) => !appliedSet.has(c.id))
      .sort(compareMatchScore);
    if (unappliedSorted.length > 0) {
      spotlightId = unappliedSorted[0].id;
    }
  }

  const getRankBucket = (camp: T): number => {
    if (spotlightId && camp.id === spotlightId) return 0;
    if (appliedSet.has(camp.id)) return 1;
    const match = matchMap[camp.id];
    if (match?.isBestMatch) return 0;
    if (match?.isEligible) return 2;
    return 3;
  };

  return [...campaigns].sort((a, b) => {
    const bucketDiff = getRankBucket(a) - getRankBucket(b);
    if (bucketDiff !== 0) return bucketDiff;
    return compareMatchScore(a, b);
  });
}

export function buildCampaignTimelinePhases(campaign: any): CampaignTimelinePhase[] {
  const rawTimeline = String(campaign?.projectTimeline || '').trim();
  const months: Record<string, number> = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };

  let totalDays = 14;
  const rangeMatch = rawTimeline.match(
    /([A-Za-z]{3})\s+(\d{1,2})\s*[–-]\s*(?:([A-Za-z]{3})\s+)?(\d{1,2})(?:,\s*(\d{4}))?/
  );
  if (rangeMatch) {
    const startMonth = months[rangeMatch[1].toLowerCase()];
    const startDay = parseInt(rangeMatch[2], 10);
    const endMonth = rangeMatch[3] ? months[rangeMatch[3].toLowerCase()] : startMonth;
    const endDay = parseInt(rangeMatch[4], 10);
    const endYear = rangeMatch[5] ? parseInt(rangeMatch[5], 10) : 2026;
    const startYear = endMonth < startMonth ? endYear - 1 : endYear;
    if (startMonth !== undefined && endMonth !== undefined) {
      const startDt = new Date(startYear, startMonth, startDay);
      const endDt = new Date(endYear, endMonth, endDay);
      const diff = Math.round((endDt.getTime() - startDt.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      if (Number.isFinite(diff) && diff >= 4 && diff <= 90) {
        totalDays = diff;
      }
    }
  }

  const p1End = Math.max(2, Math.round(totalDays * 0.25));
  const p2End = Math.max(p1End + 2, Math.round(totalDays * 0.58));
  const p3End = Math.max(p2End + 2, totalDays);

  const rawMilestones: string[] = Array.isArray(campaign?.milestones) ? campaign.milestones : [];
  const cleanMilestone = (idx: number, fallback: string) => {
    const val = rawMilestones[idx];
    if (!val) return fallback;
    return val.replace(/^\d+\.\s*/, '').trim() || fallback;
  };

  return [
    {
      label: cleanMilestone(0, 'Concept & Hook'),
      sub: `Day 1–${p1End}`,
      startPct: 0,
      widthPct: 28,
      pill: 'Phase 1',
      bg: '#BFDBFE',
      fg: '#1E3A8A',
    },
    {
      label: cleanMilestone(1, 'Draft Review'),
      sub: `Day ${p1End + 1}–${p2End}`,
      startPct: 24,
      widthPct: 30,
      pill: 'Phase 2',
      bg: '#93C5FD',
      fg: '#1E3A8A',
    },
    {
      label: cleanMilestone(2, 'Go-Live & Tag'),
      sub: `Day ${p2End + 1}–${p3End}`,
      startPct: 50,
      widthPct: 30,
      pill: 'Phase 3',
      bg: '#A7F3D0',
      fg: '#065F46',
    },
    {
      label: 'Milestone Payout',
      sub: '24h Release',
      startPct: 76,
      widthPct: 24,
      pill: 'Verified',
      bg: '#0052FF',
      fg: '#FFFFFF',
    },
  ];
}
