// ============================================================================
// TIA DISTRIBUTED CACHE LAYER
// Supports Upstash Redis REST for multi-instance horizontal scaling,
// with bounded in-memory LRU fallback for local development & single-node runs.
// ============================================================================

export interface CacheStats {
  mode: 'UPSTASH_REDIS' | 'IN_MEMORY_FALLBACK';
  memoryEntries: number;
  hits: number;
  misses: number;
}

interface MemoryCacheEntry {
  value: string;
  expiresAt: number;
}

const MAX_MEMORY_ENTRIES = 500;
const memoryCache = new Map<string, MemoryCacheEntry>();
let cacheHits = 0;
let cacheMisses = 0;

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (url && token) {
    return { url: url.replace(/\/+$/, ''), token };
  }
  return null;
}

export function isRedisConfigured(): boolean {
  return Boolean(getUpstashConfig());
}

function pruneMemoryCache() {
  const now = Date.now();
  for (const [key, entry] of memoryCache.entries()) {
    if (entry.expiresAt <= now) {
      memoryCache.delete(key);
    }
  }
  while (memoryCache.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (!oldestKey) break;
    memoryCache.delete(oldestKey);
  }
}

async function upstashCommand<T = unknown>(command: (string | number)[], timeoutMs = 2000): Promise<T | null> {
  const cfg = getUpstashConfig();
  if (!cfg) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${cfg.url}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: T; error?: string };
    if (data.error) return null;
    return (data.result ?? null) as T | null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function pingRedis(): Promise<{
  connected: boolean;
  mode: 'UPSTASH_REDIS' | 'IN_MEMORY_FALLBACK';
  latencyMs: number;
}> {
  const cfg = getUpstashConfig();
  if (!cfg) {
    return { connected: false, mode: 'IN_MEMORY_FALLBACK', latencyMs: 0 };
  }
  const start = Date.now();
  const pong = await upstashCommand<string>(['PING'], 1500);
  return {
    connected: pong === 'PONG',
    mode: 'UPSTASH_REDIS',
    latencyMs: Date.now() - start,
  };
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const cfg = getUpstashConfig();
  if (cfg) {
    const raw = await upstashCommand<string>(['GET', key]);
    if (typeof raw === 'string') {
      try {
        cacheHits++;
        return JSON.parse(raw) as T;
      } catch {
        // Ignore corrupted entry
      }
    }
  }

  const entry = memoryCache.get(key);
  if (entry) {
    if (entry.expiresAt > Date.now()) {
      // Refresh LRU insertion order
      memoryCache.delete(key);
      memoryCache.set(key, entry);
      cacheHits++;
      try {
        return JSON.parse(entry.value) as T;
      } catch {
        return null;
      }
    }
    memoryCache.delete(key);
  }

  cacheMisses++;
  return null;
}

export async function cacheSet<T>(key: string, value: T, ttlSeconds = 60): Promise<void> {
  const serialized = JSON.stringify(value);
  const safeTtl = Math.max(1, Math.floor(ttlSeconds));

  pruneMemoryCache();
  memoryCache.set(key, {
    value: serialized,
    expiresAt: Date.now() + safeTtl * 1000,
  });

  if (getUpstashConfig()) {
    await upstashCommand(['SET', key, serialized, 'EX', safeTtl]);
  }
}

export async function cacheDel(key: string): Promise<void> {
  memoryCache.delete(key);
  if (getUpstashConfig()) {
    await upstashCommand(['DEL', key]);
  }
}

export async function cacheInvalidatePrefix(prefix: string): Promise<number> {
  let deleted = 0;
  for (const key of Array.from(memoryCache.keys())) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
      deleted++;
    }
  }

  const cfg = getUpstashConfig();
  if (cfg) {
    const scanResult = await upstashCommand<[string, string[]]>(['SCAN', '0', 'MATCH', `${prefix}*`, 'COUNT', '100']);
    const keys = Array.isArray(scanResult?.[1]) ? scanResult[1] : [];
    if (keys.length > 0) {
      await upstashCommand(['DEL', ...keys]);
      deleted += keys.length;
    }
  }

  return deleted;
}

export async function getOrSetCache<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<{ data: T; hit: boolean }> {
  const cached = await cacheGet<T>(key);
  if (cached !== null) {
    return { data: cached, hit: true };
  }
  const fresh = await loader();
  await cacheSet(key, fresh, ttlSeconds);
  return { data: fresh, hit: false };
}

export function getCacheStats(): CacheStats {
  pruneMemoryCache();
  return {
    mode: isRedisConfigured() ? 'UPSTASH_REDIS' : 'IN_MEMORY_FALLBACK',
    memoryEntries: memoryCache.size,
    hits: cacheHits,
    misses: cacheMisses,
  };
}
