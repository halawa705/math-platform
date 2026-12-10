/**
 * @file primary-grade6-dot-plot-svg-builder.ts
 * @description مصير متجهي نقي (Pure Vector SVG Builder) لمخطط التمثيل بالنقاط (Dot Plot):
 * ينشئ خط أعداد متدرج بنقاط مجمعة رأسياً مع إمكانية تمييز القيم المتطرفة (Outliers)
 * وعناوين المحاور بالعربية وفق معايير كتاب الوزارة وسلاح التلميذ للصف السادس الابتدائي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 180 سطراً).
 */

import type { StatisticalDotPlotSpec } from "../ssot/statistics-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_PRIMARY_GRADE6_DOT_PLOT_SVG_BUILDER =
  "primary_grade6_dot_plot_svg_builder" as const;

export interface DotPlotSvgOptions {
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly numeralMode?: NumeralDisplayMode;
  readonly strokeColorHex?: string;
  readonly accentColorHex?: string;
}

export function buildGrade6DotPlotSvgMarkup(
  spec: StatisticalDotPlotSpec,
  options: DotPlotSvgOptions = {}
): string {
  const width = options.widthPx ?? 320;
  const maxCount = Math.max(...spec.points.map((p) => Math.max(0, p.count)), 1);
  const topPad = spec.titleArabic ? 32 : 12;
  const padBottom = spec.xLabelArabic ? 42 : 30;
  const computedHeight = Math.min(165, Math.max(96, Math.round(topPad + maxCount * 11 + 14 + padBottom)));
  const height = options.heightPx ?? computedHeight;
  const stroke = options.strokeColorHex ?? "#0F172A";
  const accent = options.accentColorHex ?? "#0D9488";
  const numMode = options.numeralMode ?? "western";

  const padLeft = 28;
  const padRight = 28;
  const axisY = height - padBottom;
  const plotWidth = width - padLeft - padRight;
  const availableDotH = Math.max(40, axisY - topPad - 6);
  const dotSpacing = Math.min(11, Math.max(4.5, availableDotH / maxCount));
  const dotRadius = Math.min(4.2, Math.max(2.0, dotSpacing * 0.42));

  const minV = spec.minVal;
  const maxV = spec.maxVal;
  const span = Math.max(maxV - minV, 1);
  const step = spec.step > 0 ? spec.step : 1;

  const toX = (val: number): number => {
    return padLeft + ((val - minV) / span) * plotWidth;
  };

  const lineStartX = padLeft - 14;
  const lineEndX = width - padRight + 14;

  const arrows = `
    <polygon points="${lineStartX},${axisY} ${lineStartX + 8},${axisY - 3.8} ${lineStartX + 8},${axisY + 3.8}" fill="${stroke}" />
    <polygon points="${lineEndX},${axisY} ${lineEndX - 8},${axisY - 3.8} ${lineEndX - 8},${axisY + 3.8}" fill="${stroke}" />
  `;

  const totalTicks = Math.floor(span / step) + 1;
  const tickFontSize = totalTicks > 11 ? 10.5 : 11.5;

  const ticksAndLabels: string[] = [];
  for (let v = minV; v <= maxV + 0.001; v += step) {
    const x = toX(v);
    ticksAndLabels.push(
      `<line x1="${x.toFixed(1)}" y1="${axisY - 5}" x2="${x.toFixed(1)}" y2="${axisY + 5}" stroke="${stroke}" stroke-width="1.5" />`
    );
    const labelText = formatNumeralsByModeSSOT(Math.round(v * 10) / 10, numMode);
    ticksAndLabels.push(
      `<text data-furniture="1" x="${x.toFixed(1)}" y="${axisY + 18}" text-anchor="middle" font-size="${tickFontSize}" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${labelText}</text>`
    );
  }

  const dotElements: string[] = [];

  for (const pt of spec.points) {
    const x = toX(pt.value);
    const count = Math.max(0, pt.count);
    const isOutlier = Boolean(pt.isOutlier);

    for (let i = 0; i < count; i++) {
      const y = axisY - 8 - i * dotSpacing;
      const fillCol = isOutlier ? "#DC2626" : stroke;
      const dataAttr = i === 0 ? ` data-given-values="${pt.value},${pt.count}"` : "";
      dotElements.push(
        `<circle${dataAttr} cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${dotRadius}" fill="${fillCol}" />`
      );
    }
  }

  const titleSvg = spec.titleArabic
    ? `<text x="${(width / 2).toFixed(1)}" y="19" text-anchor="middle" font-size="13.5" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${spec.titleArabic}</text>`
    : "";

  const xLabelSvg = spec.xLabelArabic
    ? `<text x="${(width / 2).toFixed(1)}" y="${height - 6}" text-anchor="middle" font-size="12" font-weight="800" font-family="system-ui, sans-serif" fill="${accent}">${spec.xLabelArabic}</text>`
    : "";

  return `
<svg xmlns="http://www.w3.org/2000/svg" dir="ltr" viewBox="0 0 ${width} ${height}" width="100%" height="100%" style="background-color: #ffffff;">
  ${titleSvg}
  <!-- خط الأعداد الرئيسي -->
  <line x1="${lineStartX}" y1="${axisY}" x2="${lineEndX}" y2="${axisY}" stroke="${stroke}" stroke-width="1.6" />
  ${arrows}
  <!-- التدريجات والأرقام -->
  ${ticksAndLabels.join("\n  ")}
  <!-- نقاط التكرار -->
  ${dotElements.join("\n  ")}
  <!-- تسمية المحور الأفقي -->
  ${xLabelSvg}
</svg>`.trim();
}
