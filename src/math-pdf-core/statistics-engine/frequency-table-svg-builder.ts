/**
 * @file frequency-table-svg-builder.ts
 * @description مصيّر جدول التوزيع التكراري وجداول البيانات كمتجه SVG ناصع للطباعة:
 * - يدعم أي عدد من الصفوف/الأعمدة (بما في ذلك جداول إكمال الطالب ذات 3–6 أعمدة فارغة دون حذف أي عمود).
 * - يعزل فترات المجموعات (مثل 35- و0-) بـ LTR صريح على عنصر text نفسه لمنع انقلابها إلى -35 في الطباعة.
 * - يدعم إظهار المجموع الكلي المعلوم عند وجود تكرارات رمزية (k أو a, b)، ويمنع اختلاق «المجموع | 0» لجداول الإكمال.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (<= 175 سطراً).
 */

import type { ParsedStatisticsSpec } from "./statistics-tag-parser";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_FREQUENCY_TABLE_SVG_BUILDER =
  "frequency_table_svg_builder" as const;

const CLASS_INTERVAL_TOKEN_RE = /^[0-9٠-٩]+(?:\.[0-9٠-٩]+)?\s*[-–]$/;
const LTR_MATH_OR_NUM_TOKEN_RE =
  /^(?:[0-9٠-٩.]+\s*[-–]|[-–]?\s*[a-zA-Z][^\u0600-\u06FF]*|\.{3,}|[a-zA-Z0-9٠-٩²³+\-*/.=·̄\u0304() ]+)$/;

function buildCellTextElement(params: {
  readonly raw: string;
  readonly x: string;
  readonly y: number;
  readonly fontSize: string;
  readonly fontWeight: string;
  readonly fill: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly preserveBlank?: boolean;
}): string {
  const trimmed = params.raw.trim();
  if (!trimmed) {
    return params.preserveBlank
      ? ""
      : `<text x="${params.x}" y="${params.y}" text-anchor="middle" font-size="${params.fontSize}" font-weight="${params.fontWeight}" fill="#94A3B8">...</text>`;
  }
  const formatted = formatNumeralsByModeSSOT(trimmed, params.numeralMode);
  if (CLASS_INTERVAL_TOKEN_RE.test(trimmed)) {
    const cleanInterval = formatted.replace(/\s+/g, "");
    return `<text x="${params.x}" y="${params.y}" text-anchor="middle" direction="ltr" unicode-bidi="bidi-override" font-size="${params.fontSize}" font-weight="${params.fontWeight}" fill="${params.fill}">${cleanInterval}</text>`;
  }
  if (LTR_MATH_OR_NUM_TOKEN_RE.test(trimmed)) {
    return `<text x="${params.x}" y="${params.y}" text-anchor="middle" direction="ltr" unicode-bidi="isolate" font-size="${params.fontSize}" font-weight="${params.fontWeight}" fill="${params.fill}">${formatted}</text>`;
  }
  return `<text x="${params.x}" y="${params.y}" text-anchor="middle" font-size="${params.fontSize}" font-weight="${params.fontWeight}" fill="${params.fill}">${formatted}</text>`;
}

export function buildFrequencyTableSvgMarkup(
  spec: ParsedStatisticsSpec,
  numeralMode: NumeralDisplayMode = "western"
): string {
  const cats = spec.categories;
  const maxExtrasInCats = cats.reduce(
    (mx, c) => Math.max(mx, c.extraDisplayValues?.length ?? 0),
    0
  );
  const extraRowCount = Math.max(0, (spec.rowHeaders?.length ?? 2) - 2, maxExtrasInCats);
  const totalDataRows = 2 + extraRowCount;

  const rowHeaders: string[] = [];
  for (let r = 0; r < totalDataRows; r++) {
    const fallback = r === 0 ? "المجموعات" : r === 1 ? "التكرار" : `التكرار ${r}`;
    rowHeaders.push(spec.rowHeaders?.[r] || fallback);
  }

  const hasExplicitTotalRow = cats.some((c) => /^المجموع/i.test(c.label.trim()));
  const isCumulative = cats.some((c) => /أقل\s*من|فأكثر|أكثر\s*من/i.test(c.label));
  const hasAlgebraicUnknown = cats.some((c) => {
    const dv = c.displayValue?.trim();
    return Boolean(dv && !/^-?\d+(?:\.\d+)?$/.test(dv));
  });
  const hasBlankDataCells = cats.some((c) => {
    if (c.displayValue !== undefined && c.displayValue.trim() === "") return true;
    return (c.extraDisplayValues ?? []).some((ev) => ev.trim() === "");
  });
  const hasExplicitTotalOverride = Boolean(spec.explicitTotalValue?.trim());
  const showAutoTotalCol =
    hasExplicitTotalOverride ||
    (!spec.hideTotalColumn && !hasExplicitTotalRow && !isCumulative && !hasAlgebraicUnknown && !hasBlankDataCells);
  const preserveBlankCells = Boolean(spec.hideTotalColumn && hasBlankDataCells);

  const colWidths: number[] = [];
  const maxHdrLen = Math.max(...rowHeaders.map((h) => h.length), 6);
  const headerColW = Math.max(96, Math.min(156, maxHdrLen * 6.6 + 24));
  colWidths.push(headerColW);
  for (const item of cats) {
    const vals = [item.label, item.displayValue ?? String(item.value), ...(item.extraDisplayValues ?? [])];
    const maxLen = Math.max(...vals.map((v) => v.length), 2);
    colWidths.push(Math.max(54, Math.min(92, maxLen * 6.8 + 20)));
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
  const extraTotals: Array<number | null> = [];
  for (let eIdx = 0; eIdx < extraRowCount; eIdx++) {
    let allNumeric = cats.length > 0;
    let sum = 0;
    for (const c of cats) {
      const raw = (c.extraDisplayValues?.[eIdx] ?? "").trim();
      const n = Number(raw);
      if (!raw || !Number.isFinite(n)) {
        allNumeric = false;
        break;
      }
      sum += n;
    }
    extraTotals.push(allNumeric ? sum : null);
  }

  const cellsSvg: string[] = [
    `<text x="${(totalWidth / 2).toFixed(1)}" y="17" text-anchor="middle" font-size="11.5" font-weight="900" fill="#0F172A">${spec.titleArabic}</text>`,
    `<rect x="${startX}" y="${startY}" width="${tableWidth}" height="${rowHeight * totalDataRows}" fill="#FFFFFF" stroke="#475569" stroke-width="1.2" rx="4" />`,
  ];
  for (let r = 1; r < totalDataRows; r++) {
    cellsSvg.push(
      `<line x1="${startX}" y1="${startY + rowHeight * r}" x2="${startX + tableWidth}" y2="${startY + rowHeight * r}" stroke="#475569" stroke-width="1.0" />`
    );
  }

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
        `<rect x="${curX + 0.5}" y="${startY + 0.5}" width="${w - 1}" height="${rowHeight * totalDataRows - 1}" fill="#F8FAFC" opacity="0.95" />`
      );
      for (let r = 0; r < totalDataRows; r++) {
        cellsSvg.push(
          buildCellTextElement({
            raw: rowHeaders[r],
            x: textX,
            y: startY + rowHeight * r + 17,
            fontSize: "10.5",
            fontWeight: "900",
            fill: "#0F172A",
            numeralMode,
          })
        );
      }
    } else if (showAutoTotalCol && c === totalCols - 1) {
      cellsSvg.push(
        `<rect x="${curX + 0.5}" y="${startY + 0.5}" width="${w - 1}" height="${rowHeight * totalDataRows - 1}" fill="#F1F5F9" opacity="0.95" />`,
        `<text x="${textX}" y="${startY + 17}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0F172A">المجموع</text>`
      );
      const row1TotalRaw = hasExplicitTotalOverride ? spec.explicitTotalValue!.trim() : String(totalSum);
      cellsSvg.push(
        buildCellTextElement({
          raw: row1TotalRaw,
          x: textX,
          y: startY + rowHeight + 17,
          fontSize: "11",
          fontWeight: "900",
          fill: "#2563EB",
          numeralMode,
        })
      );
      for (let eIdx = 0; eIdx < extraRowCount; eIdx++) {
        const t = extraTotals[eIdx];
        cellsSvg.push(
          t !== null
            ? buildCellTextElement({
                raw: String(t),
                x: textX,
                y: startY + rowHeight * (eIdx + 2) + 17,
                fontSize: "11",
                fontWeight: "900",
                fill: "#2563EB",
                numeralMode,
              })
            : `<text x="${textX}" y="${startY + rowHeight * (eIdx + 2) + 17}" text-anchor="middle" font-size="11" font-weight="700" fill="#94A3B8">—</text>`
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
        buildCellTextElement({
          raw: item.label,
          x: textX,
          y: startY + 17,
          fontSize: "10.5",
          fontWeight: "800",
          fill: "#1E293B",
          numeralMode,
        }),
        buildCellTextElement({
          raw: valRaw,
          x: textX,
          y: startY + rowHeight + 17,
          fontSize: "11",
          fontWeight: "900",
          fill: isTotalCell ? "#2563EB" : "#0F172A",
          numeralMode,
          preserveBlank: preserveBlankCells,
        })
      );
      for (let eIdx = 0; eIdx < extraRowCount; eIdx++) {
        const extraRaw = item.extraDisplayValues?.[eIdx] ?? "";
        cellsSvg.push(
          buildCellTextElement({
            raw: extraRaw,
            x: textX,
            y: startY + rowHeight * (eIdx + 2) + 17,
            fontSize: "11",
            fontWeight: "900",
            fill: isTotalCell ? "#2563EB" : "#0F172A",
            numeralMode,
            preserveBlank: preserveBlankCells,
          })
        );
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" data-wide-freq-table="true" viewBox="0 0 ${totalWidth} ${totalHeight}" class="w-full h-auto select-none">${cellsSvg.join("")}</svg>`;
}
