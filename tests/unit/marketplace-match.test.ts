import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCampaignMatch,
  buildCampaignTimelinePhases,
  type CreatorMatchContext,
} from '../../src/lib/marketplace/match';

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
  assert.equal(phases[3].label, 'Escrow Payout');
  assert.match(phases[2].sub, /Day \d+–17/);
});
