import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-guard';
import prisma from '@/lib/db/prisma';
import { serializeCollabThread } from '@/lib/collabs/serializer';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();

    const rows = await prisma.creatorCollabThread.findMany({
      where: search
        ? {
            OR: [
              { campaignTitle: { contains: search, mode: 'insensitive' } },
              { brandName: { contains: search, mode: 'insensitive' } },
              { creatorName: { contains: search, mode: 'insensitive' } },
              { creatorHandle: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json({
      success: true,
      threads: rows.map(serializeCollabThread),
    });
  } catch (error: any) {
    console.error('GET /api/admin/collabs error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load collab threads' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    const body = await request.json();
    const { action, threadId } = body;

    if (!threadId || !action) {
      return NextResponse.json(
        { success: false, error: 'threadId and action are required' },
        { status: 400 }
      );
    }

    const thread = await prisma.creatorCollabThread.findUnique({
      where: { id: String(threadId) },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });

    if (!thread) {
      return NextResponse.json({ success: false, error: 'Thread not found' }, { status: 404 });
    }

    if (action === 'SEND_ADMIN_MESSAGE') {
      const text = String(body.text || '').trim();
      if (!text) {
        return NextResponse.json({ success: false, error: 'Message text is required' }, { status: 400 });
      }

      const senderName = String(body.senderName || thread.brandName || 'Campaign Admin').replace(/\s*\(Verified\)\s*/gi, '').trim();

      const updated = await prisma.creatorCollabThread.update({
        where: { id: thread.id },
        data: {
          unreadByAdmin: 0,
          unreadByCreator: { increment: 1 },
          messages: {
            create: {
              senderRole: 'ADMIN',
              senderName,
              type: 'TEXT',
              text,
            },
          },
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      await prisma.notification
        .create({
          data: {
            userId: thread.userId,
            title: `New message from ${senderName}`,
            message: text,
            tab: 'collabs',
            type: 'MESSAGE',
          },
        })
        .catch(() => {});

      return NextResponse.json({ success: true, thread: serializeCollabThread(updated) });
    }

    if (action === 'ALLOW_BID_ACCEPTANCE') {
      const updated = await prisma.creatorCollabThread.update({
        where: { id: thread.id },
        data: {
          adminBidAllowed: true,
          unreadByAdmin: 0,
          unreadByCreator: { increment: 1 },
          messages: {
            create: {
              senderRole: 'ADMIN',
              senderName: thread.brandName.replace(/\s*\(Verified\)\s*/gi, '').trim(),
              type: 'APPROVAL',
              text: `Brand & Admin approved your bid of ${thread.proposedRate} for "${thread.campaignTitle}". You may now accept this offer to begin work.`,
            },
          },
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      await prisma.notification
        .create({
          data: {
            userId: thread.userId,
            title: 'Bid Approved — Ready to Accept',
            message: `Admin allowed your bid on "${thread.campaignTitle}". Open Messages to accept and start deliverables.`,
            tab: 'collabs',
            type: 'BID_ACCEPTED',
          },
        })
        .catch(() => {});

      return NextResponse.json({ success: true, thread: serializeCollabThread(updated) });
    }

    if (action === 'APPROVE_WORK') {
      // Update latest deliverable message status to APPROVED
      const deliverableMsgs = thread.messages.filter((m) => m.type === 'DELIVERABLE');
      const latestDeliv = deliverableMsgs[deliverableMsgs.length - 1];

      if (latestDeliv) {
        let parsedMeta: any = {};
        try {
          parsedMeta = latestDeliv.metaJson ? JSON.parse(latestDeliv.metaJson) : {};
        } catch {}
        const updatedMeta = {
          ...parsedMeta,
          deliverableMeta: {
            ...(parsedMeta.deliverableMeta || {}),
            status: 'APPROVED',
          },
        };
        await prisma.creatorCollabMessage.update({
          where: { id: latestDeliv.id },
          data: { metaJson: JSON.stringify(updatedMeta) },
        });
      }

      const escrowMeta = {
        amount: thread.proposedRate,
        milestone: 'Verified & Approved',
        status: 'ACTIVE',
      };

      const updated = await prisma.creatorCollabThread.update({
        where: { id: thread.id },
        data: {
          workApprovedByAdmin: true,
          paymentProtected: true,
          milestoneStage: 4,
          unreadByAdmin: 0,
          unreadByCreator: { increment: 1 },
          messages: {
            create: {
              senderRole: 'SYSTEM',
              senderName: 'TIA Financial Governance',
              type: 'ESCROW',
              text: `Submitted work approved by Admin! Payment protection for ${thread.proposedRate} is now active and proceeding to disbursement.`,
              metaJson: JSON.stringify({ escrowMeta }),
            },
          },
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      await prisma.notification
        .create({
          data: {
            userId: thread.userId,
            title: 'Work Approved & Payment Protected',
            message: `Admin approved your submission for "${thread.campaignTitle}". Payment protection for ${thread.proposedRate} is now active.`,
            tab: 'collabs',
            type: 'APPROVED',
          },
        })
        .catch(() => {});

      return NextResponse.json({ success: true, thread: serializeCollabThread(updated) });
    }

    if (action === 'REQUEST_REVISION') {
      const reason = String(body.text || '').trim() || 'Please submit an updated revision for admin review.';
      const deliverableMsgs = thread.messages.filter((m) => m.type === 'DELIVERABLE');
      const latestDeliv = deliverableMsgs[deliverableMsgs.length - 1];

      if (latestDeliv) {
        let parsedMeta: any = {};
        try {
          parsedMeta = latestDeliv.metaJson ? JSON.parse(latestDeliv.metaJson) : {};
        } catch {}
        const updatedMeta = {
          ...parsedMeta,
          deliverableMeta: {
            ...(parsedMeta.deliverableMeta || {}),
            status: 'REVISION_REQUESTED',
          },
        };
        await prisma.creatorCollabMessage.update({
          where: { id: latestDeliv.id },
          data: { metaJson: JSON.stringify(updatedMeta) },
        });
      }

      const updated = await prisma.creatorCollabThread.update({
        where: { id: thread.id },
        data: {
          workApprovedByAdmin: false,
          paymentProtected: false,
          unreadByAdmin: 0,
          unreadByCreator: { increment: 1 },
          messages: {
            create: {
              senderRole: 'ADMIN',
              senderName: 'TIA Admin Review',
              type: 'TEXT',
              text: `Revision Requested: ${reason}`,
            },
          },
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      await prisma.notification
        .create({
          data: {
            userId: thread.userId,
            title: 'Deliverable Revision Requested',
            message: `Admin requested changes on "${thread.campaignTitle}": ${reason}`,
            tab: 'collabs',
            type: 'APPROVAL',
          },
        })
        .catch(() => {});

      return NextResponse.json({ success: true, thread: serializeCollabThread(updated) });
    }

    return NextResponse.json({ success: false, error: 'Unsupported admin action' }, { status: 400 });
  } catch (error: any) {
    console.error('POST /api/admin/collabs error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to execute admin action' },
      { status: 500 }
    );
  }
}
