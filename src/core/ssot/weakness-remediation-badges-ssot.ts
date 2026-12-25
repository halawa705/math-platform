/**
 * @file weakness-remediation-badges-ssot.ts
 * @description المصدر الوحيد للحقيقة لوسوم تنفيذ أوراق العمل العلاجية لنقاط الضعف:
 * - تراكمية (×1، ×2، ×3...) وتُعرض للعلم فقط دون منع إعادة عمل ورقة أخرى لنفس نقطة الضعف.
 * - تنتهي صلاحيتها تلقائياً بتوقيت القاهرة:
 *   • الترم الأول: تستمر حتى نهاية يناير وتُمسح تلقائياً بداية فبراير (02-01).
 *   • الترم الثاني: تستمر حتى نهاية يونيو وتُمسح تلقائياً بداية يوليو (07-01).
 * - مزامنة محلية + سحابية في Supabase (`platform_ssot_state` برقم `weakness_remediation_badges_v1`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 أسطر).
 */

import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";

export const MODULE_ID_WEAKNESS_REMEDIATION_BADGES_SSOT =
  "weakness_remediation_badges_ssot" as const;

const STORAGE_KEY = "math_platform_weakness_remediation_badges_v1" as const;
const CLOUD_RECORD_ID = "weakness_remediation_badges_v1" as const;
export const WEAKNESS_REMEDIATION_BADGES_UPDATED_EVENT =
  "math-platform-weakness-badges-updated" as const;

export interface WeaknessExecutionEntry {
  readonly executedAtIso: string;
  readonly executedDateKey: string;
  readonly errorPctAtTime?: number;
}

export interface WeaknessRemediationBadgeRecord {
  readonly lessonKey: string;
  readonly lessonTitleAr: string;
  readonly termNumber: 1 | 2;
  readonly expiresOnDateKey: string;
  readonly executions: readonly WeaknessExecutionEntry[];
}

interface BadgesStorePayload {
  readonly updatedAtMs: number;
  /** المفتاح: `${gradeId}::t${termNumber}` -> `{ [lessonKey]: record }` */
  readonly recordsByScope: Record<string, Record<string, WeaknessRemediationBadgeRecord>>;
}

function emptyStore(): BadgesStorePayload {
  return { updatedAtMs: 0, recordsByScope: {} };
}

function scopeKeyOf(gradeId: string, termNumber: 1 | 2): string {
  return `${gradeId}::t${termNumber}`;
}

export function getCairoTodayDateKey(date: Date = new Date()): string {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = fmt.formatToParts(date);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  return date.toISOString().slice(0, 10);
}

/**
 * يحسب تاريخ مسح الوسم التلقائي (YYYY-MM-DD) بصيغة مقارنة نصية آمنة:
 * - الترم الأول: صالح حتى 31 يناير، ويُمسح بدءاً من 1 فبراير (`02-01`).
 * - الترم الثاني: صالح حتى 30 يونيو، ويُمسح بدءاً من 1 يوليو (`07-01`).
 */
export function computeWeaknessBadgeExpiryDateKey(
  termNumber: 1 | 2,
  nowCairoDateKey: string
): string {
  const [yStr, mStr] = nowCairoDateKey.split("-");
  const year = parseInt(yStr, 10) || new Date().getUTCFullYear();
  const month = parseInt(mStr, 10) || 1;
  if (termNumber === 1) {
    return month === 1 ? `${year}-02-01` : `${year + 1}-02-01`;
  }
  return month <= 6 ? `${year}-07-01` : `${year + 1}-07-01`;
}

export function isWeaknessBadgeActive(
  record: Pick<WeaknessRemediationBadgeRecord, "expiresOnDateKey">,
  nowCairoDateKey: string = getCairoTodayDateKey()
): boolean {
  if (!record?.expiresOnDateKey) return false;
  return nowCairoDateKey < record.expiresOnDateKey;
}

export function pruneExpiredWeaknessBadgesFromPayload(
  payload: BadgesStorePayload,
  nowCairoDateKey: string = getCairoTodayDateKey()
): { readonly payload: BadgesStorePayload; readonly didPrune: boolean } {
  const nextScopes: Record<string, Record<string, WeaknessRemediationBadgeRecord>> = {};
  let didPrune = false;

  for (const [scopeKey, scopeMap] of Object.entries(payload.recordsByScope || {})) {
    const kept: Record<string, WeaknessRemediationBadgeRecord> = {};
    for (const [lessonKey, rec] of Object.entries(scopeMap || {})) {
      if (isWeaknessBadgeActive(rec, nowCairoDateKey)) {
        kept[lessonKey] = rec;
      } else {
        didPrune = true;
      }
    }
    if (Object.keys(kept).length > 0) {
      nextScopes[scopeKey] = kept;
    } else if (Object.keys(scopeMap || {}).length > 0) {
      didPrune = true;
    }
  }

  return {
    payload: { updatedAtMs: payload.updatedAtMs, recordsByScope: nextScopes },
    didPrune,
  };
}

let inMemoryFallback: BadgesStorePayload = emptyStore();

function readRawStore(): BadgesStorePayload {
  if (typeof window === "undefined") return inMemoryFallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<BadgesStorePayload>;
    return {
      updatedAtMs: typeof parsed.updatedAtMs === "number" ? parsed.updatedAtMs : 0,
      recordsByScope:
        parsed.recordsByScope && typeof parsed.recordsByScope === "object"
          ? parsed.recordsByScope
          : {},
    };
  } catch {
    return emptyStore();
  }
}

function sbHeaders(prefer?: string): HeadersInit {
  return {
    apikey: SUPABASE_PUBLIC_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}`,
    "Content-Type": "application/json",
    ...(prefer ? { Prefer: prefer } : {}),
  };
}

async function syncStoreToSupabase(payload: BadgesStorePayload): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/platform_ssot_state?on_conflict=id`, {
      method: "POST",
      headers: sbHeaders("resolution=merge-duplicates"),
      body: JSON.stringify({
        id: CLOUD_RECORD_ID,
        identity_json: payload,
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {
    // offline fallback stays in localStorage
  }
}

function writeStore(next: BadgesStorePayload, pushCloud = true): void {
  const stamped: BadgesStorePayload = { ...next, updatedAtMs: Date.now() };
  inMemoryFallback = stamped;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
    window.dispatchEvent(new CustomEvent(WEAKNESS_REMEDIATION_BADGES_UPDATED_EVENT));
  } catch {
    // ignore storage quota errors
  }
  if (pushCloud) void syncStoreToSupabase(stamped);
}

export function loadActiveWeaknessBadgesMapSSOT(
  gradeId: string,
  termNumber: 1 | 2,
  nowCairoDateKey: string = getCairoTodayDateKey()
): Readonly<Record<string, WeaknessRemediationBadgeRecord>> {
  const raw = readRawStore();
  const { payload, didPrune } = pruneExpiredWeaknessBadgesFromPayload(raw, nowCairoDateKey);
  if (didPrune && typeof window !== "undefined") {
    writeStore(payload, true);
  }
  return payload.recordsByScope[scopeKeyOf(gradeId, termNumber)] ?? {};
}

export function recordWeaknessRemediationExecutionSSOT(params: {
  readonly gradeId: string;
  readonly termNumber: 1 | 2;
  readonly lessons: ReadonlyArray<{
    readonly lessonKey: string;
    readonly lessonTitleAr: string;
    readonly errorPctAtTime?: number;
  }>;
  readonly nowDate?: Date;
}): Readonly<Record<string, WeaknessRemediationBadgeRecord>> {
  const { gradeId, termNumber, lessons, nowDate = new Date() } = params;
  const nowKey = getCairoTodayDateKey(nowDate);
  const expiresOnDateKey = computeWeaknessBadgeExpiryDateKey(termNumber, nowKey);
  const scopeKey = scopeKeyOf(gradeId, termNumber);
  const { payload } = pruneExpiredWeaknessBadgesFromPayload(readRawStore(), nowKey);
  const nextScopeMap: Record<string, WeaknessRemediationBadgeRecord> = {
    ...(payload.recordsByScope[scopeKey] ?? {}),
  };

  if (lessons.length === 0) return nextScopeMap;

  const entry: WeaknessExecutionEntry = {
    executedAtIso: nowDate.toISOString(),
    executedDateKey: nowKey,
  };

  for (const lesson of lessons) {
    const key = lesson.lessonKey.trim();
    if (!key) continue;
    const prev = nextScopeMap[key];
    const nextExec: WeaknessExecutionEntry =
      lesson.errorPctAtTime !== undefined
        ? { ...entry, errorPctAtTime: lesson.errorPctAtTime }
        : entry;
    nextScopeMap[key] = {
      lessonKey: key,
      lessonTitleAr: lesson.lessonTitleAr || prev?.lessonTitleAr || key,
      termNumber,
      expiresOnDateKey,
      executions: [...(prev?.executions ?? []), nextExec],
    };
  }

  writeStore(
    {
      updatedAtMs: Date.now(),
      recordsByScope: { ...payload.recordsByScope, [scopeKey]: nextScopeMap },
    },
    true
  );

  return nextScopeMap;
}

export function clearWeaknessRemediationBadgesCacheForTests(): void {
  inMemoryFallback = emptyStore();
}

export async function refreshWeaknessRemediationBadgesFromSupabaseSSOT(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.${CLOUD_RECORD_ID}&select=identity_json`,
      { method: "GET", headers: sbHeaders() }
    );
    if (!res.ok) return;
    const rows = (await res.json()) as Array<{ identity_json?: Partial<BadgesStorePayload> }>;
    const cloud = rows[0]?.identity_json;
    if (!cloud) return;
    const local = readRawStore();
    const cloudTime = typeof cloud.updatedAtMs === "number" ? cloud.updatedAtMs : 0;
    if (local.updatedAtMs > 0 && local.updatedAtMs >= cloudTime) return;
    const { payload } = pruneExpiredWeaknessBadgesFromPayload({
      updatedAtMs: cloudTime,
      recordsByScope:
        cloud.recordsByScope && typeof cloud.recordsByScope === "object"
          ? cloud.recordsByScope
          : {},
    });
    inMemoryFallback = payload;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent(WEAKNESS_REMEDIATION_BADGES_UPDATED_EVENT));
  } catch {
    // ignore offline errors
  }
}
