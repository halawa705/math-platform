/**
 * @file worksheet-laws-table-flow-slicer.ts
 * @description يقسّم كبسولة ورقة العمل التي تحوي عدة جداول قوانين (مثل LAWS_TABLE: 1 وLAWS_TABLE: 2)
 * أو جدولاً طويلاً جداً إلى شرائح تدفق مستقلة قابلة للقياس والانتقال التلقائي عبر صفحات A4 دون قص.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 65 سطراً).
 */

import type { WorksheetLawsTableIR } from "../ir/worksheet-laws-table-ir";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";

export const MODULE_ID_WORKSHEET_LAWS_TABLE_FLOW_SLICER =
  "worksheet_laws_table_flow_slicer" as const;

function sliceSingleLawsTable(
  table: WorksheetLawsTableIR,
  maxRows: number
): readonly WorksheetLawsTableIR[] {
  if (table.rows.length <= maxRows) return [table];
  const chunks: WorksheetLawsTableIR[] = [];
  for (let start = 0; start < table.rows.length; start += maxRows) {
    const isCont = start > 0;
    chunks.push({
      ...table,
      titleAr:
        isCont && table.titleAr
          ? `${table.titleAr} (تابع)`
          : table.titleAr,
      rows: table.rows.slice(start, start + maxRows),
    });
  }
  return chunks;
}

export interface ExpandCapsuleLawsOptions {
  readonly separateProseFromTables?: boolean;
}

export function expandCapsuleIntoFlowReadyAnchors(
  anchor: PrintableMathQuestionItem,
  isLandscape = false,
  options?: ExpandCapsuleLawsOptions
): readonly PrintableMathQuestionItem[] {
  const tables = anchor.worksheetLawsTables;
  if (!tables || tables.length === 0) return [anchor];

  const maxRows = isLandscape ? 8 : 13;
  const allSlices = tables.flatMap((t) => sliceSingleLawsTable(t, maxRows));
  const hasProse = Boolean(
    anchor.ideaBannerTitleAr?.trim() ||
    anchor.conceptExplanationAr?.trim() ||
    anchor.framedRuleAr?.trim()
  );
  if (options?.separateProseFromTables && hasProse) {
    const proseAnchor: PrintableMathQuestionItem = {
      ...anchor,
      id: `${anchor.id}-prose-only`,
      worksheetLawsTables: undefined,
    };
    const tableAnchors: PrintableMathQuestionItem[] = allSlices.map((slice, idx) => ({
      ...anchor,
      id: `${anchor.id}-laws-slice-${idx}`,
      ideaBannerTitleAr: undefined,
      conceptExplanationAr: undefined,
      framedRuleAr: undefined,
      worksheetLawsTables: [slice],
    }));
    return [proseAnchor, ...tableAnchors];
  }
  if (allSlices.length <= 1) return [anchor];

  return allSlices.map((slice, idx) =>
    idx === 0
      ? { ...anchor, id: `${anchor.id}-laws-slice-0`, worksheetLawsTables: [slice] }
      : {
          ...anchor,
          id: `${anchor.id}-laws-slice-${idx}`,
          ideaBannerTitleAr: undefined,
          conceptExplanationAr: undefined,
          framedRuleAr: undefined,
          worksheetLawsTables: [slice],
        }
  );
}
