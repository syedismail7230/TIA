// ============================================================================
// TIA OBSERVABILITY - OPENTELEMETRY TRACING & P95 LATENCY MONITOR
// Uses @opentelemetry/api for W3C spans + rolling route p50/p95/p99 histograms.
// ============================================================================

import { trace, SpanStatusCode, type Span } from '@opentelemetry/api';
import { logger } from '@/lib/logger/logger';

const SERVICE_NAME = 'the-influencers-agency';
const MAX_SAMPLES_PER_ROUTE = 250;
const latencySamples = new Map<string, number[]>();

export interface RouteLatencyStats {
  route: string;
  count: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx] * 100) / 100;
}

export function recordRouteLatency(route: string, durationMs: number): void {
  const safeDuration = Math.max(0, durationMs);
  let samples = latencySamples.get(route);
  if (!samples) {
    samples = [];
    latencySamples.set(route, samples);
  }
  samples.push(safeDuration);
  if (samples.length > MAX_SAMPLES_PER_ROUTE) {
    samples.shift();
  }
}

export function getLatencyReport(): {
  overallP95Ms: number;
  totalTrackedRequests: number;
  routes: RouteLatencyStats[];
} {
  const routes: RouteLatencyStats[] = [];
  const allSamples: number[] = [];

  for (const [route, raw] of latencySamples.entries()) {
    if (raw.length === 0) continue;
    const sorted = [...raw].sort((a, b) => a - b);
    allSamples.push(...raw);
    routes.push({
      route,
      count: raw.length,
      p50Ms: percentile(sorted, 50),
      p95Ms: percentile(sorted, 95),
      p99Ms: percentile(sorted, 99),
      maxMs: Math.round(sorted[sorted.length - 1] * 100) / 100,
    });
  }

  routes.sort((a, b) => b.p95Ms - a.p95Ms);
  allSamples.sort((a, b) => a - b);

  return {
    overallP95Ms: percentile(allSamples, 95),
    totalTrackedRequests: allSamples.length,
    routes: routes.slice(0, 25),
  };
}

export async function withApiObservability<T extends Response>(
  routeName: string,
  request: Request | undefined,
  handler: (span: Span, requestId: string) => Promise<T>
): Promise<T> {
  const tracer = trace.getTracer(SERVICE_NAME);
  const start = performance.now();
  const requestId =
    request?.headers.get('x-request-id') ||
    `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const method = request?.method || 'GET';

  return tracer.startActiveSpan(`HTTP ${method} ${routeName}`, async (span) => {
    span.setAttribute('http.route', routeName);
    span.setAttribute('http.method', method);
    span.setAttribute('tia.request_id', requestId);

    try {
      const response = await handler(span, requestId);
      const durationMs = Math.round((performance.now() - start) * 100) / 100;
      recordRouteLatency(routeName, durationMs);

      span.setAttribute('http.status_code', response.status);
      span.setAttribute('tia.duration_ms', durationMs);

      if (response.status >= 500) {
        span.setStatus({ code: SpanStatusCode.ERROR });
      } else {
        span.setStatus({ code: SpanStatusCode.OK });
      }

      try {
        response.headers.set('x-request-id', requestId);
        response.headers.set('x-response-time-ms', String(durationMs));
        const spanCtx = span.spanContext();
        if (spanCtx?.traceId) {
          response.headers.set('x-trace-id', spanCtx.traceId);
        }
      } catch {
        // Ignore immutable headers if returned from external Response wrapper
      }

      if (durationMs > 1000 || response.status >= 500) {
        logger.warn('API request telemetry alert', {
          route: routeName,
          method,
          statusCode: response.status,
          durationMs,
          requestId,
          traceId: span.spanContext()?.traceId,
        });
      }

      return response;
    } catch (err: any) {
      const durationMs = Math.round((performance.now() - start) * 100) / 100;
      recordRouteLatency(routeName, durationMs);
      span.recordException(err);
      span.setStatus({ code: SpanStatusCode.ERROR, message: err?.message });
      logger.error('API request unhandled exception', {
        route: routeName,
        method,
        durationMs,
        requestId,
        error: err,
      });
      throw err;
    } finally {
      span.end();
    }
  });
}
