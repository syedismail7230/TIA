// ============================================================================
// TIA ASYNC BACKGROUND JOB WORKER ENDPOINT
// Triggered by Vercel Cron (/vercel.json) or Admin triggers to process queued jobs.
// ============================================================================

import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-guard';
import { processPendingJobs } from '@/lib/queue/job-queue';
import { EmailService } from '@/lib/services/email.service';
import { withApiObservability } from '@/lib/observability/telemetry';
import { fetchWithTimeout } from '@/lib/http/fetch-with-timeout';

export const dynamic = 'force-dynamic';

async function authorizeWorker(request: Request): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  const admin = await requireAdminSession();
  return admin.authorized;
}

async function runQueueWorker() {
  return processPendingJobs({
    EMAIL_APPLICATION_RECEIVED: async (payload) => {
      await EmailService.sendApplicationReceivedEmail(payload);
    },
    EMAIL_WELCOME: async (payload) => {
      await EmailService.sendWelcomeEmail(payload.email, payload.name, payload.role);
    },
    INDEXNOW_SUBMIT: async (payload) => {
      if (!Array.isArray(payload?.urlList) || payload.urlList.length === 0) return;
      await fetchWithTimeout(
        'https://api.indexnow.org/indexnow',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        5000
      );
    },
  });
}

export async function GET(request: Request) {
  return withApiObservability('GET /api/jobs/process', request, async () => {
    const allowed = await authorizeWorker(request);
    if (!allowed) {
      return NextResponse.json({ success: false, error: 'Unauthorized worker call' }, { status: 401 });
    }
    const result = await runQueueWorker();
    return NextResponse.json({ success: true, ...result });
  });
}

export async function POST(request: Request) {
  return withApiObservability('POST /api/jobs/process', request, async () => {
    const allowed = await authorizeWorker(request);
    if (!allowed) {
      return NextResponse.json({ success: false, error: 'Unauthorized worker call' }, { status: 401 });
    }
    const result = await runQueueWorker();
    return NextResponse.json({ success: true, ...result });
  });
}
