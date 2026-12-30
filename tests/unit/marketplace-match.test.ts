import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCampaignBatch,
  evaluateCampaignMatch,
  buildCampaignTimelinePhases,
  sortCampaignsForHighestMatch,
  type CreatorMatchContext,
} from '../../src/lib/marketplace/match';
import { INITIAL_CAMPAIGNS } from '../../src/data/campaigns-data';
import { INDIA_EXPANSION_CAMPAIGNS } from '../../src/data/campaigns-india-expansion';

const sampleCampaign = {
  id: 'camp-test-1',
  title: 'Festive Season Artisan Gourmet Hampers Unboxing',
  categories: ['Festivals', 'Food', 'Lifestyle'],
  country: 'Italy',
  language: 'Italian / English',
  socials: ['INSTAGRAM', 'YOUTUBE'],
  projectTimeline: 'Dec 26 – Jan 11, 2027',
  milestones: [
    '1. Concept & Hook Approval',
    '2. Rough Edit & Revisions',
    '3. Live Reel & Story Frame Tagging',
  ],
  proposals: [
    { er: '4.0' },
    { er: '4.4' },
  ],
};

test('evaluateCampaignMatch marks profile Not Eligible when no social channels are connected', () => {
  const creator: CreatorMatchContext = {
    socialAccounts: [],
    primaryNiches: ['Lifestyle', 'Food'],
    country: 'Italy',
    languages: 'English',
    hasVerifiedAccount: false,
  };

  const result = evaluateCampaignMatch(sampleCampaign, creator);
  assert.equal(result.isEligible, false);
  assert.equal(result.hasConnectedMetrics, false);
  assert.equal(result.realEngagementRate, 0);
  assert.equal(result.engScore, 0);
  assert.ok(result.ineligibleReason?.toLowerCase().includes('connect'));
});

test('evaluateCampaignMatch marks profile Not Eligible when required platform or niche+geo fail', () => {
  const wrongPlatformCreator: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'X',
        username: 'creator_x',
        audienceSize: 40000,
        engagementRate: 5.5,
        connected: true,
      },
    ],
    primaryNiches: ['Food', 'Lifestyle'],
    country: 'Italy',
    languages: 'English',
  };

  const wrongPlatform = evaluateCampaignMatch(sampleCampaign, wrongPlatformCreator);
  assert.equal(wrongPlatform.isEligible, false);
  assert.match(wrongPlatform.ineligibleReason || '', /instagram|youtube/i);

  const wrongFitCreator: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'gaming_only',
        audienceSize: 25000,
        engagementRate: 5.0,
        connected: true,
      },
    ],
    primaryNiches: ['Gaming'],
    country: 'Japan',
    languages: 'Japanese',
  };

  const wrongFit = evaluateCampaignMatch(sampleCampaign, wrongFitCreator);
  assert.equal(wrongFit.isEligible, false);
  assert.equal(wrongFit.geoAligned, false);
});

test('evaluateCampaignMatch computes real per-project analytics for eligible creator', () => {
  const creator: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'sydart',
        audienceSize: 120000,
        engagementRate: 8.4,
        connected: true,
      },
    ],
    primaryNiches: ['Food', 'Lifestyle'],
    country: 'Italy',
    languages: 'English, Italian',
    hasVerifiedAccount: true,
    reputationScore: 95,
  };

  const result = evaluateCampaignMatch(sampleCampaign, creator);
  assert.equal(result.isEligible, true);
  assert.equal(result.ineligibleReason, null);
  assert.equal(result.realEngagementRate, 8.4);
  assert.equal(result.avgApplicantEr, 4.2);
  assert.equal(result.erDeltaPct, 100);
  assert.ok(result.nicheScore >= 86);
  assert.equal(result.geoAligned, true);
  assert.ok(result.matchPct >= 85);
});

test('buildCampaignTimelinePhases adapts phase durations and labels to campaign data', () => {
  const phases = buildCampaignTimelinePhases(sampleCampaign);
  assert.equal(phases.length, 4);
  assert.equal(phases[0].label, 'Concept & Hook Approval');
  assert.equal(phases[1].label, 'Rough Edit & Revisions');
  assert.equal(phases[2].label, 'Live Reel & Story Frame Tagging');
  assert.equal(phases[3].label, 'Milestone Payout');
  assert.match(phases[2].sub, /Day \d+–17/);
});

test('evaluateCampaignBatch enforces 1,000+ followers and connected socials for eligibility and Best Match', () => {
  const brandNewCreator: CreatorMatchContext = {
    socialAccounts: [],
    primaryNiches: [],
    country: '',
    languages: '',
    hasVerifiedAccount: false,
  };

  const blankMap = evaluateCampaignBatch(INITIAL_CAMPAIGNS, brandNewCreator, 10);
  const blankValues = Object.values(blankMap);
  const blankEligible = blankValues.filter((m) => m.isEligible);
  const blankBestMatches = blankValues.filter((m) => m.isBestMatch);

  assert.equal(blankEligible.length, 0);
  assert.equal(blankBestMatches.length, 0);

  const underOneKCreator: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'nano_ig',
        audienceSize: 14,
        engagementRate: 4.5,
        connected: true,
      },
      {
        platform: 'YOUTUBE',
        username: 'nano_yt',
        audienceSize: 16,
        engagementRate: 5.0,
        connected: true,
      },
    ],
    primaryNiches: ['Food', 'Lifestyle'],
    country: 'Italy',
    languages: 'English, Italian',
    hasVerifiedAccount: true,
  };

  const singleUnder1k = evaluateCampaignMatch(sampleCampaign, underOneKCreator);
  assert.equal(singleUnder1k.isEligible, false);
  assert.match(singleUnder1k.ineligibleReason || '', /1,000\+? followers/i);

  const under1kBatch = evaluateCampaignBatch(INITIAL_CAMPAIGNS, underOneKCreator, 10);
  assert.equal(Object.values(under1kBatch).filter((m) => m.isEligible).length, 0);
  assert.equal(Object.values(under1kBatch).filter((m) => m.isBestMatch).length, 0);

  const disconnectedCreator: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'disconnected',
        audienceSize: 50000,
        engagementRate: 6.2,
        connected: false,
      },
    ],
    primaryNiches: ['Lifestyle'],
    country: 'India',
    languages: 'English',
    hasVerifiedAccount: false,
  };
  const disconnectedBatch = evaluateCampaignBatch(INITIAL_CAMPAIGNS, disconnectedCreator, 10);
  assert.equal(Object.values(disconnectedBatch).filter((m) => m.isEligible).length, 0);
  assert.equal(Object.values(disconnectedBatch).filter((m) => m.isBestMatch).length, 0);

  const activeCreator: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'realcreator',
        audienceSize: 95000,
        engagementRate: 7.5,
        connected: true,
      },
    ],
    primaryNiches: ['Food', 'Lifestyle', 'Technology'],
    country: 'India',
    languages: 'English, Hindi',
    hasVerifiedAccount: true,
    reputationScore: 95,
  };

  const activeMap = evaluateCampaignBatch(INITIAL_CAMPAIGNS, activeCreator, 10);
  const activeValues = Object.values(activeMap);
  const activeEligible = activeValues.filter((m) => m.isEligible);
  const activeBestMatches = activeValues.filter((m) => m.isBestMatch);

  assert.ok(activeEligible.length >= 10);
  assert.equal(activeBestMatches.length, 1);
  assert.equal(activeBestMatches[0].isEligible, true);

  // Per-campaign dynamic followers and reach threshold check
  const highGateCampaign = {
    ...sampleCampaign,
    id: 'camp-high-gate',
    minFollowers: 25000,
    minReach: 120000,
  };
  const lowGateCampaign = {
    ...sampleCampaign,
    id: 'camp-low-gate',
    minFollowers: 2000,
    minReach: 8000,
  };
  const midCreator: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'mid_ig',
        audienceSize: 4000,
        monthlyReach: 15000,
        engagementRate: 5.5,
        connected: true,
      },
    ],
    primaryNiches: ['Food', 'Lifestyle'],
    country: 'Italy',
    languages: 'English',
    hasVerifiedAccount: true,
  };
  assert.equal(evaluateCampaignMatch(lowGateCampaign, midCreator).isEligible, true);
  const highRes = evaluateCampaignMatch(highGateCampaign, midCreator);
  assert.equal(highRes.isEligible, false);
  assert.match(highRes.ineligibleReason || '', /25,000\+? followers/i);

  const lowReachCreator: CreatorMatchContext = {
    ...midCreator,
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'low_reach_ig',
        audienceSize: 30000,
        monthlyReach: 10000,
        engagementRate: 5.5,
        connected: true,
      },
    ],
  };
  const reachRes = evaluateCampaignMatch(highGateCampaign, lowReachCreator);
  assert.equal(reachRes.isEligible, false);
  assert.match(reachRes.ineligibleReason || '', /120,000\+? reach/i);

  // Confirm catalog carries varying dynamic requirements
  const distinctFollowers = new Set(INITIAL_CAMPAIGNS.map((c) => c.minFollowers));
  const distinctReaches = new Set(INITIAL_CAMPAIGNS.map((c) => c.minReach));
  assert.ok(distinctFollowers.size >= 4);
  assert.ok(distinctReaches.size >= 4);
});

test('applying to Best Match highlights the next eligible opportunity and moves Already Applied to second position', () => {
  const creatorBase: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'creator_pro',
        audienceSize: 95000,
        monthlyReach: 400000,
        engagementRate: 7.5,
        connected: true,
      },
    ],
    primaryNiches: ['Technology', 'Lifestyle', 'Beauty'],
    country: 'India',
    languages: 'English, Hindi',
    hasVerifiedAccount: true,
    reputationScore: 95,
  };

  const subset = INITIAL_CAMPAIGNS.slice(0, 8);
  const initialMap = evaluateCampaignBatch(subset, creatorBase, 10);
  const initialSorted = sortCampaignsForHighestMatch(subset, initialMap, []);
  const firstBest = initialSorted[0];
  assert.equal(initialMap[firstBest.id]?.isBestMatch, true);
  assert.equal(initialMap[firstBest.id]?.isEligible, true);

  // Now simulate applying to firstBest
  const appliedIds = [firstBest.id];
  const afterApplyMap = evaluateCampaignBatch(
    subset,
    { ...creatorBase, appliedCampaignIds: appliedIds },
    10
  );
  assert.equal(Boolean(afterApplyMap[firstBest.id]?.isBestMatch), false);

  const afterApplySorted = sortCampaignsForHighestMatch(subset, afterApplyMap, appliedIds);
  const nextHighlighted = afterApplySorted[0];
  assert.notEqual(nextHighlighted.id, firstBest.id);
  assert.equal(afterApplyMap[nextHighlighted.id]?.isBestMatch, true);
  assert.equal(afterApplyMap[nextHighlighted.id]?.isEligible, true);
  // Already applied campaign appears immediately in second position
  assert.equal(afterApplySorted[1].id, firstBest.id);
});

test('catalog covers 177+ campaigns across 1K to 1M+ creator follower tiers with logical tier & closest matching', () => {
  assert.ok(INITIAL_CAMPAIGNS.length >= 177);
  const followersList = INITIAL_CAMPAIGNS.map((c) => Number(c.minFollowers) || 0);
  assert.ok(followersList.some((f) => f === 1000));
  assert.ok(followersList.some((f) => f >= 100000 && f < 500000));
  assert.ok(followersList.some((f) => f >= 1000000));

  // 1. Disconnected creator: least follower/amount campaign shows first, followed by top flagship campaigns
  const disconnected: CreatorMatchContext = {
    socialAccounts: [],
    primaryNiches: [],
    country: 'India',
    languages: 'English',
  };
  const disconnectedMap = evaluateCampaignBatch(INITIAL_CAMPAIGNS, disconnected, 10);
  const disconnectedSorted = sortCampaignsForHighestMatch(
    INITIAL_CAMPAIGNS,
    disconnectedMap,
    [],
    false
  );
  assert.equal(disconnectedMap[disconnectedSorted[0].id].requiredFollowers, 1000);
  assert.ok(
    (disconnectedSorted[1].eligibilityRate ?? 0) + (disconnectedSorted[1].acceptanceChance ?? 0) >= 165
  );

  // 2. Connected creator below minimums (0 eligible): Closest Match highlighted & sorted first
  const subMinCreator: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'starter_ig',
        audienceSize: 750,
        monthlyReach: 3800,
        engagementRate: 6.5,
        connected: true,
      },
    ],
    primaryNiches: ['Food', 'Lifestyle'],
    country: 'India',
    languages: 'English, Hindi',
    hasVerifiedAccount: true,
  };
  const subMinMap = evaluateCampaignBatch(INITIAL_CAMPAIGNS, subMinCreator, 10);
  const subMinSorted = sortCampaignsForHighestMatch(INITIAL_CAMPAIGNS, subMinMap, [], true);
  assert.equal(subMinMap[subMinSorted[0].id].isEligible, false);
  assert.equal(subMinMap[subMinSorted[0].id].isClosestMatch, true);
  assert.equal(subMinMap[subMinSorted[0].id].requiredFollowers, 1000);
  assert.ok(subMinMap[subMinSorted[0].id].eligibilitySummary.startsWith('Closest match'));

  // 3. Connected 1.5K Nano creator: eligible on 1K+ IG campaigns with clear eligibility breakdown
  const nanoCreator: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'nano_1500',
        audienceSize: 1500,
        monthlyReach: 7500,
        engagementRate: 7.2,
        connected: true,
      },
    ],
    primaryNiches: ['Food', 'Lifestyle'],
    country: 'India',
    languages: 'English, Hindi',
    hasVerifiedAccount: true,
    reputationScore: 92,
  };
  const nanoMap = evaluateCampaignBatch(INITIAL_CAMPAIGNS, nanoCreator, 10);
  const nanoSorted = sortCampaignsForHighestMatch(INITIAL_CAMPAIGNS, nanoMap, [], true);
  const nanoTop = nanoMap[nanoSorted[0].id];
  assert.equal(nanoTop.isEligible, true);
  assert.equal(nanoTop.isBestMatch, true);
  assert.equal(nanoTop.eligibilityChecks.every((chk) => chk.passed), true);
  assert.ok(nanoTop.eligibilitySummary.startsWith('Eligible'));

  // 4. Connected 1.5M Mega creator: aligns naturally with high-tier flagship campaigns
  const megaCreator: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'YOUTUBE',
        username: 'mega_yt_1500k',
        audienceSize: 1500000,
        monthlyReach: 6800000,
        engagementRate: 6.4,
        connected: true,
      },
    ],
    primaryNiches: ['Technology', 'Lifestyle'],
    country: 'India',
    languages: 'English, Hindi',
    hasVerifiedAccount: true,
    reputationScore: 98,
  };
  const megaMap = evaluateCampaignBatch(INITIAL_CAMPAIGNS, megaCreator, 10);
  const megaSorted = sortCampaignsForHighestMatch(INITIAL_CAMPAIGNS, megaMap, [], true);
  assert.equal(megaMap[megaSorted[0].id].isEligible, true);
  assert.equal(megaMap[megaSorted[0].id].isBestMatch, true);
  assert.ok(megaMap[megaSorted[0].id].requiredFollowers >= 100000);
});

test('100 India-only expansion campaigns are unique and span 1K to 3M+ followers', () => {
  assert.equal(INDIA_EXPANSION_CAMPAIGNS.length, 100);
  assert.ok(INITIAL_CAMPAIGNS.length >= 277);

  const ids = new Set<string>();
  const titles = new Set<string>();
  const brands = new Set<string>();
  const descriptions = new Set<string>();

  for (const camp of INDIA_EXPANSION_CAMPAIGNS) {
    assert.equal(camp.country, 'India');
    assert.equal(camp.countryCode, 'IN');
    assert.equal(camp.currencyCode, 'INR');
    ids.add(camp.id);
    titles.add(camp.title);
    brands.add(camp.brandName);
    descriptions.add(camp.description);
  }

  assert.equal(ids.size, 100);
  assert.equal(titles.size, 100);
  assert.equal(brands.size, 100);
  assert.equal(descriptions.size, 100);

  const followers = INDIA_EXPANSION_CAMPAIGNS.map((c) => Number(c.minFollowers) || 0);
  assert.equal(Math.min(...followers), 1000);
  assert.ok(Math.max(...followers) >= 3000000);
});

test('all 277 campaigns produce logical scale-gated scores and actionable eligibility checks', () => {
  const subOneKAccount: CreatorMatchContext = {
    socialAccounts: [
      {
        platform: 'INSTAGRAM',
        username: 'small_test_ig',
        audienceSize: 14,
        monthlyReach: 14,
        engagementRate: 16.1,
        connected: true,
      },
    ],
    primaryNiches: [],
    country: 'India',
    languages: 'English',
    hasVerifiedAccount: true,
  };

  const map = evaluateCampaignBatch(INITIAL_CAMPAIGNS, subOneKAccount, 10);
  const sorted = sortCampaignsForHighestMatch(INITIAL_CAMPAIGNS, map, [], true);
  const firstResult = map[sorted[0].id];

  // Small sub-1K account should show realistic dynamic fit: higher for closest 1K India IG brief (~35-55%) than huge/foreign campaigns (< 25%)
  assert.equal(firstResult.isEligible, false);
  assert.equal(firstResult.isClosestMatch, true);
  assert.ok(firstResult.matchPct >= 35 && firstResult.matchPct <= 55);
  assert.ok(firstResult.engScore < 50);
  assert.ok(firstResult.tierScore <= 10);

  const millionCamp = INITIAL_CAMPAIGNS.find((c) => (c.minFollowers ?? 0) >= 1000000 && c.countryCode !== 'IN');
  if (millionCamp) {
    assert.ok(firstResult.matchPct - map[millionCamp.id].matchPct >= 14);
  }
  assert.equal(firstResult.eligibilityChecks.length, 4);
  assert.equal(firstResult.eligibilityChecks.find((c) => c.key === 'fit')?.actionTab, 'settings');
  assert.equal(firstResult.eligibilityChecks.find((c) => c.key === 'followers')?.actionTab, 'social-media');

  // Verify every single campaign in the 277-item catalog evaluates cleanly without NaN or empty fields
  for (const camp of INITIAL_CAMPAIGNS) {
    const analysis = map[camp.id];
    assert.ok(analysis, `Missing analysis for ${camp.id}`);
    assert.ok(Number.isFinite(analysis.matchPct));
    assert.ok(Number.isFinite(analysis.closenessScore));
    assert.ok(analysis.eligibilityChecks.length === 4);
    assert.ok(analysis.eligibilitySummary.length > 0);
  }
});
