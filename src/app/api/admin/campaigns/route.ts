import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-guard';
import prisma from '@/lib/db/prisma';
import { logAuditEvent } from '@/lib/audit/logger';
import { cacheInvalidatePrefix } from '@/lib/cache/redis';
import {
  CURRENCY_SYMBOLS,
  MARKETPLACE_CATALOG_ORG_ID,
  buildTargetDemographicsPayload,
  ensureMarketplaceCatalogSeeded,
  formatMajorPayout,
  resolveCountryMeta,
  serializeAdminCampaignRow,
} from '@/lib/campaigns/marketplace-store';

export const dynamic = 'force-dynamic';

function normalizeCategoriesInput(raw: unknown, fallbackCategory: string): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw.map((v) => String(v).trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : [fallbackCategory];
  }
  if (typeof raw === 'string' && raw.trim()) {
    const cleaned = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return cleaned.length > 0 ? cleaned : [fallbackCategory];
  }
  return [fallbackCategory];
}

function normalizeSocialsInput(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw.map((v) => String(v).trim().toUpperCase()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : ['INSTAGRAM', 'YOUTUBE'];
  }
  if (typeof raw === 'string' && raw.trim()) {
    const cleaned = raw
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    return cleaned.length > 0 ? cleaned : ['INSTAGRAM', 'YOUTUBE'];
  }
  return ['INSTAGRAM', 'YOUTUBE'];
}

function normalizeScopeOfWorkInput(raw: unknown): Array<{ title: string; detail: string }> | undefined {
  if (Array.isArray(raw)) {
    const cleaned = raw
      .map((item: any) => ({
        title: String(item?.title || '').trim(),
        detail: String(item?.detail || '').trim(),
      }))
      .filter((item) => item.title || item.detail);
    return cleaned.length > 0 ? cleaned : undefined;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const cleaned = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const colon = line.indexOf(':');
        if (colon > 0) {
          return {
            title: line.slice(0, colon).trim(),
            detail: line.slice(colon + 1).trim(),
          };
        }
        return { title: 'Deliverable Requirement', detail: line };
      });
    return cleaned.length > 0 ? cleaned : undefined;
  }
  return undefined;
}

function normalizeMilestonesInput(raw: unknown): string[] | undefined {
  if (Array.isArray(raw)) {
    const cleaned = raw.map((v) => String(v).trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : undefined;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const cleaned = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    return cleaned.length > 0 ? cleaned : undefined;
  }
  return undefined;
}

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    await ensureMarketplaceCatalogSeeded();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';
    const take = Math.min(500, Math.max(1, parseInt(searchParams.get('take') || '300', 10) || 300));
    const skip = Math.max(0, parseInt(searchParams.get('skip') || '0', 10) || 0);

    const where: any = {};
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } },
        { targetDemographics: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [rawCampaigns, total] = await Promise.all([
      prisma.campaign.findMany({
        where,
        take,
        skip,
        orderBy: { createdAt: 'desc' },
        include: {
          organization: { select: { id: true, name: true, verificationStatus: true } },
          _count: { select: { applications: true, contracts: true, deliverableItems: true } },
        },
      }),
      prisma.campaign.count({ where }),
    ]);

    const campaigns = rawCampaigns.map(serializeAdminCampaignRow);

    return NextResponse.json({ success: true, campaigns, total });
  } catch (error: any) {
    console.error('Admin campaigns GET error:', error);
    return NextResponse.json({ error: error.message || 'Failed to list campaigns' }, { status: 500 });
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    await ensureMarketplaceCatalogSeeded();

    const body = await request.json();
    const {
      title,
      description,
      budget,
      currency = 'INR',
      organizationId,
      brandName,
      category = 'Lifestyle',
      categories,
      socials,
      deliverablesSummary = '1 Reel • 2 Stories',
      country = 'India',
      language = 'English / Hindi',
      payType = 'Fixed Pay',
      commercialType = 'FLAT_FEE',
      projectTimeline = 'Jan 5 – Jan 20, 2027',
      applyBy = 'Dec 30, 2026',
      minFollowers = 1000,
      minReach = 5000,
      bannerImage,
      scopeOfWork,
      contentDirections,
      milestones,
      objective = 'AWARENESS',
      status = 'PUBLISHED',
    } = body;

    if (!title || !description || budget === undefined || budget === '') {
      return NextResponse.json(
        { error: 'Title, description, and budget are required' },
        { status: 400 }
      );
    }

    const cleanCurrency = String(currency || 'INR').toUpperCase();
    const budgetMajor = Math.max(0, Number(budget) || 0);
    const budgetMinor = Math.round(budgetMajor * 100);
    const catArray = normalizeCategoriesInput(categories, category);
    const socialArray = normalizeSocialsInput(socials);
    const countryMeta = resolveCountryMeta(country);

    const targetOrgId = organizationId || MARKETPLACE_CATALOG_ORG_ID;
    const formattedPayout = formatMajorPayout(budgetMajor, cleanCurrency);

    const metaJson = buildTargetDemographicsPayload({
      brandName: brandName?.trim() || 'Verified TIA Partner (Verified)',
      bannerImage: typeof bannerImage === 'string' && bannerImage.trim() ? bannerImage.trim() : undefined,
      currencySymbol: CURRENCY_SYMBOLS[cleanCurrency] || '₹',
      commercialType,
      payType,
      deliverablesSummary: String(deliverablesSummary || '1 Reel • 2 Stories').trim(),
      categories: catArray,
      language,
      country: countryMeta.country,
      countryCode: countryMeta.countryCode,
      countryFlag: countryMeta.countryFlag,
      projectTimeline,
      applyBy,
      minFollowers: Math.max(1000, Number(minFollowers) || 1000),
      minReach: Math.max(0, Number(minReach) || 0),
      scopeOfWork: normalizeScopeOfWorkInput(scopeOfWork),
      contentDirections:
        contentDirections && typeof contentDirections === 'object'
          ? {
              tone: String(contentDirections.tone || '').trim() || 'Authentic, informative, and engaging.',
              videoSetup: String(contentDirections.videoSetup || '').trim() || 'Natural daylight with clean product focus.',
              hashtags: String(contentDirections.hashtags || '').trim() || '#TIACollab #VerifiedPartner #Ad',
              audio: String(contentDirections.audio || '').trim() || 'Clear voiceover mixed cleanly with subtle music.',
            }
          : undefined,
      milestones: normalizeMilestonesInput(milestones),
      proposals: [
        {
          handle: '@creator_partner',
          country: countryMeta.country,
          flag: countryMeta.countryFlag,
          bid: formattedPayout,
          days: '7',
          rating: '4.9',
          reviews: 18,
          er: '5.4',
          pitch: `Specialized in ${catArray[0]} content creation.`,
        },
      ],
    });

    const campaign = await prisma.campaign.create({
      data: {
        title: String(title).trim(),
        description: String(description).trim(),
        budget: budgetMinor,
        currency: cleanCurrency,
        organizationId: targetOrgId,
        category: catArray[0] || category,
        objective,
        status,
        targetGeographies: JSON.stringify([countryMeta.country]),
        targetDemographics: metaJson,
        targetInterests: JSON.stringify(catArray),
        requiredPlatforms: JSON.stringify(socialArray),
        deliverables: JSON.stringify(
          String(deliverablesSummary || '')
            .split('•')
            .map((s) => s.trim())
            .filter(Boolean)
        ),
        visibility: 'PUBLIC',
      },
      include: {
        organization: { select: { id: true, name: true, verificationStatus: true } },
        _count: { select: { applications: true, contracts: true, deliverableItems: true } },
      },
    });

    await logAuditEvent({
      userId: auth.user!.id,
      userRole: auth.user!.role,
      action: 'ADMIN_CREATE_CAMPAIGN',
      entityType: 'CAMPAIGN',
      entityId: campaign.id,
      metadata: { title, budget: budgetMinor, currency: cleanCurrency },
    }).catch(() => {});

    await cacheInvalidatePrefix('campaigns:');

    return NextResponse.json(
      { success: true, campaign: serializeAdminCampaignRow(campaign) },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Admin campaigns POST error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create campaign' }, { status: 500 });
  }
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    await ensureMarketplaceCatalogSeeded();

    const body = await request.json();
    const {
      id,
      title,
      description,
      budget,
      currency,
      status,
      category,
      objective,
      brandName,
      deliverablesSummary,
      categories,
      socials,
      country,
      language,
      payType,
      commercialType,
      projectTimeline,
      applyBy,
      minFollowers,
      minReach,
      bannerImage,
      scopeOfWork,
      contentDirections,
      milestones,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'Campaign ID is required' }, { status: 400 });
    }

    const existing = await prisma.campaign.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    let existingMeta: Record<string, any> = {};
    if (existing.targetDemographics) {
      try {
        existingMeta = JSON.parse(existing.targetDemographics);
      } catch {
        existingMeta = {};
      }
    }

    const nextCurrency = String(currency || existing.currency || 'INR').toUpperCase();
    const nextBudgetMajor =
      budget !== undefined && budget !== ''
        ? Math.max(0, Number(budget) || 0)
        : Math.max(0, Math.round((existing.budget || 0) / 100));
    const nextBudgetMinor = Math.round(nextBudgetMajor * 100);

    const nextCategories =
      categories !== undefined
        ? normalizeCategoriesInput(categories, category || existing.category || 'Lifestyle')
        : Array.isArray(existingMeta.categories) && existingMeta.categories.length > 0
        ? existingMeta.categories
        : [category || existing.category || 'Lifestyle'];

    const nextPrimaryCategory = category || nextCategories[0] || existing.category || 'Lifestyle';
    const nextSocials =
      socials !== undefined
        ? normalizeSocialsInput(socials)
        : existing.requiredPlatforms
        ? JSON.parse(existing.requiredPlatforms)
        : ['INSTAGRAM', 'YOUTUBE'];

    const countryMeta = resolveCountryMeta(country ?? existingMeta.country ?? 'India');
    const nextDeliverablesSummary =
      deliverablesSummary !== undefined
        ? String(deliverablesSummary).trim()
        : existingMeta.deliverablesSummary || '1 Reel • 2 Stories';

    const nextFormattedBid = formatMajorPayout(
      Math.round(nextBudgetMajor * (nextCurrency === 'INR' ? 0.95 : 1)),
      nextCurrency
    );
    const updatedProposals = Array.isArray(existingMeta.proposals)
      ? existingMeta.proposals.map((p: any, idx: number) =>
          idx === 0 ? { ...p, bid: nextFormattedBid } : p
        )
      : existingMeta.proposals;

    const updatedOtherJobs = Array.isArray(existingMeta.otherJobs)
      ? existingMeta.otherJobs.map((j: any, idx: number) => ({
          ...j,
          payout: `${formatMajorPayout(
            Math.round(nextBudgetMajor * (idx === 0 ? 0.85 : 1.15)),
            nextCurrency
          )} Fixed Pay`,
        }))
      : existingMeta.otherJobs;

    const nextMinFollowers =
      minFollowers !== undefined && minFollowers !== ''
        ? Math.max(1000, Number(minFollowers) || 1000)
        : Math.max(1000, Number(existingMeta.minFollowers) || 1000);
    const nextMinReach =
      minReach !== undefined && minReach !== ''
        ? Math.max(0, Number(minReach) || 0)
        : Math.max(0, Number(existingMeta.minReach) || nextMinFollowers * 5);

    const normalizedScope =
      scopeOfWork !== undefined ? normalizeScopeOfWorkInput(scopeOfWork) : undefined;
    const normalizedMilestones =
      milestones !== undefined ? normalizeMilestonesInput(milestones) : undefined;
    const mergedDirections =
      contentDirections && typeof contentDirections === 'object'
        ? {
            ...(existingMeta.contentDirections || {}),
            ...(contentDirections.tone !== undefined ? { tone: String(contentDirections.tone).trim() } : {}),
            ...(contentDirections.videoSetup !== undefined ? { videoSetup: String(contentDirections.videoSetup).trim() } : {}),
            ...(contentDirections.hashtags !== undefined ? { hashtags: String(contentDirections.hashtags).trim() } : {}),
            ...(contentDirections.audio !== undefined ? { audio: String(contentDirections.audio).trim() } : {}),
          }
        : existingMeta.contentDirections;

    const mergedMeta = {
      ...existingMeta,
      ...(brandName !== undefined ? { brandName: String(brandName).trim() } : {}),
      ...(bannerImage !== undefined && String(bannerImage).trim() ? { bannerImage: String(bannerImage).trim() } : {}),
      ...(payType !== undefined ? { payType } : {}),
      ...(commercialType !== undefined ? { commercialType } : {}),
      ...(language !== undefined ? { language: String(language).trim() } : {}),
      ...(projectTimeline !== undefined ? { projectTimeline: String(projectTimeline).trim() } : {}),
      ...(applyBy !== undefined ? { applyBy: String(applyBy).trim() } : {}),
      ...(normalizedScope ? { scopeOfWork: normalizedScope } : {}),
      ...(normalizedMilestones ? { milestones: normalizedMilestones } : {}),
      ...(mergedDirections ? { contentDirections: mergedDirections } : {}),
      minFollowers: nextMinFollowers,
      minReach: nextMinReach,
      currencySymbol: CURRENCY_SYMBOLS[nextCurrency] || existingMeta.currencySymbol || '₹',
      deliverablesSummary: nextDeliverablesSummary,
      categories: nextCategories,
      country: countryMeta.country,
      countryCode: countryMeta.countryCode,
      countryFlag: countryMeta.countryFlag,
      proposals: updatedProposals,
      otherJobs: updatedOtherJobs,
    };

    const updateData: any = {
      budget: nextBudgetMinor,
      currency: nextCurrency,
      category: nextPrimaryCategory,
      targetGeographies: JSON.stringify([countryMeta.country]),
      targetInterests: JSON.stringify(nextCategories),
      requiredPlatforms: JSON.stringify(nextSocials),
      deliverables: JSON.stringify(
        nextDeliverablesSummary
          .split('•')
          .map((s: string) => s.trim())
          .filter(Boolean)
      ),
      targetDemographics: JSON.stringify(mergedMeta),
    };

    if (title !== undefined) updateData.title = String(title).trim();
    if (description !== undefined) updateData.description = String(description).trim();
    if (objective !== undefined) updateData.objective = objective;
    if (status !== undefined) updateData.status = status;

    const updated = await prisma.campaign.update({
      where: { id },
      data: updateData,
      include: {
        organization: { select: { id: true, name: true, verificationStatus: true } },
        _count: { select: { applications: true, contracts: true, deliverableItems: true } },
      },
    });

    await logAuditEvent({
      userId: auth.user!.id,
      userRole: auth.user!.role,
      action: 'ADMIN_UPDATE_CAMPAIGN',
      entityType: 'CAMPAIGN',
      entityId: id,
      metadata: {
        title: updated.title,
        budget: updated.budget,
        currency: updated.currency,
        status: updated.status,
      },
    }).catch(() => {});

    await cacheInvalidatePrefix('campaigns:');

    return NextResponse.json({ success: true, campaign: serializeAdminCampaignRow(updated) });
  } catch (error: any) {
    console.error('Admin campaigns PATCH error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update campaign' }, { status: 500 });
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Campaign ID is required' }, { status: 400 });
    }

    await prisma.campaign.delete({ where: { id } });
    await cacheInvalidatePrefix('campaigns:');

    await logAuditEvent({
      userId: auth.user!.id,
      userRole: auth.user!.role,
      action: 'ADMIN_DELETE_CAMPAIGN',
      entityType: 'CAMPAIGN',
      entityId: id,
    }).catch(() => {});

    return NextResponse.json({ success: true, message: 'Campaign deleted successfully' });
  } catch (error: any) {
    console.error('Admin campaigns DELETE error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete campaign' }, { status: 500 });
  }
}
