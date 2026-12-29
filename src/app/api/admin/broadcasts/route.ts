import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-guard';
import {
  getAudienceSummary,
  getBroadcastFromAddress,
  getBroadcastReplyTo,
  isResendBroadcastConfigured,
  listBroadcastHistory,
  renderBroadcastEmailHtml,
  sendOrScheduleResendBroadcast,
  type BroadcastSegmentKey,
} from '@/lib/email/broadcast.service';
import { withApiObservability } from '@/lib/observability/telemetry';
import { logAuditEvent } from '@/lib/audit/logger';

export const dynamic = 'force-dynamic';

const ALLOWED_SEGMENTS: BroadcastSegmentKey[] = [
  'ALL_SUBSCRIBERS',
  'CREATORS',
  'BRANDS',
  'NEWSLETTER',
];

export async function GET(request: Request): Promise<NextResponse> {
  return withApiObservability('GET /api/admin/broadcasts', request, async () => {
    const auth = await requireAdminSession();
    if (!auth.authorized) return auth.response;

    try {
      const [audience, broadcasts] = await Promise.all([
        getAudienceSummary(),
        listBroadcastHistory(),
      ]);

      return NextResponse.json({
        success: true,
        resendConfigured: isResendBroadcastConfigured(),
        fromAddress: getBroadcastFromAddress(),
        replyTo: getBroadcastReplyTo(),
        audience,
        broadcasts,
      });
    } catch (error: any) {
      return NextResponse.json(
        { success: false, error: error?.message || 'Failed to load broadcast dashboard' },
        { status: 500 }
      );
    }
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  return withApiObservability('POST /api/admin/broadcasts', request, async () => {
    const auth = await requireAdminSession();
    if (!auth.authorized) return auth.response;

    try {
      const body = await request.json().catch(() => ({}));
      const mode = String(body?.mode || 'SEND').toUpperCase();
      const segment = (String(body?.segment || 'ALL_SUBSCRIBERS').toUpperCase() as BroadcastSegmentKey);

      if (!ALLOWED_SEGMENTS.includes(segment)) {
        return NextResponse.json(
          { success: false, error: 'Invalid audience segment selected.' },
          { status: 400 }
        );
      }

      const subject = String(body?.subject || '').trim();
      const previewText = String(body?.previewText || '').trim();
      const badgeText = String(body?.badgeText || 'TIA ANNOUNCEMENT').trim();
      const title = String(body?.title || subject).trim();
      const messageBody = String(body?.body || '').trim();
      const ctaLabel = String(body?.ctaLabel || '').trim();
      const ctaUrl = String(body?.ctaUrl || '').trim();
      const scheduledAt = String(body?.scheduledAt || '').trim();
      const sendTestToEmail = String(body?.sendTestToEmail || '').trim();
      const name = String(body?.name || '').trim();

      if (mode === 'PREVIEW') {
        const html = renderBroadcastEmailHtml(
          {
            badgeText,
            title: title || 'Preview Headline',
            previewText,
            body: messageBody || 'Preview message body will appear here.',
            ctaLabel,
            ctaUrl,
          },
          { testRecipientEmail: auth.user!.email }
        );
        return NextResponse.json({ success: true, html });
      }

      if (!subject || !messageBody) {
        return NextResponse.json(
          { success: false, error: 'Email subject and message body are required.' },
          { status: 400 }
        );
      }

      if (sendTestToEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sendTestToEmail)) {
        return NextResponse.json(
          { success: false, error: 'Please provide a valid test email address.' },
          { status: 400 }
        );
      }

      const result = await sendOrScheduleResendBroadcast({
        name,
        segment,
        subject,
        previewText,
        badgeText,
        title,
        body: messageBody,
        ctaLabel,
        ctaUrl,
        scheduledAt: scheduledAt || undefined,
        sendTestToEmail: sendTestToEmail || undefined,
        sentByUserId: auth.user!.id,
      });

      await logAuditEvent({
        userId: auth.user!.id,
        userRole: auth.user!.role,
        action: result.mode === 'TEST_EMAIL' ? 'ADMIN_TEST_BROADCAST' : 'ADMIN_SEND_BROADCAST',
        entityType: 'EMAIL_BROADCAST',
        entityId: result.broadcastId || segment,
        metadata: {
          segment,
          subject,
          recipientCount: result.recipientCount,
          mode: result.mode,
        },
      }).catch(() => {});

      return NextResponse.json(result, { status: 201 });
    } catch (error: any) {
      return NextResponse.json(
        { success: false, error: error?.message || 'Unable to process Resend broadcast' },
        { status: 400 }
      );
    }
  });
}
