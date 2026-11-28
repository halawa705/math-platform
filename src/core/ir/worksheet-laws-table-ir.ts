/**
 * @file worksheet-laws-table-ir.ts
 * @description نموذج البيانات الوسيط الموحد (IR) لجدول القوانين المجمع في أوراق العمل،
 * يشمل حصر الأفكار، صفوف القوانين (البيان + الصيغة الرياضية + قيم الحالات)، والأبعاد المعلنة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 60 سطراً).
 */

export const MODULE_ID_WORKSHEET_LAWS_TABLE_IR =
  "worksheet_laws_table_ir" as const;

export interface WorksheetLawsTableRowIR {
  readonly ideaNumber: number | null;
  readonly labelAr: string;
  readonly formulaText?: string;
  readonly valueCells: readonly string[];
}

export interface WorksheetLawsTableIR {
  readonly titleAr?: string;
  readonly headerCells: readonly string[];
  readonly rows: readonly WorksheetLawsTableRowIR[];
  readonly declaredRows?: number;
  readonly declaredCols?: number;
  readonly ideaTitlesByNumber: Readonly<Record<number, string>>;
  readonly diagnosticsAr: readonly string[];
}
