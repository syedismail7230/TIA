import prisma from '@/lib/db/prisma';
import { cacheInvalidatePrefix } from '@/lib/cache/redis';
import { INITIAL_CAMPAIGNS, type CampaignItem } from '@/data/campaigns-data';

export const MARKETPLACE_CATALOG_ORG_ID = 'org-tia-marketplace-catalog';
const SEED_AUDIT_ACTION = 'SYSTEM_MARKETPLACE_SEED_V6';
const SEED_AUDIT_ENTITY = 'marketplace-v6';

export const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  JPY: '¥',
};

const COUNTRY_CODES: Record<string, { code: string; flag: string }> = {
  india: { code: 'IN', flag: '🇮🇳' },
  'united states': { code: 'US', flag: '🇺🇸' },
  usa: { code: 'US', flag: '🇺🇸' },
  'united kingdom': { code: 'GB', flag: '🇬🇧' },
  uk: { code: 'GB', flag: '🇬🇧' },
  australia: { code: 'AU', flag: '🇦🇺' },
  italy: { code: 'IT', flag: '🇮🇹' },
  france: { code: 'FR', flag: '🇫🇷' },
  germany: { code: 'DE', flag: '🇩🇪' },
  japan: { code: 'JP', flag: '🇯🇵' },
  canada: { code: 'CA', flag: '🇨🇦' },
  uae: { code: 'AE', flag: '🇦🇪' },
  'united arab emirates': { code: 'AE', flag: '🇦🇪' },
  singapore: { code: 'SG', flag: '🇸🇬' },
  global: { code: 'IN', flag: '🌐' },
};

export function parseNumericPayout(raw: string | number | undefined | null): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, Math.round(raw));
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  const parsed = parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatMajorPayout(amountMajor: number, currencyCode = 'INR'): string {
  const code = String(currencyCode || 'INR').toUpperCase();
  const sym = CURRENCY_SYMBOLS[code] || '₹';
  const rounded = Math.max(0, Math.round(amountMajor));
  if (code === 'INR') {
    return `${sym}${rounded.toLocaleString('en-IN')}`;
  }
  return `${sym}${rounded.toLocaleString('en-US')}`;
}

export function resolveCountryMeta(country: string | undefined): {
  country: string;
  countryCode: string;
  countryFlag: string;
} {
  const clean = String(country || 'India').trim() || 'India';
  const found = COUNTRY_CODES[clean.toLowerCase()];
  if (found) {
    return { country: clean, countryCode: found.code, countryFlag: found.flag };
  }
  return { country: clean, countryCode: 'IN', countryFlag: '🌐' };
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function buildTargetDemographicsPayload(camp: Partial<CampaignItem> & Record<string, any>) {
  return JSON.stringify({
    brandName: camp.brandName || 'Verified TIA Partner',
    partnerLogo: camp.partnerLogo || null,
    bannerImage:
      camp.bannerImage ||
      'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=600&q=80',
    avatarGradient: camp.avatarGradient || 'linear-gradient(135deg, #0052FF 0%, #1D4ED8 100%)',
    commercialType: camp.commercialType || 'FLAT_FEE',
    commercialLabel: camp.commercialLabel || 'Payment verified by client',
    payType: camp.payType || 'Fixed Pay',
    deliverablesSummary: camp.deliverablesSummary || '1 Reel • 2 Stories',
    creatorsApplied: Number(camp.creatorsApplied ?? 0),
    acceptanceChance: Number(camp.acceptanceChance ?? 82),
    eligibilityRate: Number(camp.eligibilityRate ?? 88),
    categories: Array.isArray(camp.categories) ? camp.categories : [],
    isNew: camp.isNew !== false,
    postedAt: camp.postedAt || 'Dec 13, 2026 • 10:00 AM',
    applyBy: camp.applyBy || 'Dec 28, 2026',
    projectTimeline: camp.projectTimeline || 'Jan 2 – Jan 18, 2027',
    minFollowers: Math.max(1000, Number(camp.minFollowers) || 1000),
    minReach: Math.max(0, Number(camp.minReach) || 5000),
    requirementLabel: camp.requirementLabel || 'Min 1K Followers · 5K Reach',
    language: camp.language || 'English / Hindi',
    country: camp.country || 'India',
    countryCode: camp.countryCode || 'IN',
    countryFlag: camp.countryFlag || '🇮🇳',
    scopeOfWork: Array.isArray(camp.scopeOfWork) ? camp.scopeOfWork : [],
    contentDirections: camp.contentDirections || {
      tone: 'Authentic, clear, and audience-first.',
      videoSetup: 'Clean natural daylight with sharp product focus.',
      hashtags: '#TIACollab #VerifiedPartner #Ad',
      audio: 'Clear voiceover with subtle background track.',
    },
    milestones: Array.isArray(camp.milestones)
      ? camp.milestones
      : ['1. Concept approval', '2. Rough cut review', '3. Final publication'],
    proposals: Array.isArray(camp.proposals) ? camp.proposals : [],
    otherJobs: Array.isArray(camp.otherJobs) ? camp.otherJobs : [],
  });
}

let seededPromise: Promise<void> | null = null;
let hasSeededInProcess = false;

export async function ensureMarketplaceCatalogSeeded(): Promise<void> {
  if (hasSeededInProcess) return;
  if (seededPromise) return seededPromise;

  seededPromise = (async () => {
    try {
      const marker = await prisma.auditLog.findFirst({
        where: { action: SEED_AUDIT_ACTION, entityId: SEED_AUDIT_ENTITY },
        select: { id: true },
      });
      if (marker) {
        hasSeededInProcess = true;
        return;
      }

      await prisma.organization.upsert({
        where: { id: MARKETPLACE_CATALOG_ORG_ID },
        create: {
          id: MARKETPLACE_CATALOG_ORG_ID,
          name: 'TIA Verified Brand Network',
          legalName: 'The Influencers Agency Verified Brand Partners',
          country: 'India',
          businessCategory: 'Marketplace Catalog',
          verificationStatus: 'VERIFIED',
          reputationScore: 100,
          paymentReliabilityScore: 100,
        },
        update: {
          verificationStatus: 'VERIFIED',
        },
      });

      // Insert only missing catalog campaigns idempotently so admin edits on existing campaigns are preserved
      const existingRows = await prisma.campaign.findMany({
        select: { id: true },
      });
      const existingIdSet = new Set(existingRows.map((row) => row.id));
      const missingCampaigns = INITIAL_CAMPAIGNS.filter((c) => !existingIdSet.has(c.id));

      if (missingCampaigns.length > 0) {
        await prisma.campaign.createMany({
          data: missingCampaigns.map((camp) => {
            const majorPayout = parseNumericPayout(camp.payoutAmount);
            const minorBudget = Math.max(0, majorPayout * 100);
            const metaJson = buildTargetDemographicsPayload(camp);
            const primaryCat = camp.categories?.[0] || 'Lifestyle';
            return {
              id: camp.id,
              organizationId: MARKETPLACE_CATALOG_ORG_ID,
              title: camp.title,
              description: camp.description,
              objective: camp.commercialType === 'COMMISSION' ? 'CONVERSIONS' : 'AWARENESS',
              category: primaryCat,
              status: 'PUBLISHED',
              budget: minorBudget,
              currency: camp.currencyCode || 'INR',
              targetGeographies: JSON.stringify([camp.country]),
              targetDemographics: metaJson,
              targetInterests: JSON.stringify(camp.categories || [primaryCat]),
              requiredPlatforms: JSON.stringify(camp.socials || ['INSTAGRAM']),
              deliverables: JSON.stringify(
                String(camp.deliverablesSummary || '')
                  .split('•')
                  .map((s) => s.trim())
                  .filter(Boolean)
              ),
              visibility: 'PUBLIC',
            };
          }),
          skipDuplicates: true,
        });
      }

      // Refresh anonymized metadata on expansion campaigns camp-201..400 in catalog org
      const expansionCatalog = INITIAL_CAMPAIGNS.filter(
        (c) =>
          existingIdSet.has(c.id) &&
          /^camp-(2\d{2}|3\d{2}|400)$/.test(c.id)
      );
      if (expansionCatalog.length > 0) {
        await prisma.$transaction(
          expansionCatalog.map((camp) =>
            prisma.campaign.updateMany({
              where: { id: camp.id, organizationId: MARKETPLACE_CATALOG_ORG_ID },
              data: { targetDemographics: buildTargetDemographicsPayload(camp) },
            })
          )
        );
      }

      // Calibrate sample DB brand campaigns camp-101..103 in a single batched transaction
      const dbBrandBudgets: Record<string, number> = {
        'camp-101': 4500000, // ₹45,000
        'camp-102': 2800000, // ₹28,000
        'camp-103': 1200000, // ₹12,000
      };
      await prisma
        .$transaction(
          Object.entries(dbBrandBudgets).map(([id, budgetMinor]) =>
            prisma.campaign.updateMany({
              where: { id },
              data: { budget: budgetMinor },
            })
          )
        )
        .catch(() => {});

      await cacheInvalidatePrefix('campaigns:').catch(() => {});

      await prisma.auditLog.create({
        data: {
          action: SEED_AUDIT_ACTION,
          entityType: 'SYSTEM',
          entityId: SEED_AUDIT_ENTITY,
          metadata: JSON.stringify({ seededCount: INITIAL_CAMPAIGNS.length }),
        },
      });

      hasSeededInProcess = true;
    } catch (err) {
      console.warn('[marketplace-store] Seed check skipped/failed:', err);
    } finally {
      seededPromise = null;
    }
  })();

  return seededPromise;
}

export function serializeDbCampaignToMarketplaceItem(dbCamp: any): CampaignItem {
  const meta = safeParseJson<Record<string, any>>(dbCamp?.targetDemographics, {});
  const categories =
    Array.isArray(meta.categories) && meta.categories.length > 0
      ? meta.categories
      : safeParseJson<string[]>(
          dbCamp?.targetInterests,
          dbCamp?.category ? [dbCamp.category] : ['Lifestyle']
        );

  const socials = safeParseJson<string[]>(dbCamp?.requiredPlatforms, ['INSTAGRAM', 'YOUTUBE']);
  const deliverablesList = safeParseJson<string[]>(dbCamp?.deliverables, []);
  const deliverablesSummary =
    typeof meta.deliverablesSummary === 'string' && meta.deliverablesSummary.trim()
      ? meta.deliverablesSummary.trim()
      : deliverablesList.length > 0
      ? deliverablesList.join(' • ')
      : '1 Reel • 2 Stories';

  const currencyCode = String(dbCamp?.currency || 'INR').toUpperCase();
  const currencySymbol = meta.currencySymbol || CURRENCY_SYMBOLS[currencyCode] || '₹';
  const majorBudget = Math.max(0, Math.round((Number(dbCamp?.budget) || 0) / 100));
  const payoutAmount = formatMajorPayout(majorBudget, currencyCode);

  const geos = safeParseJson<string[]>(dbCamp?.targetGeographies, []);
  const countryMeta = resolveCountryMeta(meta.country || geos[0] || 'India');

  const rawProposals = Array.isArray(meta.proposals) ? meta.proposals : [];
  const syncedProposals =
    rawProposals.length > 0
      ? rawProposals.map((p: any, idx: number) =>
          idx === 0
            ? {
                ...p,
                bid: formatMajorPayout(
                  Math.round(majorBudget * (currencyCode === 'INR' ? 0.95 : 1)),
                  currencyCode
                ),
              }
            : p
        )
      : [
          {
            handle: '@verified_creator',
            country: countryMeta.country,
            flag: countryMeta.countryFlag,
            bid: payoutAmount,
            days: '7',
            rating: '4.9',
            reviews: 24,
            er: '5.2',
            pitch: 'Experienced content creator aligned with your brief and audience demographic.',
          },
        ];

  const primaryCat = categories[0] || dbCamp?.category || 'Lifestyle';
  const brandName =
    meta.brandName ||
    `Verified ${primaryCat} Brand Partner`;

  const minFollowers = Math.max(
    1000,
    Number(meta.minFollowers) || (majorBudget >= 30000 ? 25000 : majorBudget >= 15000 ? 10000 : majorBudget >= 9000 ? 5000 : 1000)
  );
  const minReach = Math.max(
    0,
    Number(meta.minReach) || minFollowers * 5
  );
  const fmtCompact = (n: number) =>
    n >= 1_000_000
      ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
      : n >= 1_000
      ? `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
      : String(n);
  const reqLabel = `Min ${fmtCompact(minFollowers)} Followers · ${fmtCompact(minReach)} Reach`;

  const idNum = parseInt(String(dbCamp?.id || '').replace(/\D/g, ''), 10);

  return {
    id: String(dbCamp.id),
    title: String(dbCamp.title || 'Untitled Campaign'),
    brandName,
    partnerLogo: meta.partnerLogo || undefined,
    bannerImage:
      meta.bannerImage ||
      'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=600&q=80',
    avatarGradient: meta.avatarGradient || 'linear-gradient(135deg, #0052FF 0%, #1D4ED8 100%)',
    commercialType:
      meta.commercialType ||
      (dbCamp?.objective === 'CONVERSIONS' || dbCamp?.objective === 'SALES' ? 'COMMISSION' : 'FLAT_FEE'),
    commercialLabel: meta.commercialLabel || 'Payment verified by client',
    payoutAmount,
    currencySymbol,
    currencyCode,
    payType: meta.payType || 'Fixed Pay',
    deliverablesSummary,
    creatorsApplied:
      typeof meta.creatorsApplied === 'number'
        ? meta.creatorsApplied
        : Number(dbCamp?._count?.applications || 0),
    acceptanceChance: Number(meta.acceptanceChance ?? 82),
    eligibilityRate: Number(meta.eligibilityRate ?? 88),
    categories: categories.length > 0 ? categories : [dbCamp?.category || 'Lifestyle'],
    isNew: meta.isNew !== undefined ? Boolean(meta.isNew) : true,
    postedAt:
      meta.postedAt ||
      (dbCamp?.createdAt
        ? new Date(dbCamp.createdAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        : 'Dec 13, 2026'),
    applyBy: meta.applyBy || 'Dec 28, 2026',
    projectTimeline: meta.projectTimeline || 'Jan 2 – Jan 18, 2027',
    minFollowers,
    minReach,
    requirementLabel: reqLabel,
    language: meta.language || 'English / Hindi',
    country: countryMeta.country,
    countryCode: meta.countryCode || countryMeta.countryCode,
    countryFlag: meta.countryFlag || countryMeta.countryFlag,
    socials: socials.length > 0 ? socials : ['INSTAGRAM', 'YOUTUBE'],
    description: String(dbCamp.description || ''),
    scopeOfWork:
      Array.isArray(meta.scopeOfWork) && meta.scopeOfWork.length > 0
        ? meta.scopeOfWork
        : [
            {
              title: `${dbCamp.category || 'Creator'} Campaign Deliverable`,
              detail: `${deliverablesSummary} highlighting key product features clearly.`,
            },
          ],
    contentDirections: meta.contentDirections || {
      tone: 'Authentic, informative, and visually engaging.',
      videoSetup: 'Clean natural daylight with sharp product focus.',
      hashtags: `#${String(dbCamp.category || 'Creator').replace(/[^a-zA-Z0-9]/g, '')} #TIACollab #Ad`,
      audio: 'Clear voiceover mixed cleanly with subtle music bed.',
    },
    milestones:
      Array.isArray(meta.milestones) && meta.milestones.length > 0
        ? meta.milestones
        : ['1. Brief & hook check', '2. Rough edit review', '3. Final publication'],
    proposals: syncedProposals,
    otherJobs:
      Array.isArray(meta.otherJobs) && meta.otherJobs.length > 0
        ? meta.otherJobs
        : [
            {
              title: `${dbCamp.category || 'Brand'} Seasonal Follow-Up`,
              payout: `${payoutAmount} Fixed Pay`,
            },
          ],
    ...(Number.isFinite(idNum) ? { _sortIndex: idNum } : {}),
  } as CampaignItem;
}

export function serializeAdminCampaignRow(dbCamp: any) {
  const item = serializeDbCampaignToMarketplaceItem(dbCamp);
  return {
    ...dbCamp,
    budgetMajor: Math.max(0, Math.round((Number(dbCamp?.budget) || 0) / 100)),
    payoutAmount: item.payoutAmount,
    brandName: item.brandName,
    deliverablesSummary: item.deliverablesSummary,
    categories: item.categories,
    socials: item.socials,
    country: item.country,
    language: item.language,
    payType: item.payType,
    commercialType: item.commercialType,
    projectTimeline: item.projectTimeline,
    applyBy: item.applyBy,
    minFollowers: item.minFollowers ?? 1000,
    minReach: item.minReach ?? 5000,
    requirementLabel: item.requirementLabel,
    bannerImage: item.bannerImage,
    scopeOfWork: item.scopeOfWork,
    contentDirections: item.contentDirections,
    milestones: item.milestones,
  };
}
