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
  const svgH = 88;
  const xStart = 24;
  const xEnd = 316;
  const spanW = xEnd - xStart;
  const lineY = 48;

  const parts: string[] = [];
  parts.push(
    `<line x1="${xStart}" y1="${lineY}" x2="${xEnd}" y2="${lineY}" stroke="#0F172A" stroke-width="1.8" />`
  );

  for (let i = 0; i <= ticksCount; i++) {
    const x = xStart + (i / ticksCount) * spanW;
    const isEnd = i === 0 || i === ticksCount;
    const isQuarter = ticksCount % 4 === 0 && i % (ticksCount / 4) === 0;
    const up = isEnd ? 9 : isQuarter ? 6.5 : 4;
    const down = isEnd ? 9 : 4;
    parts.push(
      `<line x1="${x.toFixed(1)}" y1="${lineY - up}" x2="${x.toFixed(1)}" y2="${lineY + down}" stroke="#0F172A" stroke-width="${isEnd ? "1.6" : "1.1"}" />`
    );
  }

  parts.push(
    `<text x="${xStart}" y="${lineY + 23}" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="10.5" font-weight="900" fill="#0F172A">${fmt(start)}</text>`
  );
  parts.push(
    `<text x="${xEnd}" y="${lineY + 23}" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="10.5" font-weight="900" fill="#0F172A">${fmt(end)}</text>`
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
      `<text x="${px.toFixed(1)}" y="14" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="10.5" font-weight="900" fill="#1D4ED8">${fmt(ptr.label)}</text>`
    );
    parts.push(
      `<line x1="${px.toFixed(1)}" y1="18" x2="${px.toFixed(1)}" y2="${lineY - 9}" stroke="#0284C7" stroke-width="1.8" />`
    );
    parts.push(
      `<polygon points="${(px - 3.8).toFixed(1)},${lineY - 12} ${(px + 3.8).toFixed(1)},${lineY - 12} ${px.toFixed(1)},${lineY - 5}" fill="#0284C7" />`
    );
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 92px; display: block; margin: auto; background: transparent;">${parts.join("")}</svg>`;
}
