// ============================================================================
// TIA RESEND BROADCAST & SUBSCRIBER ENGINE
// Manages PostgreSQL opt-ins, Resend Segments/Contacts sync, & Resend Broadcasts.
// ============================================================================

import { Resend } from 'resend';
import fs from 'fs';
import path from 'path';
import prisma from '@/lib/db/prisma';
import { sendLiveEmail } from '@/lib/email/resend';
import { renderPlatformEmail } from '@/lib/email/templates';
import { logger } from '@/lib/logger/logger';

export type BroadcastSegmentKey =
  | 'ALL_SUBSCRIBERS'
  | 'CREATORS'
  | 'BRANDS'
  | 'NEWSLETTER';

export interface BroadcastRecipient {
  email: string;
  name?: string;
  source: 'CREATOR' | 'BRAND' | 'NEWSLETTER';
}

export interface ComposeBroadcastInput {
  name?: string;
  segment: BroadcastSegmentKey;
  subject: string;
  previewText?: string;
  badgeText?: string;
  title: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  scheduledAt?: string;
  sendTestToEmail?: string;
  sentByUserId?: string;
}

const NEWSLETTER_ACTION = 'NEWSLETTER_SUBSCRIBER';
const UNSUBSCRIBE_ACTION = 'EMAIL_UNSUBSCRIBED';
const BROADCAST_ACTION = 'RESEND_BROADCAST_SENT';
const SUBSCRIBER_ENTITY_TYPE = 'EMAIL_SUBSCRIBER';
const BROADCAST_ENTITY_TYPE = 'EMAIL_BROADCAST';

const SEGMENT_NAMES: Record<BroadcastSegmentKey, string> = {
  ALL_SUBSCRIBERS: 'TIA - All Subscribers',
  CREATORS: 'TIA - Verified Creators',
  BRANDS: 'TIA - Brands & Agencies',
  NEWSLETTER: 'TIA - Intelligence Newsletter',
};

const APP_BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL && !process.env.NEXT_PUBLIC_APP_URL.includes('localhost')
    ? process.env.NEXT_PUBLIC_APP_URL
    : 'https://www.theinfluencers.agency';

function readEnvWithFileFallback(key: string): string {
  const direct = process.env[key];
  if (direct && direct.trim()) return direct.trim();

  try {
    const envPath = path.join(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf-8');
      const regex = new RegExp(`^${key}=(.*)$`, 'm');
      const match = content.match(regex);
      if (match && match[1]) {
        return match[1].trim().replace(/^["']|["']$/g, '');
      }
    }
  } catch {}

  return '';
}

export function getResendApiKey(): string {
  return readEnvWithFileFallback('RESEND_API_KEY');
}

export function isResendBroadcastConfigured(): boolean {
  return Boolean(getResendApiKey());
}

export function getBroadcastFromAddress(): string {
  return (
    readEnvWithFileFallback('RESEND_BROADCAST_FROM') ||
    readEnvWithFileFallback('SMTP_FROM') ||
    "The Influencer's Agency <noreply@theinfluencers.agency>"
  ).trim();
}

export function getBroadcastReplyTo(): string {
  return (readEnvWithFileFallback('RESEND_REPLY_TO') || 'support@theinfluencers.agency').trim();
}

function getResendClient(): Resend | null {
  const apiKey = getResendApiKey();
  if (!apiKey) return null;
  return new Resend(apiKey);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBroadcastBodyHtml(rawBody: string): string {
  const paragraphs = rawBody
    .split(/\r?\n\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return '';

  return paragraphs
    .map((para) => {
      const safeLines = escapeHtml(para).replace(/\r?\n/g, '<br />');
      return `<p style="margin: 0 0 14px 0; color: #334155; font-size: 14.5px; line-height: 1.65;">${safeLines}</p>`;
    })
    .join('');
}

export function renderBroadcastEmailHtml(
  input: Pick<ComposeBroadcastInput, 'badgeText' | 'title' | 'previewText' | 'body' | 'ctaLabel' | 'ctaUrl'>,
  options: { testRecipientEmail?: string } = {}
): string {
  const unsubscribeHref = options.testRecipientEmail
    ? `${APP_BASE_URL}/api/newsletter/unsubscribe?email=${encodeURIComponent(options.testRecipientEmail)}`
    : '{{{RESEND_UNSUBSCRIBE_URL}}}';

  const bodyHtml = formatBroadcastBodyHtml(input.body);
  const safeCtaUrl =
    input.ctaUrl && /^https?:\/\//i.test(input.ctaUrl.trim())
      ? input.ctaUrl.trim()
      : `${APP_BASE_URL}/creator?tab=marketplace`;

  const baseHtml = renderPlatformEmail({
    badgeText: (input.badgeText || 'TIA ANNOUNCEMENT').toUpperCase(),
    badgeColor: 'blue',
    title: input.title,
    subtitle: input.previewText || undefined,
    contentHtml: bodyHtml,
    ctaButton: input.ctaLabel
      ? {
          label: input.ctaLabel,
          url: safeCtaUrl,
          color: '#0052FF',
        }
      : undefined,
    footerNote: `You are receiving this broadcast from The Influencer's Agency (TIA). <a href="${unsubscribeHref}" style="color: #0052FF; text-decoration: underline;">Unsubscribe from broadcasts</a>.`,
  });

  return baseHtml;
}

async function getUnsubscribedSet(): Promise<Set<string>> {
  const rows = await prisma.auditLog.findMany({
    where: {
      action: UNSUBSCRIBE_ACTION,
      entityType: SUBSCRIBER_ENTITY_TYPE,
    },
    select: { entityId: true },
  });
  return new Set(rows.map((r) => r.entityId.toLowerCase().trim()));
}

export async function getAudienceSummary(): Promise<{
  creatorsCount: number;
  brandsCount: number;
  newsletterCount: number;
  allSubscribersCount: number;
  unsubscribedCount: number;
}> {
  const [users, newsletterLogs, unsubscribedSet] = await Promise.all([
    prisma.user.findMany({
      select: { email: true, role: true },
    }),
    prisma.auditLog.findMany({
      where: { action: NEWSLETTER_ACTION, entityType: SUBSCRIBER_ENTITY_TYPE },
      select: { entityId: true },
    }),
    getUnsubscribedSet(),
  ]);

  const creatorEmails = new Set<string>();
  const brandEmails = new Set<string>();
  const newsletterEmails = new Set<string>();
  const allEmails = new Set<string>();

  for (const u of users) {
    const email = (u.email || '').toLowerCase().trim();
    if (!email || email.endsWith('@tia.agency') || unsubscribedSet.has(email)) continue;
    allEmails.add(email);
    if (u.role === 'CREATOR') creatorEmails.add(email);
    if (u.role === 'BRAND_ADMIN' || u.role === 'BRAND_USER') brandEmails.add(email);
  }

  for (const row of newsletterLogs) {
    const email = (row.entityId || '').toLowerCase().trim();
    if (!email || email.endsWith('@tia.agency') || unsubscribedSet.has(email)) continue;
    newsletterEmails.add(email);
    allEmails.add(email);
  }

  return {
    creatorsCount: creatorEmails.size,
    brandsCount: brandEmails.size,
    newsletterCount: newsletterEmails.size,
    allSubscribersCount: allEmails.size,
    unsubscribedCount: unsubscribedSet.size,
  };
}

export async function getSegmentRecipients(
  segment: BroadcastSegmentKey
): Promise<BroadcastRecipient[]> {
  const [users, newsletterLogs, unsubscribedSet] = await Promise.all([
    prisma.user.findMany({
      select: { email: true, name: true, role: true },
    }),
    prisma.auditLog.findMany({
      where: { action: NEWSLETTER_ACTION, entityType: SUBSCRIBER_ENTITY_TYPE },
      select: { entityId: true, metadata: true },
    }),
    getUnsubscribedSet(),
  ]);

  const recipientMap = new Map<string, BroadcastRecipient>();

  if (segment === 'ALL_SUBSCRIBERS' || segment === 'CREATORS' || segment === 'BRANDS') {
    for (const u of users) {
      const email = (u.email || '').toLowerCase().trim();
      if (!email || email.endsWith('@tia.agency') || unsubscribedSet.has(email)) continue;
      if (segment === 'CREATORS' && u.role !== 'CREATOR') continue;
      if (segment === 'BRANDS' && u.role !== 'BRAND_ADMIN' && u.role !== 'BRAND_USER') continue;

      recipientMap.set(email, {
        email,
        name: u.name || undefined,
        source: u.role === 'CREATOR' ? 'CREATOR' : 'BRAND',
      });
    }
  }

  if (segment === 'ALL_SUBSCRIBERS' || segment === 'NEWSLETTER') {
    for (const row of newsletterLogs) {
      const email = (row.entityId || '').toLowerCase().trim();
      if (!email || email.endsWith('@tia.agency') || unsubscribedSet.has(email)) continue;
      if (!recipientMap.has(email)) {
        let parsedName: string | undefined;
        try {
          const meta = row.metadata ? JSON.parse(row.metadata) : {};
          parsedName = meta?.name || undefined;
        } catch {}
        recipientMap.set(email, {
          email,
          name: parsedName,
          source: 'NEWSLETTER',
        });
      }
    }
  }

  return Array.from(recipientMap.values());
}

async function ensureResendSegment(resend: Resend, segmentKey: BroadcastSegmentKey): Promise<string> {
  const targetName = SEGMENT_NAMES[segmentKey];
  const listed = await resend.segments.list();
  const existing = listed.data?.data?.find(
    (s) => s.name.toLowerCase() === targetName.toLowerCase()
  );
  if (existing?.id) return existing.id;

  const created = await resend.segments.create({ name: targetName });
  if (created.error || !created.data?.id) {
    throw new Error(created.error?.message || `Unable to create Resend segment "${targetName}"`);
  }
  return created.data.id;
}

export async function subscribeToNewsletter(params: {
  email: string;
  name?: string;
  source?: string;
  ipAddress?: string;
}): Promise<{
  success: boolean;
  email: string;
  syncedToResend: boolean;
}> {
  const normalized = params.email.toLowerCase().trim();

  // Clear any prior unsubscribe marker if user explicitly re-subscribes
  await prisma.auditLog
    .deleteMany({
      where: {
        action: UNSUBSCRIBE_ACTION,
        entityType: SUBSCRIBER_ENTITY_TYPE,
        entityId: normalized,
      },
    })
    .catch(() => {});

  const existing = await prisma.auditLog.findFirst({
    where: {
      action: NEWSLETTER_ACTION,
      entityType: SUBSCRIBER_ENTITY_TYPE,
      entityId: normalized,
    },
  });

  if (!existing) {
    await prisma.auditLog.create({
      data: {
        action: NEWSLETTER_ACTION,
        entityType: SUBSCRIBER_ENTITY_TYPE,
        entityId: normalized,
        ipAddress: params.ipAddress,
        metadata: JSON.stringify({
          email: normalized,
          name: params.name?.trim() || '',
          source: params.source || 'footer_newsletter',
          subscribedAt: new Date().toISOString(),
        }),
      },
    });
  }

  let syncedToResend = false;
  const resend = getResendClient();
  if (resend) {
    try {
      const [newsletterSegId, allSegId] = await Promise.all([
        ensureResendSegment(resend, 'NEWSLETTER'),
        ensureResendSegment(resend, 'ALL_SUBSCRIBERS'),
      ]);
      const parts = (params.name || '').trim().split(/\s+/);
      await resend.contacts.create({
        email: normalized,
        firstName: parts[0] || undefined,
        lastName: parts.slice(1).join(' ') || undefined,
        unsubscribed: false,
        segments: [{ id: newsletterSegId }, { id: allSegId }],
      });
      syncedToResend = true;
    } catch (err: any) {
      logger.warn('Resend newsletter contact sync note', { email: normalized, error: err?.message });
    }
  }

  return { success: true, email: normalized, syncedToResend };
}

export async function unsubscribeFromEmails(rawEmail: string): Promise<{
  success: boolean;
  email: string;
}> {
  const email = rawEmail.toLowerCase().trim();
  const existing = await prisma.auditLog.findFirst({
    where: {
      action: UNSUBSCRIBE_ACTION,
      entityType: SUBSCRIBER_ENTITY_TYPE,
      entityId: email,
    },
  });

  if (!existing) {
    await prisma.auditLog.create({
      data: {
        action: UNSUBSCRIBE_ACTION,
        entityType: SUBSCRIBER_ENTITY_TYPE,
        entityId: email,
        metadata: JSON.stringify({
          email,
          unsubscribedAt: new Date().toISOString(),
        }),
      },
    });
  }

  const resend = getResendClient();
  if (resend) {
    try {
      await resend.contacts.update({
        email,
        unsubscribed: true,
      });
    } catch (err: any) {
      logger.warn('Resend contact unsubscribe note', { email, error: err?.message });
    }
  }

  return { success: true, email };
}

async function syncRecipientsToResendSegment(
  resend: Resend,
  segment: BroadcastSegmentKey,
  recipients: BroadcastRecipient[]
): Promise<{ segmentId: string; syncedCount: number }> {
  const segmentId = await ensureResendSegment(resend, segment);
  let syncedCount = 0;

  // Respect Resend's API rate limit by syncing sequentially in small paced steps
  for (const r of recipients) {
    const parts = (r.name || '').trim().split(/\s+/);
    try {
      const res = await resend.contacts.create({
        email: r.email,
        firstName: parts[0] || undefined,
        lastName: parts.slice(1).join(' ') || undefined,
        unsubscribed: false,
        segments: [{ id: segmentId }],
      });
      if (!res.error) syncedCount++;
    } catch {
      // Best-effort sync per contact
    }
    if (recipients.length > 5) {
      await new Promise((resolve) => setTimeout(resolve, 180));
    }
  }

  return { segmentId, syncedCount };
}

export async function sendOrScheduleResendBroadcast(input: ComposeBroadcastInput): Promise<{
  success: boolean;
  mode: 'TEST_EMAIL' | 'BROADCAST_SENT' | 'BROADCAST_SCHEDULED';
  provider?: 'resend' | 'smtp';
  broadcastId?: string;
  recipientCount: number;
  segment: BroadcastSegmentKey;
}> {
  const resend = getResendClient();
  const from = getBroadcastFromAddress();
  const replyTo = getBroadcastReplyTo();

  if (input.sendTestToEmail) {
    const testEmail = input.sendTestToEmail.toLowerCase().trim();
    const html = renderBroadcastEmailHtml(input, { testRecipientEmail: testEmail });

    if (resend) {
      const sent = await resend.emails.send({
        from,
        to: [testEmail],
        replyTo,
        subject: `[TEST] ${input.subject}`,
        html,
      });

      if (!sent.error && sent.data?.id) {
        return {
          success: true,
          mode: 'TEST_EMAIL',
          provider: 'resend',
          broadcastId: sent.data.id,
          recipientCount: 1,
          segment: input.segment,
        };
      }
      logger.warn('Resend test email failed, trying SMTP fallback', { error: sent.error?.message });
    }

    const fallback = await sendLiveEmail({
      to: testEmail,
      from,
      replyTo,
      subject: `[TEST] ${input.subject}`,
      html,
    });

    if (!fallback?.success) {
      throw new Error(fallback?.error || 'Unable to deliver test email.');
    }

    return {
      success: true,
      mode: 'TEST_EMAIL',
      provider: (fallback.provider as 'resend' | 'smtp') || 'smtp',
      broadcastId: fallback.messageId || 'smtp_test',
      recipientCount: 1,
      segment: input.segment,
    };
  }

  if (!resend) {
    throw new Error(
      'RESEND_API_KEY is not configured on this server. Add RESEND_API_KEY in Vercel Environment Variables and redeploy.'
    );
  }

  const recipients = await getSegmentRecipients(input.segment);
  if (recipients.length === 0) {
    throw new Error(`No subscribed recipients found in segment "${SEGMENT_NAMES[input.segment]}".`);
  }

  const { segmentId, syncedCount } = await syncRecipientsToResendSegment(
    resend,
    input.segment,
    recipients
  );

  const html = renderBroadcastEmailHtml(input);
  const broadcastName =
    input.name?.trim() || `${input.subject.slice(0, 48)} (${input.segment})`;

  const created = await resend.broadcasts.create({
    name: broadcastName,
    segmentId,
    from,
    replyTo,
    subject: input.subject.trim(),
    previewText: input.previewText?.trim() || undefined,
    html,
    send: true,
    ...(input.scheduledAt?.trim() ? { scheduledAt: input.scheduledAt.trim() } : {}),
  });

  if (created.error || !created.data?.id) {
    throw new Error(created.error?.message || 'Failed to create/send Resend broadcast');
  }

  const broadcastId = created.data.id;
  const mode = input.scheduledAt?.trim() ? 'BROADCAST_SCHEDULED' : 'BROADCAST_SENT';

  await prisma.auditLog
    .create({
      data: {
        userId: input.sentByUserId,
        action: BROADCAST_ACTION,
        entityType: BROADCAST_ENTITY_TYPE,
        entityId: broadcastId,
        metadata: JSON.stringify({
          broadcastId,
          name: broadcastName,
          subject: input.subject.trim(),
          segment: input.segment,
          segmentLabel: SEGMENT_NAMES[input.segment],
          recipientCount: recipients.length,
          syncedCount,
          scheduledAt: input.scheduledAt?.trim() || null,
          status: mode === 'BROADCAST_SCHEDULED' ? 'SCHEDULED' : 'SENT',
          createdAt: new Date().toISOString(),
        }),
      },
    })
    .catch(() => {});

  return {
    success: true,
    mode,
    broadcastId,
    recipientCount: recipients.length,
    segment: input.segment,
  };
}

export async function listBroadcastHistory(): Promise<
  Array<{
    id: string;
    name: string;
    subject: string;
    segment: string;
    status: string;
    recipientCount: number;
    createdAt: string;
    scheduledAt?: string | null;
  }>
> {
  const logs = await prisma.auditLog.findMany({
    where: {
      action: BROADCAST_ACTION,
      entityType: BROADCAST_ENTITY_TYPE,
    },
    orderBy: { createdAt: 'desc' },
    take: 40,
  });

  const dbHistory = logs.map((log) => {
    let meta: Record<string, any> = {};
    try {
      meta = log.metadata ? JSON.parse(log.metadata) : {};
    } catch {}
    return {
      id: meta.broadcastId || log.entityId,
      name: meta.name || meta.subject || 'TIA Broadcast',
      subject: meta.subject || '',
      segment: meta.segmentLabel || meta.segment || 'ALL_SUBSCRIBERS',
      status: meta.status || 'SENT',
      recipientCount: Number(meta.recipientCount || 0),
      createdAt: meta.createdAt || log.createdAt.toISOString(),
      scheduledAt: meta.scheduledAt || null,
    };
  });

  const resend = getResendClient();
  if (!resend) return dbHistory;

  try {
    const remote = await resend.broadcasts.list();
    const remoteItems = remote.data?.data || [];
    const mergedMap = new Map(dbHistory.map((item) => [item.id, item]));

    for (const item of remoteItems) {
      const existing = mergedMap.get(item.id);
      if (existing) {
        existing.status = item.status?.toUpperCase() || existing.status;
      } else {
        mergedMap.set(item.id, {
          id: item.id,
          name: item.name || 'Resend Broadcast',
          subject: item.name || 'Resend Broadcast',
          segment: item.segment_id || 'Resend Segment',
          status: (item.status || 'SENT').toUpperCase(),
          recipientCount: 0,
          createdAt: item.created_at || new Date().toISOString(),
          scheduledAt: item.scheduled_at || null,
        });
      }
    }

    return Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch {
    return dbHistory;
  }
}
