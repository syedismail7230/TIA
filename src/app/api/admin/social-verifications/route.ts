import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-guard';
import prisma from '@/lib/db/prisma';
import { logAuditEvent } from '@/lib/audit/logger';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/social-verifications
 * Lists Pending (and recent Bio-Code) SocialAccount requests so admins can
 * open the creator's public profile and approve or reject in one click.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const statusParam = (searchParams.get('status') || 'PENDING').toUpperCase();

    const where =
      statusParam === 'ALL'
        ? {
            connectionStatus: { in: ['PENDING', 'CONNECTED', 'DISCONNECTED'] },
          }
        : { connectionStatus: statusParam };

    const accounts = await prisma.socialAccount.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: {
        creator: {
          select: {
            id: true,
            displayName: true,
            username: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    const items = accounts.map((acc) => {
      let parsedMeta: Record<string, any> = {};
      if (acc.accountMetadata) {
        try {
          parsedMeta = JSON.parse(acc.accountMetadata);
        } catch {
          parsedMeta = {};
        }
      }
      const bioMeta = parsedMeta.metadata || {};

      return {
        id: acc.id,
        creatorId: acc.creatorId,
        creatorName: acc.creator?.displayName || acc.creator?.user?.name || 'Creator',
        creatorUsername: acc.creator?.username || '',
        creatorEmail: acc.creator?.user?.email || '',
        platform: acc.platform,
        username: acc.username,
        profileUrl: acc.profileUrl,
        connectionStatus: acc.connectionStatus,
        audienceSize: acc.audienceSize,
        engagementRate: acc.engagementRate,
        expectedBioCode: bioMeta.bioCode || null,
        submittedAt: bioMeta.submittedAt || acc.updatedAt.toISOString(),
        verifiedAt: bioMeta.verifiedAt || acc.lastSyncedAt?.toISOString() || null,
        rejectionReason: bioMeta.rejectionReason || null,
        updatedAt: acc.updatedAt.toISOString(),
      };
    });

    const pendingCount = await prisma.socialAccount.count({
      where: { connectionStatus: 'PENDING' },
    });

    return NextResponse.json({
      success: true,
      items,
      pendingCount,
    });
  } catch (err: any) {
    console.error('[AdminSocialVerifications GET] error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to load social verification queue.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/social-verifications
 * Approve or Reject a Pending Bio-Code social channel submission.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    const body = (await request.json().catch(() => null)) as {
      socialAccountId?: string;
      decision?: 'APPROVE' | 'REJECT';
      followers?: number;
      engagementRate?: number;
      note?: string;
    } | null;

    const id = body?.socialAccountId?.trim();
    const decision = body?.decision;
    if (!id || (decision !== 'APPROVE' && decision !== 'REJECT')) {
      return NextResponse.json(
        { error: 'socialAccountId and decision (APPROVE or REJECT) are required.' },
        { status: 400 }
      );
    }

    const existing = await prisma.socialAccount.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Social account record not found.' }, { status: 404 });
    }

    let parsedMeta: Record<string, any> = {};
    if (existing.accountMetadata) {
      try {
        parsedMeta = JSON.parse(existing.accountMetadata);
      } catch {
        parsedMeta = {};
      }
    }

    const now = new Date().toISOString();
    const innerMeta =
      parsedMeta.metadata && typeof parsedMeta.metadata === 'object' ? parsedMeta.metadata : {};

    if (decision === 'APPROVE') {
      const followers =
        typeof body?.followers === 'number' && Number.isFinite(body.followers) && body.followers >= 0
          ? Math.round(body.followers)
          : existing.audienceSize;
      const engagementRate =
        typeof body?.engagementRate === 'number' &&
        Number.isFinite(body.engagementRate) &&
        body.engagementRate >= 0
          ? Number(body.engagementRate.toFixed(2))
          : existing.engagementRate;

      const updatedMeta = JSON.stringify({
        ...parsedMeta,
        grantedScopes: ['bio_code_verified', 'admin_verified'],
        engagementMetrics: {
          ...(parsedMeta.engagementMetrics || {}),
          engagementRate,
        },
        warning: null,
        metadata: {
          ...innerMeta,
          authSource: 'bio_code',
          pendingReview: false,
          verifiedAt: now,
          verifiedByAdminEmail: auth.user.email,
          verifiedByAdminName: auth.user.name || 'TIA Admin',
          adminNote: body?.note?.trim() || undefined,
        },
      });

      const updated = await prisma.socialAccount.update({
        where: { id },
        data: {
          connectionStatus: 'CONNECTED',
          permissionStatus: 'AUTHORIZED',
          audienceSize: followers,
          engagementRate,
          accountMetadata: updatedMeta,
          lastSyncedAt: new Date(),
        },
      });

      await logAuditEvent({
        userId: auth.user.id,
        action: 'APPROVE_SOCIAL_BIO',
        entityType: 'SocialAccount',
        entityId: id,
        metadata: {
          platform: existing.platform,
          handle: existing.username,
          followers,
          engagementRate,
        },
      });

      return NextResponse.json({ success: true, account: updated });
    }

    const reason =
      body?.note?.trim() || 'Bio code was not found on the public profile. Ensure account is Public and re-verify.';
    const rejectedMeta = JSON.stringify({
      ...parsedMeta,
      warning: reason,
      metadata: {
        ...innerMeta,
        pendingReview: false,
        rejectedAt: now,
        rejectionReason: reason,
        reviewedByAdminEmail: auth.user.email,
      },
    });

    const updated = await prisma.socialAccount.update({
      where: { id },
      data: {
        connectionStatus: 'DISCONNECTED',
        permissionStatus: 'LIMITED',
        accountMetadata: rejectedMeta,
      },
    });

    await logAuditEvent({
      userId: auth.user.id,
      action: 'REJECT_SOCIAL_BIO',
      entityType: 'SocialAccount',
      entityId: id,
      metadata: { platform: existing.platform, handle: existing.username, reason },
    });

    return NextResponse.json({ success: true, account: updated });
  } catch (err: any) {
    console.error('[AdminSocialVerifications POST] error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to update verification status.' },
      { status: 500 }
    );
  }
}
