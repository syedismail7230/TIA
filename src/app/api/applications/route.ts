// ===================================================
// TIA BACKEND - CAMPAIGN APPLICATIONS API ROUTE (RBAC, Paginated & Idempotent)
// ===================================================

import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import prisma from '@/lib/db/prisma';
import { EmailService } from '@/lib/services/email.service';
import { validateRequest, createApplicationSchema } from '@/lib/validations';
import { handleApiError, AuthenticationError, ForbiddenError } from '@/lib/errors/api-error';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';
import { buildPaginationMeta, parsePaginationParams } from '@/lib/api/pagination';
import { IdempotencyEngine } from '@/lib/security/idempotency';
import { enqueueJob } from '@/lib/queue/job-queue';
import { isTiaStaff } from '@/lib/rbac/permissions';
import { withApiObservability } from '@/lib/observability/telemetry';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withApiObservability('GET /api/applications', request, async () => {
    try {
      const user = await getCurrentUser({ minimal: true });
      if (!user) {
        throw new AuthenticationError('Authentication required to view applications');
      }

      await enforceRateLimit(user.id || getClientIp(request), RATE_LIMIT_TIERS.STANDARD);

      const { searchParams } = new URL(request.url);
      const campaignId = searchParams.get('campaignId') || undefined;
      const status = searchParams.get('status') || undefined;
      const paginationParams = parsePaginationParams(searchParams, { defaultLimit: 25, maxLimit: 100 });

      const whereClause: any = {};
      if (campaignId) whereClause.campaignId = campaignId;
      if (status) whereClause.status = status;

      // RBAC Ownership Scoping: Creators see their own applications; Brands see applications to their org campaigns
      if (user.role === 'CREATOR') {
        whereClause.creator = { userId: user.id };
      } else if (!isTiaStaff(user.role)) {
        const orgId = user.orgMemberships?.[0]?.organizationId;
        whereClause.campaign = { organizationId: orgId || '__no_org__' };
      }

      const [dbApplications, total] = await Promise.all([
        prisma.campaignApplication.findMany({
          where: whereClause,
          select: {
            id: true,
            campaignId: true,
            creatorId: true,
            pitch: true,
            proposedPrice: true,
            deliveryDays: true,
            conceptNote: true,
            status: true,
            appliedAt: true,
            campaign: {
              select: {
                title: true,
                organizationId: true,
                deliverables: true,
              },
            },
            creator: {
              select: {
                displayName: true,
                username: true,
                reputationScore: true,
                intelligenceScore: true,
                socialAccounts: {
                  select: { audienceSize: true },
                  orderBy: { audienceSize: 'desc' },
                  take: 1,
                },
              },
            },
          },
          orderBy: { appliedAt: 'desc' },
          skip: paginationParams.skip,
          take: paginationParams.limit,
        }),
        prisma.campaignApplication.count({ where: whereClause }),
      ]);

      const applications = dbApplications.map((app) => ({
        id: app.id,
        campaignId: app.campaignId,
        campaignTitle: app.campaign?.title || 'Campaign Collaboration',
        brandId: app.campaign?.organizationId || '',
        creatorId: app.creatorId,
        creatorName: app.creator?.displayName || 'Creator',
        creatorHandle: `@${app.creator?.username || 'creator'}`,
        creatorFollowers: app.creator?.socialAccounts?.[0]?.audienceSize || 0,
        creatorCredibility: app.creator?.reputationScore || 98,
        pitch: app.pitch,
        proposedRate: Math.round(app.proposedPrice / 100),
        deliverablesSummary:
          app.conceptNote ||
          (app.campaign?.deliverables
            ? JSON.parse(app.campaign.deliverables).join(', ')
            : 'Standard deliverable package'),
        timelineDays: app.deliveryDays || 14,
        status: app.status,
        matchScore: app.creator?.intelligenceScore || 96,
        submittedAt: app.appliedAt.toISOString(),
      }));

      return NextResponse.json({
        success: true,
        applications,
        pagination: buildPaginationMeta(paginationParams.page, paginationParams.limit, total),
      });
    } catch (error) {
      return handleApiError(error, 'GET /api/applications');
    }
  });
}

export async function POST(request: Request) {
  return withApiObservability('POST /api/applications', request, async () => {
    try {
      const user = await getCurrentUser({ minimal: true });
      if (!user) {
        throw new AuthenticationError('Authentication required to apply for campaigns');
      }
      if (user.role !== 'CREATOR' && !isTiaStaff(user.role)) {
        throw new ForbiddenError('Only creator accounts may submit campaign applications');
      }

      await enforceRateLimit(user.id || getClientIp(request), RATE_LIMIT_TIERS.STANDARD);

      const rawBody = await request.json();
      const idempotencyKey = IdempotencyEngine.extractKey(request, rawBody);
      if (idempotencyKey) {
        const replayed = await IdempotencyEngine.getCompletedOperation(`app_${user.id}_${idempotencyKey}`);
        if (replayed) {
          return NextResponse.json(replayed);
        }
      }

      const validated = validateRequest(createApplicationSchema, rawBody);
      const { campaignId, pitch, proposedRate, conceptNote, timelineDays } = validated;

      const [campaign, creator] = await Promise.all([
        prisma.campaign.findUnique({ where: { id: campaignId }, select: { id: true, title: true } }),
        prisma.creator.findUnique({ where: { userId: user.id }, select: { id: true, displayName: true, username: true } }),
      ]);

      if (!campaign) {
        return NextResponse.json({ success: false, error: 'Target campaign not found or inactive' }, { status: 404 });
      }
      if (!creator) {
        return NextResponse.json({ success: false, error: 'Complete your creator profile before applying' }, { status: 400 });
      }

      const application = await prisma.campaignApplication.create({
        data: {
          campaignId,
          creatorId: creator.id,
          pitch,
          proposedPrice: Number(proposedRate) * 100,
          deliveryDays: Number(timelineDays),
          conceptNote: conceptNote || undefined,
          status: 'SUBMITTED',
        },
        include: {
          campaign: { select: { title: true } },
          creator: { select: { displayName: true, username: true } },
        },
      });

      const emailPayload = {
        brandName: application.campaign?.title || 'Brand Partner',
        creatorName: application.creator?.displayName || 'Verified Creator',
        creatorHandle: `@${application.creator?.username || 'creator'}`,
        campaignTitle: application.campaign?.title || 'Campaign',
        proposedRate: Math.round(application.proposedPrice / 100),
        pitch: application.pitch,
      };

      // Move email dispatch onto async job queue with immediate fallback if queue fails
      enqueueJob('EMAIL_APPLICATION_RECEIVED', emailPayload).catch(() => {
        void EmailService.sendApplicationReceivedEmail(emailPayload).catch(() => {});
      });

      const responsePayload = { success: true, application };
      if (idempotencyKey) {
        IdempotencyEngine.recordOperation(`app_${user.id}_${idempotencyKey}`, responsePayload);
      }

      return NextResponse.json(responsePayload, { status: 201 });
    } catch (error) {
      return handleApiError(error, 'POST /api/applications');
    }
  });
}

export async function PATCH(request: Request) {
  return withApiObservability('PATCH /api/applications', request, async () => {
    try {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
      }

      const body = await request.json();
      const { applicationId, status } = body;

      if (!applicationId || !status) {
        return NextResponse.json({ success: false, error: 'Application ID and status are required' }, { status: 400 });
      }

      const application = await prisma.campaignApplication.findUnique({
        where: { id: applicationId },
        include: { campaign: true, creator: true },
      });

      if (!application) {
        return NextResponse.json({ success: false, error: 'Application not found' }, { status: 404 });
      }

      const isSuperAdmin = isTiaStaff(user.role);
      const isBrandOwner = user.organizationId && application.campaign?.organizationId === user.organizationId;
      const isCreatorWithdrawing = user.role === 'CREATOR' && application.creatorId === user.creatorId && status === 'WITHDRAWN';

      if (!isSuperAdmin && !isBrandOwner && !isCreatorWithdrawing) {
        return NextResponse.json({ success: false, error: 'Forbidden: Insufficient permissions to modify application' }, { status: 403 });
      }

      const updated = await prisma.campaignApplication.update({
        where: { id: applicationId },
        data: { status },
        include: {
          campaign: true,
          creator: true,
        },
      });

      if (['SHORTLISTED', 'ACCEPTED', 'REJECTED'].includes(status)) {
        EmailService.sendProposalStatusEmail({
          creatorName: updated.creator?.displayName || 'Creator',
          campaignTitle: updated.campaign?.title || 'Campaign',
          status: status as any,
          rate: Math.round(updated.proposedPrice / 100),
        }).catch(() => {});
      }

      return NextResponse.json({ success: true, application: updated });
    } catch (error) {
      return handleApiError(error, 'PATCH /api/applications');
    }
  });
}
