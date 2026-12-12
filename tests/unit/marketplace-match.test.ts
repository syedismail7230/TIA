import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCampaignBatch,
  evaluateCampaignMatch,
  buildCampaignTimelinePhases,
  type CreatorMatchContext,
} from '../../src/lib/marketplace/match';
import { INITIAL_CAMPAIGNS } from '../../src/data/campaigns-data';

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

test('evaluateCampaignBatch requires connected socials for Best Match while keeping open-track eligibility', () => {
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

  assert.ok(blankEligible.length >= 10);
  assert.equal(blankBestMatches.length, 0);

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
  const disconnectedBestMatches = Object.values(
    evaluateCampaignBatch(INITIAL_CAMPAIGNS, disconnectedCreator, 10)
  ).filter((m) => m.isBestMatch);
  assert.equal(disconnectedBestMatches.length, 0);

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
});
