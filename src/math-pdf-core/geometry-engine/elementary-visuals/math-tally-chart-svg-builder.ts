/**
 * @file math-tally-chart-svg-builder.ts
 * @description راسم متجهي حتمي لجدول علامات العدّ (حزم الخمسات 𝍸 والشرطات المفردة) للصف الثالث الابتدائي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 135 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_TALLY_CHART_SVG_BUILDER =
  "math_tally_chart_svg_builder" as const;

export interface MathTallyChartRow {
  readonly label: string;
  readonly count: number;
}

export interface MathTallyChartInput {
  readonly rows: readonly MathTallyChartRow[];
  readonly categoryHeaderAr?: string;
  readonly tallyHeaderAr?: string;
  readonly includeEmptyCountTable?: boolean;
  readonly title?: string;
}

function renderTallyStrokes(count: number, xStart: number, yCenter: number): string {
  const safe = Math.max(0, Math.min(30, Math.round(count)));
  const parts: string[] = [];
  let cursorX = xStart;
  const topY = yCenter - 7;
  const botY = yCenter + 7;

  const bundles = Math.floor(safe / 5);
  const rem = safe % 5;

  for (let b = 0; b < bundles; b++) {
    for (let s = 0; s < 4; s++) {
      const sx = cursorX + s * 4.2;
      parts.push(
        `<line x1="${sx.toFixed(1)}" y1="${topY}" x2="${sx.toFixed(1)}" y2="${botY}" stroke="#0F172A" stroke-width="1.5" stroke-linecap="round" />`
      );
    }
    // الشرطة القطرية الخامسة التي تربط الحزمة
    parts.push(
      `<line x1="${(cursorX - 2).toFixed(1)}" y1="${botY - 1}" x2="${(cursorX + 14.5).toFixed(1)}" y2="${topY + 1}" stroke="#0284C7" stroke-width="1.65" stroke-linecap="round" />`
    );
    cursorX += 21;
  }

  for (let s = 0; s < rem; s++) {
    const sx = cursorX + s * 4.5;
    parts.push(
      `<line x1="${sx.toFixed(1)}" y1="${topY}" x2="${sx.toFixed(1)}" y2="${botY}" stroke="#0F172A" stroke-width="1.5" stroke-linecap="round" />`
    );
  }
  return parts.join("");
}

export function renderMathTallyChartSvg(
  input: MathTallyChartInput,
  numeralMode: NumeralDisplayMode = "eastern"
): string {
  const fmt = (s: string) => formatNumeralsByModeSSOT(s, numeralMode);
  const rows = input.rows.slice(0, 8);
  const rowH = 22;
  const headerH = 22;
  const showEmpty = Boolean(input.includeEmptyCountTable);

  const tallyTblW = 205;
  const emptyTblW = showEmpty ? 150 : 0;
  const gap = showEmpty ? 12 : 0;
  const totalRowsCount = showEmpty ? rows.length + 1 : rows.length;
  const svgW = tallyTblW + gap + emptyTblW + 12;
  const svgH = headerH + totalRowsCount * rowH + 10;

  const startX = 6;
  const startY = 5;
  const tallyX = showEmpty ? startX + emptyTblW + gap : startX;
  const parts: string[] = [];

  // 1) جدول علامات العد (على اليمين)
  const catColW = 92;
  const marksColW = tallyTblW - catColW;
  parts.push(
    `<rect x="${tallyX}" y="${startY}" width="${tallyTblW}" height="${headerH + rows.length * rowH}" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.3" />`
  );
  parts.push(
    `<rect x="${tallyX}" y="${startY}" width="${tallyTblW}" height="${headerH}" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.2" />`
  );
  parts.push(
    `<line x1="${tallyX + marksColW}" y1="${startY}" x2="${tallyX + marksColW}" y2="${startY + headerH + rows.length * rowH}" stroke="#1E293B" stroke-width="1.1" />`
  );
  parts.push(
    `<text x="${tallyX + marksColW / 2}" y="${startY + 14.5}" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="9" font-weight="900" fill="#0F172A">${fmt(input.tallyHeaderAr || "علامات العدّ")}</text>`
  );
  parts.push(
    `<text x="${tallyX + marksColW + catColW / 2}" y="${startY + 14.5}" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="9" font-weight="900" fill="#0F172A">${fmt(input.categoryHeaderAr || "النوع")}</text>`
  );

  rows.forEach((row, idx) => {
    const ry = startY + headerH + idx * rowH;
    parts.push(
      `<line x1="${tallyX}" y1="${ry}" x2="${tallyX + tallyTblW}" y2="${ry}" stroke="#64748B" stroke-width="0.9" />`
    );
    parts.push(
      `<text x="${tallyX + marksColW + catColW / 2}" y="${ry + 14.5}" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="9" font-weight="800" fill="#0F172A">${fmt(row.label)}</text>`
    );
    parts.push(renderTallyStrokes(row.count, tallyX + 10, ry + rowH / 2));
  });

  // 2) جدول تفريغ الأعداد الفارغ (اختياري، مثل صفحة ٢ س٧)
  if (showEmpty) {
    const countW = 62;
    const typeW = emptyTblW - countW;
    parts.push(
      `<rect x="${startX}" y="${startY}" width="${emptyTblW}" height="${headerH + (rows.length + 1) * rowH}" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.3" />`
    );
    parts.push(
      `<rect x="${startX}" y="${startY}" width="${emptyTblW}" height="${headerH}" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.2" />`
    );
    parts.push(
      `<line x1="${startX + countW}" y1="${startY}" x2="${startX + countW}" y2="${startY + headerH + (rows.length + 1) * rowH}" stroke="#1E293B" stroke-width="1.1" />`
    );
    parts.push(
      `<text x="${startX + countW / 2}" y="${startY + 14.5}" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="8.5" font-weight="900" fill="#0F172A">العدد</text>`
    );
    parts.push(
      `<text x="${startX + countW + typeW / 2}" y="${startY + 14.5}" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="8.5" font-weight="900" fill="#0F172A">${fmt(input.categoryHeaderAr || "النوع")}</text>`
    );
    [...rows.map((r) => r.label), "المجموع"].forEach((lbl, idx) => {
      const ry = startY + headerH + idx * rowH;
      parts.push(
        `<line x1="${startX}" y1="${ry}" x2="${startX + emptyTblW}" y2="${ry}" stroke="#64748B" stroke-width="0.9" />`
      );
      parts.push(
        `<text x="${startX + countW + typeW / 2}" y="${ry + 14.5}" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="8.5" font-weight="${idx === rows.length ? "900" : "700"}" fill="#0F172A">${fmt(lbl)}</text>`
      );
    });
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 165px; display: block; margin: auto; background: transparent;">${parts.join("")}</svg>`;
}
