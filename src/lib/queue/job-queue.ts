// ============================================================================
// TIA ASYNC BACKGROUND JOB QUEUE
// Moves heavy/non-blocking tasks (welcome emails, IndexNow pings, social sync)
// off the hot HTTP response path with PostgreSQL persistence + Redis acceleration.
// ============================================================================

import { randomUUID } from 'crypto';
import prisma from '@/lib/db/prisma';
import { cacheGet, cacheSet, isRedisConfigured } from '@/lib/cache/redis';
import { logger } from '@/lib/logger/logger';

export type JobType =
  | 'EMAIL_APPLICATION_RECEIVED'
  | 'EMAIL_WELCOME'
  | 'INDEXNOW_SUBMIT'
  | 'AUDIT_EXPORT';

export type JobStatus = 'PENDING' | 'COMPLETED' | 'FAILED';

export interface QueuedJob<T = Record<string, unknown>> {
  id: string;
  type: JobType;
  payload: T;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  createdAt: string;
  runAfter: string;
}

const JOB_ACTION = 'BACKGROUND_JOB';
const JOB_ENTITY_TYPE = 'JOB_QUEUE';
const REDIS_QUEUE_KEY = 'tia:queue:pending';

export async function enqueueJob<T extends Record<string, unknown>>(
  type: JobType,
  payload: T,
  options: { maxAttempts?: number; delaySeconds?: number } = {}
): Promise<QueuedJob<T>> {
  const now = new Date();
  const runAfter = new Date(now.getTime() + (options.delaySeconds || 0) * 1000);

  const job: QueuedJob<T> = {
    id: randomUUID(),
    type,
    payload,
    status: 'PENDING',
    attempts: 0,
    maxAttempts: options.maxAttempts ?? 3,
    createdAt: now.toISOString(),
    runAfter: runAfter.toISOString(),
  };

  try {
    await prisma.auditLog.create({
      data: {
        action: JOB_ACTION,
        entityType: JOB_ENTITY_TYPE,
        entityId: job.id,
        metadata: JSON.stringify(job),
      },
    });
  } catch (err) {
    logger.warn('Failed to persist background job in Postgres, falling back to cache', {
      jobId: job.id,
      type,
      error: err,
    });
  }

  if (isRedisConfigured()) {
    const existing = (await cacheGet<QueuedJob[]>(REDIS_QUEUE_KEY)) || [];
    existing.push(job);
    await cacheSet(REDIS_QUEUE_KEY, existing.slice(-100), 3600);
  }

  return job;
}

export async function getPendingJobCount(): Promise<number> {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { action: JOB_ACTION, entityType: JOB_ENTITY_TYPE },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { metadata: true },
    });
    return logs.filter((row) => {
      try {
        const parsed = row.metadata ? JSON.parse(row.metadata) : null;
        return parsed?.status === 'PENDING';
      } catch {
        return false;
      }
    }).length;
  } catch {
    return 0;
  }
}

export async function processPendingJobs(
  handlers: Partial<Record<JobType, (payload: any) => Promise<void>>>,
  batchSize = 20
): Promise<{ processed: number; succeeded: number; failed: number }> {
  const logs = await prisma.auditLog.findMany({
    where: { action: JOB_ACTION, entityType: JOB_ENTITY_TYPE },
    orderBy: { createdAt: 'asc' },
    take: batchSize * 2,
  });

  const now = Date.now();
  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  for (const row of logs) {
    if (processed >= batchSize) break;
    let job: QueuedJob | null = null;
    try {
      job = row.metadata ? (JSON.parse(row.metadata) as QueuedJob) : null;
    } catch {
      continue;
    }
    if (!job || job.status !== 'PENDING') continue;
    if (new Date(job.runAfter).getTime() > now) continue;

    const handler = handlers[job.type];
    if (!handler) continue;

    processed++;
    try {
      await handler(job.payload);
      job.status = 'COMPLETED';
      job.attempts += 1;
      succeeded++;
    } catch (err: any) {
      job.attempts += 1;
      job.lastError = err?.message || 'Unknown worker failure';
      if (job.attempts >= job.maxAttempts) {
        job.status = 'FAILED';
      } else {
        const delaySec = Math.pow(2, job.attempts) * 15;
        job.runAfter = new Date(Date.now() + delaySec * 1000).toISOString();
      }
      failed++;
    }

    await prisma.auditLog.update({
      where: { id: row.id },
      data: { metadata: JSON.stringify(job) },
    });
  }

  return { processed, succeeded, failed };
}
