interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_MINUTE = 10;

const ipStore = new Map<string, RateLimitEntry>();
let lastCleanup = Date.now();

interface DailyQuotaState {
  dateKey: string;
  count: number;
}

let dailyQuota: DailyQuotaState = {
  dateKey: getUtcDateKey(),
  count: 0,
};

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDailyFreeLimit(): number {
  const raw = process.env.DAILY_FREE_LIMIT;
  if (!raw) return 50;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 50;
}

function cleanupExpired(now: number) {
  if (now - lastCleanup < WINDOW_MS) return;
  lastCleanup = now;
  for (const [key, entry] of ipStore.entries()) {
    if (now >= entry.resetAt) {
      ipStore.delete(key);
    }
  }
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "anonymous";
}

export function checkRateLimit(ip: string): {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  cleanupExpired(now);

  const existing = ipStore.get(ip);
  if (!existing || now >= existing.resetAt) {
    const resetAt = now + WINDOW_MS;
    ipStore.set(ip, { count: 1, resetAt });
    return {
      allowed: true,
      remaining: MAX_REQUESTS_PER_MINUTE - 1,
      resetAt,
      retryAfterSeconds: Math.ceil(WINDOW_MS / 1000),
    };
  }

  if (existing.count >= MAX_REQUESTS_PER_MINUTE) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: existing.resetAt,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: MAX_REQUESTS_PER_MINUTE - existing.count,
    resetAt: existing.resetAt,
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function consumeDailyFreeQuota(): {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
} {
  const today = getUtcDateKey();
  if (dailyQuota.dateKey !== today) {
    dailyQuota = { dateKey: today, count: 0 };
  }

  const limit = getDailyFreeLimit();
  if (dailyQuota.count >= limit) {
    return {
      allowed: false,
      used: dailyQuota.count,
      limit,
      remaining: 0,
    };
  }

  dailyQuota.count += 1;
  return {
    allowed: true,
    used: dailyQuota.count,
    limit,
    remaining: Math.max(0, limit - dailyQuota.count),
  };
}
