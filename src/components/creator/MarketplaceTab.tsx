import React from 'react';
import { useDebounce } from '@/hooks/useDebounce';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Heart, Lock, MessageSquare, Search, ShieldCheck, Star, X } from 'lucide-react';
import { BlueCheckBadge } from '@/components/ui/blue-check-badge';
import { InfoHint } from '@/components/ui/InfoHint';
import {
  buildCampaignTimelinePhases,
  evaluateCampaignBatch,
  evaluateCampaignMatch,
  type CampaignMatchAnalysis,
  type CreatorMatchContext,
} from '@/lib/marketplace/match';
import { TabType } from './types';
import {
  CountryFlag,
  SlidersIcon,
  InstagramIcon,
  YouTubeIcon,
  PercentBadgeIcon,
  SparklesIcon,
  InfoCircleIcon,
  HashIcon,
  GlobeIcon,
} from './CreatorIcons';

const CARD_ABSTRACT_PALETTES = [
  {
    cover:
      'radial-gradient(circle at 22% 35%, rgba(214, 179, 148, 0.85) 0%, transparent 52%), radial-gradient(circle at 75% 65%, rgba(164, 118, 86, 0.9) 0%, transparent 58%), radial-gradient(circle at 45% 80%, rgba(236, 218, 200, 0.85) 0%, transparent 60%), linear-gradient(135deg, #D9C2AF 0%, #9E7458 100%)',
    orbPrimary: '#6B7280',
    orbSecondary: '#9CA3AF',
  },
  {
    cover:
      'radial-gradient(circle at 52% 45%, rgba(154, 48, 66, 0.82) 0%, transparent 50%), radial-gradient(circle at 22% 72%, rgba(44, 62, 74, 0.95) 0%, transparent 62%), radial-gradient(circle at 80% 30%, rgba(102, 128, 138, 0.85) 0%, transparent 55%), linear-gradient(135deg, #3D525E 0%, #1F2A33 100%)',
    orbPrimary: '#B45309',
    orbSecondary: '#64748B',
  },
  {
    cover:
      'radial-gradient(circle at 72% 45%, rgba(217, 155, 67, 0.92) 0%, transparent 55%), radial-gradient(circle at 20% 42%, rgba(24, 24, 27, 0.95) 0%, transparent 52%), radial-gradient(circle at 42% 58%, rgba(229, 231, 235, 0.72) 0%, transparent 48%), linear-gradient(135deg, #27272A 0%, #B47B38 100%)',
    orbPrimary: '#15803D',
    orbSecondary: '#4ADE80',
  },
  {
    cover:
      'radial-gradient(circle at 28% 35%, rgba(96, 165, 250, 0.85) 0%, transparent 55%), radial-gradient(circle at 78% 72%, rgba(30, 64, 175, 0.92) 0%, transparent 58%), radial-gradient(circle at 60% 25%, rgba(191, 219, 254, 0.82) 0%, transparent 50%), linear-gradient(135deg, #2563EB 0%, #1E293B 100%)',
    orbPrimary: '#1D4ED8',
    orbSecondary: '#93C5FD',
  },
  {
    cover:
      'radial-gradient(circle at 30% 60%, rgba(167, 139, 250, 0.82) 0%, transparent 55%), radial-gradient(circle at 74% 38%, rgba(79, 70, 229, 0.85) 0%, transparent 56%), radial-gradient(circle at 55% 78%, rgba(244, 114, 182, 0.55) 0%, transparent 55%), linear-gradient(135deg, #4338CA 0%, #312E81 100%)',
    orbPrimary: '#4F46E5',
    orbSecondary: '#A5B4FC',
  },
  {
    cover:
      'radial-gradient(circle at 26% 40%, rgba(110, 231, 183, 0.78) 0%, transparent 52%), radial-gradient(circle at 78% 68%, rgba(15, 118, 110, 0.92) 0%, transparent 58%), radial-gradient(circle at 50% 25%, rgba(209, 250, 229, 0.72) 0%, transparent 52%), linear-gradient(135deg, #115E59 0%, #0F172A 100%)',
    orbPrimary: '#0F766E',
    orbSecondary: '#5EEAD4',
  },
];

function formatCompactMetric(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(n));
}

function getAnonymousCampaignVisuals(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return CARD_ABSTRACT_PALETTES[hash % CARD_ABSTRACT_PALETTES.length];
}

const renderThemeSocialIcon = (platform: string, size = 17, color = '#0F172A') => {
  switch (platform) {
    case 'INSTAGRAM':
      return (
        <span key={platform} title="Instagram" style={{ display: 'inline-flex', alignItems: 'center', color, transition: 'color 0.15s' }}>
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
            <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
          </svg>
        </span>
      );
    case 'YOUTUBE':
      return (
        <span key={platform} title="YouTube" style={{ display: 'inline-flex', alignItems: 'center', color, transition: 'color 0.15s' }}>
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
            <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="currentColor" stroke="none" />
          </svg>
        </span>
      );
    case 'TWITCH':
      return (
        <span key={platform} title="Twitch" style={{ display: 'inline-flex', alignItems: 'center', color, transition: 'color 0.15s' }}>
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 2H3v16h5v4l4-4h5l4-4V2zm-10 9V7m5 4V7" />
          </svg>
        </span>
      );
    case 'X':
      return (
        <span key={platform} title="X (Twitter)" style={{ display: 'inline-flex', alignItems: 'center', color, transition: 'color 0.15s' }}>
          <svg width={Math.max(12, size - 2)} height={Math.max(12, size - 2)} viewBox="0 0 24 24" fill="currentColor">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        </span>
      );
    case 'PINTEREST':
      return (
        <span key={platform} title="Pinterest" style={{ display: 'inline-flex', alignItems: 'center', color, transition: 'color 0.15s' }}>
          <svg width={Math.max(13, size - 1)} height={Math.max(13, size - 1)} viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0a12 12 0 0 0-4.37 23.18c-.07-.98-.13-2.48.03-3.55.14-.97.94-3.98.94-3.98s-.24-.48-.24-1.2c0-1.12.65-1.96 1.46-1.96.69 0 1.02.52 1.02 1.14 0 .7-.44 1.74-.67 2.7-.19.81.4 1.47 1.2 1.47 1.44 0 2.54-1.52 2.54-3.71 0-1.94-1.39-3.3-3.38-3.3-2.3 0-3.66 1.73-3.66 3.51 0 .7.27 1.44.6 1.84a.3.3 0 0 1 .07.29c-.08.32-.25 1.02-.28 1.16-.05.18-.15.22-.35.13-1.33-.62-2.16-2.56-2.16-4.12 0-3.36 2.44-6.44 7.04-6.44 3.7 0 6.57 2.63 6.57 6.15 0 3.67-2.31 6.63-5.52 6.63-1.08 0-2.09-.56-2.44-1.22l-.66 2.53c-.24.93-.89 2.09-1.33 2.79A12 12 0 1 0 12 0z"/>
          </svg>
        </span>
      );
    case 'ALL':
      return <GlobeIcon size={size} color={color} />;
    default:
      return null;
  }
};

const renderFilterPlatformIcon = (platformId: string, isSelected: boolean) =>
  renderThemeSocialIcon(platformId, 14, isSelected ? '#0052FF' : '#475569');

interface MarketplaceTabProps {
  selectedCampaign: any | null;
  setSelectedCampaign: (c: any | null) => void;
  campaigns: any[];
  filteredCampaigns: any[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  selectedPlatform: string;
  setSelectedPlatform: (p: string) => void;
  selectedBudgetTier: string;
  setSelectedBudgetTier: (b: string) => void;
  selectedSuccessFilter: string;
  setSelectedSuccessFilter: (s: string) => void;
  selectedCommercialType: string;
  setSelectedCommercialType: (c: string) => void;
  selectedCountry: string;
  setSelectedCountry: (c: string) => void;
  sortBy: string;
  setSortBy: (s: any) => void;
  showMatchBanner: boolean;
  setShowMatchBanner: (b: boolean) => void;
  mobileFilterOpen: boolean;
  setMobileFilterOpen: (b: boolean) => void;
  advancedFilterExpanded: boolean;
  setAdvancedFilterExpanded: (b: boolean | ((prev: boolean) => boolean)) => void;
  countryDropdownOpen: boolean;
  setCountryDropdownOpen: (b: boolean | ((prev: boolean) => boolean)) => void;
  countrySearchQuery: string;
  setCountrySearchQuery: (q: string) => void;
  handleApply: (campaign: any) => void;
  isCampaignApplied?: (campaign: any) => boolean;
  applyCredits: number;
  setShowCreditsStoreView: (b: boolean) => void;
  activeTab: TabType;
  setActiveTab: (t: TabType) => void;
  filterCategories: any[];
  filterPlatforms: any[];
  filterBudgetTiers: any[];
  filterMatchTiers: any[];
  filterCountries: { code: string; label: string }[];
  activeAdvancedCount: number;
  activeFiltersCount: number;
  hasActiveFilters: boolean;
  resetFilters: () => void;
  dynamicGreeting: { title: string; subtitle: string };
  router: any;
  socialAccounts?: any[];
  creatorMatchContext?: CreatorMatchContext;
  campaignMatchMap?: Record<string, CampaignMatchAnalysis>;
  handleTabChange?: (tab: TabType) => void;
  setShowApplyModal?: (b: boolean) => void;
  displayName?: string;
  creatorHandle?: string;
  hasVerifiedSocial?: boolean;
  handleMessageBrand?: (
    campaign: any,
    messageText: string
  ) => Promise<{ ok: boolean; error?: string; requiresVerification?: boolean }>;
}

export function MarketplaceTab({
  selectedCampaign,
  setSelectedCampaign,
  campaigns,
  filteredCampaigns,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  selectedPlatform,
  setSelectedPlatform,
  selectedBudgetTier,
  setSelectedBudgetTier,
  selectedSuccessFilter,
  setSelectedSuccessFilter,
  selectedCommercialType,
  setSelectedCommercialType,
  selectedCountry,
  setSelectedCountry,
  sortBy,
  setSortBy,
  showMatchBanner,
  setShowMatchBanner,
  mobileFilterOpen,
  setMobileFilterOpen,
  advancedFilterExpanded,
  setAdvancedFilterExpanded,
  countryDropdownOpen,
  setCountryDropdownOpen,
  countrySearchQuery,
  setCountrySearchQuery,
  handleApply,
  isCampaignApplied = () => false,
  applyCredits,
  setShowCreditsStoreView,
  activeTab,
  setActiveTab,
  filterCategories,
  filterPlatforms,
  filterBudgetTiers,
  filterMatchTiers,
  filterCountries,
  activeAdvancedCount,
  activeFiltersCount,
  hasActiveFilters,
  resetFilters,
  dynamicGreeting,
  router,
  socialAccounts = [],
  creatorMatchContext,
  campaignMatchMap,
  handleTabChange = () => {},
  setShowApplyModal = () => {},
  displayName = 'Creator',
  creatorHandle = '',
  hasVerifiedSocial,
  handleMessageBrand,
}: MarketplaceTabProps) {
  const [savedCampaignIds, setSavedCampaignIds] = React.useState<Record<string, boolean>>({});
  const [detailInsightsTab, setDetailInsightsTab] = React.useState<'INSIGHTS' | 'TIMELINE'>('INSIGHTS');
  const [messageModalCampaign, setMessageModalCampaign] = React.useState<any | null>(null);
  const [brandMessageText, setBrandMessageText] = React.useState('');
  const [brandMessageSending, setBrandMessageSending] = React.useState(false);
  const [brandMessageError, setBrandMessageError] = React.useState('');
  const hasVerifiedSocialAccount = Boolean(
    hasVerifiedSocial ||
      socialAccounts.some((a) => a.connected || a.connectionStatus === 'CONNECTED')
  );

  const openMessageBrandModal = (camp: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setBrandMessageError('');
    setBrandMessageText('');
    setMessageModalCampaign(camp);
  };

  const submitBrandMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageModalCampaign || !handleMessageBrand) return;
    if (!brandMessageText.trim()) {
      setBrandMessageError('Please write a brief message to the brand.');
      return;
    }
    setBrandMessageSending(true);
    setBrandMessageError('');
    try {
      const result = await handleMessageBrand(messageModalCampaign, brandMessageText.trim());
      if (!result.ok) {
        setBrandMessageError(
          result.error || 'Connect and verify at least one social media account first.'
        );
        return;
      }
      setMessageModalCampaign(null);
      setBrandMessageText('');
    } finally {
      setBrandMessageSending(false);
    }
  };
  const [localSearchInput, setLocalSearchInput] = React.useState(searchQuery);
  const debouncedSearchInput = useDebounce(localSearchInput, 220);

  React.useEffect(() => {
    setLocalSearchInput(searchQuery);
  }, [searchQuery]);

  React.useEffect(() => {
    if (debouncedSearchInput !== searchQuery) {
      setSearchQuery(debouncedSearchInput);
    }
  }, [debouncedSearchInput, searchQuery, setSearchQuery]);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem('tia_saved_campaigns');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setSavedCampaignIds(parsed);
        }
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  const toggleSavedCampaign = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavedCampaignIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem('tia_saved_campaigns', JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  };

  const resolvedMatchContext: CreatorMatchContext = React.useMemo(() => {
    const base: CreatorMatchContext = creatorMatchContext || {
      socialAccounts: socialAccounts || [],
      primaryNiches: [],
      country: '',
      languages: '',
    };
    if (base.appliedCampaignIds) return base;
    return {
      ...base,
      appliedCampaignIds: campaigns.filter((c) => isCampaignApplied(c)).map((c) => c.id),
    };
  }, [creatorMatchContext, socialAccounts, campaigns, isCampaignApplied]);

  const resolvedMatchMap = React.useMemo(
    () => campaignMatchMap || evaluateCampaignBatch(campaigns, resolvedMatchContext, 10),
    [campaignMatchMap, campaigns, resolvedMatchContext]
  );

  const getMatchForCampaign = (camp: any): CampaignMatchAnalysis =>
    resolvedMatchMap[camp.id] || evaluateCampaignMatch(camp, resolvedMatchContext);

  const hasConnectedSocialForMatch = React.useMemo(
    () =>
      socialAccounts.some(
        (a) => a.connected || String(a.connectionStatus || '').toUpperCase() === 'CONNECTED'
      ),
    [socialAccounts]
  );

  const spotlightHighlightId = React.useMemo(() => {
    if (!hasConnectedSocialForMatch) return null;
    const unapplied = filteredCampaigns.filter((c) => !isCampaignApplied(c));
    if (unapplied.length === 0) return null;
    const explicitBest = unapplied.find((c) => resolvedMatchMap[c.id]?.isBestMatch);
    if (explicitBest) return explicitBest.id;
    const explicitClosest = unapplied.find((c) => resolvedMatchMap[c.id]?.isClosestMatch);
    if (explicitClosest) return explicitClosest.id;
    let topCamp = unapplied[0];
    let topMatch = resolvedMatchMap[topCamp.id] || evaluateCampaignMatch(topCamp, resolvedMatchContext);
    for (let i = 1; i < unapplied.length; i++) {
      const candidate = unapplied[i];
      const m = resolvedMatchMap[candidate.id] || evaluateCampaignMatch(candidate, resolvedMatchContext);
      if (
        (m.isEligible && !topMatch.isEligible) ||
        (m.isEligible === topMatch.isEligible && (m.closenessScore ?? 0) > (topMatch.closenessScore ?? 0)) ||
        (m.isEligible === topMatch.isEligible &&
          (m.closenessScore ?? 0) === (topMatch.closenessScore ?? 0) &&
          m.matchPct > topMatch.matchPct)
      ) {
        topCamp = candidate;
        topMatch = m;
      }
    }
    return topCamp.id;
  }, [hasConnectedSocialForMatch, filteredCampaigns, isCampaignApplied, resolvedMatchMap, resolvedMatchContext]);

  const cleanHandle = (creatorHandle || displayName || 'creator').replace(/^@+/, '');

  const renderProfileRanksAndApplyWidget = () => {
    if (!selectedCampaign) return null;
    const match = getMatchForCampaign(selectedCampaign);
    const matchPct = match.matchPct;
    const topPct = match.topPct;

    // Segmented arc math proportional to real Eng / Niche / Geo scores (max ~88% of circle so pill caps separate cleanly)
    const ringRadius = 36;
    const ringCirc = 2 * Math.PI * ringRadius;
    const totalComponents = Math.max(match.engScore + match.nicheScore + match.geoScore, 1);
    const filledScale = match.matchPct > 0 ? Math.min(0.88, Math.max(0.24, (match.matchPct / 100) * 0.88)) : 0;
    const seg1Len = ringCirc * filledScale * (match.engScore / totalComponents);
    const seg2Len = ringCirc * filledScale * (match.nicheScore / totalComponents);
    const seg3Len = ringCirc * filledScale * (match.geoScore / totalComponents);

    const capsuleBars = [
      { label: 'Eng.', you: match.engScore, color: match.isEligible ? '#0052FF' : '#94A3B8' },
      { label: 'Niche', you: match.nicheScore, color: match.nicheScore >= 55 ? '#60A5FA' : '#CBD5E1' },
      { label: 'Geo', you: match.geoScore, color: match.geoScore >= 55 ? '#38BDF8' : '#CBD5E1' },
      { label: 'SLA', you: match.slaScore, color: match.slaScore >= 70 ? '#10B981' : '#94A3B8' },
    ];

    const phaseTracks = buildCampaignTimelinePhases(selectedCampaign);

    return (
      <>
        {/* Analytics & Profile Ranking Card (Real Per-Project Match & Eligibility) */}
        <div className="cd-card">
          {/* Header Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: match.isEligible ? 'linear-gradient(135deg, #0052FF 0%, #3B82F6 100%)' : 'linear-gradient(135deg, #64748B 0%, #94A3B8 100%)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '14px', flexShrink: 0 }}>
                {displayName ? displayName.charAt(0).toUpperCase() : 'C'}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A', margin: 0, letterSpacing: '-0.01em', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span>Profile Match Analytics</span>
                    <InfoHint
                      title="Profile Match & Best Match"
                      description="Scored from your verified engagement, niche relevance, audience geography, and SLA fit against this brief. Best Match requires at least one connected social channel."
                      size={13}
                    />
                  </h3>
                  {socialAccounts.some((a) => a.connected || String(a.connectionStatus || '').toUpperCase() === 'CONNECTED') &&
                  match.isBestMatch &&
                  !isCampaignApplied(selectedCampaign) ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', fontWeight: 700, color: '#3730A3', backgroundColor: '#E0E7FF', padding: '2px 8px', borderRadius: '9999px' }}>
                      <Star size={11} fill="#4338CA" color="#4338CA" />
                      <span>Best Match</span>
                    </span>
                  ) : match.isEligible ? (
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#166534', backgroundColor: '#DCFCE7', padding: '2px 8px', borderRadius: '9999px' }}>
                      {matchPct >= 75 ? `Top ${topPct}%` : 'Eligible'}
                    </span>
                  ) : match.isClosestMatch ? (
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#1D4ED8', backgroundColor: '#DBEAFE', padding: '2px 8px', borderRadius: '9999px' }}>
                      Closest Match
                    </span>
                  ) : (
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#475569', backgroundColor: '#F1F5F9', padding: '2px 8px', borderRadius: '9999px' }}>
                      {formatCompactMetric(match.requiredFollowers)}+ Followers Req
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '1px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  @{cleanHandle} vs {selectedCampaign.creatorsApplied} applicants
                </div>
              </div>
            </div>
          </div>

          {/* Segmented Pill Toggle (Insights | Timeline) */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', padding: '4px', backgroundColor: '#F1F5F9', borderRadius: '9999px', marginBottom: '16px' }}>
            <button
              type="button"
              onClick={() => setDetailInsightsTab('INSIGHTS')}
              style={{
                padding: '7px 12px',
                fontSize: '12px',
                fontWeight: detailInsightsTab === 'INSIGHTS' ? 700 : 500,
                borderRadius: '9999px',
                border: 'none',
                backgroundColor: detailInsightsTab === 'INSIGHTS' ? '#0052FF' : 'transparent',
                color: detailInsightsTab === 'INSIGHTS' ? '#FFFFFF' : '#475569',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              Insights
            </button>
            <button
              type="button"
              onClick={() => setDetailInsightsTab('TIMELINE')}
              style={{
                padding: '7px 12px',
                fontSize: '12px',
                fontWeight: detailInsightsTab === 'TIMELINE' ? 700 : 500,
                borderRadius: '9999px',
                border: 'none',
                backgroundColor: detailInsightsTab === 'TIMELINE' ? '#0052FF' : 'transparent',
                color: detailInsightsTab === 'TIMELINE' ? '#FFFFFF' : '#475569',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              Timeline
            </button>
          </div>

          {detailInsightsTab === 'INSIGHTS' ? (
            <>
              {/* Dual Chart Panel: Rounded Capsule Bars + Pill-Capped Segmented Ring */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: '16px', padding: '14px 12px', marginBottom: '14px' }}>
                {/* Left: Capsule Bar Comparison Chart */}
                <div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#0F172A', marginBottom: '2px' }}>Benchmark Fit</div>
                  <div style={{ fontSize: '10px', color: '#64748B', marginBottom: '10px' }}>Your stats vs brief</div>
                  <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '86px', gap: '6px', padding: '0 2px', borderBottom: '1px solid #E2E8F0', paddingBottom: '6px' }}>
                    {capsuleBars.map((b) => (
                      <div key={b.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: '4px' }}>
                        <div style={{ width: '100%', maxWidth: '16px', height: '72px', backgroundColor: '#E2E8F0', borderRadius: '9999px', position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'flex-end' }}>
                          <div style={{ width: '100%', height: `${b.you}%`, backgroundColor: b.color, borderRadius: '9999px', transition: 'height 0.3s ease' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '4px' }}>
                    {capsuleBars.map((b) => (
                      <span key={b.label} style={{ flex: 1, textAlign: 'center', fontSize: '9.5px', fontWeight: 600, color: '#64748B' }}>{b.label}</span>
                    ))}
                  </div>
                </div>

                {/* Right: Pill-Capped Segmented Donut Ring */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ position: 'relative', width: '92px', height: '92px' }}>
                    <svg viewBox="0 0 96 96" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                      <circle cx="48" cy="48" r={ringRadius} fill="none" stroke="#E2E8F0" strokeWidth="9" />
                      {seg1Len > 1 && (
                        <circle
                          cx="48"
                          cy="48"
                          r={ringRadius}
                          fill="none"
                          stroke={match.isEligible ? '#0052FF' : '#94A3B8'}
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeDasharray={`${seg1Len} ${ringCirc}`}
                          strokeDashoffset="0"
                        />
                      )}
                      {seg2Len > 1 && (
                        <circle
                          cx="48"
                          cy="48"
                          r={ringRadius}
                          fill="none"
                          stroke={match.nicheScore >= 55 ? '#10B981' : '#CBD5E1'}
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeDasharray={`${seg2Len} ${ringCirc}`}
                          strokeDashoffset={`${-(seg1Len + ringCirc * 0.04)}`}
                        />
                      )}
                      {seg3Len > 1 && (
                        <circle
                          cx="48"
                          cy="48"
                          r={ringRadius}
                          fill="none"
                          stroke={match.geoScore >= 55 ? '#60A5FA' : '#E2E8F0'}
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeDasharray={`${seg3Len} ${ringCirc}`}
                          strokeDashoffset={`${-(seg1Len + seg2Len + ringCirc * 0.08)}`}
                        />
                      )}
                    </svg>
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ fontSize: '18px', fontWeight: 800, color: match.isEligible ? '#0F172A' : '#334155', lineHeight: 1 }}>{matchPct}%</span>
                      <span style={{ fontSize: '8.5px', fontWeight: 700, color: match.isEligible ? '#059669' : '#64748B', marginTop: '2px' }}>
                        {match.isEligible ? 'ELIGIBLE' : match.isClosestMatch ? 'CLOSEST' : 'FIT'}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '9.5px', color: '#475569', fontWeight: 600 }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: match.isEligible ? '#0052FF' : '#94A3B8' }} />Eng
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '9.5px', color: '#475569', fontWeight: 600 }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: match.nicheScore >= 55 ? '#10B981' : '#CBD5E1' }} />Niche
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '9.5px', color: '#475569', fontWeight: 600 }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: match.geoScore >= 55 ? '#60A5FA' : '#CBD5E1' }} />Geo
                    </span>
                  </div>
                </div>
              </div>

              {/* 2x2 Minimalist Insight Tiles (Real Connected Stats + Project Fit) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginBottom: '12px' }}>
                <div style={{ backgroundColor: '#F8FAFC', borderRadius: '14px', padding: '12px 14px', border: '1px solid #F1F5F9' }}>
                  <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 500 }}>Match Score</div>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: match.isEligible ? '#0F172A' : '#334155', marginTop: '2px', lineHeight: 1.1 }}>{matchPct}%</div>
                  <div style={{ fontSize: '10.5px', color: match.isEligible ? '#059669' : '#2563EB', fontWeight: 600, marginTop: '3px' }}>{match.standingNote}</div>
                </div>
                <div style={{ backgroundColor: '#F8FAFC', borderRadius: '14px', padding: '12px 14px', border: '1px solid #F1F5F9' }}>
                  <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 500 }}>Engagement</div>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: '#0F172A', marginTop: '2px', lineHeight: 1.1 }}>
                    {match.hasConnectedMetrics ? `${match.realEngagementRate}%` : '0.0%'}
                  </div>
                  <div style={{ fontSize: '10.5px', color: match.hasConnectedMetrics ? (match.erDeltaPct >= 0 ? '#059669' : '#D97706') : '#64748B', fontWeight: 600, marginTop: '3px' }}>
                    {match.hasConnectedMetrics
                      ? `${match.erDeltaPct >= 0 ? '+' : ''}${match.erDeltaPct}% vs avg (${match.avgApplicantEr}%)`
                      : `Applicant avg (${match.avgApplicantEr}%)`}
                  </div>
                </div>
                <div style={{ backgroundColor: '#F8FAFC', borderRadius: '14px', padding: '12px 14px', border: '1px solid #F1F5F9' }}>
                  <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 500 }}>Niche Relevance</div>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: '#0F172A', marginTop: '2px', lineHeight: 1.1 }}>{match.nicheScore}%</div>
                  <div style={{ fontSize: '10.5px', color: match.nicheScore >= 55 ? '#0052FF' : '#64748B', fontWeight: 600, marginTop: '3px' }}>{match.nicheNote}</div>
                </div>
                <div style={{ backgroundColor: '#F8FAFC', borderRadius: '14px', padding: '12px 14px', border: '1px solid #F1F5F9' }}>
                  <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 500 }}>Audience Fit</div>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: '#0F172A', marginTop: '2px', lineHeight: 1.1 }}>{match.geoScore}%</div>
                  <div style={{ fontSize: '10.5px', color: match.geoScore >= 55 ? '#0052FF' : '#64748B', fontWeight: 600, marginTop: '3px' }}>{match.geoNote}</div>
                </div>
              </div>
            </>
          ) : (
            /* Horizontal Pill-Track Delivery Schedule View */
            <div style={{ backgroundColor: '#F8FAFC', borderRadius: '16px', padding: '14px 12px', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#0F172A' }}>Delivery Track</span>
                <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#0052FF' }}>{selectedCampaign.projectTimeline}</span>
              </div>
              {phaseTracks.map((tr) => (
                <div key={tr.label} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', gap: '8px' }}>
                    <span style={{ fontWeight: 600, color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tr.label}</span>
                    <span style={{ color: '#64748B', fontSize: '10.5px', flexShrink: 0 }}>{tr.sub}</span>
                  </div>
                  <div style={{ height: '18px', backgroundColor: '#EFF6FF', borderRadius: '9999px', position: 'relative', overflow: 'hidden' }}>
                    <div
                      style={{
                        position: 'absolute',
                        left: `${tr.startPct}%`,
                        width: `${tr.widthPct}%`,
                        top: '2px',
                        bottom: '2px',
                        borderRadius: '9999px',
                        backgroundColor: tr.bg,
                        color: tr.fg,
                        fontSize: '9.5px',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {tr.pill}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Dynamic Campaign Eligibility Threshold */}
          <div style={{ paddingTop: '10px', borderTop: '1px solid #F1F5F9', fontSize: '11.5px', color: '#475569', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontWeight: 600 }}>Required Threshold</span>
            <span style={{ fontWeight: 700, color: '#0F172A' }}>
              {formatCompactMetric(match.requiredFollowers)}+ followers
              {match.requiredReach > 0 ? ` • ${formatCompactMetric(match.requiredReach)}+ reach` : ''}
            </span>
          </div>

          {/* Logical Eligibility Breakdown Checklist */}
          {Array.isArray(match.eligibilityChecks) && match.eligibilityChecks.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', paddingTop: '10px', borderTop: '1px solid #F1F5F9', marginBottom: '8px' }}>
              {match.eligibilityChecks.map((chk) => (
                <div
                  key={chk.key}
                  style={{
                    backgroundColor: chk.passed ? '#F0FDF4' : '#F8FAFC',
                    border: chk.passed ? '1px solid #BBF7D0' : '1px solid #E2E8F0',
                    borderRadius: '8px',
                    padding: '6px 8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', fontWeight: 700, color: chk.passed ? '#166534' : '#475569' }}>
                    <span>{chk.passed ? '✓' : '•'}</span>
                    <span>{chk.label}</span>
                  </div>
                  <div style={{ fontSize: '10.5px', fontWeight: 600, color: '#0F172A', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {chk.detail}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Footnote */}
          <div style={{ paddingTop: '8px', borderTop: '1px solid #F1F5F9', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: match.isEligible ? '#059669' : '#475569', fontWeight: 600 }}>
            {match.isEligible ? (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
            )}
            <span>{match.eligibilitySummary || (match.isEligible ? 'All eligibility criteria matched' : `${match.ineligibleReason} — open for applications`)}</span>
          </div>
        </div>

        {/* Action Card (Apply to Project or Already Applied) */}
        <div className="cd-card">
          {isCampaignApplied(selectedCampaign) ? (
            <button
              type="button"
              onClick={() => setShowApplyModal(true)}
              style={{
                width: '100%',
                padding: '13px 18px',
                backgroundColor: '#ECFDF5',
                color: '#059669',
                border: '1px solid #A7F3D0',
                borderRadius: '14px',
                fontSize: '14px',
                fontWeight: 700,
                cursor: 'pointer',
                marginBottom: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>Already Applied</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowApplyModal(true)}
              style={{
                width: '100%',
                padding: '13px 18px',
                backgroundColor: '#0052FF',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '14px',
                fontSize: '14px',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(0, 82, 255, 0.25)',
                marginBottom: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <span>Apply to this Campaign</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          )}
          <button
            type="button"
            onClick={() => openMessageBrandModal(selectedCampaign)}
            style={{
              width: '100%',
              padding: '11px 16px',
              backgroundColor: hasVerifiedSocialAccount ? '#FFFFFF' : '#F8FAFC',
              color: hasVerifiedSocialAccount ? '#0052FF' : '#64748B',
              border: hasVerifiedSocialAccount ? '1px solid #BFDBFE' : '1px solid #E2E8F0',
              borderRadius: '12px',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: 'pointer',
              marginBottom: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              transition: 'all 0.15s ease',
            }}
          >
            {hasVerifiedSocialAccount ? <MessageSquare size={15} color="#0052FF" /> : <Lock size={14} color="#64748B" />}
            <span>{hasVerifiedSocialAccount ? 'Message Brand' : 'Verify Social to Message Brand'}</span>
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: '#059669', fontWeight: 600, justifyContent: 'center' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <polyline points="9 12 11 14 15 10" />
            </svg>
            <span>100% Milestone Payment Protected</span>
          </div>
        </div>
      </>
    );
  };

  return (
    <>
{/* TAB 1: MARKETPLACE                                                   */}
        {/* ==================================================================== */}
        {selectedCampaign ? (
          /* ================================================================ */
          /* FULL-PAGE ZOOM-IN PROJECT DETAIL VIEW (FREELANCER.COM STYLE)     */
          /* ================================================================ */
          <div style={{ animation: 'fadeIn 0.2s ease-in-out' }}>
            {/* Top Navigation Bar (Circular Back Icon + Clean Project Pill) */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setSelectedCampaign(null)}
                  aria-label="Back to Marketplace"
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '9999px',
                    padding: '7px 14px 7px 10px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: '#0F172A',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="19" y1="12" x2="5" y2="12" />
                    <polyline points="12 19 5 12 12 5" />
                  </svg>
                  <span>Back</span>
                </button>

                <div className="tia-desktop-only" style={{ fontSize: '11.5px', fontWeight: 600, color: '#94A3B8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>MARKETPLACE</span>
                  <span>›</span>
                  <span style={{ color: '#64748B' }}>{selectedCampaign.categories?.[0] || 'LIFESTYLE'}</span>
                  <span>›</span>
                  <span style={{ color: '#0F172A', fontWeight: 700 }}>{selectedCampaign.title}</span>
                </div>
              </div>

              <span style={{ fontSize: '11px', fontWeight: 700, color: '#0052FF', backgroundColor: '#EFF6FF', padding: '5px 11px', borderRadius: '9999px' }}>
                #TIA-{selectedCampaign.id?.replace('camp-', '406740') || '40674076'}
              </span>
            </div>

            {/* Main 2-Column Layout */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px', alignItems: 'start' }}>
              {/* LEFT MAIN CONTENT COLUMN */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* 1. Project Hero Header Card */}
                <div className="cd-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px', marginBottom: '12px' }}>
                    <div style={{ flex: '1 1 300px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
                        <span style={{ backgroundColor: '#DCFCE7', color: '#166534', fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: '9999px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#16A34A' }}></span>
                          Open for Applications
                        </span>
                        <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 500 }}>
                          Posted {selectedCampaign.postedAt}{selectedCampaign.applyBy ? ` • Apply by ${selectedCampaign.applyBy}` : ''}
                        </span>
                      </div>
                      <h1 style={{ fontSize: '21px', fontWeight: 700, color: '#0F172A', margin: '0 0 8px 0', lineHeight: 1.25, letterSpacing: '-0.02em' }}>
                        {selectedCampaign.title}
                      </h1>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#475569', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#166534', fontWeight: 700, backgroundColor: '#DCFCE7', padding: '2px 8px', borderRadius: '9999px' }}>
                          <Check size={11} strokeWidth={2.5} />
                          <span>Verified Client</span>
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          {selectedCampaign.countryCode && (
                            <img
                              src={`https://flagcdn.com/w40/${selectedCampaign.countryCode.toLowerCase()}.png`}
                              alt={selectedCampaign.country}
                              style={{ width: '15px', height: '11px', objectFit: 'cover', borderRadius: '2px' }}
                            />
                          )}
                          <span>{selectedCampaign.country}</span>
                        </span>
                        <span style={{ color: '#CBD5E1' }}>•</span>
                        <span>{selectedCampaign.language}</span>
                      </div>
                    </div>

                    {/* Payout & Deliverables Card */}
                    <div className="cd-payout-box">
                      <div style={{ fontSize: '28px', fontWeight: 800, color: '#0052FF', lineHeight: 1, letterSpacing: '-0.025em' }}>
                        {selectedCampaign.payoutAmount}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 500, marginTop: '4px' }}>
                        {selectedCampaign.payType || 'Fixed Pay'} • 100% Protected
                      </div>
                      <div style={{ fontSize: '12px', color: '#0F172A', fontWeight: 600, marginTop: '4px' }}>
                        {selectedCampaign.deliverablesSummary}
                      </div>
                    </div>
                  </div>

                  {/* Clean Borderless Segmented KPI Strip */}
                  {(() => {
                    const heroMatch = getMatchForCampaign(selectedCampaign);
                    return (
                  <div className="cd-intel-grid">
                    <div style={{ backgroundColor: '#FFFFFF', padding: '12px 10px', borderRadius: '14px', textAlign: 'center', border: '1px solid rgba(241, 245, 249, 0.9)', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.02)' }}>
                      <div style={{ fontSize: '16px', fontWeight: 500, color: '#0052FF', lineHeight: 1.25 }}>
                        {heroMatch.matchPct}%
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 400, marginTop: '4px' }}>
                        Profile Match
                      </div>
                    </div>
                    <div style={{ backgroundColor: '#FFFFFF', padding: '12px 10px', borderRadius: '14px', textAlign: 'center', border: '1px solid rgba(241, 245, 249, 0.9)', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.02)' }}>
                      <div style={{ fontSize: '16px', fontWeight: 500, color: '#0F172A', lineHeight: 1.25 }}>{selectedCampaign.creatorsApplied}</div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 400, marginTop: '4px' }}>Applicants</div>
                    </div>
                    <div style={{ backgroundColor: '#FFFFFF', padding: '12px 10px', borderRadius: '14px', textAlign: 'center', border: '1px solid rgba(241, 245, 249, 0.9)', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.02)' }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 500, color: '#0F172A', lineHeight: 1.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {String(selectedCampaign.projectTimeline || 'Dec 26 - Jan 11').replace(/,\s*\d{4}$/, '').replace('–', '-')}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 400, marginTop: '4px' }}>Timeline</div>
                    </div>
                    <div style={{ backgroundColor: '#FFFFFF', padding: '12px 10px', borderRadius: '14px', textAlign: 'center', border: '1px solid rgba(241, 245, 249, 0.9)', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.02)' }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#059669', lineHeight: 1.4 }}>100% Safe</div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 400, marginTop: '4px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                        <span>Protected Hold</span>
                        <InfoHint
                          title="TIA Payment Protection"
                          description="Brands reserve campaign budgets upfront via authorized payment gateway protection before production begins, ensuring payout once deliverables are approved."
                          size={11}
                        />
                      </div>
                    </div>
                  </div>
                    );
                  })()}
                </div>

                {/* Mobile-Only: Section 2 - How Your Profile Ranks & Apply Action */}
                <div className="tia-mobile-only" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {renderProfileRanksAndApplyWidget()}
                </div>

                {/* 2. Detailed Campaign Narrative & Scope of Work */}
                <div className="cd-card">
                  <h2 style={{ fontSize: '16.5px', fontWeight: 800, color: '#0F172A', margin: '0 0 10px 0' }}>
                    Campaign Overview & Creative Brief
                  </h2>
                  <p style={{ fontSize: '13px', color: '#334155', lineHeight: 1.6, margin: '0 0 14px 0' }}>
                    {selectedCampaign.description} We are seeking dynamic, authentic digital creators who have demonstrated high viewer engagement and aesthetic video production in {selectedCampaign.categories?.join(', ')}. The primary objective of this project is to craft captivating, native-feel content that drives high conversion, genuine community discussions, and click-throughs to the campaign tracking link.
                  </p>

                  <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', margin: '16px 0 8px 0' }}>
                    Selected Scope of Work
                  </h3>
                  <ul style={{ paddingLeft: '18px', margin: '0 0 16px 0', fontSize: '12.5px', color: '#334155', lineHeight: 1.65 }}>
                    {selectedCampaign.scopeOfWork && selectedCampaign.scopeOfWork.length > 0 ? (
                      selectedCampaign.scopeOfWork.map((scope: any, idx: number) => (
                        <li key={idx}><strong>{scope.title}:</strong> {scope.detail}</li>
                      ))
                    ) : (
                      <>
                        <li><strong>High-Resolution Deliverable:</strong> Produce high-quality content optimized for {selectedCampaign.socials?.join(', ') || 'social platforms'}.</li>
                        <li><strong>Integrated Storytelling:</strong> Seamlessly integrate project themes with authentic voiceover and hook in the first 3 seconds.</li>
                        <li><strong>Tracking & Attribution:</strong> Include dedicated UTM campaign link and pinned comment during the active campaign window.</li>
                        <li><strong>Compliance & Creative Quality:</strong> Deliver raw exports without third-party watermarks or copyrighted audio tracks.</li>
                      </>
                    )}
                  </ul>

                  <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', margin: '16px 0 8px 0' }}>
                    Content Directions & Aesthetic Guidelines
                  </h3>
                  <div className="cd-directions-grid">
                    <div style={{ padding: '4px 0' }}>
                      <div style={{ fontWeight: 700, fontSize: '12px', color: '#0F172A', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0052FF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                          <line x1="9" y1="9" x2="9.01" y2="9" />
                          <line x1="15" y1="9" x2="15.01" y2="9" />
                        </svg>
                        <span>Tone of Voice &amp; Mood</span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', lineHeight: 1.4 }}>
                        {selectedCampaign.contentDirections?.tone || 'Authentic, vibrant, conversational, and energetic. Avoid overly rehearsed corporate sales scripts.'}
                      </div>
                    </div>
                    <div style={{ padding: '4px 0' }}>
                      <div style={{ fontWeight: 700, fontSize: '12px', color: '#0F172A', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0052FF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <polygon points="23 7 16 12 23 17 23 7" />
                          <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                        </svg>
                        <span>Video &amp; Lighting Setup</span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', lineHeight: 1.4 }}>
                        {selectedCampaign.contentDirections?.videoSetup || 'Natural daylight or soft studio lighting. Sharp macro focus when showcasing details.'}
                      </div>
                    </div>
                    <div style={{ padding: '4px 0' }}>
                      <div style={{ fontWeight: 700, fontSize: '12px', color: '#0F172A', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0052FF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                          <line x1="7" y1="7" x2="7.01" y2="7" />
                        </svg>
                        <span>Hashtags &amp; Mentions</span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', lineHeight: 1.4 }}>
                        {selectedCampaign.contentDirections?.hashtags || `Include #CreatorCollab and #${selectedCampaign.categories?.[0]?.replace(/\s+/g, '') || 'Lifestyle'}2026 in caption.`}
                      </div>
                    </div>
                    <div style={{ padding: '4px 0' }}>
                      <div style={{ fontWeight: 700, fontSize: '12px', color: '#0F172A', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0052FF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                          <line x1="12" y1="19" x2="12" y2="23" />
                          <line x1="8" y1="23" x2="16" y2="23" />
                        </svg>
                        <span>Audio &amp; Voiceover</span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', lineHeight: 1.4 }}>
                        {selectedCampaign.contentDirections?.audio || 'Crystal-clear vocal recording with background ambient music mixed at -18dB. Subtitles mandatory.'}
                      </div>
                    </div>
                  </div>

                  <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', margin: '16px 0 8px 0' }}>
                    Client Expectations &amp; Milestone Schedule
                  </h3>
                  <div style={{ marginBottom: '16px', fontSize: '12px', color: '#1E3A8A', lineHeight: 1.55 }}>
                    <div style={{ fontWeight: 700, marginBottom: '4px' }}>Milestone Review Process:</div>
                    {selectedCampaign.milestones && selectedCampaign.milestones.length > 0 ? (
                      selectedCampaign.milestones.map((m: string, idx: number) => (
                        <div key={idx}>{m}</div>
                      ))
                    ) : (
                      <>
                        <div>1. <strong>Concept & Rough Cut:</strong> Due within 5 days of confirmation.</div>
                        <div>2. <strong>Client Review Window:</strong> Approval or revisions within 48 hours.</div>
                        <div>3. <strong>Final Publication:</strong> Post live on feed during peak hours ({selectedCampaign.projectTimeline}).</div>
                        <div>4. <strong>Analytics Verification:</strong> Submit reach insights after 7 days.</div>
                      </>
                    )}
                  </div>

                  <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', margin: '16px 0 8px 0' }}>
                    Campaign Terms & Payment Protection
                  </h3>
                  <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '12px 14px', fontSize: '12px', color: '#334155', lineHeight: 1.55 }}>
                    <ul style={{ paddingLeft: '16px', margin: 0 }}>
                      <li><strong>100% Payment Protection:</strong> Full {selectedCampaign.payoutAmount} secured through TIA verified settlement.</li>
                      <li><strong>Usage Rights:</strong> 90 days organic digital promotional distribution rights.</li>
                      <li><strong>Exclusivity:</strong> 30-day category exclusivity against direct competitors.</li>
                      <li><strong>Automated Disbursement:</strong> Funds released to your wallet upon automated URL verification.</li>
                    </ul>
                  </div>

                  {/* Skills / Niches Pill Chips */}
                  <div style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B' }}>Skills / Niches:</span>
                    {selectedCampaign.categories?.map((cat: string) => (
                      <span key={cat} style={{ fontSize: '11px', fontWeight: 600, color: '#0052FF', backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', padding: '2px 8px', borderRadius: '14px' }}>
                        {cat}
                      </span>
                    ))}
                    <span style={{ fontSize: '11px', fontWeight: 600, color: '#475569', backgroundColor: '#F1F5F9', padding: '2px 8px', borderRadius: '14px' }}>Instagram Reels</span>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: '#475569', backgroundColor: '#F1F5F9', padding: '2px 8px', borderRadius: '14px' }}>4K Video Editing</span>
                  </div>
                </div>
              </div>

              {/* RIGHT SIDEBAR COLUMN */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* 1. About the Client Card */}
                <div className="cd-card">
                  <h3 style={{ fontSize: '14.5px', fontWeight: 800, color: '#0F172A', margin: '0 0 12px 0' }}>
                    About the Client
                  </h3>
                  <div style={{ marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontWeight: 800, fontSize: '13.5px', color: '#0F172A' }}>
                        Verified Enterprise Client
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', color: '#059669', fontWeight: 800, backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', padding: '1px 5px', borderRadius: '4px' }}>
                        <Check size={10} strokeWidth={2.5} />
                        <span>Verified</span>
                      </span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                      {selectedCampaign.countryFlag} {selectedCampaign.country}
                    </div>
                  </div>

                  <div style={{ fontSize: '11.5px', color: '#D97706', fontWeight: 700, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Star size={12} fill="#F59E0B" color="#F59E0B" />
                    <span style={{ color: '#0F172A' }}>5.0</span>
                    <span style={{ color: '#64748B', fontWeight: 500 }}>(42 reviews)</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11.5px', color: '#475569', borderTop: '1px solid #F1F5F9', paddingTop: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#059669', fontWeight: 600 }}>
                      <Check size={12} strokeWidth={2.5} /> <span>Payment method verified</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#059669', fontWeight: 600 }}>
                      <Check size={12} strokeWidth={2.5} /> <span>Milestone deposit authorized</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      <span>Member since Mar 26, 2021</span>
                    </div>
                  </div>
                </div>

                {/* 2. Client Verification Checklist (Clean Green Outline SVG Vector Icons - Vertical Layout) */}
                <div className="cd-card">
                  <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', margin: '0 0 12px 0' }}>
                    Client Verification
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {/* Payment */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                        <line x1="1" y1="10" x2="23" y2="10" />
                      </svg>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Payment Verified</span>
                    </div>

                    {/* Email */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                        <polyline points="22,6 12,13 2,6" />
                      </svg>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Email Address Verified</span>
                    </div>

                    {/* Identity */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Identity Verified</span>
                    </div>

                    {/* Phone */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                      </svg>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Phone Number Verified</span>
                    </div>

                    {/* Deposit */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <polyline points="9 12 11 14 15 10" />
                      </svg>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Deposit Verified</span>
                    </div>
                  </div>
                </div>

                {/* Desktop-Only: How Your Profile Ranks & Apply Action */}
                <div className="tia-desktop-only" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {renderProfileRanksAndApplyWidget()}
                </div>

                {/* 5. Other Campaigns from this Client */}
                <div className="cd-card">
                  <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', margin: '0 0 10px 0' }}>
                    Other jobs from this client
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(selectedCampaign.otherJobs || [
                      { title: 'Summer Lifestyle Reel Launch', payout: '$850 Fixed Pay' },
                      { title: 'YouTube Product Integration', payout: '$1,400 Fixed Pay' },
                      { title: '24-Hour Story Takeover & Review', payout: '$450 Fixed Pay' }
                    ]).map((job: any, idx: number, arr: any[]) => (
                      <div key={idx} style={{ borderBottom: idx < arr.length - 1 ? '1px solid #F1F5F9' : 'none', paddingBottom: idx < arr.length - 1 ? '6px' : '0' }}>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A' }}>{job.title}</div>
                        <div style={{ fontSize: '11px', color: '#0052FF', fontWeight: 700, marginTop: '2px' }}>{job.payout}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div>
            {/* High-End Match Booster Banner (Only shown if no social account is connected, and dismissible with ✕) */}
            {showMatchBanner && !socialAccounts.some((a) => a.connected) && (
              <div
                style={{
                  background: 'linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 60%, #EFF6FF 100%)',
                  border: '1px solid #E2E8F0',
                  borderRadius: '16px',
                  padding: '20px 48px 20px 24px',
                  marginBottom: '20px',
                  boxShadow: '0 2px 10px rgba(0, 0, 0, 0.02)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '18px',
                  position: 'relative',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: '1 1 380px' }}>
                  {/* Overlapping Social Badges */}
                  <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', border: '2px solid #FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', boxShadow: '0 2px 6px rgba(0,0,0,0.06)', zIndex: 2 }}>
                      <InstagramIcon size={18} />
                    </div>
                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', border: '2px solid #FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', boxShadow: '0 2px 6px rgba(0,0,0,0.06)', marginLeft: '-10px', zIndex: 1 }}>
                      <YouTubeIcon size={18} />
                    </div>
                  </div>

                  <div>
                    <h2 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', margin: '0 0 3px 0', lineHeight: 1.35 }}>
                      We&apos;re actively searching for your perfect campaign!
                    </h2>
                    <p style={{ fontSize: '12.5px', color: '#64748B', margin: 0, lineHeight: 1.45 }}>
                      The more socials you link, the better the chances of finding the right fit for your audience and style.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleTabChange('social-media')}
                  style={{
                    backgroundColor: '#0052FF',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '11px 22px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 2px 10px rgba(0, 82, 255, 0.25)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span>Connect Socials</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>

                {/* Dismiss Button ✕ */}
                <button
                  type="button"
                  onClick={() => setShowMatchBanner(false)}
                  title="Hide banner"
                  aria-label="Hide banner"
                  style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    width: '26px',
                    height: '26px',
                    borderRadius: '50%',
                    border: 'none',
                    backgroundColor: 'transparent',
                    color: '#94A3B8',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#F1F5F9';
                    e.currentTarget.style.color = '#0F172A';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.color = '#94A3B8';
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            )}

            {/* Embedded CSS for seamless desktop/mobile filter responsiveness & moving Best Match perimeter glow */}
            <style>{`
              @keyframes tiaBestMatchOrbit {
                0% {
                  transform: translate(-50%, -50%) rotate(0deg);
                }
                100% {
                  transform: translate(-50%, -50%) rotate(360deg);
                }
              }
              .tia-best-match-wrap {
                position: relative;
                border-radius: 20px;
                padding: 2.5px;
                display: flex;
                flex-direction: column;
                height: 100%;
                box-sizing: border-box;
                transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1);
              }
              .tia-best-match-wrap:hover {
                transform: translateY(-3px);
              }
              .tia-best-match-wrap .upfluence-card:hover {
                transform: none !important;
                box-shadow: none !important;
              }
              .tia-best-match-orbit-spinner {
                position: absolute;
                top: 50%;
                left: 50%;
                width: 260%;
                height: 0;
                padding-bottom: 260%;
                background: conic-gradient(
                  from 0deg,
                  rgba(0, 82, 255, 0.06) 0deg,
                  rgba(59, 130, 246, 0.24) 50deg,
                  #0052FF 115deg,
                  #2563EB 150deg,
                  #60A5FA 178deg,
                  rgba(96, 165, 250, 0.26) 215deg,
                  rgba(0, 82, 255, 0.06) 260deg,
                  rgba(0, 82, 255, 0.06) 360deg
                );
                animation: tiaBestMatchOrbit 3.4s linear infinite;
                will-change: transform;
              }
              @media (prefers-reduced-motion: reduce) {
                .tia-best-match-orbit-spinner {
                  animation: none !important;
                }
              }
              @media (max-width: 768px) {
                .tia-filter-desktop-group {
                  display: none !important;
                }
                .tia-filter-desktop-chips {
                  display: none !important;
                }
                .tia-filter-btn-mobile {
                  display: inline-flex !important;
                }
                .tia-greeting-row {
                  gap: 18px !important;
                  margin-bottom: 20px !important;
                }
                .tia-greeting-title {
                  font-size: 29px !important;
                  font-weight: 500 !important;
                  letter-spacing: -0.025em !important;
                  line-height: 1.15 !important;
                  color: #0F172A !important;
                  margin-bottom: 8px !important;
                }
                .tia-greeting-subtitle {
                  font-size: 13.5px !important;
                  color: #64748B !important;
                  font-weight: 400 !important;
                }
                .tia-hashes-bar {
                  width: 100% !important;
                  justify-content: space-between !important;
                  background-color: transparent !important;
                  box-shadow: none !important;
                  padding: 6px 0 4px 0 !important;
                  border-radius: 0 !important;
                  box-sizing: border-box !important;
                }
                .tia-hashes-left {
                  gap: 5px !important;
                }
                .tia-hash-icon-box {
                  width: auto !important;
                  height: auto !important;
                  background-color: transparent !important;
                  border-radius: 0 !important;
                  transform: skewX(-8deg) scale(1.18);
                }
                .tia-hash-label {
                  font-size: 19.5px !important;
                  font-weight: 700 !important;
                  font-style: italic !important;
                  color: #0F172A !important;
                  letter-spacing: -0.015em !important;
                }
                .tia-search-input {
                  min-height: 48px !important;
                  border-radius: 9999px !important;
                  background: linear-gradient(135deg, rgba(255, 255, 255, 0.62) 0%, rgba(255, 255, 255, 0.28) 100%) !important;
                  border: 1px solid rgba(255, 255, 255, 0.78) !important;
                  backdrop-filter: blur(18px) saturate(160%) !important;
                  -webkit-backdrop-filter: blur(18px) saturate(160%) !important;
                  padding: 13px 36px 13px 40px !important;
                  font-size: 14px !important;
                  box-shadow: inset 0 1px 1.5px rgba(255, 255, 255, 0.85), 0 4px 16px rgba(15, 23, 42, 0.06) !important;
                }
                .tia-search-input::placeholder {
                  color: #475569 !important;
                }
              }
              @media (min-width: 769px) {
                .tia-filter-desktop-group {
                  display: flex !important;
                }
                .tia-filter-desktop-chips {
                  display: flex !important;
                }
                .tia-filter-btn-mobile {
                  display: none !important;
                }
                .tia-filter-mobile-panel {
                  display: none !important;
                }
              }
            `}</style>

            {/* Dynamic Time-Aware Personalized Greeting Header + Low Hashes Buy Bar */}
            <div className="tia-greeting-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '14px' }}>
              <div>
                <h3 className="tia-greeting-title" style={{ fontSize: '21px', fontWeight: 700, color: '#0F172A', margin: '0 0 3px 0', letterSpacing: '-0.02em' }}>
                  {dynamicGreeting.title}
                </h3>
                <p className="tia-greeting-subtitle" style={{ fontSize: '13.5px', color: '#64748B', margin: 0, fontWeight: 500, lineHeight: 1.45 }}>
                  {dynamicGreeting.subtitle}
                </p>
              </div>

              {/* Buy Hash Bar: Visible when application hashes are low (<= 1) */}
              {applyCredits <= 1 && (
                <div
                  className="tia-hashes-bar"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '12px',
                    backgroundColor: '#FFFFFF',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '8px 14px',
                    boxShadow: '0 2px 8px rgba(0, 82, 255, 0.06)',
                  }}
                >
                  <div className="tia-hashes-left" style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <div
                      className="tia-hash-icon-box"
                      style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '8px',
                        backgroundColor: '#EFF6FF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#0052FF',
                      }}
                    >
                      <HashIcon size={15} color="#0052FF" />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <span
                        className="tia-hash-label"
                        style={{
                          fontSize: '12.5px',
                          fontWeight: 800,
                          color: applyCredits === 0 ? '#DC2626' : '#1E40AF',
                        }}
                      >
                        {applyCredits === 0 ? '0 Hashes Left' : '1 Hash Remaining'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('payments');
                      setShowCreditsStoreView(true);
                      router.replace('/creator?tab=payments');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    style={{
                      backgroundColor: '#0052FF',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '9999px',
                      padding: '7px 15px',
                      fontSize: '12px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      boxShadow: '0 2px 8px rgba(0, 82, 255, 0.25)',
                      transition: 'all 0.15s ease',
                      whiteSpace: 'nowrap',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#0040D6';
                      e.currentTarget.style.transform = 'translateY(-1px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '#0052FF';
                      e.currentTarget.style.transform = 'none';
                    }}
                  >
                    <span>+ Buy Hash</span>
                  </button>
                </div>
              )}
            </div>

            {/* Search, Filter & Sort Toolbar (Clean, Responsive) */}
            <div
              style={{
                marginBottom: '18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              {/* Row 1: Search Input + Mobile Filter Button + Desktop Select Dropdowns */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  width: '100%',
                }}
              >
                {/* Search Input */}
                <div
                  style={{
                    position: 'relative',
                    flex: '1',
                    minWidth: '0',
                  }}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#64748B"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      position: 'absolute',
                      left: '14px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      pointerEvents: 'none',
                      zIndex: 2,
                    }}
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    type="text"
                    className="tia-search-input"
                    value={localSearchInput}
                    onChange={(e) => setLocalSearchInput(e.target.value)}
                    placeholder="Search campaigns..."
                    style={{
                      width: '100%',
                      minHeight: '42px',
                      padding: '10px 32px 10px 36px',
                      fontSize: '13.5px',
                      fontWeight: 500,
                      color: '#0F172A',
                      backgroundColor: '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      outline: 'none',
                      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
                      transition: 'all 0.15s ease',
                    }}
                  />
                  {localSearchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocalSearchInput('');
                        setSearchQuery('');
                      }}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: '#94A3B8',
                        cursor: 'pointer',
                        fontSize: '12px',
                        padding: '2px',
                      }}
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Mobile Filter Toggle Button (Compact Icon Button) */}
                <button
                  type="button"
                  aria-label="Filter campaigns"
                  onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
                  className="tia-filter-btn-mobile"
                  style={{
                    position: 'relative',
                    width: '40px',
                    height: '40px',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: activeFiltersCount > 0 || mobileFilterOpen ? '#0052FF' : '#475569',
                    backgroundColor: activeFiltersCount > 0 || mobileFilterOpen ? '#EFF6FF' : '#FFFFFF',
                    border: 'none',
                    borderRadius: '11px',
                    outline: 'none',
                    cursor: 'pointer',
                    boxShadow: '0 2px 10px rgba(15, 23, 42, 0.07)',
                    transition: 'all 0.15s ease',
                    flexShrink: 0,
                  }}
                >
                  <SlidersIcon size={16} color={activeFiltersCount > 0 || mobileFilterOpen ? '#0052FF' : '#475569'} />
                  {activeFiltersCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '-4px',
                        right: '-4px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minWidth: '16px',
                        height: '16px',
                        padding: '0 3px',
                        fontSize: '9.5px',
                        fontWeight: 700,
                        color: '#FFFFFF',
                        backgroundColor: '#0052FF',
                        borderRadius: '10px',
                        border: '2px solid #FFFFFF',
                      }}
                    >
                      {activeFiltersCount}
                    </span>
                  )}
                </button>

                {/* Desktop-Only Filter Group */}
                <div
                  className="tia-filter-desktop-group"
                  style={{
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  {/* Custom Country Filter Dropdown with Real Flag SVGs */}
                  <div id="country-filter-dropdown-container" style={{ position: 'relative' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setCountryDropdownOpen(!countryDropdownOpen);
                        setCountrySearchQuery('');
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: selectedCountry === 'ALL' ? '4px' : '8px',
                        padding: '8px 12px',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: selectedCountry !== 'ALL' ? '#0052FF' : '#334155',
                        backgroundColor: selectedCountry !== 'ALL' ? '#EFF6FF' : '#FFFFFF',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        outline: 'none',
                        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
                        transition: 'all 0.15s ease',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {selectedCountry !== 'ALL' && <CountryFlag code={selectedCountry} size={17} />}
                      <span>
                        {filterCountries.find((c) => c.code === selectedCountry)?.label || 'All Countries'}
                      </span>
                      <svg
                        width="10"
                        height="10"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke={selectedCountry !== 'ALL' ? '#0052FF' : '#94A3B8'}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{
                          transform: countryDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.15s ease',
                          marginLeft: '2px',
                        }}
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>

                    {/* Dropdown Menu */}
                    {countryDropdownOpen && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 4px)',
                          left: 0,
                          width: '230px',
                          backgroundColor: '#FFFFFF',
                          borderRadius: '10px',
                          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)',
                          border: '1px solid #E2E8F0',
                          padding: '6px',
                          zIndex: 100,
                        }}
                      >
                        {/* Search box inside dropdown */}
                        <div style={{ padding: '2px 4px 6px 4px', borderBottom: '1px solid #F1F5F9', marginBottom: '4px' }}>
                          <input
                            type="text"
                            value={countrySearchQuery}
                            onChange={(e) => setCountrySearchQuery(e.target.value)}
                            placeholder="Search country..."
                            autoFocus
                            style={{
                              width: '100%',
                              padding: '6px 8px',
                              fontSize: '12px',
                              color: '#0F172A',
                              backgroundColor: '#F8FAFC',
                              border: '1px solid #E2E8F0',
                              borderRadius: '6px',
                              outline: 'none',
                            }}
                          />
                        </div>

                        <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                          {filterCountries
                            .filter((c) =>
                              c.label.toLowerCase().includes(countrySearchQuery.toLowerCase()) ||
                              c.code.toLowerCase().includes(countrySearchQuery.toLowerCase())
                            )
                            .map((c) => {
                              const isSelected = selectedCountry === c.code;
                              return (
                                <button
                                  key={c.code}
                                  type="button"
                                  onClick={() => {
                                    setSelectedCountry(c.code);
                                    setCountryDropdownOpen(false);
                                    setCountrySearchQuery('');
                                  }}
                                  style={{
                                    width: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '8px',
                                    padding: '7px 8px',
                                    fontSize: '12px',
                                    fontWeight: isSelected ? 700 : 500,
                                    color: isSelected ? '#0052FF' : '#334155',
                                    backgroundColor: isSelected ? '#EFF6FF' : 'transparent',
                                    border: 'none',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                    transition: 'background-color 0.1s ease',
                                  }}
                                  onMouseEnter={(e) => {
                                    if (!isSelected) e.currentTarget.style.backgroundColor = '#F8FAFC';
                                  }}
                                  onMouseLeave={(e) => {
                                    if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: c.code === 'ALL' ? '0px' : '8px' }}>
                                    {c.code !== 'ALL' && <CountryFlag code={c.code} size={17} />}
                                    <span>{c.label}</span>
                                  </div>
                                  {isSelected && (
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0052FF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                  )}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Commercial Type Filter */}
                  <select
                    value={selectedCommercialType}
                    onChange={(e) => setSelectedCommercialType(e.target.value)}
                    style={{
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      color: selectedCommercialType !== 'ALL' ? '#0052FF' : '#334155',
                      backgroundColor: selectedCommercialType !== 'ALL' ? '#EFF6FF' : '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      outline: 'none',
                      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
                    }}
                  >
                    <option value="ALL">All Deal Types</option>
                    <option value="FLAT_FEE">Guaranteed Fixed Pay</option>
                    <option value="COMMISSION">Commission % + Bonus</option>
                  </select>

                  {/* Sort By Dropdown */}
                  <select
                    value={sortBy}
                    onChange={(e: any) => setSortBy(e.target.value)}
                    style={{
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      color: '#334155',
                      backgroundColor: '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      outline: 'none',
                      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
                    }}
                  >
                    <option value="success_rate">Sort: Highest Match</option>
                    <option value="payout_high">Sort: Highest Payout (₹ / $)</option>
                    <option value="applicants">Sort: Most Popular</option>
                    <option value="newest">Sort: Recently Posted</option>
                  </select>

                  {/* Advanced Filters Drawer Toggle Button */}
                  <button
                    type="button"
                    onClick={() => setAdvancedFilterExpanded(!advancedFilterExpanded)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 13px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      color: advancedFilterExpanded || activeAdvancedCount > 0 ? '#0052FF' : '#475569',
                      backgroundColor: advancedFilterExpanded || activeAdvancedCount > 0 ? '#EFF6FF' : '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      outline: 'none',
                      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
                      transition: 'all 0.15s ease',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <SlidersIcon size={14} color={advancedFilterExpanded || activeAdvancedCount > 0 ? '#0052FF' : '#475569'} />
                    <span>Filters</span>
                    {activeAdvancedCount > 0 && (
                      <span
                        style={{
                          backgroundColor: '#0052FF',
                          color: '#FFFFFF',
                          fontSize: '10px',
                          fontWeight: 800,
                          padding: '1px 6px',
                          borderRadius: '10px',
                          marginLeft: '2px',
                        }}
                      >
                        {activeAdvancedCount}
                      </span>
                    )}
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={advancedFilterExpanded || activeAdvancedCount > 0 ? '#0052FF' : '#94A3B8'}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{
                        transform: advancedFilterExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.15s ease',
                      }}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Row 2: Category Quick Chips Carousel (Desktop & Mobile) */}
              <div
                className="tia-filter-desktop-chips"
                style={{
                  alignItems: 'center',
                  gap: '6px',
                  overflowX: 'auto',
                  paddingBottom: '4px',
                  scrollbarWidth: 'none',
                }}
              >
                {filterCategories.map((cat) => {
                  const isSelected = selectedCategory === cat.id;
                  const matchingCount =
                    cat.id === 'ALL'
                      ? campaigns.length
                      : campaigns.filter((c) =>
                          c.categories.some((k: any) => k.toLowerCase().includes(cat.id.toLowerCase()))
                        ).length;

                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 13px',
                        fontSize: '12px',
                        fontWeight: isSelected ? 700 : 500,
                        color: isSelected ? '#0052FF' : '#475569',
                        backgroundColor: isSelected ? '#EFF6FF' : '#FFFFFF',
                        border: 'none',
                        outline: 'none',
                        borderRadius: '20px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        boxShadow: isSelected ? '0 2px 6px rgba(0, 82, 255, 0.12)' : '0 1px 2px rgba(15, 23, 42, 0.04)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <span>{cat.label}</span>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: '8px',
                          backgroundColor: isSelected ? '#DBEAFE' : '#F1F5F9',
                          color: isSelected ? '#0052FF' : '#94A3B8',
                        }}
                      >
                        {matchingCount}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Row 3: Advanced Filter Expandable Panel */}
              {advancedFilterExpanded && (
                <div
                  style={{
                    backgroundColor: '#F8FAFC',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '16px 18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                    marginTop: '2px',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                    animation: 'fadeIn 0.2s ease',
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                    {/* Platform Selector */}
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                        Social Platform
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {filterPlatforms.map((p) => {
                          const isSelected = selectedPlatform === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setSelectedPlatform(p.id)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '6px 11px',
                                fontSize: '11.5px',
                                fontWeight: isSelected ? 700 : 500,
                                color: isSelected ? '#0052FF' : '#334155',
                                backgroundColor: isSelected ? '#EFF6FF' : '#FFFFFF',
                                border: 'none',
                                outline: 'none',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                                transition: 'all 0.12s ease',
                              }}
                            >
                              {renderFilterPlatformIcon(p.id, isSelected)}
                              <span>{p.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Payout Range Selector */}
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                        Payout / Budget Tier
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {filterBudgetTiers.map((b) => {
                          const isSelected = selectedBudgetTier === b.id;
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => setSelectedBudgetTier(b.id)}
                              style={{
                                padding: '6px 11px',
                                fontSize: '11.5px',
                                fontWeight: isSelected ? 700 : 500,
                                color: isSelected ? '#0052FF' : '#334155',
                                backgroundColor: isSelected ? '#EFF6FF' : '#FFFFFF',
                                border: 'none',
                                outline: 'none',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                                transition: 'all 0.12s ease',
                              }}
                            >
                              {b.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Opportunity / Match Level */}
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                        Opportunity & Match Level
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {filterMatchTiers.map((m) => {
                          const isSelected = selectedSuccessFilter === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setSelectedSuccessFilter(m.id)}
                              style={{
                                padding: '6px 11px',
                                fontSize: '11.5px',
                                fontWeight: isSelected ? 700 : 500,
                                color: isSelected ? '#0052FF' : '#334155',
                                backgroundColor: isSelected ? '#EFF6FF' : '#FFFFFF',
                                border: 'none',
                                outline: 'none',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                                transition: 'all 0.12s ease',
                              }}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Panel Footer */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #E2E8F0', paddingTop: '10px' }}>
                    <span style={{ fontSize: '12px', color: '#64748B', fontWeight: 500 }}>
                      Showing <strong>{filteredCampaigns.length}</strong> of {campaigns.length} campaigns
                    </span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#EF4444',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            padding: '4px 8px',
                          }}
                        >
                          Clear all filters
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setAdvancedFilterExpanded(false)}
                        style={{
                          backgroundColor: '#0052FF',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '6px 14px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Apply Filters
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Row 4: Active Filter Chips Bar (When filters are applied) */}
              {hasActiveFilters && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                    paddingTop: '2px',
                  }}
                >
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#64748B' }}>
                    Active filters:
                  </span>

                  {searchQuery.trim() && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        backgroundColor: '#F1F5F9',
                        color: '#0F172A',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: '6px',
                      }}
                    >
                      Search: &ldquo;{searchQuery}&rdquo;
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        style={{ background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer', padding: 0, fontSize: '12px' }}
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  {selectedCategory !== 'ALL' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        backgroundColor: '#EFF6FF',
                        color: '#0052FF',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: '6px',
                      }}
                    >
                      Niche: {filterCategories.find((c) => c.id === selectedCategory)?.label}
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('ALL')}
                        style={{ background: 'none', border: 'none', color: '#0052FF', cursor: 'pointer', padding: 0, fontSize: '12px' }}
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  {selectedCountry !== 'ALL' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        backgroundColor: '#EFF6FF',
                        color: '#0052FF',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: '6px',
                      }}
                    >
                      Country: {filterCountries.find((c) => c.code === selectedCountry)?.label}
                      <button
                        type="button"
                        onClick={() => setSelectedCountry('ALL')}
                        style={{ background: 'none', border: 'none', color: '#0052FF', cursor: 'pointer', padding: 0, fontSize: '12px' }}
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  {selectedCommercialType !== 'ALL' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        backgroundColor: '#EFF6FF',
                        color: '#0052FF',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: '6px',
                      }}
                    >
                      Deal: {selectedCommercialType === 'FLAT_FEE' ? 'Guaranteed Fixed' : 'Commission %'}
                      <button
                        type="button"
                        onClick={() => setSelectedCommercialType('ALL')}
                        style={{ background: 'none', border: 'none', color: '#0052FF', cursor: 'pointer', padding: 0, fontSize: '12px' }}
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  {selectedPlatform !== 'ALL' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        backgroundColor: '#EFF6FF',
                        color: '#0052FF',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: '6px',
                      }}
                    >
                      Platform: {filterPlatforms.find((p) => p.id === selectedPlatform)?.label}
                      <button
                        type="button"
                        onClick={() => setSelectedPlatform('ALL')}
                        style={{ background: 'none', border: 'none', color: '#0052FF', cursor: 'pointer', padding: 0, fontSize: '12px' }}
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  {selectedBudgetTier !== 'ALL' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        backgroundColor: '#EFF6FF',
                        color: '#0052FF',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: '6px',
                      }}
                    >
                      Budget: {filterBudgetTiers.find((b) => b.id === selectedBudgetTier)?.label}
                      <button
                        type="button"
                        onClick={() => setSelectedBudgetTier('ALL')}
                        style={{ background: 'none', border: 'none', color: '#0052FF', cursor: 'pointer', padding: 0, fontSize: '12px' }}
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  {selectedSuccessFilter !== 'ALL' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        backgroundColor: '#EFF6FF',
                        color: '#0052FF',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: '6px',
                      }}
                    >
                      Level: {filterMatchTiers.find((m) => m.id === selectedSuccessFilter)?.label}
                      <button
                        type="button"
                        onClick={() => setSelectedSuccessFilter('ALL')}
                        style={{ background: 'none', border: 'none', color: '#0052FF', cursor: 'pointer', padding: 0, fontSize: '12px' }}
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={resetFilters}
                    style={{
                      padding: '3px 9px',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#EF4444',
                      backgroundColor: '#FEF2F2',
                      border: '1px solid #FECACA',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      marginLeft: 'auto',
                    }}
                  >
                    Reset all filters ({activeFiltersCount})
                  </button>
                </div>
              )}

              {/* Mobile Filter Collapsible Panel (Rendered only on Mobile when toggled) */}
              {mobileFilterOpen && (
                <div
                  className="tia-filter-mobile-panel"
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: 'none',
                    borderRadius: '14px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                    boxShadow: '0 6px 20px rgba(15, 23, 42, 0.08)',
                  }}
                >
                  {/* Header */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <SlidersIcon size={14} color="#0052FF" />
                      <span style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>Advanced Filters</span>
                      {activeFiltersCount > 0 && (
                        <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#0052FF', backgroundColor: '#EFF6FF', padding: '2px 7px', borderRadius: '10px' }}>
                          {activeFiltersCount} active
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#EF4444',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            padding: '2px',
                          }}
                        >
                          Reset all
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setMobileFilterOpen(false)}
                        style={{
                          background: '#F1F5F9',
                          border: 'none',
                          borderRadius: '50%',
                          width: '24px',
                          height: '24px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#64748B',
                          fontSize: '12px',
                          cursor: 'pointer',
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {/* Dropdowns Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    {/* Deal Type */}
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#64748B', marginBottom: '4px' }}>
                        Deal Type
                      </label>
                      <select
                        value={selectedCommercialType}
                        onChange={(e) => setSelectedCommercialType(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '9px 10px',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: '#334155',
                          backgroundColor: '#F1F5F9',
                          border: 'none',
                          borderRadius: '8px',
                          outline: 'none',
                        }}
                      >
                        <option value="ALL">All Deals</option>
                        <option value="FLAT_FEE">Fixed Pay</option>
                        <option value="COMMISSION">Commission %</option>
                      </select>
                    </div>

                    {/* Sort By */}
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#64748B', marginBottom: '4px' }}>
                        Sort By
                      </label>
                      <select
                        value={sortBy}
                        onChange={(e: any) => setSortBy(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '9px 10px',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: '#334155',
                          backgroundColor: '#F1F5F9',
                          border: 'none',
                          borderRadius: '8px',
                          outline: 'none',
                        }}
                      >
                        <option value="success_rate">Highest Match</option>
                        <option value="payout_high">Highest Payout</option>
                        <option value="applicants">Most Popular</option>
                        <option value="newest">Newest</option>
                      </select>
                    </div>
                  </div>

                  {/* Social Platform Filter */}
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#64748B', marginBottom: '6px' }}>
                      Social Platform
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {filterPlatforms.map((p) => {
                        const isSelected = selectedPlatform === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setSelectedPlatform(p.id)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '6px 10px',
                              fontSize: '11.5px',
                              fontWeight: isSelected ? 700 : 500,
                              color: isSelected ? '#0052FF' : '#334155',
                              backgroundColor: isSelected ? '#EFF6FF' : '#F1F5F9',
                              border: 'none',
                              outline: 'none',
                              borderRadius: '8px',
                              cursor: 'pointer',
                            }}
                          >
                            {renderFilterPlatformIcon(p.id, isSelected)}
                            <span>{p.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Payout Range Filter */}
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#64748B', marginBottom: '6px' }}>
                      Budget / Payout
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {filterBudgetTiers.map((b) => {
                        const isSelected = selectedBudgetTier === b.id;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSelectedBudgetTier(b.id)}
                            style={{
                              padding: '6px 10px',
                              fontSize: '11.5px',
                              fontWeight: isSelected ? 700 : 500,
                              color: isSelected ? '#0052FF' : '#334155',
                              backgroundColor: isSelected ? '#EFF6FF' : '#F1F5F9',
                              border: 'none',
                              outline: 'none',
                              borderRadius: '8px',
                              cursor: 'pointer',
                            }}
                          >
                            {b.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Country Selector */}
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#64748B', marginBottom: '4px' }}>
                      Country ({filterCountries.length} Countries)
                    </label>
                    <select
                      value={selectedCountry}
                      onChange={(e) => setSelectedCountry(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '9px 10px',
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#334155',
                        backgroundColor: '#F1F5F9',
                        border: 'none',
                        borderRadius: '8px',
                        outline: 'none',
                      }}
                    >
                      {filterCountries.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Categories / Niches */}
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#64748B', marginBottom: '6px' }}>
                      Niche / Category
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {filterCategories.map((cat) => {
                        const isSelected = selectedCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedCategory(cat.id)}
                            style={{
                              padding: '5px 11px',
                              fontSize: '11px',
                              fontWeight: isSelected ? 700 : 500,
                              color: isSelected ? '#0052FF' : '#64748B',
                              backgroundColor: isSelected ? '#EFF6FF' : '#F8FAFC',
                              border: 'none',
                              outline: 'none',
                              borderRadius: '16px',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Apply Button */}
                  <button
                    type="button"
                    onClick={() => setMobileFilterOpen(false)}
                    style={{
                      width: '100%',
                      padding: '10px',
                      backgroundColor: '#0052FF',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      marginTop: '4px',
                    }}
                  >
                    View Results ({filteredCampaigns.length})
                  </button>
                </div>
              )}
            </div>

            {/* Exact Reference-Matched Clean Cards Grid */}
            {filteredCampaigns.length === 0 ? (
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  border: '1px dashed #CBD5E1',
                  borderRadius: '16px',
                  padding: '48px 24px',
                  textAlign: 'center',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px', color: '#94A3B8' }}>
                  <Search size={30} strokeWidth={1.8} />
                </div>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A', margin: '0 0 6px 0' }}>
                  No campaigns match your filters
                </h4>
                <p style={{ fontSize: '13px', color: '#64748B', margin: '0 0 16px 0' }}>
                  Try changing your search terms, selecting a different niche, or clearing your active filters.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  style={{
                    backgroundColor: '#0052FF',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 18px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
                  gap: '20px',
                }}
              >
                {filteredCampaigns.map((camp, cIndex) => {
                  const isSaved = Boolean(savedCampaignIds[camp.id]);
                  const cleanBrandName = String(camp.brandName || '').replace(/\s*\(Verified\)\s*/i, '');
                  const shortLang = (() => {
                    const langMap: Record<string, string> = {
                      English: 'EN',
                      Italian: 'IT',
                      Hindi: 'HI',
                      Spanish: 'ES',
                      French: 'FR',
                      German: 'DE',
                      Portuguese: 'PT',
                      Japanese: 'JA',
                      Korean: 'KO',
                      Arabic: 'AR',
                    };
                    const parts = String(camp.language || 'English').split('/').map((s) => s.trim()).filter(Boolean);
                    return parts.map((p) => langMap[p] || p).join(' / ');
                  })();
                  const shortTimeline = (() => {
                    const raw = String(camp.projectTimeline || 'Dec 26 – Jan 11, 2027');
                    const m = raw.match(/^([A-Za-z]+\s+\d+)\s*[–-]\s*([A-Za-z]+)\s+(\d+)(?:,\s*\d{4})?$/);
                    if (m && m[1].startsWith(m[2])) {
                      return `${m[1]} – ${m[3]}`;
                    }
                    return raw.replace(/,\s*\d{4}$/, '');
                  })();
                  const applyByDate = (() => {
                    if (camp.applyBy) {
                      return String(camp.applyBy).replace(/,\s*\d{4}.*$/, '').trim();
                    }
                    const parsed = new Date(String(camp.postedAt || '').split('•')[0].trim());
                    if (!Number.isNaN(parsed.getTime())) {
                      const deadline = new Date(parsed.getTime() + 7 * 86400000);
                      return deadline.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    }
                    return 'Dec 22';
                  })();
                  const deliverableItems = String(camp.deliverablesSummary || '7 Posts • 7 Stories • 7 Reels')
                    .split('•')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const cardMatch = getMatchForCampaign(camp);
                  const alreadyApplied = isCampaignApplied(camp);
                  const isCardBestMatch =
                    hasConnectedSocialForMatch && !alreadyApplied && camp.id === spotlightHighlightId;
                  const cardVisuals = getAnonymousCampaignVisuals(String(camp.id || cleanBrandName));

                  const cardElement = (
                  <div
                    key={isCardBestMatch ? undefined : camp.id}
                    className="upfluence-card"
                    style={{
                      backgroundColor: '#FFFFFF',
                      border: isCardBestMatch ? 'none' : '1px solid #E2E8F0',
                      borderRadius: isCardBestMatch ? '17.5px' : '18px',
                      position: 'relative',
                      zIndex: 2,
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      ...(isCardBestMatch ? {} : { boxShadow: '0 2px 12px rgba(15, 23, 42, 0.05)' }),
                      overflow: 'hidden',
                      cursor: 'default',
                    }}
                  >
                    {/* Top Cover Mesh (non-reversible abstract gradient, no image URL in DOM) */}
                    <div
                      style={{
                        height: '132px',
                        position: 'relative',
                        backgroundColor: '#E2E8F0',
                        backgroundImage: cardVisuals.cover,
                        overflow: 'hidden',
                      }}
                    >

                      {/* Top-Left Pill Badges: Verified + Best Match Side by Side */}
                      <div
                        style={{
                          position: 'absolute',
                          top: '12px',
                          left: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          zIndex: 2,
                        }}
                      >
                        <div
                          title={camp.commercialLabel || 'Payment verified by client'}
                          style={{
                            backgroundColor: 'rgba(220, 252, 231, 0.90)',
                            backdropFilter: 'blur(8px)',
                            WebkitBackdropFilter: 'blur(8px)',
                            color: '#166534',
                            padding: '5px 10px',
                            borderRadius: '10px',
                            fontSize: '12px',
                            fontWeight: 600,
                            letterSpacing: '-0.01em',
                            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#166534" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                          <span>Verified</span>
                        </div>

                        {isCardBestMatch && (
                          <div
                            style={{
                              backgroundColor: 'rgba(224, 231, 255, 0.90)',
                              backdropFilter: 'blur(8px)',
                              WebkitBackdropFilter: 'blur(8px)',
                              color: '#3730A3',
                              padding: '5px 10px',
                              borderRadius: '10px',
                              fontSize: '12px',
                              fontWeight: 600,
                              letterSpacing: '-0.01em',
                              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="#4338CA" stroke="#4338CA" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg>
                            <span>
                              {cardMatch.isBestMatch
                                ? 'Best Match'
                                : cardMatch.isClosestMatch
                                ? 'Closest Match'
                                : 'Top Match'}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Card Content Body */}
                    <div style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                      {/* Brand Header Row: Logo Tile + Brand Name + Blue Tick + Dot-Separated Niches */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                        <div
                          aria-hidden="true"
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '10px',
                            backgroundColor: '#FFFFFF',
                            border: '1px solid #E2E8F0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '5px',
                            flexShrink: 0,
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              borderRadius: '7px',
                              backgroundImage: `radial-gradient(circle at 48% 50%, ${cardVisuals.orbPrimary} 0%, ${cardVisuals.orbSecondary} 48%, rgba(255,255,255,0) 76%)`,
                              opacity: 0.72,
                            }}
                          />
                        </div>

                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span
                              style={{
                                fontSize: '13.5px',
                                fontWeight: 700,
                                color: '#0F172A',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {cleanBrandName}
                            </span>
                            <BlueCheckBadge size={14} title="Verified Brand" />
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 500, marginTop: '2px' }}>
                            {(camp.categories || []).join(' · ')}
                          </div>
                        </div>
                      </div>

                      {/* Title + Timestamp (Left) & Payout + Pay Type (Right) */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '12px',
                          marginBottom: '12px',
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '15.5px',
                              fontWeight: 700,
                              color: '#0F172A',
                              lineHeight: 1.3,
                              marginBottom: '4px',
                            }}
                          >
                            {camp.title}
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 400 }}>
                            {camp.postedAt || 'Aug 27, 2026 • 2:30 PM'}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontSize: '21px', fontWeight: 800, color: '#0F172A', lineHeight: 1.1, letterSpacing: '-0.02em' }}>
                            {camp.payoutAmount}
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 500, marginTop: '3px' }}>
                            {String(camp.payType || 'Fixed Pay').replace('Fixed Pay', 'Fixed pay')}
                          </div>
                        </div>
                      </div>

                      {/* Deliverables Row + Eligible Status */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          flexWrap: 'wrap',
                          paddingBottom: '12px',
                          borderBottom: '1px solid #F1F5F9',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '12px', color: '#475569', fontWeight: 500 }}>
                          {deliverableItems.map((item, idx) => {
                            const lower = item.toLowerCase();
                            return (
                              <React.Fragment key={`${item}-${idx}`}>
                                {idx > 0 && <span style={{ color: '#CBD5E1' }}>·</span>}
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  {lower.includes('stori') ? (
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="1.9" strokeDasharray="3 2.5" strokeLinecap="round">
                                      <circle cx="12" cy="12" r="9" />
                                    </svg>
                                  ) : lower.includes('reel') || lower.includes('video') || lower.includes('short') ? (
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                      <rect x="2" y="4" width="20" height="16" rx="3" />
                                      <polygon points="10 9 15 12 10 15 10 9" />
                                    </svg>
                                  ) : (
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                      <rect x="3" y="3" width="18" height="18" rx="3" />
                                      <circle cx="8.5" cy="8.5" r="1.5" />
                                      <polyline points="21 15 16 10 5 21" />
                                    </svg>
                                  )}
                                  <span>{item}</span>
                                </span>
                              </React.Fragment>
                            );
                          })}
                        </div>

                        {cardMatch.isEligible && (
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              color: '#16A34A',
                              fontSize: '12px',
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Criteria Met</span>
                          </div>
                        )}
                      </div>

                      {/* Compact 2-Row Metadata Strip */}
                      <div style={{ paddingTop: '12px', marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '7px', fontSize: '12px', color: '#475569' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <img
                            src={`https://flagcdn.com/w40/${camp.countryCode.toLowerCase()}.png`}
                            alt={camp.country}
                            style={{
                              width: '15px',
                              height: '11px',
                              objectFit: 'cover',
                              borderRadius: '2px',
                              display: 'block',
                            }}
                          />
                          <span style={{ fontWeight: 500, color: '#334155' }}>
                            {camp.country} · {shortLang}
                          </span>
                          <span style={{ color: '#CBD5E1' }}>•</span>
                          <span style={{ fontWeight: 500, color: '#334155' }}>
                            {cardMatch.isEligible ? `${cardMatch.matchPct}% match rate` : `${cardMatch.matchPct}% fit`}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '11.5px', color: '#475569' }}>
                          <span style={{ fontWeight: 600, color: '#0F172A' }}>
                            Min {formatCompactMetric(cardMatch.requiredFollowers)} followers
                          </span>
                          {cardMatch.requiredReach > 0 && (
                            <>
                              <span style={{ color: '#CBD5E1' }}>·</span>
                              <span style={{ fontWeight: 600, color: '#0F172A' }}>
                                {formatCompactMetric(cardMatch.requiredReach)} reach
                              </span>
                            </>
                          )}
                        </div>

                        {cardMatch.eligibilitySummary && (
                          <div
                            style={{
                              fontSize: '11px',
                              fontWeight: 600,
                              color: cardMatch.isEligible
                                ? '#059669'
                                : cardMatch.isClosestMatch
                                ? '#2563EB'
                                : '#64748B',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                            title={cardMatch.eligibilitySummary}
                          >
                            {!hasConnectedSocialForMatch && cIndex === 0 && !alreadyApplied
                              ? `Starter entry (${formatCompactMetric(cardMatch.requiredFollowers)}+ min) · Connect social to match`
                              : cardMatch.eligibilitySummary}
                          </div>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', minWidth: 0, flexWrap: 'wrap' }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            <span>{shortTimeline}</span>
                            <span style={{ color: '#CBD5E1' }}>•</span>
                            <span>Apply by {applyByDate}</span>
                          </div>

                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 }}>
                            {camp.socials.map((s: string) => renderThemeSocialIcon(s, 15, '#475569'))}
                          </div>
                        </div>
                      </div>

                      {/* Bottom CTA Row: Apply / Already Applied + Bookmark Button */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '14px' }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApply(camp);
                          }}
                          style={{
                            flex: 1,
                            padding: '11px 16px',
                            backgroundColor: alreadyApplied ? '#ECFDF5' : '#0052FF',
                            color: alreadyApplied ? '#059669' : '#FFFFFF',
                            border: alreadyApplied ? '1px solid #A7F3D0' : 'none',
                            borderRadius: '11px',
                            fontSize: '13.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            boxShadow: alreadyApplied ? 'none' : '0 2px 10px rgba(0, 82, 255, 0.20)',
                            transition: 'all 0.15s ease',
                          }}
                          onMouseEnter={(e) => {
                            if (!alreadyApplied) {
                              e.currentTarget.style.backgroundColor = '#0045D8';
                              e.currentTarget.style.transform = 'translateY(-1px)';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!alreadyApplied) {
                              e.currentTarget.style.backgroundColor = '#0052FF';
                              e.currentTarget.style.transform = 'translateY(0)';
                            }
                          }}
                        >
                          {alreadyApplied && (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                          <span>{alreadyApplied ? 'Already Applied' : 'Apply'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => openMessageBrandModal(camp, e)}
                          aria-label={hasVerifiedSocialAccount ? 'Message Brand' : 'Verify social account to message brand'}
                          title={
                            hasVerifiedSocialAccount
                              ? 'Message Brand directly'
                              : 'Connect & verify at least one social media account to message brands'
                          }
                          style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '11px',
                            border: hasVerifiedSocialAccount ? '1px solid #BFDBFE' : '1px solid #E2E8F0',
                            backgroundColor: hasVerifiedSocialAccount ? '#EFF6FF' : '#F8FAFC',
                            color: hasVerifiedSocialAccount ? '#0052FF' : '#94A3B8',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            flexShrink: 0,
                            transition: 'all 0.15s ease',
                          }}
                        >
                          {hasVerifiedSocialAccount ? <MessageSquare size={16} /> : <Lock size={15} />}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => toggleSavedCampaign(camp.id, e)}
                          aria-label={isSaved ? 'Remove bookmark' : 'Bookmark campaign'}
                          title={isSaved ? 'Saved' : 'Save campaign'}
                          style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '11px',
                            border: isSaved ? '1px solid #BFDBFE' : '1px solid #E2E8F0',
                            backgroundColor: isSaved ? '#EFF6FF' : '#FFFFFF',
                            color: isSaved ? '#0052FF' : '#0F172A',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            flexShrink: 0,
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill={isSaved ? '#0052FF' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                  );

                  if (!isCardBestMatch) {
                    return cardElement;
                  }

                  return (
                    <div key={camp.id} className="tia-best-match-wrap">
                      {/* Soft ambient moving glow halo */}
                      <div
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          inset: '-3px',
                          borderRadius: '22px',
                          overflow: 'hidden',
                          filter: 'blur(11px)',
                          opacity: 0.72,
                          pointerEvents: 'none',
                          zIndex: 0,
                        }}
                      >
                        <div className="tia-best-match-orbit-spinner" />
                      </div>
                      {/* Crisp 2.5px traveling perimeter border */}
                      <div
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: '20px',
                          overflow: 'hidden',
                          pointerEvents: 'none',
                          zIndex: 1,
                        }}
                      >
                        <div className="tia-best-match-orbit-spinner" />
                      </div>
                      {cardElement}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Footer Brand Craft Line */}
            <div
              style={{
                padding: '22px 4px 8px 4px',
                color: 'rgba(148, 163, 184, 0.58)',
                fontSize: '27px',
                fontWeight: 800,
                lineHeight: 1.16,
                letterSpacing: '-0.03em',
                userSelect: 'none',
              }}
            >
              <div>Made for Indian</div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <span>creators, with love</span>
                <Heart size={24} fill="#EF4444" color="#EF4444" aria-hidden="true" />
              </div>
            </div>
          </div>
        )}

      {/* Direct Brand Messaging Modal */}
      {messageModalCampaign && (
        <div
          onClick={() => setMessageModalCampaign(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid #E2E8F0',
              padding: '24px',
              boxShadow: '0 24px 50px rgba(15, 23, 42, 0.22)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '14px' }}>
              <div>
                <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#0052FF', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Direct Brand Message
                </div>
                <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', margin: '4px 0 2px 0' }}>
                  Message {messageModalCampaign.brandName || 'Brand Team'}
                </h3>
                <div style={{ fontSize: '12.5px', color: '#64748B' }}>
                  {messageModalCampaign.title}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMessageModalCampaign(null)}
                aria-label="Close modal"
                style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '6px', cursor: 'pointer', color: '#64748B' }}
              >
                <X size={16} />
              </button>
            </div>

            {!hasVerifiedSocialAccount ? (
              <div
                style={{
                  backgroundColor: '#EFF6FF',
                  border: '1px solid #BFDBFE',
                  borderRadius: '14px',
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0F172A', fontWeight: 800, fontSize: '14px' }}>
                  <ShieldCheck size={18} color="#0052FF" />
                  <span>Social Account Verification Required</span>
                </div>
                <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.55 }}>
                  Creators cannot message brands until at least one social media account (Instagram, Facebook, YouTube, or X) is connected and verified.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMessageModalCampaign(null);
                    handleTabChange('social-media');
                  }}
                  style={{
                    width: '100%',
                    padding: '11px 16px',
                    borderRadius: '11px',
                    border: 'none',
                    backgroundColor: '#0052FF',
                    color: '#FFFFFF',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Connect &amp; Verify Social Account →
                </button>
              </div>
            ) : (
              <form onSubmit={submitBrandMessage} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {brandMessageError && (
                  <div
                    style={{
                      backgroundColor: '#FEF2F2',
                      border: '1px solid #FECACA',
                      color: '#B91C1C',
                      borderRadius: '10px',
                      padding: '10px 12px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                    }}
                  >
                    {brandMessageError}
                  </div>
                )}

                <textarea
                  rows={4}
                  required
                  value={brandMessageText}
                  onChange={(e) => setBrandMessageText(e.target.value)}
                  placeholder={`Introduce yourself and ask ${messageModalCampaign.brandName || 'the brand'} about deliverables, timeline, or creative brief...`}
                  style={{
                    width: '100%',
                    padding: '12px',
                    borderRadius: '12px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13.5px',
                    lineHeight: 1.5,
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box',
                  }}
                />

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setMessageModalCampaign(null)}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      backgroundColor: '#FFFFFF',
                      color: '#475569',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={brandMessageSending}
                    style={{
                      padding: '10px 18px',
                      borderRadius: '10px',
                      border: 'none',
                      backgroundColor: '#0052FF',
                      color: '#FFFFFF',
                      fontSize: '13px',
                      fontWeight: 700,
                      cursor: brandMessageSending ? 'wait' : 'pointer',
                    }}
                  >
                    {brandMessageSending ? 'Sending...' : 'Send Message →'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
