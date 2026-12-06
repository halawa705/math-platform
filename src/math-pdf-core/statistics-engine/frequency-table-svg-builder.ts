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
  const extraRowCount = cats.some((c) => (c.extraDisplayValues?.length ?? 0) > 0) ? 1 : 0;
  const row2Header = spec.rowHeaders?.[2] || "التكرار 2";
  const totalDataRows = 2 + extraRowCount;
  const hasExplicitTotalRow = cats.some((c) => /^المجموع/i.test(c.label.trim()));
  const isCumulative = cats.some((c) => /أقل\s*من|فأكثر|أكثر\s*من/i.test(c.label));
  const hasAlgebraicUnknown = cats.some((c) => {
    const dv = c.displayValue?.trim();
    return Boolean(dv && !/^-?\d+(?:\.\d+)?$/.test(dv));
  });
  const showAutoTotalCol =
    !spec.hideTotalColumn && !hasExplicitTotalRow && !isCumulative && !hasAlgebraicUnknown;

  const colWidths: number[] = [];
  const maxHdrLen = extraRowCount > 0
    ? Math.max(row0Header.length, row1Header.length, row2Header.length)
    : Math.max(row0Header.length, row1Header.length);
  const headerColW = Math.max(96, Math.min(148, maxHdrLen * 6.5 + 24));
  colWidths.push(headerColW);
  for (const item of cats) {
    const valStr = item.displayValue ?? String(item.value);
    const extraStr = item.extraDisplayValues?.[0] ?? "";
    const maxLen = Math.max(item.label.length, valStr.length, extraStr.length);
    colWidths.push(Math.max(54, Math.min(90, maxLen * 6.8 + 20)));
  }
  if (showAutoTotalCol) colWidths.push(64);

  const tableWidth = colWidths.reduce((s, w) => s + w, 0);
  const startX = 8;
  const totalWidth = tableWidth + startX * 2;
  const headerHeight = 24;
  const rowHeight = 27;
  const startY = 26;
  const totalHeight = headerHeight + rowHeight * totalDataRows + 16;
  const totalSum = cats.reduce((acc, c) => acc + (Number.isFinite(c.value) ? c.value : 0), 0);
  const extraTotalSum = extraRowCount > 0
    ? cats.reduce((acc, c) => {
        const n = Number(c.extraDisplayValues?.[0]);
        return acc + (Number.isFinite(n) ? n : 0);
      }, 0)
    : 0;

  const formatCellToken = (raw: string): string => {
    const trimmed = raw.trim();
    const formatted = formatNumeralsByModeSSOT(trimmed, numeralMode);
    if (/^(?:[0-9٠-٩.]+\s*[-–]|[-–]?\s*[a-zA-Z][^\u0600-\u06FF]*|\.{3,}|[a-zA-Z0-9²³+\-*/.= ]+)$/.test(trimmed)) {
      return `<tspan direction="ltr" unicode-bidi="isolate">\u2066${formatted}\u2069</tspan>`;
    }
    return formatted;
  };

  const cellsSvg: string[] = [
    `<text x="${(totalWidth / 2).toFixed(1)}" y="17" text-anchor="middle" font-size="11.5" font-weight="900" fill="#0F172A">${spec.titleArabic}</text>`,
    `<rect x="${startX}" y="${startY}" width="${tableWidth}" height="${rowHeight * totalDataRows}" fill="#FFFFFF" stroke="#475569" stroke-width="1.2" rx="4" />`,
    `<line x1="${startX}" y1="${startY + rowHeight}" x2="${startX + tableWidth}" y2="${startY + rowHeight}" stroke="#475569" stroke-width="1.0" />`,
    ...(extraRowCount > 0
      ? [`<line x1="${startX}" y1="${startY + rowHeight * 2}" x2="${startX + tableWidth}" y2="${startY + rowHeight * 2}" stroke="#475569" stroke-width="1.0" />`]
      : []),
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
        `<line x1="${(curX + w).toFixed(1)}" y1="${startY}" x2="${(curX + w).toFixed(1)}" y2="${startY + rowHeight * totalDataRows}" stroke="#CBD5E1" stroke-width="0.9" />`
      );
    }
    const textX = (curX + w / 2).toFixed(1);

    if (c === 0) {
      cellsSvg.push(
        `<rect x="${curX + 0.5}" y="${startY + 0.5}" width="${w - 1}" height="${rowHeight * totalDataRows - 1}" fill="#F8FAFC" opacity="0.95" />`,
        `<text x="${textX}" y="${startY + 17}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0F172A">${row0Header}</text>`,
        `<text x="${textX}" y="${startY + rowHeight + 17}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0F172A">${row1Header}</text>`
      );
      if (extraRowCount > 0) {
        cellsSvg.push(
          `<text x="${textX}" y="${startY + rowHeight * 2 + 17}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0F172A">${row2Header}</text>`
        );
      }
    } else if (showAutoTotalCol && c === totalCols - 1) {
      cellsSvg.push(
        `<rect x="${curX + 0.5}" y="${startY + 0.5}" width="${w - 1}" height="${rowHeight * totalDataRows - 1}" fill="#F1F5F9" opacity="0.95" />`,
        `<text x="${textX}" y="${startY + 17}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0F172A">المجموع</text>`,
        `<text x="${textX}" y="${startY + rowHeight + 17}" text-anchor="middle" font-size="11" font-weight="900" fill="#2563EB">${formatNumeralsByModeSSOT(totalSum, numeralMode)}</text>`
      );
      if (extraRowCount > 0) {
        cellsSvg.push(
          `<text x="${textX}" y="${startY + rowHeight * 2 + 17}" text-anchor="middle" font-size="11" font-weight="900" fill="#2563EB">${formatNumeralsByModeSSOT(extraTotalSum, numeralMode)}</text>`
        );
      }
    } else {
      const item = cats[c - 1];
      const valRaw = item.displayValue !== undefined ? item.displayValue : String(item.value);
      const isTotalCell = /^المجموع/i.test(item.label.trim());
      if (isTotalCell) {
        cellsSvg.push(
          `<rect x="${curX + 0.5}" y="${startY + 0.5}" width="${w - 1}" height="${rowHeight * totalDataRows - 1}" fill="#F1F5F9" opacity="0.95" />`
        );
      }
      cellsSvg.push(
        `<text x="${textX}" y="${startY + 17}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#1E293B">${formatCellToken(item.label)}</text>`,
        `<text x="${textX}" y="${startY + rowHeight + 17}" text-anchor="middle" font-size="11" font-weight="900" fill="${isTotalCell ? "#2563EB" : "#0F172A"}">${formatCellToken(valRaw || "...")}</text>`
      );
      if (extraRowCount > 0) {
        const extraRaw = item.extraDisplayValues?.[0] ?? "";
        cellsSvg.push(
          `<text x="${textX}" y="${startY + rowHeight * 2 + 17}" text-anchor="middle" font-size="11" font-weight="900" fill="${isTotalCell ? "#2563EB" : "#0F172A"}">${formatCellToken(extraRaw || "...")}</text>`
        );
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" data-wide-freq-table="true" viewBox="0 0 ${totalWidth} ${totalHeight}" class="w-full h-auto select-none">${cellsSvg.join("")}</svg>`;
}
