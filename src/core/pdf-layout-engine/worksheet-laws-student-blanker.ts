/**
 * @file worksheet-laws-student-blanker.ts
 * @description أداة ذرية لتحويل جدول القوانين في ورقة العمل إلى نسخة تدريب تفاعلية للطالب
 * عبر تفريغ بعض خلايا القيم بـ `............` في وضع الطالب فقط مع بقاء الحلول كاملة في نسخة الإجابة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 50 سطراً).
 */

import type { WorksheetLawsTableIR } from "../ir/worksheet-laws-table-ir";

export const MODULE_ID_WORKSHEET_LAWS_STUDENT_BLANKER =
  "worksheet_laws_student_blanker" as const;

export function maskLawsTableValueCellsForPractice(
  table: WorksheetLawsTableIR,
  enabled: boolean
): WorksheetLawsTableIR {
  if (!enabled || table.rows.length === 0) return table;

  const maskedRows = table.rows.map((row, rIdx) => {
    const colCount = row.valueCells.length;
    if (colCount === 0) return row;

    const valueCells = row.valueCells.map((cell, cIdx) => {
      if (!cell.trim()) return cell;
      const shouldMask =
        colCount === 1 ? rIdx % 2 === 1 : (rIdx + cIdx) % 2 === 1;
      return shouldMask ? "............" : cell;
    });

    return { ...row, valueCells };
  });

  return { ...table, rows: maskedRows };
}
