import type { CreatorCollab, CreatorMessage } from '@/components/creator/types';

function formatShortTimestamp(dt: Date | string): string {
  const date = dt instanceof Date ? dt : new Date(dt);
  if (Number.isNaN(date.getTime())) return 'Just now';
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 60_000) return 'Just now';
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)}m ago`;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getMilestoneLabel(thread: {
  status: string;
  adminBidAllowed: boolean;
  creatorAcceptedBid: boolean;
  workApprovedByAdmin: boolean;
  paymentProtected: boolean;
  milestoneStage: number;
}): string {
  if (thread.paymentProtected && thread.workApprovedByAdmin) {
    return 'Approved · Payment Protected';
  }
  if (thread.milestoneStage >= 3) {
    return 'Work Submitted · Awaiting Admin Approval';
  }
  if (thread.creatorAcceptedBid || thread.status === 'ACCEPTED') {
    return 'Bid Accepted · Ready to Submit Work';
  }
  if (thread.adminBidAllowed) {
    return 'Bid Approved · Accept to Start';
  }
  return 'Awaiting Brand Approval';
}

export function serializeCollabThread(row: any): CreatorCollab {
  const rawMessages = Array.isArray(row?.messages) ? row.messages : [];
  const messages: CreatorMessage[] = rawMessages.map((m: any) => {
    let meta: any = null;
    if (m.metaJson) {
      try {
        meta = JSON.parse(m.metaJson);
      } catch {}
    }

    const sender: 'BRAND' | 'CREATOR' | 'SYSTEM' =
      m.senderRole === 'CREATOR'
        ? 'CREATOR'
        : m.senderRole === 'SYSTEM'
        ? 'SYSTEM'
        : 'BRAND';

    return {
      id: m.id,
      sender,
      senderName: m.senderName || (sender === 'CREATOR' ? 'You' : row.brandName),
      date: formatShortTimestamp(m.createdAt),
      text: m.text,
      type: (m.type || 'TEXT') as CreatorMessage['type'],
      ...(meta?.escrowMeta ? { escrowMeta: meta.escrowMeta } : {}),
      ...(meta?.deliverableMeta ? { deliverableMeta: meta.deliverableMeta } : {}),
    };
  });

  const normalizedStatus =
    row.status === 'ACCEPTED'
      ? 'ACCEPTED'
      : row.status === 'REJECTED'
      ? 'REJECTED'
      : 'AWAITING';

  return {
    id: row.id,
    campaignId: row.campaignId,
    creatorName: row.creatorName,
    creatorHandle: row.creatorHandle,
    campaignTitle: row.campaignTitle,
    subject: row.campaignTitle,
    brandName: row.brandName,
    brandRole: 'Campaign Operations',
    brandInitials: row.brandInitials || row.brandName?.slice(0, 2).toUpperCase() || 'BR',
    brandAvatarBg: '#EFF6FF',
    brandAvatarColor: '#0052FF',
    status: normalizedStatus,
    adminBidAllowed: Boolean(row.adminBidAllowed),
    creatorAcceptedBid: Boolean(row.creatorAcceptedBid),
    workApprovedByAdmin: Boolean(row.workApprovedByAdmin),
    paymentProtected: Boolean(row.paymentProtected),
    milestoneStage: Number(row.milestoneStage) || 1,
    milestoneName: getMilestoneLabel({
      status: normalizedStatus,
      adminBidAllowed: Boolean(row.adminBidAllowed),
      creatorAcceptedBid: Boolean(row.creatorAcceptedBid),
      workApprovedByAdmin: Boolean(row.workApprovedByAdmin),
      paymentProtected: Boolean(row.paymentProtected),
      milestoneStage: Number(row.milestoneStage) || 1,
    }),
    appliedAt: formatShortTimestamp(row.createdAt),
    proposedRate: row.proposedRate,
    escrowFunded: Boolean(row.paymentProtected),
    escrowAmount: row.paymentProtected ? row.proposedRate : 'Pending Admin Approval',
    deliveryTimeline: `${Number(row.deliveryDays) || 14} Days`,
    deliverables: row.deliverablesSummary || 'Standard Campaign Deliverables',
    unreadCount: Number(row.unreadByCreator) || 0,
    unreadByAdmin: Number(row.unreadByAdmin) || 0,
    messages,
  };
}
