interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

export function checkRateLimit(
  namespace: string,
  key: string,
  maxRequests = 60,
  windowMs = 60_000
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const composite = `${namespace}:${key}`;
  const existing = buckets.get(composite);

  if (!existing || existing.resetAt <= now) {
    buckets.set(composite, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function getClientKey(headers: Headers, actorId?: string): string {
  if (actorId) return actorId;
  const forwarded = headers.get("x-forwarded-for") || "";
  const firstIp = forwarded.split(",")[0]?.trim();
  return firstIp || headers.get("x-real-ip") || "unknown";
}
