"use client";

/**
 * @file worksheet-laws-comparison-table.tsx
 * @description مصير جدول القوانين والمقارنات الموحد في ورقة العمل:
 * يدمج عمود الفكرة رأسياً، يلوّن اسم البيان بلون داكن والصيغة الرياضية بلون السمة المميز،
 * يستخدم خلفيات شبه شفافة للحفاظ على ظهور العلامة المائية، ويدعم وضع التصوير الأبيض والأسود.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 195 سطراً).
 */

import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import type { WorksheetLawsTableIR } from "../ir/worksheet-laws-table-ir";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";

export const MODULE_ID_WORKSHEET_LAWS_COMPARISON_TABLE =
  "worksheet_laws_comparison_table" as const;

export interface WorksheetLawsComparisonTableProps {
  readonly table: WorksheetLawsTableIR;
  readonly palette: PrintThemePaletteTokens;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
}

function computeColumnWidths(totalCols: number, hasIdeaColumn: boolean): string[] {
  if (totalCols <= 0) return [];
  if (hasIdeaColumn) {
    const ideaPct = totalCols >= 8 ? 10 : 14;
    const labelPct = totalCols >= 8 ? 20 : 26;
    const valCount = Math.max(1, totalCols - 2);
    const eachVal = ((100 - ideaPct - labelPct) / valCount).toFixed(2);
    return [
      `${ideaPct}%`,
      `${labelPct}%`,
      ...Array.from({ length: valCount }, () => `${eachVal}%`),
    ];
  }
  const labelPct = totalCols === 2 ? 28 : totalCols >= 9 ? 18 : totalCols >= 8 ? 20 : 28;
  const valCount = Math.max(1, totalCols - 1);
  const eachVal = ((100 - labelPct) / valCount).toFixed(2);
  return [`${labelPct}%`, ...Array.from({ length: valCount }, () => `${eachVal}%`)];
}

function computeIdeaRowSpans(
  rows: WorksheetLawsTableIR["rows"],
  hasIdeaColumn: boolean
): Array<number | 0> {
  if (!hasIdeaColumn) return rows.map(() => 0);
  const spans: Array<number | 0> = new Array(rows.length).fill(0);
  let i = 0;
  while (i < rows.length) {
    const currentIdea = rows[i].ideaNumber;
    if (currentIdea === null) {
      spans[i] = 1;
      i++;
      continue;
    }
    let count = 1;
    while (i + count < rows.length && rows[i + count].ideaNumber === currentIdea) {
      count++;
    }
    spans[i] = count;
    i += count;
  }
  return spans;
}

export function WorksheetLawsComparisonTable({
  table,
  palette,
  numeralMode,
  notationLanguage,
}: WorksheetLawsComparisonTableProps) {
  if (table.headerCells.length === 0 || table.rows.length === 0) return null;

  const isPhotocopy = palette.primaryHex === "#000000";
  const firstValueCount = table.rows[0]?.valueCells.length ?? 0;
  const hasIdeaColumn =
    table.headerCells.length >= 2 + firstValueCount &&
    table.rows.some((r) => r.ideaNumber !== null);

  const colWidths = computeColumnWidths(table.headerCells.length, hasIdeaColumn);
  const ideaRowSpans = computeIdeaRowSpans(table.rows, hasIdeaColumn);
  const formulaColorHex = isPhotocopy
    ? "#0F172A"
    : palette.accentHex !== palette.primaryHex
      ? palette.accentHex
      : palette.secondaryHex;

  const borderStyle = `1px solid ${isPhotocopy ? "#1E293B" : palette.borderHex}`;
  const isDense = table.headerCells.length >= 7;

  return (
    <div
      dir="rtl"
      style={{ borderColor: isPhotocopy ? "#0F172A" : palette.borderHex }}
      className="w-full min-w-0 rounded-lg border-2 overflow-hidden bg-transparent my-1"
    >
      {table.titleAr && (
        <div
          style={{
            background: isPhotocopy ? "#FFFFFF" : palette.headerGradientCss,
            color: isPhotocopy ? "#0F172A" : "#FFFFFF",
            borderBottom: borderStyle,
          }}
          className="px-2.5 py-1 text-[0.82em] font-black text-center"
        >
          <SafeKaTeXBiDiMathRenderer
            text={table.titleAr}
            numeralMode={numeralMode}
            notationLanguage={notationLanguage}
          />
        </div>
      )}

      <table
        dir="rtl"
        style={{
          tableLayout: "fixed",
          width: "100%",
          borderCollapse: "collapse",
        }}
        className={`${isDense ? "text-[0.72em]" : "text-[0.80em]"} text-slate-900 bg-transparent`}
      >
        <colgroup>
          {colWidths.map((w, cIdx) => (
            <col key={cIdx} style={{ width: w }} />
          ))}
        </colgroup>

        <thead>
          <tr
            style={{
              backgroundColor: isPhotocopy ? "#FFFFFF" : palette.primaryHex,
              color: isPhotocopy ? "#0F172A" : "#FFFFFF",
              breakInside: "avoid",
            }}
          >
            {table.headerCells.map((hCell, hIdx) => (
              <th
                key={hIdx}
                style={{ border: borderStyle }}
                className="px-1.5 py-1.5 text-center font-black leading-tight break-words align-middle"
              >
                <SafeKaTeXBiDiMathRenderer
                  text={hCell || "—"}
                  numeralMode={numeralMode}
                  notationLanguage={notationLanguage}
                />
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {table.rows.map((row, rIdx) => {
            const rowBg =
              rIdx % 2 === 0
                ? "transparent"
                : isPhotocopy
                  ? "rgba(15, 23, 42, 0.03)"
                  : `${palette.softSurfaceHex}B3`;
            const span = ideaRowSpans[rIdx];
            const ideaTitle =
              row.ideaNumber !== null ? table.ideaTitlesByNumber[row.ideaNumber] : undefined;

            return (
              <tr
                key={rIdx}
                style={{ backgroundColor: rowBg, breakInside: "avoid" }}
              >
                {hasIdeaColumn && span > 0 && (
                  <td
                    rowSpan={span}
                    style={{
                      border: borderStyle,
                      backgroundColor: isPhotocopy ? "transparent" : `${palette.badgeBgHex}99`,
                    }}
                    className="px-1.5 py-1.5 text-center align-middle break-words"
                  >
                    {row.ideaNumber !== null ? (
                      <div className="flex flex-col items-center gap-0.5 leading-tight">
                        <span
                          style={{ color: isPhotocopy ? "#0F172A" : palette.primaryHex }}
                          className="font-black"
                        >
                          {`الفكرة (${formatNumeralsByModeSSOT(row.ideaNumber, numeralMode)})`}
                        </span>
                        {ideaTitle && (
                          <span className="text-[0.86em] font-bold text-slate-800">
                            <SafeKaTeXBiDiMathRenderer
                              text={ideaTitle}
                              numeralMode={numeralMode}
                              notationLanguage={notationLanguage}
                            />
                          </span>
                        )}
                      </div>
                    ) : (
                      <span>—</span>
                    )}
                  </td>
                )}

                <td
                  style={{ border: borderStyle }}
                  className="px-1.5 py-1.5 text-right align-middle break-words leading-snug"
                >
                  <div className="font-black text-slate-950">
                    <SafeKaTeXBiDiMathRenderer
                      text={row.labelAr || "—"}
                      numeralMode={numeralMode}
                      notationLanguage={notationLanguage}
                    />
                  </div>
                  {row.formulaText && (
                    <div
                      style={{ color: formulaColorHex }}
                      className="mt-0.5 font-extrabold leading-tight"
                    >
                      <SafeKaTeXBiDiMathRenderer
                        text={row.formulaText}
                        numeralMode={numeralMode}
                        notationLanguage={notationLanguage}
                      />
                    </div>
                  )}
                </td>

                {row.valueCells.map((valCell, vIdx) => {
                  const lines = (valCell || "")
                    .split(/\r?\n/)
                    .map((ln) => ln.trim())
                    .filter(Boolean);
                  const hasExampleLine = lines.some((ln) =>
                    /^مثال(?:\s*(?:تطبيقي|عددي|مباشر))?\s*[:：]/.test(ln)
                  );
                  return (
                    <td
                      key={vIdx}
                      style={{ border: borderStyle }}
                      className={`px-2 py-2 ${
                        table.headerCells.length === 2 || hasExampleLine
                          ? "text-right leading-relaxed"
                          : "text-center leading-snug"
                      } font-bold text-slate-900 align-middle break-words`}
                    >
                      {lines.length === 0 ? (
                        "—"
                      ) : lines.length === 1 ? (
                        <SafeKaTeXBiDiMathRenderer
                          text={lines[0]}
                          numeralMode={numeralMode}
                          notationLanguage={notationLanguage}
                        />
                      ) : (
                        <div className="space-y-1">
                          {lines.map((line, lIdx) => {
                            const exampleMatch = line.match(
                              /^(مثال(?:\s*(?:تطبيقي|عددي|مباشر))?)\s*[:：]\s*([\s\S]*)$/
                            );
                            if (exampleMatch) {
                              return (
                                <div
                                  key={lIdx}
                                  className="mt-1 pt-1 border-t border-dashed border-slate-300/80 text-[0.94em] font-semibold text-slate-800"
                                >
                                  <span
                                    style={{
                                      backgroundColor: isPhotocopy ? "#FFFFFF" : "#ECFDF5",
                                      color: isPhotocopy ? "#0F172A" : "#047857",
                                      borderColor: isPhotocopy ? "#334155" : "#6EE7B7",
                                    }}
                                    className="inline-block px-1.5 py-0.2 rounded border text-[0.86em] font-black ml-1.5 align-middle"
                                  >
                                    {exampleMatch[1]}:
                                  </span>
                                  <SafeKaTeXBiDiMathRenderer
                                    text={exampleMatch[2]}
                                    numeralMode={numeralMode}
                                    notationLanguage={notationLanguage}
                                  />
                                </div>
                              );
                            }
                            return (
                              <div key={lIdx}>
                                <SafeKaTeXBiDiMathRenderer
                                  text={line}
                                  numeralMode={numeralMode}
                                  notationLanguage={notationLanguage}
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
