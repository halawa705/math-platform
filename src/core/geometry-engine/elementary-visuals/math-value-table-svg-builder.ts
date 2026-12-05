/**
 * @file math-value-table-svg-builder.ts
 * @description راسم متجهي حتمي لجدول القيم (المدخلات والمخرجات / المتغير المستقل والتابع x, y)
 * كـ Vector SVG نقي معزول الاتجاه LTR للعرض والطباعة في المرحلة الابتدائية والإعدادية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 150 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_VALUE_TABLE_SVG_BUILDER =
  "math_value_table_svg_builder" as const;

export interface MathValueTableSpec {
  readonly xLabel: string;
  readonly yLabel: string;
  readonly xValues: readonly string[];
  readonly yValues: readonly string[];
}

type ParsedValueTable = MathValueTableSpec;

const TABLE_CELL_TOKEN_RE = /(?:[+-]?\d+(?:\.\d+)?|؟|\?|\.{2,3}|…)/g;

function extractValueTokens(segment: string): string[] {
  const matches = segment.match(TABLE_CELL_TOKEN_RE);
  return matches ? matches.slice(0, 8) : [];
}

function isUnknownPlaceholderCell(val: string): boolean {
  return /^(?:[؟?…]+|\.{2,3})$/.test(val.trim());
}

function formatTableCellText(
  val: string,
  numeralMode: NumeralDisplayMode
): string {
  const trimmed = val.trim();
  if (trimmed === "..." || trimmed === ".." || trimmed === "…") {
    return numeralMode === "eastern" ? "؟" : "?";
  }
  return formatNumeralsByModeSSOT(trimmed, numeralMode);
}

function parseValueTableSpec(description: string): ParsedValueTable | null {
  const norm = toWesternNumeralsSSOT(description || "")
    .replace(/\\+\(|\\+\)|[`$]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!/جدول\s*قيم/i.test(norm)) return null;

  const listMatches = Array.from(
    norm.matchAll(
      /قيم\s*(?:المدخل\s*|المخرج\s*)?([A-Za-z]|(?<![أ-ي])[سصع](?![أ-ي]))\s*(?:المقابلة(?:\s*لها)?\s*)?(?:هي\s*[:=]?|[:=])\s*([0-9.\-+\s,،؛;؟?…]+?)(?=\s*(?:[؛;،]?\s*و?\s*قيم|،\s*و|\]|$))/gi
    )
  );

  if (listMatches.length >= 2) {
    const xLabel = listMatches[0][1].trim();
    const yLabel = listMatches[1][1].trim();
    const xValues = extractValueTokens(listMatches[0][2]);
    const yValues = extractValueTokens(listMatches[1][2]);
    if (xValues.length >= 2 && xValues.length === yValues.length) {
      return { xLabel, yLabel, xValues, yValues };
    }
  }

  const pairMatches = Array.from(
    norm.matchAll(
      /\(\s*([+-]?\d+(?:\.\d+)?|؟|\?|\.{2,3}|…)\s*[،,]\s*([+-]?\d+(?:\.\d+)?|؟|\?|\.{2,3}|…)\s*\)/g
    )
  );
  if (pairMatches.length >= 2) {
    const xLabel =
      norm.match(/(?:المدخل|المستقل|المتغيرين)\s*([A-Za-z]|(?<![أ-ي])[سصع](?![أ-ي]))/i)?.[1] ?? "x";
    const yLabel =
      norm.match(/(?:المخرج|التابع|و\s*)([A-Za-z]|(?<![أ-ي])[سصع](?![أ-ي]))(?![A-Za-zأ-ي])/i)?.[1] ?? "y";
    const xValues = pairMatches.slice(0, 8).map((m) => m[1]);
    const yValues = pairMatches.slice(0, 8).map((m) => m[2]);
    return { xLabel, yLabel, xValues, yValues };
  }

  const clauseMatches = Array.from(
    norm.matchAll(
      /عندما\s*([A-Za-z]|(?<![أ-ي])[سصع](?![أ-ي]))\s*=\s*([+-]?\d+(?:\.\d+)?|؟|\?|\.{2,3}|…)\s*(?:فإن|تكون|يكون|يقابلها|يقابله)\s*([A-Za-z]|(?<![أ-ي])[سصع](?![أ-ي]))\s*=\s*([+-]?\d+(?:\.\d+)?|؟|\?|\.{2,3}|…)/gi
    )
  );
  if (clauseMatches.length >= 2) {
    const xLabel = clauseMatches[0][1].trim();
    const yLabel = clauseMatches[0][3].trim();
    const xValues = clauseMatches.slice(0, 8).map((m) => m[2]);
    const yValues = clauseMatches.slice(0, 8).map((m) => m[4]);
    return { xLabel, yLabel, xValues, yValues };
  }

  return null;
}

export function renderMathValueTableSvg(
  spec: MathValueTableSpec,
  numeralMode: NumeralDisplayMode = "western"
): string {
  const fmt = (s: string) => formatTableCellText(s, numeralMode);
  const cols = spec.xValues.length;
  const maxValLen = Math.max(
    ...spec.xValues.map((v) => fmt(v).length),
    ...spec.yValues.map((v) => fmt(v).length),
    1
  );
  const headerW = 36;
  const colW = Math.max(36, Math.min(54, maxValLen * 8 + 18));
  const rowH = 24;
  const pad = 4;
  const tableW = headerW + cols * colW;
  const tableH = rowH * 2;
  const totalW = tableW + pad * 2;
  const totalH = tableH + pad * 2;

  const cells: string[] = [];
  cells.push(
    `<rect x="${pad}" y="${pad}" width="${headerW}" height="${rowH}" fill="#EEF2FF" stroke="#4F46E5" stroke-width="1.2" />`,
    `<text x="${pad + headerW / 2}" y="${pad + 16}" text-anchor="middle" font-size="12" font-weight="900" font-family="system-ui, sans-serif" fill="#312E81">${fmt(spec.xLabel)}</text>`,
    `<rect x="${pad}" y="${pad + rowH}" width="${headerW}" height="${rowH}" fill="#EEF2FF" stroke="#4F46E5" stroke-width="1.2" />`,
    `<text x="${pad + headerW / 2}" y="${pad + rowH + 16}" text-anchor="middle" font-size="12" font-weight="900" font-family="system-ui, sans-serif" fill="#312E81">${fmt(spec.yLabel)}</text>`
  );

  for (let i = 0; i < cols; i++) {
    const cx = pad + headerW + i * colW;
    const baseBg = i % 2 === 0 ? "#FFFFFF" : "#F8FAFC";
    const xUnknown = isUnknownPlaceholderCell(spec.xValues[i]);
    const yUnknown = isUnknownPlaceholderCell(spec.yValues[i]);
    cells.push(
      `<rect x="${cx}" y="${pad}" width="${colW}" height="${rowH}" fill="${xUnknown ? "#FEF3C7" : baseBg}" stroke="${xUnknown ? "#F59E0B" : "#CBD5E1"}" stroke-width="${xUnknown ? "1.3" : "1"}" />`,
      `<text x="${cx + colW / 2}" y="${pad + 16}" text-anchor="middle" font-size="11.5" font-weight="${xUnknown ? "900" : "800"}" font-family="system-ui, sans-serif" fill="${xUnknown ? "#B45309" : "#0F172A"}">${fmt(spec.xValues[i])}</text>`,
      `<rect x="${cx}" y="${pad + rowH}" width="${colW}" height="${rowH}" fill="${yUnknown ? "#FEF3C7" : baseBg}" stroke="${yUnknown ? "#F59E0B" : "#CBD5E1"}" stroke-width="${yUnknown ? "1.3" : "1"}" />`,
      `<text x="${cx + colW / 2}" y="${pad + rowH + 16}" text-anchor="middle" font-size="11.5" font-weight="${yUnknown ? "900" : "800"}" font-family="system-ui, sans-serif" fill="${yUnknown ? "#B45309" : "#0F172A"}">${fmt(spec.yValues[i])}</text>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 ${totalW} ${totalH}" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 68px; display: block; margin: auto; background: transparent;">
    ${cells.join("")}
    <rect x="${pad}" y="${pad}" width="${tableW}" height="${tableH}" rx="4" fill="none" stroke="#312E81" stroke-width="1.5" />
  </svg>`;
}

/** يبني SVG لجدول قيم يربط بين المتغيرين x و y إذا كان الوصف يصف جدول قيم صريحاً. */
export function tryBuildMathValueTableSvg(
  description: string,
  numeralMode: NumeralDisplayMode = "western"
): string | null {
  const spec = parseValueTableSpec(description);
  if (!spec) return null;
  return renderMathValueTableSvg(spec, numeralMode);
}
