/**
 * @file primary-grade6-histogram-svg-builder.ts
 * @description مصير متجهي نقي (Pure Vector SVG Builder) للمدرج التكراري (Histogram):
 * يبني أعمدة متلاصقة تماماً (Contiguous Bars) تعبر عن فترات متصلة وشبكة خطوط أفقية
 * مع تسميات الفترات والتكرارات وفق معايير كتاب الوزارة وسلاح التلميذ 6ب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 195 سطراً).
 */

import type { StatisticalHistogramSpec } from "../ssot/statistics-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_PRIMARY_GRADE6_HISTOGRAM_SVG_BUILDER =
  "primary_grade6_histogram_svg_builder" as const;

export interface HistogramSvgOptions {
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly numeralMode?: NumeralDisplayMode;
  readonly strokeColorHex?: string;
  readonly barFillHex?: string;
  readonly barStrokeHex?: string;
}

export function buildGrade6HistogramSvgMarkup(
  spec: StatisticalHistogramSpec,
  options: HistogramSvgOptions = {}
): string {
  const hasModeCross = Boolean(spec.showModeCross && spec.intervals.length >= 2);
  const width = options.widthPx ?? 340;
  const height = options.heightPx ?? (hasModeCross ? 214 : 200);
  const stroke = options.strokeColorHex ?? "#0F172A";
  const barFill = options.barFillHex ?? "#DDD6FE";
  const barStroke = options.barStrokeHex ?? "#6D28D9";
  const numMode = options.numeralMode ?? "western";

  const padLeft = 50;
  const padRight = 20;
  const padTop = 32;
  const padBottom = hasModeCross ? 50 : 38;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const baselineY = height - padBottom;

  const maxDataFreq = Math.max(...spec.intervals.map((i) => i.frequency), 1);
  const rawYMax = spec.yMax ?? (maxDataFreq <= 6 ? 6 : maxDataFreq <= 10 ? 10 : Math.ceil(maxDataFreq * 1.1));
  const yStep =
    spec.yStep ??
    (rawYMax <= 6 ? 1 : rawYMax <= 14 ? 2 : rawYMax <= 35 ? 5 : rawYMax <= 70 ? 10 : rawYMax <= 150 ? 20 : Math.ceil(rawYMax / 6 / 5) * 5);
  const yMax = spec.yMax ?? Math.ceil(rawYMax / yStep) * yStep;

  // خطوط الشبكة الأفقية وتدريجات المحور الرأسي (التكرار)
  const gridAndYTicks: string[] = [];
  for (let yVal = 0; yVal <= yMax; yVal += yStep) {
    const yPx = baselineY - (yVal / yMax) * plotHeight;
    // خط شبكة أفقي خفيف
    gridAndYTicks.push(
      `<line x1="${padLeft}" y1="${yPx.toFixed(1)}" x2="${(width - padRight).toFixed(1)}" y2="${yPx.toFixed(1)}" stroke="#E2E8F0" stroke-width="0.8" />`
    );
    // رقم التدريج الرأسي معزولاً LTR
    const label = formatNumeralsByModeSSOT(yVal, numMode);
    gridAndYTicks.push(
      `<text data-furniture="1" x="${(padLeft - 8).toFixed(1)}" y="${(yPx + 4).toFixed(1)}" direction="ltr" unicode-bidi="isolate" text-anchor="end" font-size="11.5" font-weight="800" font-family="system-ui, sans-serif" fill="#475569">${label}</text>`
    );
  }

  // الأعمدة المتلاصقة للفترات (Zero gap) وحدود الفئات المصرية عند الحواف إن كانت منتظمة بصيغة "10-"
  const n = Math.max(spec.intervals.length, 1);
  const barWidth = plotWidth / n;

  const parsedLowers = spec.intervals.map((iv) => {
    const m = iv.intervalLabel.trim().match(/^(\d+(?:\.\d+)?)\s*[-–]\s*$/);
    return m ? Number(m[1]) : NaN;
  });
  const classStep = parsedLowers.length >= 2 ? parsedLowers[1] - parsedLowers[0] : NaN;
  const useBarEdgeBoundaries =
    spec.intervals.length >= 2 &&
    Number.isFinite(classStep) &&
    classStep > 0 &&
    parsedLowers.every(
      (v, idx) => Number.isFinite(v) && (idx === 0 || Math.abs((v - parsedLowers[idx - 1]) - classStep) < 1e-6)
    );

  const edgeGridSvg: string[] = [];
  if (useBarEdgeBoundaries) {
    for (let eIdx = 0; eIdx <= n; eIdx++) {
      const edgeX = padLeft + eIdx * barWidth;
      edgeGridSvg.push(
        `<line x1="${edgeX.toFixed(1)}" y1="${padTop}" x2="${edgeX.toFixed(1)}" y2="${baselineY}" stroke="#F1F5F9" stroke-width="0.7" />`
      );
    }
  }

  const barsSvg: string[] = [];
  const xLabelsSvg: string[] = [];

  spec.intervals.forEach((interval, idx) => {
    const x = padLeft + idx * barWidth;
    const barH = (interval.frequency / yMax) * plotHeight;
    const y = baselineY - barH;

    if (interval.frequency > 0) {
      barsSvg.push(
        `<rect data-given-values="${interval.frequency}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barH.toFixed(1)}" fill="${barFill}" stroke="${barStroke}" stroke-width="1.3" opacity="0.9" />`
      );
    }

    if (!useBarEdgeBoundaries) {
      const midX = x + barWidth / 2;
      const cleanLabel = formatNumeralsByModeSSOT(interval.intervalLabel.replace(/\s+/g, ""), numMode);
      xLabelsSvg.push(
        `<text data-given-values="${interval.frequency}" x="${midX.toFixed(1)}" y="${(baselineY + 16).toFixed(1)}" text-anchor="middle" direction="ltr" unicode-bidi="isolate" font-size="${n > 6 ? 10 : 11}" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${cleanLabel}</text>`
      );
    }
  });

  if (useBarEdgeBoundaries) {
    const boundaries = [...parsedLowers, Math.round((parsedLowers[n - 1] + classStep) * 1000) / 1000];
    boundaries.forEach((bVal, eIdx) => {
      const edgeX = padLeft + eIdx * barWidth;
      const freqAttr = eIdx < n ? ` data-given-values="${spec.intervals[eIdx].frequency}"` : "";
      xLabelsSvg.push(
        `<line x1="${edgeX.toFixed(1)}" y1="${baselineY}" x2="${edgeX.toFixed(1)}" y2="${(baselineY + 4).toFixed(1)}" stroke="${stroke}" stroke-width="1.2" />`,
        `<text${freqAttr} x="${edgeX.toFixed(1)}" y="${(baselineY + 16).toFixed(1)}" text-anchor="middle" direction="ltr" unicode-bidi="isolate" font-size="${n > 6 ? 10 : 11}" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${formatNumeralsByModeSSOT(bVal, numMode)}</text>`
      );
    });
  }

  // خطوط تقاطع المنوال inside أعلى عمود (مقررة في 2ع)
  let modeCrossSvg = "";
  if (spec.showModeCross && spec.intervals.length >= 2) {
    let peakIdx = 0;
    for (let i = 1; i < spec.intervals.length; i++) {
      if (spec.intervals[i].frequency > spec.intervals[peakIdx].frequency) peakIdx = i;
    }
    const peakFreq = spec.intervals[peakIdx].frequency;
    if (peakFreq > 0) {
      const prevFreq = peakIdx > 0 ? spec.intervals[peakIdx - 1].frequency : 0;
      const nextFreq = peakIdx < spec.intervals.length - 1 ? spec.intervals[peakIdx + 1].frequency : 0;
      const xL = padLeft + peakIdx * barWidth;
      const xR = xL + barWidth;
      const yPeak = baselineY - (peakFreq / yMax) * plotHeight;
      const yPrev = baselineY - (prevFreq / yMax) * plotHeight;
      const yNext = baselineY - (nextFreq / yMax) * plotHeight;
      const d1 = Math.max(0.01, peakFreq - prevFreq);
      const d2 = Math.max(0.01, peakFreq - nextFreq);
      const modeX = xL + (d1 / (d1 + d2)) * barWidth;
      const tCross = (modeX - xL) / barWidth;
      const modeY = yPeak + tCross * (yNext - yPeak);
      modeCrossSvg =
        `<line x1="${xL.toFixed(1)}" y1="${yPeak.toFixed(1)}" x2="${xR.toFixed(1)}" y2="${yNext.toFixed(1)}" stroke="#DC2626" stroke-width="1.3" />` +
        `<line x1="${xR.toFixed(1)}" y1="${yPeak.toFixed(1)}" x2="${xL.toFixed(1)}" y2="${yPrev.toFixed(1)}" stroke="#DC2626" stroke-width="1.3" />` +
        `<line x1="${modeX.toFixed(1)}" y1="${modeY.toFixed(1)}" x2="${modeX.toFixed(1)}" y2="${baselineY}" stroke="#DC2626" stroke-width="1.2" stroke-dasharray="3,2" />` +
        `<circle cx="${modeX.toFixed(1)}" cy="${modeY.toFixed(1)}" r="2.6" fill="#DC2626" />` +
        `<text x="${modeX.toFixed(1)}" y="${(baselineY + 27).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="800" fill="#DC2626">المنوال</text>`;
    }
  }

  const titleSvg = spec.titleArabic
    ? `<text x="${(width / 2).toFixed(1)}" y="18" direction="rtl" unicode-bidi="embed" text-anchor="middle" font-size="13" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${spec.titleArabic}</text>`
    : "";

  const xLabelSvg = spec.xLabelArabic
    ? `<text x="${(width / 2).toFixed(1)}" y="${height - 5}" direction="rtl" unicode-bidi="embed" text-anchor="middle" font-size="11.5" font-weight="800" font-family="system-ui, sans-serif" fill="#0D9488">${spec.xLabelArabic}</text>`
    : "";

  const yLabelSvg = spec.yLabelArabic
    ? `<text x="${padLeft + 34}" y="${padTop - 8}" direction="rtl" unicode-bidi="embed" text-anchor="middle" font-size="11.5" font-weight="800" font-family="system-ui, sans-serif" fill="#0D9488">${spec.yLabelArabic}</text>`
    : "";

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%" direction="ltr" style="background-color: #ffffff;">
  ${titleSvg}
  ${yLabelSvg}
  <!-- خطوط الشبكة وتدريجات المحور الرأسي -->
  ${gridAndYTicks.join("\n  ")}
  ${edgeGridSvg.join("\n  ")}
  <!-- الأعمدة المتلاصقة للمدرج التكراري -->
  ${barsSvg.join("\n  ")}
  ${modeCrossSvg}
  <!-- المحور الأفقي والرأسي -->
  <line x1="${padLeft}" y1="${padTop - 4}" x2="${padLeft}" y2="${baselineY}" stroke="${stroke}" stroke-width="1.4" />
  <line x1="${padLeft}" y1="${baselineY}" x2="${(width - padRight).toFixed(1)}" y2="${baselineY}" stroke="${stroke}" stroke-width="1.4" />
  <!-- تسميات الفترات والمحور الأفقي -->
  ${xLabelsSvg.join("\n  ")}
  ${xLabelSvg}
</svg>`.trim();
}
