/**
 * @file stem-and-leaf-plot-svg-builder.ts
 * @description محلل ومصيّر متجهي نقي (Pure Vector SVG Builder) لمخطط الساق والأوراق (Stem-and-Leaf Plot)
 * الساق يساراً والأوراق يميناً بترتيب تصاعدي من الأصغر بجوار الساق إلى الأكبر مع ترويسة رسمية ومفتاح قراءة اختياري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 250 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_STEM_AND_LEAF_PLOT_SVG_BUILDER =
  "stem_and_leaf_plot_svg_builder" as const;

export interface StatisticalStemLeafRow {
  readonly stem: string;
  readonly leaves: readonly string[];
}

export interface StatisticalStemAndLeafSpec {
  readonly titleArabic: string;
  readonly keyArabic?: string;
  readonly rows: readonly StatisticalStemLeafRow[];
}

export interface StemAndLeafSvgOptions {
  readonly widthPx?: number;
  readonly numeralMode?: NumeralDisplayMode;
  readonly strokeColorHex?: string;
  readonly accentColorHex?: string;
}

const FINITE_NUMBER_TOKEN_RE = /^-?\d+(?:\.\d+)?$/;

export function normalizeStemLeavesAscending(leaves: readonly string[]): string[] {
  const tokens: string[] = [];
  for (const item of leaves) {
    const cleaned = toWesternNumeralsSSOT(String(item ?? ""))
      .replace(/٫/g, ".")
      .replace(/\$/g, " ")
      .trim();
    if (!cleaned) continue;
    for (const part of cleaned.split(/[,،;؛\s]+/)) {
      const trimmed = part.trim();
      if (trimmed) tokens.push(trimmed);
    }
  }
  if (tokens.length <= 1) return tokens;

  if (tokens.every((t) => FINITE_NUMBER_TOKEN_RE.test(t))) {
    return [...tokens].sort((a, b) => Number(a) - Number(b));
  }

  const numericValues = tokens
    .filter((t) => FINITE_NUMBER_TOKEN_RE.test(t))
    .map(Number);
  if (numericValues.length >= 2) {
    const isNonIncreasing = numericValues.every(
      (v, i) => i === 0 || numericValues[i - 1] >= v
    );
    if (isNonIncreasing && numericValues[0] > numericValues[numericValues.length - 1]) {
      return [...tokens].reverse();
    }
  }
  return tokens;
}

export function sortStemRowsAscending(
  rows: readonly StatisticalStemLeafRow[]
): StatisticalStemLeafRow[] {
  const normalized = rows.map((row) => ({
    stem: toWesternNumeralsSSOT(String(row.stem ?? "")).replace(/٫/g, ".").trim(),
    leaves: normalizeStemLeavesAscending(row.leaves),
  }));
  if (
    normalized.length > 1 &&
    normalized.every((r) => FINITE_NUMBER_TOKEN_RE.test(r.stem))
  ) {
    return [...normalized].sort((a, b) => Number(a.stem) - Number(b.stem));
  }
  return normalized;
}

export function parseStemAndLeafSpecFromText(raw: string): StatisticalStemAndLeafSpec | null {
  if (!raw || !/(?:الساق\s*والأوراق|ساق\s*وأوراق)/i.test(raw)) return null;
  if (/^\s*\|\s*الساق\s*\|/m.test(raw) && !/\[\s*رسم\s*(?:إحصائي|احصائي|بياني)/i.test(raw)) {
    return null;
  }

  const normalized = toWesternNumeralsSSOT(raw)
    .replace(/^\[?\s*رسم\s*(?:إحصائي|احصائي|بياني)\s*[:：]?\s*/i, "")
    .replace(/\]$/i, "")
    .replace(/[ \t]+/g, " ")
    .trim();

  const titleM = normalized.match(/عنوان\s*[:=]\s*([^؛;\n]+)/i);
  const keyM = normalized.match(/(?:ال)?مفتاح\s*[:=]\s*([^؛;\n]+)/i);

  const bodyForRows = normalized
    .replace(/(?:ال)?مفتاح\s*[:=][^؛;\n)]+/gi, "")
    .replace(/عنوان\s*[:=][^؛;\n]+/gi, "")
    .replace(/نوع\s*[:=][^؛;\n]+/gi, "");

  const clauses = bodyForRows
    .split(/[؛;\n]|(?:\|\s*(?=(?:ال)?ساق\s*\d))/)
    .map((c) => c.trim())
    .filter(Boolean);
  const rows: StatisticalStemLeafRow[] = [];

  for (const clause of clauses) {
    const m = clause.match(/(?:الساق\s*)?(\d+(?:\.\d+)?)\s*[:|]\s*([\d.\s،,]+)(?:\))?$/);
    if (!m) continue;
    const stem = m[1].trim();
    const leaves = (m[2].match(/\d+(?:\.\d+)?/g) ?? []).map((x) => x.trim());
    if (stem && leaves.length > 0) rows.push({ stem, leaves });
  }

  if (rows.length < 2) return null;
  return {
    titleArabic: titleM ? titleM[1].trim() : "مخطط الساق والأوراق",
    keyArabic: keyM ? keyM[1].trim() : undefined,
    rows: sortStemRowsAscending(rows),
  };
}

function formatKeyForLeftStemLayout(
  keyArabic: string,
  rows: readonly StatisticalStemLeafRow[],
  numMode: NumeralDisplayMode
): string {
  const m = keyArabic.match(/^(\d+(?:\.\d+)?)\s*\|\s*(\d+(?:\.\d+)?)(.*)$/);
  let normalizedKey = keyArabic;
  if (m) {
    const left = m[1];
    const right = m[2];
    const rest = m[3] ?? "";
    const leftIsStem = rows.some((r) => r.stem === left && r.leaves.includes(right));
    const rightIsStem = rows.some((r) => r.stem === right && r.leaves.includes(left));
    const stemPart = !leftIsStem && rightIsStem ? right : left;
    const leafPart = !leftIsStem && rightIsStem ? left : right;
    normalizedKey = `${stemPart} | ${leafPart}${rest}`;
  }
  const formatted = formatNumeralsByModeSSOT(normalizedKey, numMode);
  const fullEqM = formatted.match(/^([^\s|]+\s*\|\s*[^\s=]+\s*=\s*[^\s]+)(.*)$/);
  if (fullEqM) {
    return `<tspan direction="ltr" unicode-bidi="isolate">\u2066${fullEqM[1]}\u2069</tspan>${fullEqM[2]}`;
  }
  const pairM = formatted.match(/^([^\s|]+\s*\|\s*[^\s]+)(.*)$/);
  if (pairM) {
    return `<tspan direction="ltr" unicode-bidi="isolate">\u2066${pairM[1]}\u2069</tspan>${pairM[2]}`;
  }
  return formatted;
}

export function buildStemAndLeafPlotSvgMarkup(
  spec: StatisticalStemAndLeafSpec,
  options: StemAndLeafSvgOptions = {}
): string {
  const sortedRows = sortStemRowsAscending(spec.rows);
  const maxLeaves = Math.max(...sortedRows.map((r) => r.leaves.length), 1);
  const padX = 16;
  const stemColW = 68;
  const leafStepPx = 18;
  const minWidthForLeaves = padX * 2 + stemColW + 18 + maxLeaves * leafStepPx + 10;
  const width = Math.max(options.widthPx ?? 310, minWidthForLeaves);
  const stroke = options.strokeColorHex ?? "#0F172A";
  const accent = options.accentColorHex ?? "#0D9488";
  const numMode = options.numeralMode ?? "western";

  const titleH = 26;
  const headerH = 24;
  const rowH = 22;
  const keyH = spec.keyArabic ? 24 : 8;
  const tableW = width - padX * 2;
  const rowsCount = sortedRows.length;
  const tableH = headerH + rowsCount * rowH;
  const height = titleH + tableH + keyH + 10;

  // الساق على اليسار والأوراق على اليمين بترتيب تصاعدي من الأصغر بجوار الساق إلى الأكبر (وفق المنهج المصري للإعدادي)
  const dividerX = padX + stemColW;
  const stemCenterX = padX + stemColW / 2;
  const leavesLeftX = dividerX + 16;
  const tableTop = titleH;

  const rowNodes: string[] = [];
  sortedRows.forEach((row, idx) => {
    const y = tableTop + headerH + idx * rowH;
    const midY = y + rowH / 2 + 3.5;
    if (idx > 0) {
      rowNodes.push(
        `<line x1="${padX}" y1="${y}" x2="${width - padX}" y2="${y}" stroke="#E2E8F0" stroke-width="0.9" />`
      );
    }
    rowNodes.push(
      `<text data-given-values="${row.stem}" x="${stemCenterX.toFixed(1)}" y="${midY.toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${formatNumeralsByModeSSOT(row.stem, numMode)}</text>`
    );
    const leafNodes = row.leaves
      .map((lv, leafIdx) => {
        const lx = leavesLeftX + leafIdx * leafStepPx;
        return `<text x="${lx.toFixed(1)}" y="${midY.toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="system-ui, sans-serif" fill="${stroke}">${formatNumeralsByModeSSOT(lv, numMode)}</text>`;
      })
      .join("\n  ");
    rowNodes.push(`<g data-given-values="${row.leaves.join(",")}">${leafNodes}</g>`);
  });

  const keySvg = spec.keyArabic
    ? `<text x="${(width / 2).toFixed(1)}" y="${(tableTop + tableH + 17).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" font-family="system-ui, sans-serif" fill="${accent}">المفتاح: ${formatKeyForLeftStemLayout(spec.keyArabic, sortedRows, numMode)}</text>`
    : "";

  return `
<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 ${width} ${height}" width="100%" height="100%" style="background-color: #ffffff;">
  <text x="${(width / 2).toFixed(1)}" y="18" text-anchor="middle" font-size="11" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${spec.titleArabic}</text>
  <rect x="${padX}" y="${tableTop}" width="${tableW}" height="${tableH}" rx="4" fill="#FFFFFF" stroke="${stroke}" stroke-width="1.4" />
  <rect x="${padX + 0.7}" y="${tableTop + 0.7}" width="${tableW - 1.4}" height="${headerH}" rx="3" fill="#F1F5F9" />
  <line x1="${padX}" y1="${tableTop + headerH}" x2="${width - padX}" y2="${tableTop + headerH}" stroke="${stroke}" stroke-width="1.3" />
  <line x1="${dividerX}" y1="${tableTop}" x2="${dividerX}" y2="${tableTop + tableH}" stroke="${stroke}" stroke-width="1.5" />
  <text x="${stemCenterX.toFixed(1)}" y="${tableTop + 16}" text-anchor="middle" font-size="10" font-weight="800" font-family="system-ui, sans-serif" fill="${accent}">الساق</text>
  <text x="${((dividerX + (width - padX)) / 2).toFixed(1)}" y="${tableTop + 16}" text-anchor="middle" font-size="10" font-weight="800" font-family="system-ui, sans-serif" fill="${accent}">الأوراق</text>
  ${rowNodes.join("\n  ")}
  ${keySvg}
</svg>`.trim();
}
