/**
 * @file simple-auth-rate-limiter.ts
 * @description محدِّد محاولات بسيط وخفيف لبوابات الدخول والتسجيل لحماية المنصة من التجربة الآلية
 * دون إزعاج أو تعقيد على الطلاب أو المعلم في الاستخدام الطبيعي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 65 سطراً).
 */

export const MODULE_ID_SIMPLE_AUTH_RATE_LIMITER =
  "simple_auth_rate_limiter" as const;

const buckets = new Map<string, number[]>();
const MAX_TRACKED_KEYS = 2000;

export function extractRequestClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

export function checkAuthRateLimit(params: {
  readonly bucketKey: string;
  readonly maxAttempts: number;
  readonly windowMs: number;
  readonly nowMs?: number;
}): { readonly allowed: boolean; readonly retryAfterSeconds: number } {
  const now = params.nowMs ?? Date.now();
  const prev = buckets.get(params.bucketKey) ?? [];
  const active = prev.filter((ts) => now - ts < params.windowMs);

  if (active.length >= params.maxAttempts) {
    buckets.set(params.bucketKey, active);
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((params.windowMs - (now - oldest)) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  active.push(now);
  if (buckets.size >= MAX_TRACKED_KEYS && !buckets.has(params.bucketKey)) {
    const firstKey = buckets.keys().next().value;
    if (firstKey !== undefined) buckets.delete(firstKey);
  }
  buckets.set(params.bucketKey, active);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearAuthRateLimitBucketsForTests(): void {
  buckets.clear();
}
