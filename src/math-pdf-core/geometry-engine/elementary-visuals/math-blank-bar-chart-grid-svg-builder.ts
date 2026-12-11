/**
 * @file math-blank-bar-chart-grid-svg-builder.ts
 * @description راسم متجهي حتمي لشبكة الأعمدة البيانية الفارغة (يرسم عليها الطالب من الجدول) للصف الثالث الابتدائي،
 * مع مواضع كتابة العنوان [....] والوحدة (....) ومربعات المقياس ☐ على المحور الرأسي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_BLANK_BAR_CHART_GRID_SVG_BUILDER =
  "math_blank_bar_chart_grid_svg_builder" as const;

export interface MathBlankBarChartGridInput {
  readonly categories: readonly string[];
  readonly maxScale?: number;
  readonly rowsCount?: number;
  readonly showTitleBracket?: boolean;
  readonly showUnitParens?: boolean;
  readonly showBlankScaleBoxes?: boolean;
  readonly title?: string;
}

export function renderMathBlankBarChartGridSvg(
  input: MathBlankBarChartGridInput,
  numeralMode: NumeralDisplayMode = "eastern"
): string {
  const fmt = (s: string | number) => formatNumeralsByModeSSOT(String(s), numeralMode);
  const categories = input.categories.slice(0, 6);
  const rowsCount = Math.max(5, Math.min(12, Math.round(input.rowsCount ?? 10)));
  const maxScale = input.maxScale ?? rowsCount;

  const gridX = 48;
  const gridY = 28;
  const cellW = Math.max(26, Math.min(40, Math.floor(165 / Math.max(1, categories.length))));
  const gridW = Math.max(1, categories.length) * cellW;
  const cellH = 12;
  const gridH = rowsCount * cellH;
  const svgW = gridX + gridW + 24;
  const svgH = gridY + gridH + 34;

  const parts: string[] = [];

  if (input.showTitleBracket !== false) {
    parts.push(
      `<text x="${gridX + gridW / 2}" y="15" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="9.5" font-weight="800" fill="#334155">[ ........................ ]</text>`
    );
  }
  if (input.showUnitParens !== false) {
    parts.push(
      `<text x="${gridX - 18}" y="${gridY - 8}" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="8.5" font-weight="800" fill="#334155">( ...... )</text>`
    );
  }

  parts.push(
    `<rect x="${gridX}" y="${gridY}" width="${gridW}" height="${gridH}" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.3" />`
  );

  // خطوط الشبكة الأفقية
  for (let r = 1; r < rowsCount; r++) {
    const y = gridY + r * cellH;
    parts.push(
      `<line x1="${gridX}" y1="${y}" x2="${gridX + gridW}" y2="${y}" stroke="#CBD5E1" stroke-width="0.8" />`
    );
  }
  // خطوط الشبكة الرأسية (عمود واحد بعرض cellW لكل تصنيف، مع تقسيم وسطي خفيف)
  for (let c = 1; c < categories.length; c++) {
    const x = gridX + c * cellW;
    parts.push(
      `<line x1="${x}" y1="${gridY}" x2="${x}" y2="${gridY + gridH}" stroke="#94A3B8" stroke-width="0.95" />`
    );
  }

  // علامات المحور الرأسي: الحد الأقصى بالأعلى + مربعا مقياس فارغان
  parts.push(
    `<text x="${gridX - 6}" y="${gridY + 4}" text-anchor="end" font-family="Cairo, Tajawal, sans-serif" font-size="9" font-weight="900" fill="#0F172A">${fmt(maxScale)}</text>`
  );
  if (input.showBlankScaleBoxes !== false) {
    const midY = gridY + Math.floor(rowsCount / 2) * cellH - 6;
    const zeroY = gridY + gridH - 10;
    for (const by of [midY, zeroY]) {
      parts.push(
        `<rect x="${gridX - 19}" y="${by}" width="12" height="12" rx="1.5" fill="#FFFFFF" stroke="#475569" stroke-width="1" />`
      );
    }
  }

  // تسميات الفئات على المحور الأفقي
  categories.forEach((cat, idx) => {
    const cx = gridX + idx * cellW + cellW / 2;
    parts.push(
      `<text x="${cx}" y="${gridY + gridH + 15}" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="8.5" font-weight="800" fill="#0F172A">${fmt(cat)}</text>`
    );
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 185px; display: block; margin: auto; background: transparent;">${parts.join("")}</svg>`;
}
