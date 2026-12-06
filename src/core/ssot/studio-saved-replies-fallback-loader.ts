/**
 * @file studio-saved-replies-fallback-loader.ts
 * @description محمل ذري لنسخ المراجعة والمذكرة المحفوظة محلياً عند ترقية إصدار محرك الرسوميات في المسودات،
 * لإعادة توليد الأشكال النظيفة بالمحرك الأحدث بدون التأثير على الرسوم المقفولة يدوياً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import { loadStudioBookletSettingsSSOT, loadStudioReviewSettingsSSOT } from "./studio-state-persistence-ssot";
import { mergeFinalReviewThreeStagesToPrintableItems } from "@math-pdf-core/ingestion/notebooklm-final-review-parser";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "@math-pdf-core/ingestion/notebooklm-booklet-stages-merger";

export const MODULE_ID_STUDIO_SAVED_REPLIES_FALLBACK_LOADER =
  "studio_saved_replies_fallback_loader" as const;

export function buildSavedRepliesFallbackMaps(params: {
  readonly tabId: string;
  readonly branchId: MathBranchId;
  readonly gradeId?: string;
  readonly cleanTitle: string;
}): {
  readonly fallbackItemMap: Map<number, PrintableMathQuestionItem>;
  readonly fallbackById: Map<string, PrintableMathQuestionItem>;
  readonly rawTagMap: Map<number, string>;
} {
  const fallbackItemMap = new Map<number, PrintableMathQuestionItem>();
  const fallbackById = new Map<string, PrintableMathQuestionItem>();
  const rawTagMap = new Map<number, string>();

  if (params.tabId === "review") {
    const reviewSaved = loadStudioReviewSettingsSSOT().savedReplies;
    if (reviewSaved?.[1] || reviewSaved?.[2]) {
      const merged = mergeFinalReviewThreeStagesToPrintableItems({
        stage1Raw: reviewSaved[1] || "",
        stage2Raw: reviewSaved[2] || "",
        stage3Raw: reviewSaved[3] || "",
        branchId: params.branchId,
        branchNameAr: "الهندسة والقياس",
        titleArabic: params.cleanTitle,
        gradeId: params.gradeId,
      });
      merged.forEach((it) => {
        fallbackById.set(it.id, it);
        fallbackItemMap.set(it.questionNumber, it);
        if (it.rawDrawingTagArabic) rawTagMap.set(it.questionNumber, it.rawDrawingTagArabic);
      });
    }
  } else if (params.tabId === "booklet") {
    const bookletSaved = loadStudioBookletSettingsSSOT().savedReplies;
    if (bookletSaved?.[1] || bookletSaved?.[2]) {
      const merged = mergeBookletThreeStagesRepliesToPrintableItems({
        stage1Raw: bookletSaved[1] || "",
        stage2Raw: bookletSaved[2] || "",
        stage3Raw: bookletSaved[3] || "",
        branchId: params.branchId,
        branchNameAr: "الهندسة والقياس",
        unitId: "booklet-reheal",
        lessonId: "booklet-reheal",
        lessonTitleArabic: params.cleanTitle,
        gradeId: params.gradeId,
      });
      merged.forEach((it) => {
        fallbackById.set(it.id, it);
        if (it.rawDrawingTagArabic) rawTagMap.set(it.questionNumber, it.rawDrawingTagArabic);
      });
    }
  }

  return { fallbackItemMap, fallbackById, rawTagMap };
}
