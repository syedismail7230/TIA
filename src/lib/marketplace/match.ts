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
}

export interface CampaignMatchAnalysis {
  isEligible: boolean;
  ineligibleReason: string | null;
  matchPct: number;
  topPct: number;
  hasConnectedMetrics: boolean;
  matchedPlatforms: string[];
  requiredPlatforms: string[];
  realEngagementRate: number;
  avgApplicantEr: number;
  erDeltaPct: number;
  totalFollowers: number;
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

  // 1. Engagement Score (0–99)
  let engScore = 0;
  if (realEngagementRate > 0) {
    engScore = clamp(
      Math.round((realEngagementRate / Math.max(avgApplicantEr, 1)) * 68 + 16),
      28,
      99
    );
  } else if (totalFollowers >= 1000) {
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

  // Weighted Match Score
  const rawMatch = Math.round(
    engScore * 0.35 + nicheScore * 0.3 + geoScore * 0.2 + slaScore * 0.15
  );
  const matchPct = clamp(hasAnyConnected ? rawMatch : Math.min(44, rawMatch), 0, 99);
  const topPct = Math.max(2, 100 - matchPct);

  // Eligibility Gate: Must have required connected social + minimum niche/geo fit
  const hasMinimumFit =
    nicheScore >= 55 || (geoAligned && creatorNiches.length > 0 && nicheScore >= 20);
  const isEligible = platformMet && hasMinimumFit;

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
      const reqNames = requiredPlatforms
        .map((p) => PLATFORM_DISPLAY_NAMES[p] || p)
        .join(' or ');
      ineligibleReason = `Requires a connected ${reqNames} account`;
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

  const standingNote = isEligible
    ? `Top ${topPct}% pool standing`
    : 'Not eligible for this brief';

  return {
    isEligible,
    ineligibleReason,
    matchPct,
    topPct,
    hasConnectedMetrics,
    matchedPlatforms,
    requiredPlatforms,
    realEngagementRate,
    avgApplicantEr,
    erDeltaPct,
    totalFollowers,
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
  };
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
      label: 'Escrow Payout',
      sub: '24h Release',
      startPct: 76,
      widthPct: 24,
      pill: 'Verified',
      bg: '#0052FF',
      fg: '#FFFFFF',
    },
  ];
}
