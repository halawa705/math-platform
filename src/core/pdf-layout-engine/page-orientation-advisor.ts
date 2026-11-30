/**
 * @file page-orientation-advisor.ts
 * @description مستشار ذكي لاتجاه صفحة A4:
 * يبقي جميع المستندات والمراجعات والمذكرات بالوضع الطولي (Portrait) افتراضياً دائماً؛
 * ولا يوصي بتدوير سوى الورقة الخاصة بالجدول النصي الضخم المتعذّر عرضه طولياً فقط (≥ 7 أعمدة وعرض > 748px).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import type { PageOrientationMode } from "../ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import {
  estimateQuestionMinTableWidthPx,
  WIDE_TABLE_LANDSCAPE_MIN_COLS,
} from "./ultra-wide-table-page-detector";

export const MODULE_ID_PAGE_ORIENTATION_ADVISOR =
  "page_orientation_advisor" as const;

export { WIDE_TABLE_LANDSCAPE_MIN_COLS };

export interface PageOrientationAdvice {
  readonly recommendedOrientation: PageOrientationMode;
  readonly maxTableColumns: number;
  readonly hasWideTable: boolean;
  readonly adviceMessageAr: string;
}

export function advisePageOrientationForQuestions(
  questions: readonly PrintableMathQuestionItem[] | undefined
): PageOrientationAdvice {
  let maxTableColumns = 0;
  let hasWideTable = false;

  for (const q of questions ?? []) {
    const assessment = estimateQuestionMinTableWidthPx(q);
    if (assessment.maxCols > maxTableColumns) {
      maxTableColumns = assessment.maxCols;
    }
    if (assessment.requiresLandscapePage) {
      hasWideTable = true;
    }
  }

  if (hasWideTable) {
    return {
      recommendedOrientation: "portrait",
      maxTableColumns,
      hasWideTable: true,
      adviceMessageAr: `💡 تنسيق ذكي تلقائي: تم تدوير ورقة الجدول العريض فقط بالعرض (${maxTableColumns} أعمدة نصية)، مع بقاء باقي صفحات المستند بالوضع الطولي الافتراضي.`,
    };
  }

  return {
    recommendedOrientation: "portrait",
    maxTableColumns,
    hasWideTable: false,
    adviceMessageAr:
      "💡 الوضع الطولي الافتراضي: جميع الصفحات والجداول منسّقة للعرض الطولي بوضوح تام.",
  };
}
