/**
 * @file remedial-lesson-review-state-ssot.ts
 * @description المصدر الوحيد للحقيقة لحفظ تفضيلات برومبت ورقة العمل العلاجية لكل صف (أعداد الأسئلة ونسبة الخطأ)
 * ووسوم الدروس التي تمت المراجعة عليها مع المزامنة السحابية عبر Supabase.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 215 سطراً).
 */

import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";

export const MODULE_ID_REMEDIAL_LESSON_REVIEW_STATE_SSOT =
  "remedial_lesson_review_state_ssot" as const;

const STORAGE_KEY = "math_platform_remedial_review_state_v1" as const;
const CLOUD_RECORD_ID = "remedial_lesson_review_state_v1" as const;
export const REMEDIAL_REVIEW_STATE_UPDATED_EVENT =
  "math-platform-remedial-review-updated" as const;

export interface RemedialPromptGradePrefs {
  readonly mcqEnabled: boolean;
  readonly mcqCount: number;
  readonly essayEnabled: boolean;
  readonly essayCount: number;
  readonly errorThresholdPct: number;
  readonly autoMarkReviewedOnLaunch: boolean;
}

export interface ReviewedLessonTagRecord {
  readonly lessonKey: string;
  readonly lessonTitleAr: string;
  readonly markedAtIso: string;
  readonly errorPctAtReview: number;
}

interface RemedialReviewStoreState {
  readonly updatedAtMs: number;
  readonly prefsByGrade: Record<string, RemedialPromptGradePrefs>;
  readonly reviewedByGrade: Record<string, Record<string, ReviewedLessonTagRecord>>;
}

export const DEFAULT_REMEDIAL_PROMPT_PREFS: RemedialPromptGradePrefs = {
  mcqEnabled: true,
  mcqCount: 8,
  essayEnabled: true,
  essayCount: 4,
  errorThresholdPct: 50,
  autoMarkReviewedOnLaunch: true,
};

function emptyStore(): RemedialReviewStoreState {
  return { updatedAtMs: 0, prefsByGrade: {}, reviewedByGrade: {} };
}

function readStore(): RemedialReviewStoreState {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<RemedialReviewStoreState>;
    return {
      updatedAtMs: typeof parsed.updatedAtMs === "number" ? parsed.updatedAtMs : 0,
      prefsByGrade: parsed.prefsByGrade ?? {},
      reviewedByGrade: parsed.reviewedByGrade ?? {},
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

async function syncStoreToSupabase(state: RemedialReviewStoreState): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/platform_ssot_state?on_conflict=id`, {
      method: "POST",
      headers: sbHeaders("resolution=merge-duplicates"),
      body: JSON.stringify({
        id: CLOUD_RECORD_ID,
        identity_json: state,
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {
    // ignore offline errors; localStorage retains state
  }
}

function writeStore(next: RemedialReviewStoreState, pushCloud = true): void {
  if (typeof window === "undefined") return;
  const stamped: RemedialReviewStoreState = { ...next, updatedAtMs: Date.now() };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
    window.dispatchEvent(new CustomEvent(REMEDIAL_REVIEW_STATE_UPDATED_EVENT));
  } catch {
    // ignore quota errors
  }
  if (pushCloud) void syncStoreToSupabase(stamped);
}

export function loadRemedialPrefsForGradeSSOT(gradeId: string): RemedialPromptGradePrefs {
  const store = readStore();
  const saved = store.prefsByGrade[gradeId];
  return saved ? { ...DEFAULT_REMEDIAL_PROMPT_PREFS, ...saved } : DEFAULT_REMEDIAL_PROMPT_PREFS;
}

export function saveRemedialPrefsForGradeSSOT(
  gradeId: string,
  patch: Partial<RemedialPromptGradePrefs>
): RemedialPromptGradePrefs {
  const store = readStore();
  const current = store.prefsByGrade[gradeId]
    ? { ...DEFAULT_REMEDIAL_PROMPT_PREFS, ...store.prefsByGrade[gradeId] }
    : DEFAULT_REMEDIAL_PROMPT_PREFS;
  const updated: RemedialPromptGradePrefs = {
    ...current,
    ...patch,
    mcqCount: Math.max(0, Math.min(40, Math.round(patch.mcqCount ?? current.mcqCount))),
    essayCount: Math.max(0, Math.min(25, Math.round(patch.essayCount ?? current.essayCount))),
    errorThresholdPct: Math.max(10, Math.min(95, Math.round(patch.errorThresholdPct ?? current.errorThresholdPct))),
  };
  writeStore({
    ...store,
    prefsByGrade: { ...store.prefsByGrade, [gradeId]: updated },
  });
  return updated;
}

export function loadReviewedLessonsMapForGradeSSOT(
  gradeId: string
): Readonly<Record<string, ReviewedLessonTagRecord>> {
  const store = readStore();
  return store.reviewedByGrade[gradeId] ?? {};
}

export function markLessonsAsReviewedForGradeSSOT(
  gradeId: string,
  lessons: ReadonlyArray<{
    readonly lessonKey: string;
    readonly lessonTitleAr: string;
    readonly errorPctAtReview: number;
  }>
): void {
  if (lessons.length === 0) return;
  const store = readStore();
  const prevMap = { ...(store.reviewedByGrade[gradeId] ?? {}) };
  const nowIso = new Date().toISOString();
  for (const l of lessons) {
    prevMap[l.lessonKey] = {
      lessonKey: l.lessonKey,
      lessonTitleAr: l.lessonTitleAr,
      markedAtIso: nowIso,
      errorPctAtReview: l.errorPctAtReview,
    };
  }
  writeStore({
    ...store,
    reviewedByGrade: { ...store.reviewedByGrade, [gradeId]: prevMap },
  });
}

export function unmarkReviewedLessonForGradeSSOT(gradeId: string, lessonKey: string): void {
  const store = readStore();
  const prevMap = { ...(store.reviewedByGrade[gradeId] ?? {}) };
  if (!(lessonKey in prevMap)) return;
  delete prevMap[lessonKey];
  writeStore({
    ...store,
    reviewedByGrade: { ...store.reviewedByGrade, [gradeId]: prevMap },
  });
}

export function clearAllReviewedLessonsForGradeSSOT(gradeId: string): void {
  const store = readStore();
  if (!store.reviewedByGrade[gradeId] || Object.keys(store.reviewedByGrade[gradeId]).length === 0) return;
  writeStore({
    ...store,
    reviewedByGrade: { ...store.reviewedByGrade, [gradeId]: {} },
  });
}

export async function refreshRemedialReviewStateFromSupabaseSSOT(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.${CLOUD_RECORD_ID}&select=identity_json`,
      { method: "GET", headers: sbHeaders() }
    );
    if (!res.ok) return;
    const rows = (await res.json()) as Array<{ identity_json?: Partial<RemedialReviewStoreState> }>;
    const cloud = rows[0]?.identity_json;
    if (!cloud) return;
    const local = readStore();
    const cloudTime = typeof cloud.updatedAtMs === "number" ? cloud.updatedAtMs : 0;
    if (local.updatedAtMs > 0 && local.updatedAtMs >= cloudTime) return;
    const merged: RemedialReviewStoreState = {
      updatedAtMs: cloudTime,
      prefsByGrade: cloud.prefsByGrade ?? local.prefsByGrade,
      reviewedByGrade: cloud.reviewedByGrade ?? local.reviewedByGrade,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent(REMEDIAL_REVIEW_STATE_UPDATED_EVENT));
  } catch {
    // ignore network errors
  }
}
