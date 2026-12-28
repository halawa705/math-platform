"use client";

/**
 * @file math-stem-and-leaf-markdown-table-view.tsx
 * @description عرض ذري متخصص لجداول مخطط الساق والأوراق القادمة بصيغة Markdown:
 * يضع الساق يساراً والأوراق يميناً باتجاه LTR مع ترتيب تصاعدي للأوراق (الأصغر بجوار الساق إلى الأكبر بعيداً عنها).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 أسطر).
 */

import React from "react";
import { normalizeStemLeavesAscending } from "@math-pdf-core/statistics-engine/stem-and-leaf-plot-svg-builder";
import { toWesternNumeralsSSOT } from "@math-pdf-core/ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_STEM_AND_LEAF_MARKDOWN_TABLE_VIEW =
  "math_stem_and_leaf_markdown_table_view" as const;

const STEM_HEADER_RE = /^(?:ال)?ساق$|^stem$/i;
const LEAVES_HEADER_RE = /^(?:ال)?[أاإ]وراق$|^leaves?$|^leaf$/i;
const PURE_STEM_LEAF_CELL_RE = /^[\s$\d٠-٩.,،;؛A-Za-z\u0621-\u064A]+$/;
const NUMERIC_STEM_CELL_RE = /^-?\d+(?:\.\d+)?$/;

export interface StemAndLeafTableColumns {
  readonly stemIdx: number;
  readonly leavesIdx: number;
}

export function detectStemAndLeafTableColumns(
  headerRow: readonly string[]
): StemAndLeafTableColumns | null {
  if (headerRow.length !== 2) return null;
  const clean = headerRow.map((c) => c.replace(/[*$`]/g, "").trim());
  if (
    (STEM_HEADER_RE.test(clean[0]) || /(?:ال)?ساق/.test(clean[0])) &&
    (LEAVES_HEADER_RE.test(clean[1]) || /(?:ال)?[أاإ]وراق/.test(clean[1]))
  ) {
    return { stemIdx: 0, leavesIdx: 1 };
  }
  if (
    (LEAVES_HEADER_RE.test(clean[0]) || /(?:ال)?[أاإ]وراق/.test(clean[0])) &&
    (STEM_HEADER_RE.test(clean[1]) || /(?:ال)?ساق/.test(clean[1]))
  ) {
    return { stemIdx: 1, leavesIdx: 0 };
  }
  return null;
}

export interface MathStemAndLeafMarkdownTableViewProps {
  readonly headerRow: readonly string[];
  readonly bodyRows: readonly (readonly string[])[];
  readonly stemCols: StemAndLeafTableColumns;
  readonly renderCell: (cellText: string) => React.ReactNode;
}

export function MathStemAndLeafMarkdownTableView({
  headerRow,
  bodyRows,
  stemCols,
  renderCell,
}: MathStemAndLeafMarkdownTableViewProps) {
  const orderedRows = bodyRows.map((row) => ({
    stem: row[stemCols.stemIdx] ?? "",
    rawLeaves: row[stemCols.leavesIdx] ?? "",
  }));
  const stemNums = orderedRows.map((r) =>
    toWesternNumeralsSSOT(r.stem.replace(/[*$`]/g, "").trim())
  );
  const finalRows =
    stemNums.length > 1 && stemNums.every((s) => NUMERIC_STEM_CELL_RE.test(s))
      ? [...orderedRows].sort(
          (a, b) =>
            Number(toWesternNumeralsSSOT(a.stem.replace(/[*$`]/g, "").trim())) -
            Number(toWesternNumeralsSSOT(b.stem.replace(/[*$`]/g, "").trim()))
        )
      : orderedRows;

  return (
    <div
      className="my-1 w-full max-w-[360px] mx-auto overflow-x-auto print:overflow-visible"
      dir="ltr"
      data-stem-leaf-table="true"
    >
      <table className="w-full border-collapse rounded-lg overflow-hidden border-2 border-slate-400 bg-white text-slate-900 text-[0.88em]">
        <thead>
          <tr className="bg-slate-100 border-b-2 border-slate-400">
            <th className="w-20 border border-slate-300 border-r-2 border-r-slate-500 text-center px-2.5 py-1.5 font-black text-slate-900">
              {renderCell(headerRow[stemCols.stemIdx])}
            </th>
            <th
              className="border border-slate-300 text-left px-3 py-1.5 font-black text-slate-900"
              dir="ltr"
            >
              {renderCell(headerRow[stemCols.leavesIdx])}
            </th>
          </tr>
        </thead>
        {finalRows.length > 0 && (
          <tbody>
            {finalRows.map((r, rIdx) => {
              const rawCell = r.rawLeaves.trim();
              const isStemLeafTokens =
                rawCell.length > 0 &&
                PURE_STEM_LEAF_CELL_RE.test(rawCell) &&
                !/[\u0621-\u064A]{2,}|[A-Za-z]{2,}/.test(rawCell);
              const formattedLeaves = isStemLeafTokens
                ? normalizeStemLeavesAscending([rawCell]).join("\u00A0\u00A0")
                : rawCell;
              return (
                <tr key={rIdx} className={rIdx % 2 === 0 ? "bg-white" : "bg-slate-50/80"}>
                  <td className="w-20 border border-slate-300 border-r-2 border-r-slate-500 text-center px-2.5 py-1.5 font-black bg-slate-50/70 text-slate-900">
                    {renderCell(r.stem || "......")}
                  </td>
                  <td
                    className="border border-slate-300 text-left px-3 py-1.5 font-bold text-slate-900 tracking-widest"
                    dir="ltr"
                  >
                    <span dir="ltr" style={{ unicodeBidi: "isolate" }}>
                      {renderCell(formattedLeaves || "......")}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        )}
      </table>
    </div>
  );
}
