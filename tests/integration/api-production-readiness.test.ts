import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';

import {
  hashPassword,
  verifyPassword,
  needsPasswordRehash,
} from '../../src/lib/auth/password';
import {
  cacheGet,
  cacheSet,
  cacheInvalidatePrefix,
  getOrSetCache,
  getCacheStats,
} from '../../src/lib/cache/redis';
import {
  parsePaginationParams,
  buildPaginationMeta,
} from '../../src/lib/api/pagination';
import {
  fetchWithTimeout,
  HttpTimeoutError,
} from '../../src/lib/http/fetch-with-timeout';
import { CircuitBreaker } from '../../src/lib/resilience/circuit-breaker';
import {
  recordRouteLatency,
  getLatencyReport,
  withApiObservability,
} from '../../src/lib/observability/telemetry';
import {
  canAuthorizePayments,
  canManageCampaigns,
  isTiaStaff,
} from '../../src/lib/rbac/permissions';
import { NextResponse } from 'next/server';
import { GET as healthGet } from '../../src/app/api/health/route';
import { GET as campaignsGet } from '../../src/app/api/campaigns/route';
import { GET as applicationsGet, POST as applicationsPost } from '../../src/app/api/applications/route';
import { GET as jobsProcessGet } from '../../src/app/api/jobs/process/route';
import { GET as adminBroadcastsGet } from '../../src/app/api/admin/broadcasts/route';
import { POST as newsletterPost } from '../../src/app/api/newsletter/route';
import { renderBroadcastEmailHtml } from '../../src/lib/email/broadcast.service';
import { hasVerifiedConnectedSocialAccount } from '../../src/lib/social/verification-guard';

describe('TIA Integration & Production Readiness Suite', () => {
  it('hashes new passwords with Argon2id and preserves legacy bcrypt verification', async () => {
    const plain = 'TiaSecurePass#2026';
    const argonHash = await hashPassword(plain);
    assert.ok(argonHash.startsWith('$argon2id$'), 'Expected Argon2id PHC string');
    assert.equal(await verifyPassword(plain, argonHash), true);
    assert.equal(await verifyPassword('WrongPass!', argonHash), false);
    assert.equal(needsPasswordRehash(argonHash), false);

    // Legacy bcrypt compatibility
    const legacyBcrypt = await bcrypt.hash(plain, 8);
    assert.equal(await verifyPassword(plain, legacyBcrypt), true);
    assert.equal(needsPasswordRehash(legacyBcrypt), true);
  });

  it('caches and invalidates entries cleanly via Redis cache layer', async () => {
    const prefix = `it_cache_${Date.now()}:`;
    let loaderRuns = 0;

    const first = await getOrSetCache(`${prefix}list`, 30, async () => {
      loaderRuns++;
      return { items: [1, 2, 3] };
    });
    const second = await getOrSetCache(`${prefix}list`, 30, async () => {
      loaderRuns++;
      return { items: [4, 5, 6] };
    });

    assert.equal(first.hit, false);
    assert.equal(second.hit, true);
    assert.equal(loaderRuns, 1);
    assert.deepEqual(second.data, { items: [1, 2, 3] });

    await cacheSet(`${prefix}extra`, { ok: true }, 30);
    assert.deepEqual(await cacheGet(`${prefix}extra`), { ok: true });

    const invalidated = await cacheInvalidatePrefix(prefix);
    assert.ok(invalidated >= 2);
    assert.equal(await cacheGet(`${prefix}list`), null);
    assert.ok(getCacheStats().hits >= 1);
  });

  it('clamps pagination parameters and builds accurate pagination metadata', () => {
    const params = new URLSearchParams({ page: '3', limit: '500' });
    const parsed = parsePaginationParams(params, { defaultLimit: 20, maxLimit: 50 });
    assert.equal(parsed.page, 3);
    assert.equal(parsed.limit, 50);
    assert.equal(parsed.skip, 100);

    const meta = buildPaginationMeta(3, 50, 125);
    assert.deepEqual(meta, {
      page: 3,
      limit: 50,
      total: 125,
      totalPages: 3,
      hasNextPage: false,
      hasPrevPage: true,
    });
  });

  it('aborts stalled HTTP calls using fetchWithTimeout', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = ((_url: any, init?: RequestInit) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('The operation was aborted.');
          err.name = 'AbortError';
          reject(err);
        });
      })) as typeof fetch;

    try {
      await assert.rejects(
        () => fetchWithTimeout('https://example.com/slow', {}, 120),
        (err: any) => err instanceof HttpTimeoutError && err.statusCode === 504
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('opens circuit breaker after repeated failures and short-circuits subsequent calls', async () => {
    const cb = new CircuitBreaker('TestIntegrationCB', {
      failureThreshold: 2,
      maxRetries: 0,
      recoveryTimeMs: 10000,
      timeoutMs: 1000,
    });

    await assert.rejects(() => cb.execute(async () => { throw new Error('upstream down'); }));
    await assert.rejects(() => cb.execute(async () => { throw new Error('upstream down'); }));
    assert.equal(cb.getState(), 'OPEN');

    let calledWhileOpen = false;
    await assert.rejects(() =>
      cb.execute(async () => {
        calledWhileOpen = true;
        return 'ok';
      })
    );
    assert.equal(calledWhileOpen, false);
  });

  it('records p95 latency metrics and injects telemetry headers via withApiObservability', async () => {
    const route = 'GET /api/it-probe';
    for (const ms of [12, 18, 22, 30, 140]) {
      recordRouteLatency(route, ms);
    }
    const report = getLatencyReport();
    const entry = report.routes.find((r) => r.route === route);
    assert.ok(entry);
    assert.ok(entry.p95Ms >= 140);

    const res = await withApiObservability('GET /api/it-span', new Request('http://localhost/api/it-span'), async () => {
      return NextResponse.json({ ok: true });
    });
    assert.ok(res.headers.get('x-request-id'));
    assert.ok(res.headers.get('x-response-time-ms'));
    assert.ok(res.headers.get('x-trace-id'));
  });

  it('enforces RBAC permissions on protected routes (unauthenticated requests get 401)', async () => {
    assert.equal(isTiaStaff('CREATOR'), false);
    assert.equal(isTiaStaff('TIA_SUPER_ADMIN'), true);
    assert.equal(canManageCampaigns('CREATOR'), false);
    assert.equal(canAuthorizePayments('BRAND_ADMIN'), true);

    const appGetRes = await applicationsGet(new Request('http://localhost/api/applications'));
    assert.equal(appGetRes.status, 401);

    const appPostRes = await applicationsPost(
      new Request('http://localhost/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaignId: 'camp-1', pitch: 'test', proposedRate: 5000 }),
      })
    );
    assert.equal(appPostRes.status, 401);

    const workerRes = await jobsProcessGet(new Request('http://localhost/api/jobs/process'));
    assert.equal(workerRes.status, 401);
  });

  it('executes /api/health and paginated /api/campaigns integration checks cleanly', async () => {
    const healthRes = await healthGet();
    assert.ok([200, 503].includes(healthRes.status));
    const healthJson = await healthRes.json();
    assert.ok(healthJson.checks?.redis);
    assert.ok(healthJson.checks?.telemetry);
    assert.ok(Array.isArray(healthJson.checks?.circuitBreakers));

    const campaignsRes = await campaignsGet(
      new Request('http://localhost/api/campaigns?marketplace=1&page=1&limit=5')
    );
    assert.equal(campaignsRes.status, 200);
    const campaignsJson = await campaignsRes.json();
    assert.equal(campaignsJson.success, true);
    assert.ok(campaignsJson.pagination);
    assert.equal(campaignsJson.pagination.limit, 5);
    assert.ok(Array.isArray(campaignsJson.campaigns));
    assert.ok(campaignsJson.campaigns.length <= 5);
  });

  it('contains zero unsafe raw SQL calls ($queryRawUnsafe / $executeRawUnsafe) in src/', () => {
    const srcRoot = path.join(process.cwd(), 'src');
    const offenders: string[] = [];

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
          const content = fs.readFileSync(full, 'utf8');
          if (/\$queryRawUnsafe|\$executeRawUnsafe/.test(content)) {
            offenders.push(full);
          }
        }
      }
    };

    walk(srcRoot);
    assert.deepEqual(offenders, []);
  });

  it('guards /api/admin/broadcasts, validates /api/newsletter, and embeds Resend unsubscribe URL', async () => {
    const adminRes = await adminBroadcastsGet(new Request('http://localhost/api/admin/broadcasts'));
    assert.equal(adminRes.status, 403);

    const badNewsletterRes = await newsletterPost(
      new Request('http://localhost/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'not-an-email' }),
      })
    );
    assert.equal(badNewsletterRes.status, 400);

    const html = renderBroadcastEmailHtml({
      badgeText: 'CAMPAIGN ALERT',
      title: 'New Creator Briefs',
      body: 'Check out fresh brand collaborations.',
      ctaLabel: 'Open Marketplace',
    });
    assert.ok(html.includes('{{{RESEND_UNSUBSCRIBE_URL}}}'));
    assert.ok(html.includes('New Creator Briefs'));
  });

  it('requires a connected & verified social account in verification-guard helper', async () => {
    assert.equal(await hasVerifiedConnectedSocialAccount(''), false);
    assert.equal(await hasVerifiedConnectedSocialAccount('nonexistent-user-id-check'), false);
  });
});
