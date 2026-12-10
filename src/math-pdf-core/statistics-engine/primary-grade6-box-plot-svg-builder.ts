/**
 * @file primary-grade6-box-plot-svg-builder.ts
 * @description مصير متجهي نقي (Pure Vector SVG Builder) لمخطط الصندوق والطرفين (Box-and-Whisker Plot):
 * يبني خط أعداد متدرج، مستطيل الصندوق للربيعيات (Q1 إلى Q3)، خط الوسيط (Median)،
 * والشاربين للحد الأدنى (Minimum) والحد الأقصى (Maximum) وفق معايير كتاب الوزارة وسلاح التلميذ 6ب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 190 سطراً).
 */

import type { StatisticalBoxPlotSpec } from "../ssot/statistics-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_PRIMARY_GRADE6_BOX_PLOT_SVG_BUILDER =
  "primary_grade6_box_plot_svg_builder" as const;

export interface BoxPlotSvgOptions {
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly numeralMode?: NumeralDisplayMode;
  readonly strokeColorHex?: string;
  readonly accentColorHex?: string;
  readonly showProjectionDashes?: boolean;
}

interface SingleBoxGeometryInput {
  readonly minVal: number;
  readonly q1Val: number;
  readonly medianVal: number;
  readonly q3Val: number;
  readonly maxVal: number;
  readonly minLabel?: string;
  readonly q1Label?: string;
  readonly medianLabel?: string;
  readonly q3Label?: string;
  readonly maxLabel?: string;
  readonly labelArabic?: string;
}

function renderBoxRowSvg(
  row: SingleBoxGeometryInput,
  boxTop: number,
  boxHeight: number,
  axisY: number,
  toX: (val: number) => number,
  stroke: string,
  boxFill: string,
  numMode: NumeralDisplayMode,
  showDashes: boolean,
  labelAnchorX?: number
): string {
  const boxCenterY = boxTop + boxHeight / 2;
  const xMin = toX(row.minVal);
  const xQ1 = toX(row.q1Val);
  const xMed = toX(row.medianVal);
  const xQ3 = toX(row.q3Val);
  const xMax = toX(row.maxVal);
  const boxW = Math.max(xQ3 - xQ1, 2);
  const capHalfH = Math.min(8, boxHeight * 0.28);

  const projections = showDashes
    ? [xMin, xQ1, xMed, xQ3, xMax]
        .map(
          (kx) =>
            `<line x1="${kx.toFixed(1)}" y1="${(boxTop + boxHeight).toFixed(1)}" x2="${kx.toFixed(1)}" y2="${axisY - 5}" stroke="#94A3B8" stroke-width="0.85" stroke-dasharray="2,3" />`
        )
        .join("\n  ")
    : "";

  const hasSymbolic = Boolean(row.minLabel || row.q1Label || row.medianLabel || row.q3Label || row.maxLabel);
  const pointAnnotations: string[] = [];
  const keyPoints = [
    { x: xMin, y: boxCenterY - capHalfH - 4, val: row.minVal, custom: row.minLabel },
    { x: xQ1, y: boxTop - 4, val: row.q1Val, custom: row.q1Label },
    { x: xMed, y: boxTop - 4, val: row.medianVal, custom: row.medianLabel },
    { x: xQ3, y: boxTop - 4, val: row.q3Val, custom: row.q3Label },
    { x: xMax, y: boxCenterY - capHalfH - 4, val: row.maxVal, custom: row.maxLabel },
  ];
  for (const kp of keyPoints) {
    if (kp.custom || hasSymbolic || !Number.isInteger(kp.val)) {
      const txt = kp.custom ?? formatNumeralsByModeSSOT(Math.round(kp.val * 100) / 100, numMode);
      const fill = kp.custom ? "#C81E1E" : stroke;
      pointAnnotations.push(
        `<text x="${kp.x.toFixed(1)}" y="${kp.y.toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" font-family="system-ui, sans-serif" fill="${fill}">${txt}</text>`
      );
    }
  }

  const seriesTag =
    row.labelArabic && labelAnchorX !== undefined
      ? `<text x="${labelAnchorX.toFixed(1)}" y="${(boxCenterY + 3).toFixed(1)}" text-anchor="start" font-size="11" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${row.labelArabic}</text>`
      : "";

  const summaryAttr = `data-given-values="${row.minVal},${row.q1Val},${row.medianVal},${row.q3Val},${row.maxVal}"`;
  return `
  ${projections}
  <line x1="${xMin.toFixed(1)}" y1="${boxCenterY}" x2="${xQ1.toFixed(1)}" y2="${boxCenterY}" stroke="${stroke}" stroke-width="1.6" />
  <line x1="${xMin.toFixed(1)}" y1="${boxCenterY - capHalfH}" x2="${xMin.toFixed(1)}" y2="${boxCenterY + capHalfH}" stroke="${stroke}" stroke-width="1.8" />
  <line x1="${xQ3.toFixed(1)}" y1="${boxCenterY}" x2="${xMax.toFixed(1)}" y2="${boxCenterY}" stroke="${stroke}" stroke-width="1.6" />
  <line x1="${xMax.toFixed(1)}" y1="${boxCenterY - capHalfH}" x2="${xMax.toFixed(1)}" y2="${boxCenterY + capHalfH}" stroke="${stroke}" stroke-width="1.8" />
  <rect ${summaryAttr} x="${xQ1.toFixed(1)}" y="${boxTop}" width="${boxW.toFixed(1)}" height="${boxHeight}" rx="2" fill="${boxFill}" stroke="${stroke}" stroke-width="1.8" />
  <line x1="${xMed.toFixed(1)}" y1="${boxTop}" x2="${xMed.toFixed(1)}" y2="${boxTop + boxHeight}" stroke="${stroke}" stroke-width="2" />
  ${pointAnnotations.join("\n  ")}
  ${seriesTag}`.trim();
}

export function buildGrade6BoxPlotSvgMarkup(
  spec: StatisticalBoxPlotSpec,
  options: BoxPlotSvgOptions = {}
): string {
  const isDouble = Boolean(spec.secondarySeries);
  const width = options.widthPx ?? (isDouble ? 360 : 320);
  const height = options.heightPx ?? (isDouble ? 176 : 130);
  const stroke = options.strokeColorHex ?? "#0F172A";
  const accent = options.accentColorHex ?? "#0D9488";
  const numMode = options.numeralMode ?? "western";
  const showDashes = options.showProjectionDashes ?? true;

  const padLeft = isDouble ? 68 : 28;
  const padRight = 26;
  const padBottom = spec.xLabelArabic ? 42 : 30;
  const axisY = height - padBottom;
  const plotWidth = width - padLeft - padRight;

  const minA = spec.axisMin;
  const maxA = spec.axisMax;
  const span = Math.max(maxA - minA, 1);
  const step = spec.axisStep > 0 ? spec.axisStep : 1;

  const toX = (val: number): number => {
    return padLeft + ((val - minA) / span) * plotWidth;
  };

  const lineStartX = padLeft - 14;
  const lineEndX = width - padRight + 14;

  const arrows = `
    <polygon points="${lineStartX},${axisY} ${lineStartX + 8},${axisY - 3.8} ${lineStartX + 8},${axisY + 3.8}" fill="${stroke}" />
    <polygon points="${lineEndX},${axisY} ${lineEndX - 8},${axisY - 3.8} ${lineEndX - 8},${axisY + 3.8}" fill="${stroke}" />
  `;

  const ticksCount = Math.floor(span / step) + 1;
  const tickFontSize = ticksCount > 10 ? 10.5 : 11.5;

  const ticksAndLabels: string[] = [];
  for (let v = minA; v <= maxA + 0.001; v += step) {
    const x = toX(v);
    ticksAndLabels.push(
      `<line x1="${x.toFixed(1)}" y1="${axisY - 5}" x2="${x.toFixed(1)}" y2="${axisY + 5}" stroke="${stroke}" stroke-width="1.4" />`
    );
    const labelText = formatNumeralsByModeSSOT(Math.round(v * 10) / 10, numMode);
    ticksAndLabels.push(
      `<text data-furniture="1" x="${x.toFixed(1)}" y="${axisY + 18}" text-anchor="middle" font-size="${tickFontSize}" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${labelText}</text>`
    );
  }

  const boxesMarkup = isDouble && spec.secondarySeries
    ? [
        renderBoxRowSvg(
          { ...spec, labelArabic: spec.primarySeriesLabelArabic ?? "المجموعة 1" },
          32,
          24,
          axisY,
          toX,
          "#1D4ED8",
          "#EFF6FF",
          numMode,
          showDashes,
          10
        ),
        renderBoxRowSvg(
          spec.secondarySeries,
          82,
          24,
          axisY,
          toX,
          "#0F766E",
          "#F0FDFA",
          numMode,
          showDashes,
          10
        ),
      ].join("\n  ")
    : renderBoxRowSvg(spec, 34, 36, axisY, toX, stroke, "#F8FAFC", numMode, showDashes);

  const titleSvg = spec.titleArabic
    ? `<text x="${(width / 2).toFixed(1)}" y="19" text-anchor="middle" font-size="13.5" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${spec.titleArabic}</text>`
    : "";

  const xLabelSvg = spec.xLabelArabic
    ? `<text x="${(width / 2).toFixed(1)}" y="${height - 6}" text-anchor="middle" font-size="12" font-weight="800" font-family="system-ui, sans-serif" fill="${accent}">${spec.xLabelArabic}</text>`
    : "";

  return `
<svg xmlns="http://www.w3.org/2000/svg" dir="ltr" viewBox="0 0 ${width} ${height}" width="100%" height="100%" style="background-color: #ffffff;">
  ${titleSvg}
  ${boxesMarkup}
  <!-- خط الأعداد الرئيسي -->
  <line x1="${lineStartX}" y1="${axisY}" x2="${lineEndX}" y2="${axisY}" stroke="${stroke}" stroke-width="1.6" />
  ${arrows}
  <!-- التدريجات والأرقام -->
  ${ticksAndLabels.join("\n  ")}
  <!-- تسمية المحور الأفقي -->
  ${xLabelSvg}
</svg>`.trim();
}
