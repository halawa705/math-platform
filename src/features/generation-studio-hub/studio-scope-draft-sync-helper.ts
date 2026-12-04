/**
 * @file studio-scope-draft-sync-helper.ts
 * @description أداة ذرية لاشتقاق عنوان الورقة المتوقع من نطاق المنهج المختار ومقارنته بعنوان المسودة المحفوظة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import { buildStandardDocumentTitleSSOT } from "@/core/ssot/curriculum-document-title-builder";

export const MODULE_ID_STUDIO_SCOPE_DRAFT_SYNC_HELPER =
  "studio_scope_draft_sync_helper" as const;

export interface ExpectedStudioTabTitleParams {
  readonly activeTabId: string;
  readonly gradeId: string;
  readonly unitTitle: string;
  readonly lessonTitle: string;
  readonly lessonOrder: number;
  readonly targetedScopeText: string;
}

export function buildExpectedStudioTabDocumentTitle(
  params: ExpectedStudioTabTitleParams
): string {
  const { activeTabId, gradeId, unitTitle, lessonTitle, lessonOrder, targetedScopeText } = params;
  if (activeTabId === "geometry_lab" || activeTabId === "figure_review") return "";

  if (activeTabId === "review") {
    const std = buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: targetedScopeText ? "" : unitTitle,
      lessonTitleInput: targetedScopeText || "مراجعة اختبار الشهر",
      omitLessonOrder: true,
    });
    return std.includes("مراجعة") ? std : `مراجعة شهر • ${std}`;
  }

  if (activeTabId === "exam") {
    const std = buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: unitTitle,
      lessonTitleInput: targetedScopeText || lessonTitle,
    });
    return std.includes("اختبار") ? std : `اختبار — ${std}`;
  }

  if (activeTabId === "forms") {
    const std = buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: unitTitle,
      lessonTitleInput: targetedScopeText || lessonTitle,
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
