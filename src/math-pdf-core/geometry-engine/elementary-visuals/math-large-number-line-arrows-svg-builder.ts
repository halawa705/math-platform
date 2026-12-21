/**
 * @file math-large-number-line-arrows-svg-builder.ts
 * @description راسم متجهي حتمي لخط الأعداد الكبيرة بأسهم مجهولة (أ)، (ب) بدون تسريب القيم، للصف الثالث الابتدائي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_LARGE_NUMBER_LINE_ARROWS_SVG_BUILDER =
  "math_large_number_line_arrows_svg_builder" as const;

export interface LargeNumberLineArrowPointer {
  readonly label: string;
  readonly value?: number | string;
  readonly tickIndex?: number;
}

export interface MathLargeNumberLineArrowsInput {
  readonly start: number | string;
  readonly end: number | string;
  readonly ticksCount?: number;
  readonly pointers: readonly LargeNumberLineArrowPointer[];
  readonly title?: string;
}

function toNum(v: number | string, fb = 0): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = Number(toWesternNumeralsSSOT(String(v)).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : fb;
}

export function renderMathLargeNumberLineArrowsSvg(
  input: MathLargeNumberLineArrowsInput,
  numeralMode: NumeralDisplayMode = "eastern"
): string {
  const fmt = (s: string | number) => formatNumeralsByModeSSOT(String(s), numeralMode);
  const start = toNum(input.start, 20000);
  const end = Math.max(start + 1, toNum(input.end, 40000));
  const ticksCount = Math.max(4, Math.min(40, Math.round(input.ticksCount ?? 20)));

  const svgW = 340;
  const svgH = 94;
  const xStart = 34;
  const xEnd = 306;
  const spanW = xEnd - xStart;
  const lineY = 54;

  const parts: string[] = [];
  parts.push(
    `<line x1="${xStart}" y1="${lineY}" x2="${xEnd}" y2="${lineY}" stroke="#0F172A" stroke-width="2.2" />`
  );

  for (let i = 0; i <= ticksCount; i++) {
    const x = xStart + (i / ticksCount) * spanW;
    const isEnd = i === 0 || i === ticksCount;
    const isQuarter = ticksCount % 4 === 0 && i % (ticksCount / 4) === 0;
    const up = isEnd ? 11 : isQuarter ? 7.5 : 4.5;
    const down = isEnd ? 11 : 4.5;
    parts.push(
      `<line x1="${x.toFixed(1)}" y1="${lineY - up}" x2="${x.toFixed(1)}" y2="${lineY + down}" stroke="#0F172A" stroke-width="${isEnd ? "2.0" : "1.25"}" />`
    );
  }

  parts.push(
    `<text x="${xStart}" y="${lineY + 26}" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="13.5" font-weight="900" fill="#0F172A">${fmt(start)}</text>`
  );
  parts.push(
    `<text x="${xEnd}" y="${lineY + 26}" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="13.5" font-weight="900" fill="#0F172A">${fmt(end)}</text>`
  );

  input.pointers.slice(0, 6).forEach((ptr) => {
    let ratio = 0.5;
    if (typeof ptr.tickIndex === "number" && Number.isFinite(ptr.tickIndex)) {
      ratio = Math.max(0, Math.min(1, ptr.tickIndex / ticksCount));
    } else if (ptr.value !== undefined) {
      const val = toNum(ptr.value, start);
      ratio = Math.max(0, Math.min(1, (val - start) / (end - start)));
    }
    const px = xStart + ratio * spanW;
    parts.push(
      `<text x="${px.toFixed(1)}" y="17" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="13" font-weight="900" fill="#1D4ED8">${fmt(ptr.label)}</text>`
    );
    parts.push(
      `<line x1="${px.toFixed(1)}" y1="22" x2="${px.toFixed(1)}" y2="${lineY - 10}" stroke="#0284C7" stroke-width="2.1" />`
    );
    parts.push(
      `<polygon points="${(px - 4.8).toFixed(1)},${lineY - 13} ${(px + 4.8).toFixed(1)},${lineY - 13} ${px.toFixed(1)},${lineY - 5}" fill="#0284C7" />`
    );
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" data-wide-number-line="true" direction="ltr" viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 112px; display: block; margin: auto; background: transparent;">${parts.join("")}</svg>`;
}

const ORDINAL_AR_MAP: Readonly<Record<string, number>> = {
  "الاول": 1, "الأول": 1, "الاولى": 1, "الأولى": 1,
  "الثاني": 2, "الثانى": 2, "الثانية": 2, "الثانيه": 2,
  "الثالث": 3, "الثالثة": 3, "الثالثه": 3,
  "الرابع": 4, "الرابعة": 4, "الرابعه": 4,
  "الخامس": 5, "الخامسة": 5, "الخامسه": 5,
  "السادس": 6, "السادسة": 6, "السادسه": 6,
  "السابع": 7, "السابعة": 7, "السابعه": 7,
  "الثامن": 8, "الثامنة": 8, "الثامنه": 8,
  "التاسع": 9, "التاسعة": 9, "التاسعه": 9,
  "العاشر": 10, "العاشرة": 10, "العاشره": 10,
};

export function tryBuildLargeNumberLineFromProse(
  promptAr: string,
  numeralMode: NumeralDisplayMode = "eastern",
  labelNotationArabic = numeralMode === "eastern"
): string | null {
  if (!promptAr) return null;
  const plain = toWesternNumeralsSSOT(promptAr)
    .replace(/\\\(|\\\)|\\text\{|\}|\$|,|\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!/خط\s*(?:ال)?أعداد/.test(plain) || /ارسم\s+خط\s*الأعداد/.test(plain)) return null;

  const rangeMatch = plain.match(/بين\s+(\d+)\s+و\s*(\d+)/);
  const partsMatch = plain.match(/(\d+)\s*(?:أقسام|اقسام|أجزاء|اجزاء)\s*متساوي/);
  if (!rangeMatch || !partsMatch) return null;

  const a = Number(rangeMatch[1]);
  const b = Number(rangeMatch[2]);
  const ticksCount = Number(partsMatch[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.max(a, b) < 100 || b <= a) return null;
  if (ticksCount < 2 || ticksCount > 40) return null;

  const markMatch = plain.match(
    /(?:عند\s+)?(?:القسم|العلامة)\s+([أ-ي]+|\d+)\s+(بعد|قبل)\s+(\d+)/
  );
  if (!markMatch) return null;

  const rawIdx = markMatch[1];
  const idx = /^\d+$/.test(rawIdx) ? Number(rawIdx) : (ORDINAL_AR_MAP[rawIdx] ?? null);
  if (idx === null || idx < 0 || idx > ticksCount) return null;

  const dir = markMatch[2];
  const anchor = Number(markMatch[3]);
  const isBeforeEnd = dir === "قبل" || anchor === b;
  const tickIndex = isBeforeEnd ? ticksCount - idx : idx;

  const labelMatch = plain.match(/(?:العلامة|النقطة)\s+([A-Z])\b/);
  const label = labelMatch
    ? labelNotationArabic && labelMatch[1] === "A"
      ? "أ"
      : labelMatch[1]
    : "؟";

  return renderMathLargeNumberLineArrowsSvg(
    { start: a, end: b, ticksCount, pointers: [{ label, tickIndex }] },
    numeralMode
  );
}
