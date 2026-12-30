import { buildPaginationMeta, parsePaginationParams } from '@/lib/api/pagination';
import { withApiObservability } from '@/lib/observability/telemetry';
import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { getCurrentUser } from '@/lib/auth/session';
import { serializeCollabThread } from '@/lib/collabs/serializer';
import {
  debitCampaignApplicationHash,
  getCreatorHashSummary,
} from '@/lib/finance/hash-ledger';
import { hasVerifiedConnectedSocialAccount } from '@/lib/social/verification-guard';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withApiObservability('GET /api/collabs', request, async () => {
  try {
    const user = await getCurrentUser({ minimal: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const paginationParams = parsePaginationParams(searchParams, { defaultLimit: 50, maxLimit: 100 });

    const [rows, total, hashSummary, hasVerifiedSocial] = await Promise.all([
      prisma.creatorCollabThread.findMany({
        where: { userId: user.id },
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
          },
        },
        orderBy: { updatedAt: 'desc' },
        skip: paginationParams.skip,
        take: paginationParams.limit,
      }),
      prisma.creatorCollabThread.count({ where: { userId: user.id } }),
      getCreatorHashSummary(user.id),
      hasVerifiedConnectedSocialAccount(user.id),
    ]);

    return NextResponse.json({
      success: true,
      threads: rows.map(serializeCollabThread),
      pagination: buildPaginationMeta(paginationParams.page, paginationParams.limit, total),
      hasVerifiedSocial,
      hashSummary: {
        availableHashes: hashSummary.availableHashes,
        totalCredited: hashSummary.totalCredited,
        totalUtilized: hashSummary.totalUtilized,
      },
    });
  } catch (error: any) {
    console.error('GET /api/collabs error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load collaborations' },
      { status: 500 }
    );
  }
  });
}

export async function POST(request: Request) {
  let bodyCampaignId = '';
  let activeUserId = '';

  try {
    const user = await getCurrentUser({ minimal: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    activeUserId = user.id;

    const body = await request.json();
    const {
      action,
      campaignId,
      campaignTitle,
      brandName,
      proposedRate,
      deliveryDays = 14,
      deliverablesSummary = '',
      pitch = '',
    } = body;
    bodyCampaignId = campaignId ? String(campaignId) : '';

    // Direct Brand Inquiry Message (requires >= 1 connected & verified social account; does not spend Hashes)
    if (action === 'START_INQUIRY_THREAD') {
      const inquiryMessage = String(body.message || pitch || '').trim();
      if (!campaignId || !campaignTitle || !brandName || !inquiryMessage) {
        return NextResponse.json(
          { success: false, error: 'Campaign details and message text are required.' },
          { status: 400 }
        );
      }

      const verified = await hasVerifiedConnectedSocialAccount(user.id);
      if (!verified) {
        return NextResponse.json(
          {
            success: false,
            code: 'SOCIAL_VERIFICATION_REQUIRED',
            error: 'Connect and verify at least one social media account before messaging brands.',
          },
          { status: 403 }
        );
      }

      const existingThread = await prisma.creatorCollabThread.findUnique({
        where: {
          userId_campaignId: {
            userId: user.id,
            campaignId: String(campaignId),
          },
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      if (existingThread) {
        const updated = await prisma.creatorCollabThread.update({
          where: { id: existingThread.id },
          data: {
            unreadByAdmin: { increment: 1 },
            messages: {
              create: {
                senderRole: 'CREATOR',
                senderName: user.name || 'Creator',
                type: 'TEXT',
                text: inquiryMessage,
              },
            },
          },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        });
        return NextResponse.json({
          success: true,
          thread: serializeCollabThread(updated),
        });
      }

      const cleanBrand = String(brandName).trim();
      const initials =
        cleanBrand
          .replace(/\(Verified\)/gi, '')
          .trim()
          .split(/\s+/)
          .map((w) => w[0])
          .filter(Boolean)
          .slice(0, 2)
          .join('')
          .toUpperCase() || 'BR';

      const creatorHandle =
        user.creatorProfile?.username ||
        (user.email ? user.email.split('@')[0] : 'creator');

      const createdInquiry = await prisma.creatorCollabThread.create({
        data: {
          userId: user.id,
          creatorName: user.name || user.creatorProfile?.displayName || 'Creator',
          creatorHandle: creatorHandle.startsWith('@') ? creatorHandle : `@${creatorHandle}`,
          campaignId: String(campaignId),
          campaignTitle: String(campaignTitle),
          brandName: cleanBrand,
          brandInitials: initials,
          proposedRate: String(proposedRate || 'Discussion'),
          deliveryDays: Number(deliveryDays) || 14,
          deliverablesSummary: String(deliverablesSummary || 'Direct brand inquiry'),
          status: 'AWAITING',
          adminBidAllowed: false,
          creatorAcceptedBid: false,
          workApprovedByAdmin: false,
          paymentProtected: false,
          milestoneStage: 1,
          unreadByCreator: 0,
          unreadByAdmin: 1,
          messages: {
            create: [
              {
                senderRole: 'CREATOR',
                senderName: user.name || 'Creator',
                type: 'TEXT',
                text: inquiryMessage,
              },
            ],
          },
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      return NextResponse.json({
        success: true,
        thread: serializeCollabThread(createdInquiry),
      });
    }

    if (!campaignId || !campaignTitle || !brandName || !proposedRate) {
      return NextResponse.json(
        { success: false, error: 'Missing required campaign proposal details' },
        { status: 400 }
      );
    }

    const existing = await prisma.creatorCollabThread.findUnique({
      where: {
        userId_campaignId: {
          userId: user.id,
          campaignId: String(campaignId),
        },
      },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (existing && existing.proposedRate !== 'Discussion') {
      return NextResponse.json(
        {
          success: false,
          alreadyApplied: true,
          error: 'You have already applied to this campaign',
          thread: serializeCollabThread(existing),
        },
        { status: 409 }
      );
    }

    const currentHashes = await getCreatorHashSummary(user.id);
    if (currentHashes.availableHashes <= 0) {
      return NextResponse.json(
        {
          success: false,
          code: 'INSUFFICIENT_HASHES',
          error: 'No Application Hashes remaining. Top up Hashes to pitch this campaign.',
          hashSummary: {
            availableHashes: currentHashes.availableHashes,
            totalCredited: currentHashes.totalCredited,
            totalUtilized: currentHashes.totalUtilized,
          },
        },
        { status: 402 },
      );
    }

    const cleanBrand = String(brandName).trim();
    const initials =
      cleanBrand
        .replace(/\(Verified\)/gi, '')
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase() || 'BR';

    const creatorHandle =
      user.creatorProfile?.username ||
      (user.email ? user.email.split('@')[0] : 'creator');

    const proposalText =
      String(pitch).trim() ||
      `Submitted proposal for ${campaignTitle} at ${proposedRate} (${deliveryDays} days delivery).`;

    const created = existing
      ? await prisma.creatorCollabThread.update({
          where: { id: existing.id },
          data: {
            proposedRate: String(proposedRate),
            deliveryDays: Number(deliveryDays) || 14,
            deliverablesSummary: String(deliverablesSummary || ''),
            unreadByAdmin: { increment: 1 },
            messages: {
              create: [
                {
                  senderRole: 'CREATOR',
                  senderName: user.name || 'Creator',
                  type: 'TEXT',
                  text: proposalText,
                },
              ],
            },
          },
          include: {
            messages: { orderBy: { createdAt: 'asc' } },
          },
        })
      : await prisma.creatorCollabThread.create({
          data: {
            userId: user.id,
            creatorName: user.name || user.creatorProfile?.displayName || 'Creator',
            creatorHandle: creatorHandle.startsWith('@') ? creatorHandle : `@${creatorHandle}`,
            campaignId: String(campaignId),
            campaignTitle: String(campaignTitle),
            brandName: cleanBrand,
            brandInitials: initials,
            proposedRate: String(proposedRate),
            deliveryDays: Number(deliveryDays) || 14,
            deliverablesSummary: String(deliverablesSummary || ''),
            status: 'AWAITING',
            adminBidAllowed: false,
            creatorAcceptedBid: false,
            workApprovedByAdmin: false,
            paymentProtected: false,
            milestoneStage: 1,
            unreadByCreator: 0,
            unreadByAdmin: 1,
            messages: {
              create: [
                {
                  senderRole: 'CREATOR',
                  senderName: user.name || 'Creator',
                  type: 'TEXT',
                  text: proposalText,
                },
              ],
            },
          },
          include: {
            messages: { orderBy: { createdAt: 'asc' } },
          },
        });

    const updatedHashes = await debitCampaignApplicationHash({
      userId: user.id,
      threadId: created.id,
      campaignTitle: String(campaignTitle),
    });

    return NextResponse.json({
      success: true,
      thread: serializeCollabThread(created),
      hashSummary: {
        availableHashes: updatedHashes.availableHashes,
        totalCredited: updatedHashes.totalCredited,
        totalUtilized: updatedHashes.totalUtilized,
      },
    });
  } catch (error: any) {
    // Handle concurrent double-submit / duplicate unique constraint gracefully
    const isUniqueConflict =
      error?.code === 'P2002' ||
      /Unique constraint failed/i.test(String(error?.message || ''));

    if (isUniqueConflict && activeUserId && bodyCampaignId) {
      const existingThread = await prisma.creatorCollabThread
        .findUnique({
          where: {
            userId_campaignId: {
              userId: activeUserId,
              campaignId: bodyCampaignId,
            },
          },
          include: {
            messages: { orderBy: { createdAt: 'asc' } },
          },
        })
        .catch(() => null);

      return NextResponse.json(
        {
          success: false,
          alreadyApplied: true,
          error: 'You have already applied to this campaign',
          ...(existingThread ? { thread: serializeCollabThread(existingThread) } : {}),
        },
        { status: 409 }
      );
    }

    console.error('POST /api/collabs error:', error);
    return NextResponse.json(
      { success: false, error: 'Unable to submit your bid right now. Please try again.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser({ minimal: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { action, threadId } = body;

    if (!threadId || !action) {
      return NextResponse.json({ success: false, error: 'threadId and action are required' }, { status: 400 });
    }

    const thread = await prisma.creatorCollabThread.findUnique({
      where: { id: String(threadId) },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });

    if (!thread || thread.userId !== user.id) {
      return NextResponse.json({ success: false, error: 'Thread not found' }, { status: 404 });
    }

    if (action === 'MARK_READ') {
      const updated = await prisma.creatorCollabThread.update({
        where: { id: thread.id },
        data: { unreadByCreator: 0 },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
      return NextResponse.json({ success: true, thread: serializeCollabThread(updated) });
    }

    if (action === 'SEND_MESSAGE') {
      const verified = await hasVerifiedConnectedSocialAccount(user.id);
      if (!verified) {
        return NextResponse.json(
          {
            success: false,
            code: 'SOCIAL_VERIFICATION_REQUIRED',
            error: 'Connect and verify at least one social media account before messaging brands.',
          },
          { status: 403 }
        );
      }

      const text = String(body.text || '').trim();
      if (!text) {
        return NextResponse.json({ success: false, error: 'Message text cannot be empty' }, { status: 400 });
      }

      const updated = await prisma.creatorCollabThread.update({
        where: { id: thread.id },
        data: {
          unreadByAdmin: { increment: 1 },
          messages: {
            create: {
              senderRole: 'CREATOR',
              senderName: user.name || 'Creator',
              type: 'TEXT',
              text,
            },
          },
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
      return NextResponse.json({ success: true, thread: serializeCollabThread(updated) });
    }

    if (action === 'ACCEPT_BID') {
      if (!thread.adminBidAllowed) {
        return NextResponse.json(
          {
            success: false,
            error: 'Awaiting brand & admin approval before you can accept this bid',
          },
          { status: 403 }
        );
      }

      const updated = await prisma.creatorCollabThread.update({
        where: { id: thread.id },
        data: {
          creatorAcceptedBid: true,
          status: 'ACCEPTED',
          milestoneStage: Math.max(thread.milestoneStage, 2),
          unreadByAdmin: { increment: 1 },
          messages: {
            create: {
              senderRole: 'SYSTEM',
              senderName: 'TIA Platform',
              type: 'SYSTEM',
              text: `${user.name || 'Creator'} accepted the approved bid (${thread.proposedRate}). Submit campaign deliverables for admin review to activate payment protection.`,
            },
          },
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      return NextResponse.json({ success: true, thread: serializeCollabThread(updated) });
    }

    if (action === 'SUBMIT_WORK') {
      if (!thread.creatorAcceptedBid || thread.status !== 'ACCEPTED') {
        return NextResponse.json(
          {
            success: false,
            error: 'Your bid must be approved by admin and accepted by you before submitting work',
          },
          { status: 403 }
        );
      }

      const title = String(body.title || '').trim() || 'Campaign Deliverable';
      const url = String(body.url || '').trim();
      const notes = String(body.notes || '').trim();
      const deliverableType = String(body.deliverableType || 'DRAFT_VIDEO');

      if (!url) {
        return NextResponse.json({ success: false, error: 'Asset URL is required' }, { status: 400 });
      }

      const deliverableMeta = {
        title,
        url,
        notes,
        type: deliverableType,
        status: 'UNDER_REVIEW',
      };

      const updated = await prisma.creatorCollabThread.update({
        where: { id: thread.id },
        data: {
          milestoneStage: Math.max(thread.milestoneStage, 3),
          workApprovedByAdmin: false,
          unreadByAdmin: { increment: 1 },
          messages: {
            create: {
              senderRole: 'CREATOR',
              senderName: user.name || 'Creator',
              type: 'DELIVERABLE',
              text: notes || `Submitted deliverable: ${title}`,
              metaJson: JSON.stringify({ deliverableMeta }),
            },
          },
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      return NextResponse.json({ success: true, thread: serializeCollabThread(updated) });
    }

    if (action === 'ARCHIVE_TOGGLE') {
      const nextStatus =
        thread.status === 'REJECTED'
          ? thread.creatorAcceptedBid
            ? 'ACCEPTED'
            : 'AWAITING'
          : 'REJECTED';

      const updated = await prisma.creatorCollabThread.update({
        where: { id: thread.id },
        data: { status: nextStatus },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
      return NextResponse.json({ success: true, thread: serializeCollabThread(updated) });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (error: any) {
    console.error('PATCH /api/collabs error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update collaboration' },
      { status: 500 }
    );
  }
}
