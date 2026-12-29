// ============================================================================
// TIA SYSTEM RESILIENCE ENGINE
// Covers: Circuit Breakers, Timeouts, Retries, Exponential Backoff + Redis State
// ============================================================================

import { cacheGet, cacheSet, isRedisConfigured } from '@/lib/cache/redis';
import { logger } from '@/lib/logger/logger';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  recoveryTimeMs?: number;
  timeoutMs?: number;
  maxRetries?: number;
  initialDelayMs?: number;
}

export class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private failureCount = 0;
  private lastFailureTime = 0;
  private readonly name: string;
  private readonly options: Required<CircuitBreakerOptions>;

  constructor(name: string, options: CircuitBreakerOptions = {}) {
    this.name = name;
    this.options = {
      failureThreshold: options.failureThreshold || 5,
      recoveryTimeMs: options.recoveryTimeMs || 30000,
      timeoutMs: options.timeoutMs || 8000,
      maxRetries: options.maxRetries || 2,
      initialDelayMs: options.initialDelayMs || 400,
    };
  }

  public getState(): CircuitState {
    const now = Date.now();
    if (this.state === 'OPEN' && now - this.lastFailureTime > this.options.recoveryTimeMs) {
      this.state = 'HALF_OPEN';
      logger.info(`[CircuitBreaker:${this.name}] Transitioned to HALF_OPEN`);
    }
    return this.state;
  }

  public getStatusSnapshot() {
    return {
      name: this.name,
      state: this.getState(),
      failureCount: this.failureCount,
      failureThreshold: this.options.failureThreshold,
      timeoutMs: this.options.timeoutMs,
    };
  }

  public async execute<T>(fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (isRedisConfigured()) {
      const distributed = await cacheGet<{ state: CircuitState; openedAt: number }>(`cb:${this.name}`);
      if (distributed?.state === 'OPEN' && Date.now() - distributed.openedAt <= this.options.recoveryTimeMs) {
        throw new Error(`[CircuitBreaker:${this.name}] Distributed circuit is OPEN.`);
      }
    }

    const currentState = this.getState();
    if (currentState === 'OPEN') {
      throw new Error(`[CircuitBreaker:${this.name}] Circuit is OPEN. Request rejected to prevent cascading failure.`);
    }

    let attempt = 0;
    let lastError: any = null;

    while (attempt <= this.options.maxRetries) {
      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => controller.abort(), this.options.timeoutMs);

      try {
        const result = await fn(controller.signal);
        clearTimeout(timeoutHandle);
        await this.onSuccess();
        return result;
      } catch (err: any) {
        clearTimeout(timeoutHandle);
        lastError = err;
        attempt++;

        if (attempt <= this.options.maxRetries) {
          const backoff = this.options.initialDelayMs * Math.pow(2, attempt - 1);
          const jitter = Math.random() * backoff;
          await new Promise((resolve) => setTimeout(resolve, backoff + jitter));
        }
      }
    }

    await this.onFailure();
    throw lastError;
  }

  private async onSuccess() {
    this.failureCount = 0;
    if (this.state !== 'CLOSED') {
      this.state = 'CLOSED';
      logger.info(`[CircuitBreaker:${this.name}] Recovered to CLOSED`);
    }
    if (isRedisConfigured()) {
      await cacheSet(`cb:${this.name}`, { state: 'CLOSED', openedAt: 0 }, 60);
    }
  }

  private async onFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    if (this.failureCount >= this.options.failureThreshold) {
      this.state = 'OPEN';
      logger.error(`[CircuitBreaker:${this.name}] Failure threshold reached; circuit OPEN`);
      if (isRedisConfigured()) {
        await cacheSet(
          `cb:${this.name}`,
          { state: 'OPEN', openedAt: this.lastFailureTime },
          Math.ceil(this.options.recoveryTimeMs / 1000)
        );
      }
    }
  }
}

export const circuitBreakers = {
  razorpay: new CircuitBreaker('RazorpayGateway', { failureThreshold: 3, timeoutMs: 7000 }),
  metaApi: new CircuitBreaker('MetaGraphAPI', { failureThreshold: 5, timeoutMs: 9000 }),
  youtubeApi: new CircuitBreaker('YouTubeDataAPI', { failureThreshold: 5, timeoutMs: 9000 }),
  aiAvatar: new CircuitBreaker('AIAvatarEngine', { failureThreshold: 3, timeoutMs: 15000 }),
};

export function getCircuitBreakerSnapshot() {
  return Object.values(circuitBreakers).map((cb) => cb.getStatusSnapshot());
}
