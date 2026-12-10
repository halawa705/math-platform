/**
 * @file submissions-storage-cleanup-helper.ts
 * @description مساعد تنظيف صور برهان الطلاب الثقيلة ومسودات الاختبارات القديمة من التخزين السحابي مع حفظ 100% من الدرجات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 85 سطراً).
 */

export const MODULE_ID_SUBMISSIONS_STORAGE_CLEANUP_HELPER =
  "submissions_storage_cleanup_helper" as const;

const SEVEN_DAYS_MS = 7 * 86_400_000;

export function stripProofPhotosFromAnswersJson(answersJson: unknown): {
  readonly changed: boolean;
  readonly cleanedAnswers: Record<string, unknown>;
  readonly wipedPhotosCount: number;
  readonly freedBytes: number;
} {
  if (!answersJson || typeof answersJson !== "object" || Array.isArray(answersJson)) {
    return { changed: false, cleanedAnswers: {}, wipedPhotosCount: 0, freedBytes: 0 };
  }

  const rawMap = answersJson as Record<string, unknown>;
  const cleanedAnswers: Record<string, unknown> = {};
  let changed = false;
  let wipedPhotosCount = 0;
  let freedBytes = 0;

  for (const [qId, entry] of Object.entries(rawMap)) {
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const obj = entry as Record<string, unknown>;
      const proofUrl = typeof obj.proofImageDataUrl === "string" ? obj.proofImageDataUrl : "";
      if (proofUrl.length > 0) {
        changed = true;
        wipedPhotosCount += 1;
        freedBytes += proofUrl.length;
        const nextObj: Record<string, unknown> = { ...obj, proofImageDeletedAfterGrading: true };
        delete nextObj.proofImageDataUrl;
        cleanedAnswers[qId] = nextObj;
        continue;
      }
    }
    cleanedAnswers[qId] = entry;
  }

  return { changed, cleanedAnswers, wipedPhotosCount, freedBytes };
}

export function isStaleExamAttemptStateRow(
  row: { readonly id?: string; readonly updated_at?: string | null },
  nowMs = Date.now(),
  includeAllTerm1 = true
): boolean {
  const id = String(row.id || "");
  if (!id.startsWith("exam_attempt_")) return false;

  const isTerm2 = /_t2_/i.test(id);
  if (includeAllTerm1 && !isTerm2) return true;

  if (!row.updated_at) return true;
  const updatedMs = Date.parse(row.updated_at);
  if (Number.isNaN(updatedMs)) return true;
  return nowMs - updatedMs > SEVEN_DAYS_MS;
}
