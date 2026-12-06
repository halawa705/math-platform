/**
 * @file frequency-table-svg-builder.ts
 * @description مصيّر جدول التوزيع التكراري كمتجه SVG ناصع للطباعة (المرحلة 4.3):
 * ينشئ جدولاً هندسياً مصفوفاً بخطوط منتظمة: صف المجموعات وصف التكرارات وعمود المجموع الكلي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (< 150 سطراً).
 */

import type { ParsedStatisticsSpec } from "./statistics-tag-parser";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_FREQUENCY_TABLE_SVG_BUILDER =
  "frequency_table_svg_builder" as const;

export function buildFrequencyTableSvgMarkup(
  spec: ParsedStatisticsSpec,
  numeralMode: NumeralDisplayMode = "western"
): string {
  const cats = spec.categories;
  const row0Header = spec.rowHeaders?.[0] || "المجموعات";
  const row1Header = spec.rowHeaders?.[1] || "التكرار";
  const hasExplicitTotalRow = cats.some((c) => /^المجموع/i.test(c.label.trim()));
  const isCumulative = cats.some((c) => /أقل\s*من|فأكثر|أكثر\s*من/i.test(c.label));
  const hasAlgebraicUnknown = cats.some((c) => {
    const dv = c.displayValue?.trim();
    return Boolean(dv && !/^-?\d+(?:\.\d+)?$/.test(dv));
  });
  const showAutoTotalCol =
    !spec.hideTotalColumn && !hasExplicitTotalRow && !isCumulative && !hasAlgebraicUnknown;

  const colWidths: number[] = [];
  const headerColW = Math.max(88, Math.min(132, Math.max(row0Header.length, row1Header.length) * 6 + 22));
  colWidths.push(headerColW);
  for (const item of cats) {
    const valStr = item.displayValue ?? String(item.value);
    const maxLen = Math.max(item.label.length, valStr.length);
    colWidths.push(Math.max(46, Math.min(82, maxLen * 6 + 18)));
  }
  if (showAutoTotalCol) colWidths.push(58);

  const tableWidth = colWidths.reduce((s, w) => s + w, 0);
  const startX = 8;
  const totalWidth = tableWidth + startX * 2;
  const headerHeight = 22;
  const rowHeight = 24;
  const totalHeight = headerHeight + rowHeight * 2 + 18;
  const startY = 24;
  const totalSum = cats.reduce((acc, c) => acc + (Number.isFinite(c.value) ? c.value : 0), 0);

  const formatCellToken = (raw: string): string => {
    const trimmed = raw.trim();
    const formatted = formatNumeralsByModeSSOT(trimmed, numeralMode);
    if (/^(?:[0-9٠-٩.]+\s*[-–]|[-–]?\s*[a-zA-Z][^\u0600-\u06FF]*|\.{3,}|[a-zA-Z0-9²³+\-*/.= ]+)$/.test(trimmed)) {
      return `<tspan direction="ltr" unicode-bidi="isolate">\u2066${formatted}\u2069</tspan>`;
    }
    return formatted;
  };

  const cellsSvg: string[] = [
    `<text x="${(totalWidth / 2).toFixed(1)}" y="16" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0F172A">${spec.titleArabic}</text>`,
    `<rect x="${startX}" y="${startY}" width="${tableWidth}" height="${rowHeight * 2}" fill="#FFFFFF" stroke="#475569" stroke-width="1.2" rx="4" />`,
    `<line x1="${startX}" y1="${startY + rowHeight}" x2="${startX + tableWidth}" y2="${startY + rowHeight}" stroke="#475569" stroke-width="1.0" />`,
  ];

  // رسم الأعمدة من اليمين إلى اليسار (RTL)
  let rightCursor = startX + tableWidth;
  const totalCols = colWidths.length;
  for (let c = 0; c < totalCols; c++) {
    const w = colWidths[c];
    const curX = rightCursor - w;
    rightCursor = curX;
    if (c > 0) {
      cellsSvg.push(
        `<line x1="${(curX + w).toFixed(1)}" y1="${startY}" x2="${(curX + w).toFixed(1)}" y2="${startY + rowHeight * 2}" stroke="#CBD5E1" stroke-width="0.9" />`
      );
    }
    const textX = (curX + w / 2).toFixed(1);

    if (c === 0) {
      cellsSvg.push(
        `<rect x="${curX + 0.5}" y="${startY + 0.5}" width="${w - 1}" height="${rowHeight * 2 - 1}" fill="#F8FAFC" opacity="0.95" />`,
        `<text x="${textX}" y="${startY + 15.5}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0F172A">${row0Header}</text>`,
        `<text x="${textX}" y="${startY + rowHeight + 15.5}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0F172A">${row1Header}</text>`
      );
    } else if (showAutoTotalCol && c === totalCols - 1) {
      cellsSvg.push(
        `<rect x="${curX + 0.5}" y="${startY + 0.5}" width="${w - 1}" height="${rowHeight * 2 - 1}" fill="#F1F5F9" opacity="0.95" />`,
        `<text x="${textX}" y="${startY + 15.5}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0F172A">المجموع</text>`,
        `<text x="${textX}" y="${startY + rowHeight + 15.5}" text-anchor="middle" font-size="10" font-weight="900" fill="#2563EB">${formatNumeralsByModeSSOT(totalSum, numeralMode)}</text>`
      );
    } else {
      const item = cats[c - 1];
      const valRaw = item.displayValue !== undefined ? item.displayValue : String(item.value);
      const isTotalCell = /^المجموع/i.test(item.label.trim());
      if (isTotalCell) {
        cellsSvg.push(
          `<rect x="${curX + 0.5}" y="${startY + 0.5}" width="${w - 1}" height="${rowHeight * 2 - 1}" fill="#F1F5F9" opacity="0.95" />`
        );
      }
      cellsSvg.push(
        `<text x="${textX}" y="${startY + 15.5}" text-anchor="middle" font-size="9.2" font-weight="800" fill="#1E293B">${formatCellToken(item.label)}</text>`,
        `<text x="${textX}" y="${startY + rowHeight + 15.5}" text-anchor="middle" font-size="9.5" font-weight="900" fill="${isTotalCell ? "#2563EB" : "#0F172A"}">${formatCellToken(valRaw || "...")}</text>`
      );
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" data-wide-freq-table="true" viewBox="0 0 ${totalWidth} ${totalHeight}" class="w-full h-auto select-none">${cellsSvg.join("")}</svg>`;
}
