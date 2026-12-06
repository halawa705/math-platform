/**
 * @file ultra-wide-table-page-detector.ts
 * @description كاشف ذكي للجداول الضخمة المتعذّر عرضها طولياً فقط:
 * يميّز بين الجداول الرقمية/التكرارية القصيرة ذات 7–9 أعمدة (التي تبقى طولية بالكامل)
 * وبين جداول القوانين والمقارنات النصية العريضة التي يتجاوز عرضها المقروء حد الصفحة الطولية (748px)،
 * ليُدوّر صفحتها وحدها بالعرض (Landscape) مع بقاء باقي أوراق المذكرة والمراجعة طولية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطراً).
 */

import type { WorksheetLawsTableIR } from "../ir/worksheet-laws-table-ir";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { estimateVisualChoiceLength } from "./compact-mcq-inline-prompt-renderer";

export const MODULE_ID_ULTRA_WIDE_TABLE_PAGE_DETECTOR =
  "ultra_wide_table_page_detector" as const;

export const PORTRAIT_MAX_READABLE_TABLE_WIDTH_PX = 760 as const;
export const WIDE_TABLE_LANDSCAPE_MIN_COLS = 7 as const;

export interface TableWidthAssessment {
  readonly maxCols: number;
  readonly estimatedMinWidthPx: number;
  readonly requiresLandscapePage: boolean;
}

function estimateColumnMinWidthPx(cells: readonly string[]): { readonly widthPx: number; readonly maxVisualLen: number } {
  let maxVisualLen = 0;
  for (const raw of cells) {
    const len = estimateVisualChoiceLength(raw);
    if (len > maxVisualLen) maxVisualLen = len;
  }
  if (maxVisualLen <= 6) return { widthPx: 50, maxVisualLen };
  if (maxVisualLen <= 10) return { widthPx: 64, maxVisualLen };
  if (maxVisualLen <= 16) return { widthPx: 82, maxVisualLen };
  return { widthPx: Math.min(148, Math.round(76 + maxVisualLen * 2.1)), maxVisualLen };
}

function assessMatrixTable(
  headerCells: readonly string[],
  rowsCells: readonly (readonly string[])[]
): { readonly cols: number; readonly widthPx: number; readonly hasWideProseCol: boolean } {
  const cols = Math.max(
    headerCells.length,
    rowsCells.reduce((m, r) => Math.max(m, r.length), 0)
  );
  if (cols === 0) return { cols: 0, widthPx: 0, hasWideProseCol: false };

  let totalWidth = 12; // حدود الجدول وهوامش الخلايا
  let hasWideProseCol = false;
  for (let c = 0; c < cols; c++) {
    const colSamples: string[] = [];
    if (headerCells[c] !== undefined) colSamples.push(headerCells[c]);
    for (const row of rowsCells) {
      if (row[c] !== undefined) colSamples.push(row[c]);
    }
    const est = estimateColumnMinWidthPx(colSamples);
    totalWidth += est.widthPx;
    if (est.maxVisualLen > 16) hasWideProseCol = true;
  }
  return { cols, widthPx: totalWidth, hasWideProseCol };
}

function assessLawsTable(
  table: WorksheetLawsTableIR
): { readonly cols: number; readonly widthPx: number; readonly hasWideProseCol: boolean } {
  const firstValCount = table.rows[0]?.valueCells.length ?? 0;
  const hasIdeaCol =
    table.headerCells.length >= 2 + firstValCount &&
    table.rows.some((r) => r.ideaNumber !== null);

  const matrixRows = table.rows.map((r) => {
    const labelWithFormula = r.formulaText ? `${r.labelAr} ${r.formulaText}` : r.labelAr;
    return hasIdeaCol
      ? [r.ideaNumber !== null ? `الفكرة ${r.ideaNumber}` : "", labelWithFormula, ...r.valueCells]
      : [labelWithFormula, ...r.valueCells];
  });
  return assessMatrixTable(table.headerCells, matrixRows);
}

function extractMarkdownPipeTables(text: string | undefined): readonly (readonly (readonly string[])[])[] {
  if (!text || !text.includes("|")) return [];
  const tables: Array<Array<string[]>> = [];
  let current: Array<string[]> = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed.startsWith("|")) {
      if (current.length > 0) {
        tables.push(current);
        current = [];
      }
      continue;
    }
    if (/^\|[\s\-:|]+\|$/.test(trimmed)) continue;
    const cells = trimmed
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((c) => c.trim());
    current.push(cells);
  }
  if (current.length > 0) tables.push(current);
  return tables;
}

export function estimateQuestionMinTableWidthPx(
  q: PrintableMathQuestionItem,
  options?: { readonly includeWorksheetLawsTables?: boolean; readonly capsuleOnly?: boolean }
): TableWidthAssessment {
  const includeLawsTables = options?.includeWorksheetLawsTables ?? true;
  const capsuleOnly = options?.capsuleOnly ?? false;
  let maxCols = 0;
  let maxWidthPx = 0;
  let hasWideProseCol = false;

  if (includeLawsTables && q.worksheetLawsTables) {
    for (const tbl of q.worksheetLawsTables) {
      const { cols, widthPx, hasWideProseCol: wideProse } = assessLawsTable(tbl);
      const declaredCols = Math.max(cols, tbl.declaredCols ?? 0);
      if (declaredCols > maxCols) maxCols = declaredCols;
      if (widthPx > maxWidthPx) maxWidthPx = widthPx;
      if (wideProse) hasWideProseCol = true;
    }
  }

  const textFields = capsuleOnly
    ? [q.framedRuleAr]
    : [q.promptAr, q.framedRuleAr, ...(q.solutionStepsAr ?? [])];
  for (const textField of textFields) {
    for (const tblRows of extractMarkdownPipeTables(textField)) {
      if (tblRows.length === 0) continue;
      const { cols, widthPx, hasWideProseCol: wideProse } = assessMatrixTable(tblRows[0], tblRows.slice(1));
      if (cols > maxCols) maxCols = cols;
      if (widthPx > maxWidthPx) maxWidthPx = widthPx;
      if (wideProse) hasWideProseCol = true;
    }
  }

  const requiresLandscapePage =
    (maxCols >= 10 || (maxCols >= WIDE_TABLE_LANDSCAPE_MIN_COLS && hasWideProseCol)) &&
    maxWidthPx > PORTRAIT_MAX_READABLE_TABLE_WIDTH_PX;

  return {
    maxCols,
    estimatedMinWidthPx: maxWidthPx,
    requiresLandscapePage,
  };
}
