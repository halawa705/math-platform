/**
 * @file statistics-boxplot-spec-parser.ts
 * @description محلل ذري لمواصفات مخطط الصندوق والطرفين (الرقمي والعشري والرمزي بمجاهيل مثل k أو 2m).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 140 سطراً).
 */

import type { StatisticalBoxPlotSpec } from "../ssot/statistics-archetype-ssot";

export const MODULE_ID_STATISTICS_BOXPLOT_SPEC_PARSER =
  "statistics_boxplot_spec_parser" as const;

interface ParsedBoxSlot {
  readonly num: number | null;
  readonly raw: string;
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

function grabBoxSlot(text: string, pattern: string): ParsedBoxSlot | null {
  const m =
    text.match(new RegExp(`(?:^|[؛;\\n\\s])(?:${pattern})\\s*[:=]\\s*([^\\s؛;\\]\\n]+)`, "i")) ??
    text.match(new RegExp(`(?:${pattern})\\s*[:=]?\\s*(-?\\d+(?:\\.\\d+)?)`, "i"));
  if (!m || !m[1]) return null;
  const raw = m[1].trim();
  if (!raw) return null;
  const num = /^-?\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : null;
  return { num, raw };
}

export function parseBoxPlotSpecInternal(normalizedText: string): StatisticalBoxPlotSpec | null {
  const minSlot = grabBoxSlot(normalizedText, "(?:الحد\\s*)?الأدنى|أدنى");
  const q1Slot = grabBoxSlot(normalizedText, "(?:الربع|الربيع|ربيع)[_\\s]*(?:الأول|أول|السفلي|الأدنى)");
  const medSlot = grabBoxSlot(normalizedText, "(?:ال)?وسيط");
  const q3Slot = grabBoxSlot(normalizedText, "(?:الربع|الربيع|ربيع)[_\\s]*(?:الثالث|ثالث|العلوي|الأعلى)");
  const maxSlot = grabBoxSlot(normalizedText, "(?:الحد\\s*)?الأقصى|أقصى");

  if (minSlot && q1Slot && medSlot && q3Slot && maxSlot) {
    if (minSlot.num !== null && maxSlot.num !== null && minSlot.num < maxSlot.num) {
      let minVal = minSlot.num;
      let maxVal = maxSlot.num;
      let medianVal = medSlot.num ?? (minVal + maxVal) / 2;
      let q1Val = q1Slot.num ?? (minVal + medianVal) / 2;
      let q3Val = q3Slot.num ?? (medianVal + maxVal) / 2;

      if (medSlot.num === null && q1Slot.num !== null && q3Slot.num !== null) {
        medianVal = (q1Slot.num + q3Slot.num) / 2;
      }
      if (q1Slot.num === null) q1Val = minVal + (medianVal - minVal) * 0.5;
      if (q3Slot.num === null) q3Val = medianVal + (maxVal - medianVal) * 0.5;

      if (minVal <= q1Val && q1Val <= medianVal && medianVal <= q3Val && q3Val <= maxVal) {
        const axis = computeBoxAxis(minVal, maxVal);
        return {
          titleArabic: "مخطط الصندوق والطرفين",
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
          ...axis,
          xLabelArabic: "القيم العددية والربيعيات",
        };
      }
    }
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
