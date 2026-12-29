// ============================================================================
// TIA BACKEND - HEALTH & READINESS PROBE API ROUTE
// Reports PostgreSQL, Redis, Circuit Breakers, Job Queue Depth, and p95 Latency.
// ============================================================================

import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { getCacheStats, pingRedis } from '@/lib/cache/redis';
import { getCircuitBreakerSnapshot } from '@/lib/resilience/circuit-breaker';
import { getLatencyReport } from '@/lib/observability/telemetry';
import { getPendingJobCount } from '@/lib/queue/job-queue';

export const dynamic = 'force-dynamic';

export async function GET() {
  const start = Date.now();
  const memory = process.memoryUsage();

  let dbStatus = 'UNKNOWN';
  let dbLatencyMs = -1;
  let dbError: string | null = null;

  try {
    const dbStart = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Date.now() - dbStart;
    dbStatus = 'CONNECTED';
  } catch (dbErr: any) {
    dbStatus = 'DISCONNECTED';
    dbError = dbErr.message;
  }

  const [redisPing, pendingJobs] = await Promise.all([
    pingRedis(),
    getPendingJobCount(),
  ]);

  const cacheStats = getCacheStats();
  const latencyReport = getLatencyReport();
  const circuitBreakers = getCircuitBreakerSnapshot();

  const isHealthy = dbStatus === 'CONNECTED';
  const totalDurationMs = Date.now() - start;

  const payload = {
    status: isHealthy ? 'UP' : 'DEGRADED',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    latencyMs: totalDurationMs,
    environment: process.env.NODE_ENV || 'production',
    checks: {
      database: {
        status: dbStatus,
        provider: 'postgresql',
        latencyMs: dbLatencyMs,
        error: dbError,
      },
      redis: {
        mode: redisPing.mode,
        connected: redisPing.connected,
        latencyMs: redisPing.latencyMs,
        cacheHits: cacheStats.hits,
        cacheMisses: cacheStats.misses,
      },
      telemetry: {
        overallP95Ms: latencyReport.overallP95Ms,
        trackedRequests: latencyReport.totalTrackedRequests,
        topRoutes: latencyReport.routes.slice(0, 5),
      },
      queue: {
        pendingJobs,
      },
      circuitBreakers,
      memory: {
        heapUsedMb: Math.round(memory.heapUsed / 1024 / 1024),
        heapTotalMb: Math.round(memory.heapTotal / 1024 / 1024),
        rssMb: Math.round(memory.rss / 1024 / 1024),
      },
      services: {
        smtp: process.env.RESEND_API_KEY || process.env.SMTP_HOST ? 'CONFIGURED' : 'LOCAL_FALLBACK',
        storage: process.env.SUPABASE_SERVICE_ROLE_KEY ? 'supabase' : (process.env.STORAGE_PROVIDER || 'local'),
        redis: redisPing.connected ? 'UPSTASH_REDIS_CONNECTED' : redisPing.mode,
      },
    },
  };

  return NextResponse.json(payload, {
    status: isHealthy ? 200 : 503,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}
