import type { SupabaseClient } from "@supabase/supabase-js";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  source?: "postgres" | "memory";
}

export type DistributedRateLimitBucket =
  | "handoff-verify"
  | "ai-parse-gap"
  | "ai-sitrep"
  | "demo-race";

interface BucketEntry {
  timestamps: number[];
}

interface DbRateLimitRpcPayload {
  allowed?: boolean;
  code?: number;
  remaining?: number;
  retry_after_seconds?: number;
}

const MAX_KEYS = 5000;
const globalStore = globalThis as typeof globalThis & {
  __coalitionHubRateLimitStore?: Map<string, BucketEntry>;
};

function getStore(): Map<string, BucketEntry> {
  if (!globalStore.__coalitionHubRateLimitStore) {
    globalStore.__coalitionHubRateLimitStore = new Map<string, BucketEntry>();
  }
  return globalStore.__coalitionHubRateLimitStore;
}

/**
 * Sliding-window per-key in-memory rate limiter.
 * Used for synchronous unit checks and as an automatic fallback if PostgreSQL RPC is unreachable.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs: number = Date.now()
): RateLimitResult {
  const store = getStore();

  if (store.size > MAX_KEYS) {
    for (const [entryKey, entry] of store.entries()) {
      const latest = entry.timestamps[entry.timestamps.length - 1] ?? 0;
      if (nowMs - latest > windowMs) {
        store.delete(entryKey);
      }
    }
    if (store.size > MAX_KEYS) {
      const firstKey = store.keys().next().value;
      if (firstKey) store.delete(firstKey);
    }
  }

  const cutoff = nowMs - windowMs;
  const existing = store.get(key);
  const recent = existing
    ? existing.timestamps.filter((ts) => ts > cutoff)
    : [];

  if (recent.length >= limit) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterMs = Math.max(1000, oldest + windowMs - nowMs);
    store.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      source: "memory",
    };
  }

  recent.push(nowMs);
  store.set(key, { timestamps: recent });

  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSeconds: 0,
    source: "memory",
  };
}

/**
 * Distributed PostgreSQL-backed fixed-window rate limiter (`consume_rate_limit` RPC
 * over `app_private.api_rate_limits`), shared across all Vercel serverless instances.
 * Falls back to in-memory sliding-window limiting only if the RPC fails unexpectedly.
 */
export async function enforceDistributedRateLimit(
  supabase: SupabaseClient,
  bucket: DistributedRateLimitBucket,
  fallbackKey: string,
  fallbackLimit: number,
  fallbackWindowMs: number
): Promise<RateLimitResult> {
  try {
    const { data, error } = await supabase.rpc("consume_rate_limit", {
      p_bucket: bucket,
    });

    if (!error && data && typeof data === "object") {
      const payload = data as DbRateLimitRpcPayload;
      if (typeof payload.allowed === "boolean") {
        return {
          allowed: payload.allowed,
          remaining: Math.max(0, Number(payload.remaining ?? 0)),
          retryAfterSeconds: payload.allowed
            ? 0
            : Math.max(1, Number(payload.retry_after_seconds ?? 60)),
          source: "postgres",
        };
      }
    }
  } catch {
    // Fall back to in-process limiter below
  }

  return checkRateLimit(fallbackKey, fallbackLimit, fallbackWindowMs);
}

export function resetRateLimitStore(): void {
  getStore().clear();
}
