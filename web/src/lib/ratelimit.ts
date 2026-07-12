// Simple in-memory per-key rate limiter (fixed window). Adequate for a
// single-instance MVP deployment; swap for @upstash/ratelimit backed by
// REDIS_URL when running more than one instance. Keyed by client IP + bucket
// name so /api/scans and /api/checkout have independent budgets.

interface Window {
  count: number;
  resetAt: number;
}

const store = new Map<string, Window>();

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  if (existing.count >= limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { ok: true, remaining: limit - existing.count, retryAfterSec: 0 };
}

// Best-effort client IP from proxy headers, falling back to a constant so the
// limiter still degrades to a global bucket if no IP is available.
export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

// Occasionally evict expired windows so the map can't grow unbounded.
export function sweepRateLimit(now = Date.now()): void {
  for (const [k, w] of store) {
    if (w.resetAt <= now) store.delete(k);
  }
}
