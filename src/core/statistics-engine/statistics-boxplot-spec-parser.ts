/**
 * @file statistics-boxplot-spec-parser.ts
 * @description محلل ذري لمواصفات مخطط الصندوق والطرفين (الرقمي والعشري والرمزي بمجاهيل مثل k أو 2m).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 140 سطراً).
 */

import type { StatisticalBoxPlotSpec } from "../ssot/statistics-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_STATISTICS_BOXPLOT_SPEC_PARSER =
  "statistics_boxplot_spec_parser" as const;

interface ParsedBoxSlot {
  readonly num: number | null;
  readonly raw: string;
}

function normalizeBoxInput(raw: string): string {
  return toWesternNumeralsSSOT(raw || "")
    .replace(/٫/g, ".")
    .replace(/\\+\(|\\+\)|\\+\[|\\+\]|\$/g, " ")
    .replace(/Q_?\{([123])\}/gi, "Q$1")
    .replace(/Q_([123])/gi, "Q$1")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function medianOfSorted(arr: readonly number[]): number {
  const n = arr.length;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
}

function computeBoxAxis(minVal: number, maxVal: number): { axisMin: number; axisMax: number; axisStep: number } {
  const span = Math.max(maxVal - minVal, 1);
  const hasDecimals = [minVal, maxVal].some((v) => Math.abs(v - Math.round(v)) > 1e-6);
  const axisStep = span <= 5 && hasDecimals ? 0.5 : span > 25 ? 5 : span > 14 ? 2 : 1;
  return {
    axisMin: Math.floor(minVal / axisStep) * axisStep,
    axisMax: Math.ceil(maxVal / axisStep) * axisStep,
    axisStep,
  };
}

interface BoxFiveNumberSummary {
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
}

function grabBoxSlot(text: string, pattern: string): ParsedBoxSlot | null {
  const m =
    text.match(new RegExp(`(?:^|[؛;,،\\n\\s:])(?:${pattern})\\s*[:=]\\s*([^\\s؛;,،\\]\\n]+)`, "i")) ??
    text.match(new RegExp(`(?:${pattern})\\s*[:=]?\\s*(-?\\d+(?:\\.\\d+)?)`, "i"));
  if (!m || !m[1]) return null;
  const raw = m[1].trim().replace(/[،,.;:]+$/, "");
  if (!raw) return null;
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) return { num: Number(raw), raw };
  const eqNum = text.match(
    new RegExp(`(?:^|[؛;,،\\n\\s:])(?:${pattern})\\s*[:=]\\s*[^؛;,،\\]\\n]{1,70}?=\\s*(-?\\d+(?:\\.\\d+)?)`, "i")
  );
  if (eqNum?.[1]) {
    const num = Number(eqNum[1]);
    if (Number.isFinite(num)) return { num, raw: eqNum[1] };
  }
  if (/[\\{}]|frac/i.test(raw)) return null;
  return { num: null, raw };
}

function grabExplicitOrProseNumber(
  text: string,
  extraRegex: RegExp
): ParsedBoxSlot | null {
  const m = text.match(extraRegex);
  if (!m || !m[1]) return null;
  const num = Number(m[1]);
  return Number.isFinite(num) ? { num, raw: m[1] } : null;
}

function extractFiveNumberSummary(segmentText: string): BoxFiveNumberSummary | null {
  const minSlot =
    grabBoxSlot(segmentText, "(?:(?:الحد|القيمة)[_\\s]*)?(?:الأدنى|أدنى|الدنيا|دنيا)") ??
    grabExplicitOrProseNumber(
      segmentText,
      /(?:أصغر\s*قيمة|الحد\s*الأدنى(?:\s*للبيانات)?)\s*(?:هو|هي|=|:|عند)?\s*(-?\d+(?:\.\d+)?)/i
    );
  const q1Slot =
    grabBoxSlot(segmentText, "(?:الربع|الربيع|ربيع)[_\\s]*(?:الأول|أول|السفلي|سفلي|الأدنى|أدنى)") ??
    grabExplicitOrProseNumber(
      segmentText,
      /(?:بداية\s+(?:المستطيل|الصندوق)|تبدأ\s+قاعدة\s+الصندوق|يبدأ\s+الصندوق|الطرف\s+الأيسر\s+للصندوق|Q1)\s*(?:عند|من|=|:|هو)?\s*(-?\d+(?:\.\d+)?)/i
    );
  const medSlot =
    grabBoxSlot(segmentText, "(?:ال)?وسيط") ??
    grabExplicitOrProseNumber(
      segmentText,
      /(?:Q2|الوسيط(?:\s*للبيانات)?)\s*(?:هو|عند|=|:)?\s*(-?\d+(?:\.\d+)?)/i
    );
  const q3Slot =
    grabBoxSlot(segmentText, "(?:الربع|الربيع|ربيع)[_\\s]*(?:الثالث|ثالث|العلوي|علوي|الأعلى|أعلى)") ??
    grabExplicitOrProseNumber(
      segmentText,
      /(?:نهايته|نهاية\s+(?:المستطيل|الصندوق)|وتنتهي(?:\s+قاعدة\s+الصندوق)?|تنتهي|وينتهي|ينتهي|الطرف\s+الأيمن\s+للصندوق|Q3)\s*(?:عند|إلى|الى|=|:|هو)?\s*(-?\d+(?:\.\d+)?)/i
    );
  const maxSlot =
    grabBoxSlot(segmentText, "(?:(?:الحد|القيمة)[_\\s]*)?(?:الأقصى|أقصى|القصوى|قصوى)") ??
    grabExplicitOrProseNumber(
      segmentText,
      /(?:أكبر\s*قيمة|الحد\s*الأقصى(?:\s*للبيانات)?)\s*(?:هو|هي|=|:|عند)?\s*(-?\d+(?:\.\d+)?)/i
    );

  if (!minSlot || !q1Slot || !medSlot || !q3Slot || !maxSlot) return null;
  if (minSlot.num === null || maxSlot.num === null || minSlot.num >= maxSlot.num) return null;

  const minVal = minSlot.num;
  const maxVal = maxSlot.num;
  let medianVal = medSlot.num ?? (minVal + maxVal) / 2;
  let q1Val = q1Slot.num ?? (minVal + medianVal) / 2;
  let q3Val = q3Slot.num ?? (medianVal + maxVal) / 2;

  if (medSlot.num === null && q1Slot.num !== null && q3Slot.num !== null) {
    medianVal = (q1Slot.num + q3Slot.num) / 2;
  }
  if (q1Slot.num === null) q1Val = minVal + (medianVal - minVal) * 0.5;
  if (q3Slot.num === null) q3Val = medianVal + (maxVal - medianVal) * 0.5;

  if (!(minVal <= q1Val && q1Val <= medianVal && medianVal <= q3Val && q3Val <= maxVal)) {
    return null;
  }

  return {
    minVal,
    q1Val,
    medianVal,
    q3Val,
    maxVal,
    minLabel: minSlot.num === null ? minSlot.raw : undefined,
    q1Label: q1Slot.num === null ? q1Slot.raw : undefined,
    medianLabel: medSlot.num === null ? medSlot.raw : undefined,
    q3Label: q3Slot.num === null ? q3Slot.raw : undefined,
    maxLabel: maxSlot.num === null ? maxSlot.raw : undefined,
  };
}

export function parseBoxPlotSpecInternal(rawInput: string): StatisticalBoxPlotSpec | null {
  const normalizedText = normalizeBoxInput(rawInput);
  const grp1M = normalizedText.match(
    /((?:المجموعة\s*(?:1|الأولى|أ|A)|الصف\s*الأول))\s*[:：]\s*([\s\S]+?)(?=\s*[؛;\n,،]?\s*(?:المجموعة\s*(?:2|الثانية|ب|B)|الصف\s*الثاني)\s*[:：])/i
  );
  const grp2M = normalizedText.match(
    /((?:المجموعة\s*(?:2|الثانية|ب|B)|الصف\s*الثاني))\s*[:：]\s*([^؛;\n\]]+)/i
  );
  if (grp1M && grp2M) {
    const g1 = extractFiveNumberSummary(grp1M[2]);
    const g2 = extractFiveNumberSummary(grp2M[2]);
    if (g1 && g2) {
      const axis = computeBoxAxis(Math.min(g1.minVal, g2.minVal), Math.max(g1.maxVal, g2.maxVal));
      return {
        titleArabic: "مخطط الصندوق المقارن",
        ...g1,
        primarySeriesLabelArabic: grp1M[1].trim(),
        secondarySeries: {
          labelArabic: grp2M[1].trim(),
          ...g2,
        },
        ...axis,
        xLabelArabic: "القيم العددية والربيعيات",
      };
    }
  }

  const single = extractFiveNumberSummary(normalizedText);
  if (single) {
    const axis = computeBoxAxis(single.minVal, single.maxVal);
    return {
      titleArabic: "مخطط الصندوق والطرفين",
      ...single,
      ...axis,
      xLabelArabic: "القيم العددية والربيعيات",
    };
  }

  const rawDataMatch = normalizedText.match(/(?:البيانات(?:\s*التالية)?|للقيم)\s*[:：؛;=]?\s*([\d.,،؛;\s]+)/);
  if (rawDataMatch) {
    const nums = (rawDataMatch[1].match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (nums.length >= 5) {
      const sorted = [...nums].sort((a, b) => a - b);
      const n = sorted.length;
      const minVal = sorted[0];
      const maxVal = sorted[n - 1];
      const medianVal = medianOfSorted(sorted);
      const q1Val = medianOfSorted(sorted.slice(0, Math.floor(n / 2)));
      const q3Val = medianOfSorted(sorted.slice(Math.ceil(n / 2)));
      const axis = computeBoxAxis(minVal, maxVal);
      return {
        titleArabic: "مخطط الصندوق والطرفين",
        minVal,
        q1Val,
        medianVal,
        q3Val,
        maxVal,
        ...axis,
        xLabelArabic: "القيم العددية والربيعيات",
      };
    }
  }

  return null;
}
