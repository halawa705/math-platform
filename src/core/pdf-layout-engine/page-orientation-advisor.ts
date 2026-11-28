/**
 * @file page-orientation-advisor.ts
 * @description مستشار ذكي لاتجاه صفحة A4: يفحص أعمدة الجداول في المستند؛
 * يبقي الورقة طولية افتراضياً للمستندات العادية، ويوصي بالوضع العرضي تلقائياً عند وجود جدول عريض (≥ 7 أعمدة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 75 سطراً).
 */

import type { PageOrientationMode } from "../ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";

export const MODULE_ID_PAGE_ORIENTATION_ADVISOR =
  "page_orientation_advisor" as const;

export const WIDE_TABLE_LANDSCAPE_MIN_COLS = 7 as const;

export interface PageOrientationAdvice {
  readonly recommendedOrientation: PageOrientationMode;
  readonly maxTableColumns: number;
  readonly hasWideTable: boolean;
  readonly adviceMessageAr: string;
}

function maxPipeTableColsInText(text: string | undefined): number {
  if (!text || !text.includes("|")) return 0;
  let maxCols = 0;
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t.startsWith("|")) continue;
    const cols = t.replace(/^\|/, "").replace(/\|$/, "").split("|").length;
    if (cols > maxCols) maxCols = cols;
  }
  return maxCols;
}

export function advisePageOrientationForQuestions(
  questions: readonly PrintableMathQuestionItem[] | undefined
): PageOrientationAdvice {
  let maxTableColumns = 0;
  for (const q of questions ?? []) {
    if (q.worksheetLawsTables) {
      for (const tbl of q.worksheetLawsTables) {
        const rowCols = tbl.rows.reduce((m, r) => Math.max(m, r.valueCells.length + 1), 0);
        maxTableColumns = Math.max(
          maxTableColumns,
          tbl.headerCells.length,
          tbl.declaredCols ?? 0,
          rowCols
        );
      }
    }
    maxTableColumns = Math.max(
      maxTableColumns,
      maxPipeTableColsInText(q.promptAr),
      maxPipeTableColsInText(q.framedRuleAr)
    );
  }

  const hasWideTable = maxTableColumns >= WIDE_TABLE_LANDSCAPE_MIN_COLS;
  if (hasWideTable) {
    return {
      recommendedOrientation: "landscape",
      maxTableColumns,
      hasWideTable: true,
      adviceMessageAr: `💡 توصية ذكية: يحتوي المستند على جدول عريض (${maxTableColumns} أعمدة)؛ تم ضبط الورقة بالعرض تلقائياً لاستيعاب جميع الأعمدة بخط واضح ومقروء.`,
    };
  }

  return {
    recommendedOrientation: "portrait",
    maxTableColumns,
    hasWideTable: false,
    adviceMessageAr:
      "💡 التوصية الافتراضية: الوضع الطولي هو الأنسب لهذا المستند (جميع الجداول ضمن الحد المريح ≤ ٦ أعمدة).",
  };
}
