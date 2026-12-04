/**
 * @file statistics-chart-table-value-recovery.ts
 * @description أداة ذرية لاستعادة قيم الرسوم الإحصائية المفقودة (عندما يحذف NotebookLM مصفوفة أرقام `[...]`)
 * من جداول Markdown المحيطة أو خطوات الحل المكتوبة بشكل قطعي وآمن دون أي تخمين للأرقام الناقصة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 210 أسطر).
 */

import type {
  StatisticalBarChartSpec,
  StatisticalHistogramSpec,
} from "../ssot/statistics-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import type { PartialStatsFigureSpec } from "../structured-figures/structured-figure-json-extractor";
import type { StructuredFigureSpec } from "../structured-figures/structured-figure-spec-ssot";
import type { ParsedStatisticsCategoryItem, ParsedStatisticsSpec } from "./statistics-tag-parser";

export const MODULE_ID_STATISTICS_CHART_TABLE_VALUE_RECOVERY =
  "statistics_chart_table_value_recovery" as const;

const SUMMARY_CELL_RE = /^(?:المجموع|الإجمالي|الاجمالي|الكل|مجموع|إجمالي|total|sum)$/i;
const UNKNOWN_VAR_RE = /^(?:[a-zA-Z]|[سصكمن؟?])(?:\s*[+\-*/]\s*\d+)?$/;

function normalizeArMatchKey(raw: string): string {
  return toWesternNumeralsSSOT(raw)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[*_`()[\]{}:："'،]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function parseCellPositiveNumber(rawCell: string): { value: number; isPercent: boolean; isDegree: boolean } | null {
  const cleaned = toWesternNumeralsSSOT(rawCell)
    .replace(/\*\*/g, "")
    .replace(/\\text\{[^}]*\}/g, "")
    .replace(/\^\s*\\circ/g, "°")
    .replace(/\$/g, "")
    .replace(/,/g, "")
    .trim();
  if (!cleaned || UNKNOWN_VAR_RE.test(cleaned)) return null;
  // تجنب الفترات مثل "10 - 20" أو "10-"
  if (/^\d+(?:\.\d+)?\s*[-–]\s*\d*/.test(cleaned)) return null;

  const isPercent = /[%٪]/.test(cleaned);
  const isDegree = /[°]/.test(cleaned);
  const m = cleaned.match(/^(\d+(?:\.\d+)?)\s*(?:[%٪°]|درجة|ساعة|ساعات|طالب|طلاب|جنيه|ألف)?$/);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num) || num <= 0) return null;
  return { value: num, isPercent, isDegree };
}

function extractMarkdownTables(text: string): string[][][] {
  const lines = text.split(/\r?\n/);
  const tables: string[][][] = [];
  let current: string[][] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("|") && trimmed.includes("|", 1)) {
      // تخطي صف الفاصل |---|---|
      if (/^\|[\s:|\-]+\|$/.test(trimmed)) continue;
      const cells = trimmed
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((c) => c.trim());
      if (cells.length >= 2) {
        current.push(cells);
      }
    } else if (current.length >= 2) {
      tables.push(current);
      current = [];
    } else {
      current = [];
    }
  }
  if (current.length >= 2) tables.push(current);
  return tables;
}

function extractTablePairsFromText(text: string): Array<{
  label: string;
  value: number;
  isPercent: boolean;
  isDegree: boolean;
}> {
  const tables = extractMarkdownTables(text);
  for (const rows of tables) {
    const colCount = rows[0]?.length ?? 0;
    // جدول أفقي متعدد الأعمدة: صف العناوين ثم صف القيم
    if (colCount >= 3 && rows.length >= 2) {
      const headerRow = rows[0];
      const valueRow = rows.find((r, idx) => idx > 0 && r.slice(1).some((c) => parseCellPositiveNumber(c) !== null));
      if (valueRow) {
        const pairs: Array<{ label: string; value: number; isPercent: boolean; isDegree: boolean }> = [];
        for (let c = 1; c < Math.min(headerRow.length, valueRow.length); c++) {
          const lbl = headerRow[c].replace(/\*\*|\$|\\\(|\\\)/g, "").trim();
          if (!lbl || SUMMARY_CELL_RE.test(normalizeArMatchKey(lbl))) continue;
          const parsed = parseCellPositiveNumber(valueRow[c]);
          if (parsed) {
            pairs.push({ label: lbl, ...parsed });
          }
        }
        if (pairs.length >= 2) return pairs;
      }
    }

    // جدول عمودي (عمودان أو أكثر: الفئة في العمود 0، القيمة في العمود 1 أو آخر عمود رقمي)
    if (rows.length >= 3) {
      const pairs: Array<{ label: string; value: number; isPercent: boolean; isDegree: boolean }> = [];
      for (let r = 1; r < rows.length; r++) {
        const lbl = rows[r][0].replace(/\*\*|\$|\\\(|\\\)/g, "").trim();
        if (!lbl || SUMMARY_CELL_RE.test(normalizeArMatchKey(lbl))) continue;
        let foundNum: { value: number; isPercent: boolean; isDegree: boolean } | null = null;
        for (let c = 1; c < rows[r].length; c++) {
          const parsed = parseCellPositiveNumber(rows[r][c]);
          if (parsed) {
            foundNum = parsed;
            break;
          }
        }
        if (foundNum) {
          pairs.push({ label: lbl, ...foundNum });
        }
      }
      if (pairs.length >= 2) return pairs;
    }
  }
  return [];
}

function findValueInProseForLabel(label: string, combinedText: string): number | null {
  const escaped = label.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const normalized = toWesternNumeralsSSOT(combinedText)
    .replace(/\\times/g, "×")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "$1/$2")
    .replace(/\^\s*\\circ/g, "°")
    .replace(/\$/g, "");

  // 1) البحث في السطر الذي يذكر اسم الفئة ويحتوي على معادلة تنتهي بقيمة واضحة (= X° أو = X%)
  const lines = normalized.split(/\r?\n/);
  const labelLineRe = new RegExp(`(?:^|[^\\p{L}])${escaped}(?:[^\\p{L}]|$)`, "iu");
  for (const line of lines) {
    if (!labelLineRe.test(line)) continue;
    const eqIdx = line.lastIndexOf("=");
    if (eqIdx !== -1) {
      const rhs = line.slice(eqIdx + 1).trim();
      const rhsMatch = rhs.match(/^(\d+(?:\.\d+)?)\s*(?:°|%|٪|طالب|طلاب|ساعة|ساعات|درجة|جنيه|متر)?(?:\s|$|[،.)])/);
      if (rhsMatch) {
        const val = Number(rhsMatch[1]);
        if (Number.isFinite(val) && val > 0) return val;
      }
    }
  }

  // 2) نمط "<label>: 40%" أو "<label> (40)"
  const directRe = new RegExp(
    `${escaped}\\s*(?:[:：]|\\()\\s*(\\d+(?:\\.\\d+)?)\\s*(?:°|%|٪|\\))?`,
    "i"
  );
  const mDir = normalized.match(directRe);
  if (mDir) {
    const val = Number(mDir[1]);
    if (Number.isFinite(val) && val > 0) return val;
  }
  return null;
}

export function extractPieChartSpecFromMarkdownTable(text: string): ParsedStatisticsSpec | null {
  const pairs = extractTablePairsFromText(text);
  if (pairs.length < 2) return null;
  const total = pairs.reduce((s, p) => s + p.value, 0);
  const isAllDeg = pairs.every((p) => p.isDegree) || Math.abs(total - 360) <= 1.5;
  const isAllPct = pairs.every((p) => p.isPercent) || Math.abs(total - 100) <= 1.5;

  const categories: ParsedStatisticsCategoryItem[] = pairs.map((p) => ({
    label: p.label,
    value: p.value,
    ...(isAllPct ? { percentage: p.value } : {}),
    ...(isAllDeg ? { angleDeg: p.value } : {}),
  }));

  return {
    chartType: "pie_chart",
    titleArabic: "القطاعات الدائرية",
    categories,
    rawText: "",
  };
}

const INTERVAL_CELL_RE = /^\d+(?:\.\d+)?\s*[-–]\s*\d*$/;

export function extractBarChartSpecFromMarkdownTable(text: string): StatisticalBarChartSpec | null {
  const pairs = extractTablePairsFromText(text);
  if (pairs.length < 2 || pairs.every((p) => INTERVAL_CELL_RE.test(p.label))) return null;
  return {
    titleArabic: "التمثيل البياني بالأعمدة",
    xLabelArabic: "الفئات",
    yLabelArabic: "التكرار",
    bars: pairs.map((p) => ({ categoryLabel: p.label, frequency: p.value })),
  };
}

export function extractHistogramSpecFromMarkdownTable(text: string): StatisticalHistogramSpec | null {
  const pairs = extractTablePairsFromText(text);
  if (pairs.length < 2 || !pairs.every((p) => INTERVAL_CELL_RE.test(p.label))) return null;
  const parsed = pairs.map((p) => {
    const clean = toWesternNumeralsSSOT(p.label).replace(/\s+/g, "");
    const m = clean.match(/^(\d+(?:\.\d+)?)[-–](\d+(?:\.\d+)?)?$/);
    const lo = m ? Number(m[1]) : 0;
    const hi = m?.[2] ? Number(m[2]) : undefined;
    return { label: clean, lo, hi, count: p.value };
  });
  const width = parsed.length >= 2 ? Math.max(parsed[1].lo - parsed[0].lo, 1) : 5;
  return {
    titleArabic: "المدرج التكراري",
    xLabelArabic: "الفترات",
    yLabelArabic: "التكرار",
    intervals: parsed.map((item, idx) => ({
      intervalLabel: item.label,
      frequency: item.count,
      lowerBound: item.lo,
      upperBound: item.hi ?? parsed[idx + 1]?.lo ?? item.lo + width,
    })),
  };
}

export function recoverStrippedStatsFigureFromContext(
  partial: PartialStatsFigureSpec,
  contextTexts: readonly string[]
): StructuredFigureSpec | undefined {
  const combined = contextTexts.filter(Boolean).join("\n");
  if (!combined || partial.labels.length < 2) return undefined;

  const tablePairs = extractTablePairsFromText(combined);
  const matchedValues: number[] = [];

  for (let idx = 0; idx < partial.labels.length; idx++) {
    const targetLabel = partial.labels[idx];
    const targetKey = normalizeArMatchKey(targetLabel).replace(/^ال/, "");

    // مطابقة من الجدول أولاً
    let val: number | null = null;
    const exactMatch = tablePairs.find((p) => {
      const key = normalizeArMatchKey(p.label).replace(/^ال/, "");
      return key === targetKey || key.includes(targetKey) || targetKey.includes(key);
    });
    if (exactMatch) {
      val = exactMatch.value;
    } else if (tablePairs.length === partial.labels.length) {
      val = tablePairs[idx].value;
    } else {
      val = findValueInProseForLabel(targetLabel, combined);
    }

    if (val === null || !Number.isFinite(val) || val <= 0) {
      return undefined; // ممنوع تماماً تخمين قيم غير مكتملة
    }
    matchedValues.push(val);
  }

  if (partial.template === "pie_chart") {
    return {
      template: "pie_chart",
      title: partial.title,
      slices: partial.labels.map((label, idx) => ({
        label,
        value: matchedValues[idx],
      })),
    };
  }

  return {
    template: "bar_chart",
    title: partial.title,
    categories: [...partial.labels],
    values: matchedValues,
  };
}
