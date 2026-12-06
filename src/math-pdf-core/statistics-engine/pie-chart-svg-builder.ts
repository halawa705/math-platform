/**
 * @file pie-chart-svg-builder.ts
 * @description مصيّر القطاعات الدائرية كمتجه SVG حتمي للطباعة (المرحلة 4.4):
 * يحسب زوايا القطاعات بدقة 360° ويرسم أقواس الدائرة مع ملصقات النسب المئوية ودليل الألوان.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (< 150 سطراً).
 */

import type { ParsedStatisticsSpec } from "./statistics-tag-parser";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_PIE_CHART_SVG_BUILDER = "pie_chart_svg_builder" as const;

const SLICE_COLORS = [
  "#2563EB", // أزرق
  "#059669", // زمردي
  "#D97706", // كهرماني
  "#7C3AED", // بنفسجي
  "#E11D48", // ياقوتي
  "#0891B2", // سماوي
  "#475569", // أردوازي
];

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function truncateLegendLabel(label: string, maxChars = 16): string {
  const cleaned = label.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, maxChars - 1).trimEnd()}…`;
}

export function buildPieChartSvgMarkup(
  spec: ParsedStatisticsSpec,
  numeralMode: NumeralDisplayMode = "western"
): string {
  const width = 360;
  const rowStep = 26;
  const height = Math.max(212, 56 + spec.categories.length * rowStep);
  const cx = 76;
  const cy = Math.round(height / 2) + 10;
  const r = 62;

  const angleSum = spec.categories.reduce((acc, c) => acc + (c.angleDeg ?? 0), 0);
  const hasAllAngles =
    spec.categories.length > 0 &&
    spec.categories.every((c) => typeof c.angleDeg === "number" && c.angleDeg > 0) &&
    angleSum > 0;
  const totalSum = spec.categories.reduce((acc, c) => acc + c.value, 0) || 1;
  const isPercentScale =
    spec.categories.some((c) => c.percentage !== undefined) ||
    Math.abs(totalSum - 100) <= 1.5;
  const isAngleValueScale = !hasAllAngles && Math.abs(totalSum - 360) <= 1.5;

  const slicesSvg: string[] = [];
  const legendSvg: string[] = [];

  let currentAngle = -Math.PI / 2; // البدء من أعلى الدائرة (12:00)

  // عنوان الرسم
  slicesSvg.push(
    `<text x="${(width / 2).toFixed(1)}" y="20" direction="rtl" unicode-bidi="embed" text-anchor="middle" font-size="12.5" font-weight="900" fill="#0F172A">${escapeXml(spec.titleArabic)}</text>`
  );

  const legendStartY = Math.max(46, Math.round(cy - (spec.categories.length * rowStep) / 2) + 4);
  const hasAnyArabicLabel = spec.categories.some((c) => /[\u0600-\u06FF]/.test(c.label));
  const valueColX = hasAnyArabicLabel ? 214 : 276;

  spec.categories.forEach((cat, idx) => {
    const fraction = cat.percentage !== undefined
      ? cat.percentage / 100
      : cat.angleDeg !== undefined
      ? cat.angleDeg / 360
      : cat.value / totalSum;

    const angleSweep = fraction * 2 * Math.PI;
    const endAngle = currentAngle + angleSweep;
    const color = SLICE_COLORS[idx % SLICE_COLORS.length];

    if (fraction >= 0.9999) {
      slicesSvg.push(
        `<circle data-given-values="${cat.value}" cx="${cx}" cy="${cy}" r="${r}" fill="${color}" stroke="#FFFFFF" stroke-width="1.2" opacity="0.92" />`
      );
    } else {
      const x1 = cx + r * Math.cos(currentAngle);
      const y1 = cy + r * Math.sin(currentAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const largeArc = angleSweep > Math.PI ? 1 : 0;

      // قوس القطاع الدائري
      const pathD = `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
      slicesSvg.push(
        `<path data-given-values="${cat.value}" d="${pathD}" fill="${color}" stroke="#FFFFFF" stroke-width="1.2" opacity="0.92" />`
      );
    }

    // ملصق النسبة أو الزاوية داخل القطاع بخط أكبر وأوضح
    const pctSign = numeralMode === "western" ? "%" : "٪";
    const isAngleMode = hasAllAngles || isAngleValueScale;
    if (fraction >= 0.07) {
      const midA = currentAngle + angleSweep / 2;
      const distFactor = fraction < 0.13 ? 0.68 : 0.61;
      const fontSize = fraction < 0.13 ? "9.5" : isAngleMode ? "10.5" : "11";
      const lx = cx + (r * distFactor) * Math.cos(midA);
      const ly = cy + (r * distFactor) * Math.sin(midA);
      const sliceLabelText = isAngleMode
        ? `${formatNumeralsByModeSSOT(cat.angleDeg ?? cat.value, numeralMode)}°`
        : `${formatNumeralsByModeSSOT(cat.percentage !== undefined ? cat.percentage : Math.round(fraction * 100), numeralMode)}${pctSign}`;

      slicesSvg.push(
        `<text x="${lx.toFixed(1)}" y="${(ly + 3.8).toFixed(1)}" direction="ltr" unicode-bidi="isolate" text-anchor="middle" font-size="${fontSize}" font-weight="900" fill="#FFFFFF">\u2066${sliceLabelText}\u2069</text>`
      );
    }

    // عنصر في دليل الألوان (Legend) على اليمين في عمودين منفصلين لمنع أي تداخل مع المربع الملون أو عكس الفترات
    const legY = legendStartY + idx * rowStep;
    const pctRounded = Math.round(fraction * 100);
    const valueSuffix = cat.percentage !== undefined
      ? `${formatNumeralsByModeSSOT(cat.percentage, numeralMode)}${pctSign}`
      : cat.angleDeg !== undefined
      ? `${formatNumeralsByModeSSOT(cat.angleDeg, numeralMode)}°`
      : isPercentScale
      ? `${formatNumeralsByModeSSOT(cat.value, numeralMode)}${pctSign}`
      : isAngleValueScale
      ? `${formatNumeralsByModeSSOT(cat.value, numeralMode)}°`
      : `${formatNumeralsByModeSSOT(cat.value, numeralMode)} · ${formatNumeralsByModeSSOT(pctRounded, numeralMode)}${pctSign}`;
    const displayLabel = escapeXml(truncateLegendLabel(cat.label));
    const formattedCatLabel = formatNumeralsByModeSSOT(displayLabel, numeralMode);
    const isArabicLabel = /[\u0600-\u06FF]/.test(displayLabel);
    const labelTextEl = isArabicLabel
      ? `<text x="332" y="${legY + 10.5}" direction="rtl" unicode-bidi="embed" text-anchor="start" font-size="11.5" font-weight="800" fill="#1E293B">${formattedCatLabel}</text>`
      : `<text x="332" y="${legY + 10.5}" direction="ltr" text-anchor="end" font-size="11.5" font-weight="800" fill="#1E293B">${formattedCatLabel}</text>`;
    const valueTextEl = `<text x="${valueColX}" y="${legY + 10.5}" direction="ltr" unicode-bidi="isolate" text-anchor="end" font-size="10.5" font-weight="800" fill="#475569">(${valueSuffix})</text>`;

    legendSvg.push(
      `<rect x="339" y="${legY}" width="13" height="13" rx="3" fill="${color}" />` +
      labelTextEl +
      valueTextEl
    );

    currentAngle = endAngle;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="w-full h-auto select-none">${slicesSvg.join("")}${legendSvg.join("")}</svg>`;
}
