/**
 * @file primary-grade6-bar-chart-svg-builder.ts
 * @description مصير متجهي نقي (Pure Vector SVG Builder) للتمثيل البياني بالأعمدة المنفصلة (Bar Chart):
 * يبني أعمدة متباعدة بمسافات منتظمة تعبر عن فئات نوعية أو عددية منفصلة مع ألوان مميزة
 * وتسميات المحاور والتكرارات وفق معايير كتاب الوزارة وسلاح التلميذ 6ب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 195 سطراً).
 */

import type { StatisticalBarChartSpec } from "../ssot/statistics-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_PRIMARY_GRADE6_BAR_CHART_SVG_BUILDER =
  "primary_grade6_bar_chart_svg_builder" as const;

export interface BarChartSvgOptions {
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly numeralMode?: NumeralDisplayMode;
  readonly strokeColorHex?: string;
  readonly omitDataGivenValues?: boolean;
}

const DEFAULT_BAR_COLORS = [
  "#10B981", // أخضر زمردي
  "#3B82F6", // أزرق سماوي
  "#F43F5E", // وردي/أحمر
  "#F59E0B", // برتقالي/كهرماني
  "#8B5CF6", // بنفسجي
  "#06B6D4", // تركواز
];

export function buildGrade6BarChartSvgMarkup(
  spec: StatisticalBarChartSpec,
  options: BarChartSvgOptions = {}
): string {
  const width = options.widthPx ?? 340;
  const height = options.heightPx ?? 200;
  const stroke = options.strokeColorHex ?? "#0F172A";
  const numMode = options.numeralMode ?? "western";

  const padLeft = 50;
  const padRight = 20;
  const padTop = 44;
  const padBottom = 38;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const baselineY = height - padBottom;

  const yMin =
    spec.yMin !== undefined && Number.isFinite(spec.yMin) && spec.yMin >= 0 ? spec.yMin : 0;
  const maxDataFreq = Math.max(...spec.bars.map((b) => b.frequency), yMin + 1);
  const rawYMax =
    spec.yMax ??
    (maxDataFreq - yMin <= 4 ? maxDataFreq + 1 : maxDataFreq - yMin <= 6 ? yMin + 6 : maxDataFreq <= 10 ? 10 : Math.ceil(maxDataFreq * 1.1));
  const rawSpan = Math.max(rawYMax - yMin, 1);
  const yStep =
    spec.yStep ??
    (rawSpan <= 6 ? 1 : rawSpan <= 14 ? 2 : rawSpan <= 35 ? 5 : rawSpan <= 70 ? 10 : rawSpan <= 150 ? 20 : Math.ceil(rawSpan / 6 / 5) * 5);
  const yMax = spec.yMax ?? yMin + Math.max(yStep, Math.ceil(rawSpan / yStep) * yStep);
  const yRange = Math.max(yMax - yMin, 1);

  // خطوط الشبكة الأفقية وتدريجات المحور الرأسي (معزولة LTR لمنع تداخل الأرقام مع المحور)
  const gridAndYTicks: string[] = [];
  for (let yVal = yMin; yVal <= yMax + 0.001; yVal += yStep) {
    const valClean = Math.round(yVal * 100) / 100;
    const yPx = baselineY - ((valClean - yMin) / yRange) * plotHeight;
    gridAndYTicks.push(
      `<line x1="${padLeft}" y1="${yPx.toFixed(1)}" x2="${(width - padRight).toFixed(1)}" y2="${yPx.toFixed(1)}" stroke="#E2E8F0" stroke-width="0.8" />`
    );
    const label = formatNumeralsByModeSSOT(valClean, numMode);
    gridAndYTicks.push(
      `<text data-furniture="1" x="${(padLeft - 8).toFixed(1)}" y="${(yPx + 3.5).toFixed(1)}" direction="ltr" unicode-bidi="isolate" text-anchor="end" font-size="9.5" font-weight="700" font-family="system-ui, sans-serif" fill="#475569">${label}</text>`
    );
  }

  // الأعمدة المتباعدة (Separated bars with gaps)
  const n = Math.max(spec.bars.length, 1);
  const slotWidth = plotWidth / n;
  const barWidth = Math.min(slotWidth * 0.62, 38);
  const barOffset = (slotWidth - barWidth) / 2;

  const barsSvg: string[] = [];
  const xLabelsSvg: string[] = [];

  spec.bars.forEach((bar, idx) => {
    const x = padLeft + idx * slotWidth + barOffset;
    const clampedFreq = Math.max(yMin, bar.frequency);
    const barH = ((clampedFreq - yMin) / yRange) * plotHeight;
    const y = baselineY - barH;
    const color = bar.barColorHex || DEFAULT_BAR_COLORS[idx % DEFAULT_BAR_COLORS.length];

    if (bar.frequency > yMin) {
      const safeLabelAttr = ` data-bar-label="${bar.categoryLabel.replace(/"/g, "&quot;")}"`;
      const givenAttr = options.omitDataGivenValues ? "" : ` data-given-values="${bar.frequency}"${safeLabelAttr}`;
      barsSvg.push(
        `<rect${givenAttr} x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barH.toFixed(1)}" fill="${color}" stroke="${stroke}" stroke-width="1.2" rx="1.5" opacity="0.9" />`
      );
      if (!options.omitDataGivenValues) {
        const valLabel = formatNumeralsByModeSSOT(bar.frequency, numMode);
        barsSvg.push(
          `<text x="${(x + barWidth / 2).toFixed(1)}" y="${Math.max(padTop - 2, y - 4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${valLabel}</text>`
        );
      }
    }

    // تسمية الفئة أسفل العمود (مع التفاف بسيط إن كانت كلمتين وتوطين الأرقام)
    const midX = x + barWidth / 2;
    const catLabelFmt = formatNumeralsByModeSSOT(bar.categoryLabel, numMode);
    const words = catLabelFmt.trim().split(/\s+/);
    if (words.length >= 2 && catLabelFmt.length > 7) {
      const line1 = words.slice(0, Math.ceil(words.length / 2)).join(" ");
      const line2 = words.slice(Math.ceil(words.length / 2)).join(" ");
      xLabelsSvg.push(
        `<text x="${midX.toFixed(1)}" y="${(baselineY + 12).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="system-ui, sans-serif" fill="${stroke}">${line1}</text>` +
        `<text x="${midX.toFixed(1)}" y="${(baselineY + 21).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="system-ui, sans-serif" fill="${stroke}">${line2}</text>`
      );
    } else {
      xLabelsSvg.push(
        `<text x="${midX.toFixed(1)}" y="${(baselineY + 15).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${catLabelFmt}</text>`
      );
    }
  });

  const titleSvg = spec.titleArabic
    ? `<text x="${(width / 2).toFixed(1)}" y="15" direction="rtl" unicode-bidi="embed" text-anchor="middle" font-size="11.5" font-weight="800" font-family="system-ui, sans-serif" fill="${stroke}">${formatNumeralsByModeSSOT(spec.titleArabic, numMode)}</text>`
    : "";

  const xLabelSvg = spec.xLabelArabic
    ? `<text x="${(width / 2).toFixed(1)}" y="${height - 4}" direction="rtl" unicode-bidi="embed" text-anchor="middle" font-size="10" font-weight="700" font-family="system-ui, sans-serif" fill="#0D9488">${formatNumeralsByModeSSOT(spec.xLabelArabic, numMode)}</text>`
    : "";

  const yLabelSvg = spec.yLabelArabic
    ? `<text x="${padLeft}" y="31" direction="rtl" unicode-bidi="embed" text-anchor="middle" font-size="9.5" font-weight="700" font-family="system-ui, sans-serif" fill="#0D9488">${formatNumeralsByModeSSOT(spec.yLabelArabic, numMode)}</text>`
    : "";

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%" direction="ltr"${yMin > 0 ? ` data-y-min="${yMin}"` : ""} style="background-color: #ffffff;">
  ${titleSvg}
  ${yLabelSvg}
  <!-- خطوط الشبكة وتدريجات المحور الرأسي -->
  ${gridAndYTicks.join("\n  ")}
  <!-- الأعمدة البيانية المتباعدة -->
  ${barsSvg.join("\n  ")}
  <!-- المحور الأفقي والرأسي -->
  <line x1="${padLeft}" y1="${padTop - 4}" x2="${padLeft}" y2="${baselineY}" stroke="${stroke}" stroke-width="1.4" />
  <line x1="${padLeft}" y1="${baselineY}" x2="${(width - padRight).toFixed(1)}" y2="${baselineY}" stroke="${stroke}" stroke-width="1.4" />
  <!-- تسميات الفئات والمحور الأفقي -->
  ${xLabelsSvg.join("\n  ")}
  ${xLabelSvg}
</svg>`.trim();
}
