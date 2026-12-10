/**
 * @file studio-scope-draft-sync-helper.ts
 * @description أداة ذرية لاشتقاق عنوان الورقة المتوقع من نطاق المنهج المختار ومقارنته بعنوان المسودة المحفوظة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import { buildStandardDocumentTitleSSOT } from "@math-pdf-core/ssot/curriculum-document-title-builder";

export const MODULE_ID_STUDIO_SCOPE_DRAFT_SYNC_HELPER =
  "studio_scope_draft_sync_helper" as const;

export interface ExpectedStudioTabTitleParams {
  readonly activeTabId: string;
  readonly gradeId: string;
  readonly unitTitle: string;
  readonly lessonTitle: string;
  readonly lessonOrder: number;
  readonly targetedScopeText: string;
  readonly reviewScope?: "final_exam_night_capsule" | "monthly_revision";
}

export function buildExpectedStudioTabDocumentTitle(
  params: ExpectedStudioTabTitleParams
): string {
  const {
    activeTabId,
    gradeId,
    unitTitle,
    lessonTitle,
    lessonOrder,
    targetedScopeText,
    reviewScope,
  } = params;
  if (activeTabId === "geometry_lab") return "";

  if (activeTabId === "review") {
    const isExamNight = reviewScope === "final_exam_night_capsule";
    const fallbackLesson = isExamNight ? "مراجعة ليلة الامتحان" : "مراجعة اختبار الشهر";
    const prefix = isExamNight ? "مراجعة ليلة الامتحان" : "مراجعة شهر";
    const std = buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: targetedScopeText ? "" : unitTitle,
      lessonTitleInput: targetedScopeText || fallbackLesson,
      omitLessonOrder: true,
    });
    return std.includes("مراجعة") ? std : `${prefix} • ${std}`;
  }

  if (activeTabId === "exam") {
    const std = buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: targetedScopeText ? "" : unitTitle,
      lessonTitleInput: targetedScopeText || lessonTitle,
      omitLessonOrder: true,
    });
    return std.includes("اختبار") ? std : `اختبار — ${std}`;
  }

  if (activeTabId === "forms") {
    const std = buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: targetedScopeText ? "" : unitTitle,
      lessonTitleInput: targetedScopeText || lessonTitle,
      omitLessonOrder: true,
    });
    return std.includes("نماذج") ? std : `نماذج اختبار — ${std}`;
  }

  if (activeTabId === "booklet") {
    return buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: unitTitle,
      lessonTitleInput: targetedScopeText || lessonTitle,
      lessonOrderIndex: lessonOrder,
    });
  }

  if (activeTabId === "worksheet") {
    return buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: targetedScopeText ? "" : unitTitle,
      lessonTitleInput: targetedScopeText || lessonTitle,
    });
  }

  return "";
}

function normalizeTitleForCompare(title: string): string {
  return (title || "")
    .replace(/[•—–\-:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isDraftTitleMismatchedWithScope(
  currentSheetTitle: string,
  expectedScopeTitle: string
): boolean {
  const currNorm = normalizeTitleForCompare(currentSheetTitle);
  const expNorm = normalizeTitleForCompare(expectedScopeTitle);
  if (!currNorm || !expNorm) return false;
  return currNorm !== expNorm;
}
