/**
 * @file structured-figure-json-extractor.ts
 * @description مستخرج آمن ومتوازن الأقواس لبطاقات الرسوم المهيكلة (`[شكل: {...}]` أو `[شكل: null]`)،
 * مع دعم المصفوفات المتداخلة (`[0, 0]`) وتنظيف النص وتجريد الوسوم من متن السؤال.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import {
  APPROVED_STRUCTURED_TEMPLATE_IDS,
  type StructuredFigureSpec,
} from "./structured-figure-spec-ssot";

export const MODULE_ID_STRUCTURED_FIGURE_JSON_EXTRACTOR =
  "structured_figure_json_extractor" as const;

export interface StructuredFigureTagSpan {
  readonly start: number;
  readonly end: number;
  readonly rawTag: string;
  readonly rawInner: string;
}

export interface PartialStatsFigureSpec {
  readonly template: "pie_chart" | "bar_chart" | "stem_and_leaf" | "dot_plot" | "box_plot" | "histogram";
  readonly title?: string;
  readonly labels: readonly string[];
  readonly keyArabic?: string;
  readonly stems?: readonly string[];
  readonly yMin?: number;
}

export interface StructuredFigureExtractionResult {
  readonly found: boolean;
  readonly isExplicitNull: boolean;
  readonly nullReasonAr?: string;
  readonly spec?: StructuredFigureSpec;
  readonly parseErrorAr?: string;
  readonly partialStatsSpec?: PartialStatsFigureSpec;
  readonly rawTag?: string;
}

const APPROVED_TEMPLATE_SET = new Set<string>(APPROVED_STRUCTURED_TEMPLATE_IDS);

function parseNumericArrayFlexible(raw: unknown): number[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === "number") return item;
        if (typeof item === "string") {
          const cleaned = toWesternNumeralsSSOT(item).replace(/[%٪°\s]/g, "");
          const n = Number(cleaned);
          return cleaned.length > 0 && Number.isFinite(n) ? n : NaN;
        }
        return NaN;
      })
      .filter((n) => Number.isFinite(n));
  }
  if (typeof raw === "string") {
    return toWesternNumeralsSSOT(raw)
      .split(/[,،;؛]+/)
      .map((part) => part.replace(/[%٪°\s]/g, ""))
      .filter((part) => part.length > 0)
      .map((part) => Number(part))
      .filter((n) => Number.isFinite(n));
  }
  return [];
}

function parseStringArrayFlexible(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item ?? "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(/[,،;؛]+/)
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeRawStructuredSpec(record: Record<string, unknown>): Record<string, unknown> {
  if (record.template === "pie_chart") {
    if (!Array.isArray(record.slices) || record.slices.length === 0) {
      const labels = parseStringArrayFlexible(record.labels ?? record.categories);
      const values = parseNumericArrayFlexible(record.values);
      if (labels.length > 0 && values.length === labels.length) {
        return {
          ...record,
          slices: labels.map((label, idx) => ({ label, value: values[idx] })),
        };
      }
    }
  }

  if (record.template === "bar_chart") {
    const categories = parseStringArrayFlexible(record.categories ?? record.labels);
    const values = parseNumericArrayFlexible(record.values);
    const series2Values = record.series2Values !== undefined
      ? parseNumericArrayFlexible(record.series2Values)
      : undefined;
    return {
      ...record,
      ...(categories.length > 0 ? { categories } : {}),
      ...(values.length > 0 || Array.isArray(record.values) ? { values } : {}),
      ...(series2Values && series2Values.length > 0 ? { series2Values } : {}),
    };
  }

  return record;
}

function extractPartialStatsSpec(record: Record<string, unknown>): PartialStatsFigureSpec | undefined {
  const tpl = record.template;
  if (
    tpl !== "pie_chart" && tpl !== "bar_chart" && tpl !== "stem_and_leaf" &&
    tpl !== "dot_plot" && tpl !== "box_plot" && tpl !== "histogram"
  ) {
    return undefined;
  }
  const title = typeof record.title === "string" && record.title.trim() ? record.title.trim() : undefined;
  if (tpl === "stem_and_leaf") {
    const stems = Array.isArray(record.stems)
      ? record.stems.map((s) => String((s as Record<string, unknown>)?.stem ?? s ?? "").trim()).filter(Boolean)
      : [];
    const keyArabic = typeof record.key === "string" && record.key.trim() ? record.key.trim() : undefined;
    return { template: "stem_and_leaf", title, labels: stems, stems, keyArabic };
  }
  const labels = parseStringArrayFlexible(record.labels ?? record.categories);
  const yMin = typeof record.y_min === "number" ? record.y_min : typeof record.yMin === "number" ? record.yMin : undefined;
  if ((tpl === "pie_chart" || tpl === "bar_chart") && labels.length < 2) return undefined;
  return { template: tpl, title, labels, ...(yMin !== undefined ? { yMin } : {}) };
}

function normalizeJsonQuotesAndDigits(rawInner: string): string {
  const withoutBackticks = rawInner.trim().replace(/^`+/, "").replace(/`+$/, "").trim();
  const normalizedQuotes = withoutBackticks
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");

  // تحويل الأرقام المشرقية إلى غربية خارج النصوص فقط أو في مواضع الأرقام الآمنة
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < normalizedQuotes.length; i++) {
    const ch = normalizedQuotes[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === "\\" && inString) {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    out += inString ? ch : toWesternNumeralsSSOT(ch).replace(/،/g, ",");
  }
  return out.replace(/,\s*([}\]])/g, "$1");
}

/**
 * ماسح متوازن للأقواس يستخرج `[شكل: ...]` حتى لو احتوى على مصفوفات JSON متداخلة مثل `[0, 0]`.
 */
export function findStructuredFigureTagSpan(
  rawText: string,
  fromIndex = 0
): StructuredFigureTagSpan | null {
  if (!rawText) return null;
  const slice = rawText.slice(fromIndex);
  const headerMatch = slice.match(/`?\[\s*شكل\s*[:：]\s*/i);
  if (!headerMatch || headerMatch.index === undefined) return null;

  const start = fromIndex + headerMatch.index;
  const openBracketIdx = rawText.indexOf("[", start);
  if (openBracketIdx === -1) return null;

  let squareDepth = 0;
  let braceDepth = 0;
  let inString = false;
  let escaped = false;

  for (let i = openBracketIdx; i < rawText.length; i++) {
    const ch = rawText[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === "{") braceDepth++;
    else if (ch === "}") braceDepth = Math.max(0, braceDepth - 1);
    else if (ch === "[") squareDepth++;
    else if (ch === "]") {
      squareDepth--;
      if (squareDepth === 0 && braceDepth === 0) {
        let end = i + 1;
        if (rawText[end] === "`") end++;
        const rawInner = rawText.slice(openBracketIdx + headerMatch[0].replace(/^`?\[/, "").length, i).trim();
        return {
          start,
          end,
          rawTag: rawText.slice(start, end),
          rawInner,
        };
      }
    }
  }
  return null;
}

export function extractStructuredFigurePayload(rawText: string): StructuredFigureExtractionResult {
  const span = findStructuredFigureTagSpan(rawText);
  if (!span) {
    return { found: false, isExplicitNull: false };
  }

  const normalized = normalizeJsonQuotesAndDigits(span.rawInner);
  if (/^null$/i.test(normalized)) {
    return {
      found: true,
      isExplicitNull: true,
      nullReasonAr: "الشكل خارج قائمة القوالب المعتمدة — يحتاج رسمة أو مراجعة يدوية.",
      rawTag: span.rawTag,
    };
  }

  const strippedArrayFieldRe = /"(values|slices|counts|bins|rows|points|leaves)"\s*:\s*([},])/g;
  const strippedValuesDetected = strippedArrayFieldRe.test(normalized);
  const repairForParse = strippedValuesDetected
    ? normalized.replace(/"(values|slices|counts|bins|rows|points|leaves)"\s*:\s*([},])/g, '"$1":[]$2')
    : normalized;

  try {
    const parsed: unknown = JSON.parse(repairForParse);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        found: true,
        isExplicitNull: false,
        parseErrorAr: "بطاقة بيانات الشكل ليست كائناً منظماً صالحاً.",
        rawTag: span.rawTag,
      };
    }

    const rawRecord = parsed as Record<string, unknown>;
    if (rawRecord.template === null) {
      const reason = typeof rawRecord.reason === "string" && rawRecord.reason.trim() ? rawRecord.reason.trim() : undefined;
      return {
        found: true,
        isExplicitNull: true,
        nullReasonAr: reason ?? "الشكل خارج قائمة القوالب المعتمدة — يحتاج مراجعة يدوية.",
        spec: { template: null, reason },
        rawTag: span.rawTag,
      };
    }

    if (typeof rawRecord.template !== "string" || !APPROVED_TEMPLATE_SET.has(rawRecord.template)) {
      const unknownName = typeof rawRecord.template === "string" ? rawRecord.template : "غير محدد";
      return {
        found: true,
        isExplicitNull: false,
        parseErrorAr: `القالب «${unknownName}» غير مسجل في مكتبة القوالب المعتمدة.`,
        rawTag: span.rawTag,
      };
    }

    const record = normalizeRawStructuredSpec(rawRecord);
    const partialStatsSpec = extractPartialStatsSpec(record);
    const isEmptyStem =
      record.template === "stem_and_leaf" &&
      Array.isArray(record.stems) &&
      record.stems.every((s) => !Array.isArray((s as Record<string, unknown>)?.leaves) || ((s as Record<string, unknown>).leaves as unknown[]).length === 0);
    const isEmptyDot =
      record.template === "dot_plot" &&
      (!Array.isArray(record.values) || record.values.length === 0) &&
      (!Array.isArray(record.points) || record.points.length === 0);
    if (strippedValuesDetected && (
      (record.template === "pie_chart" && (!Array.isArray(record.slices) || record.slices.length === 0)) ||
      (record.template === "bar_chart" && (!Array.isArray(record.values) || record.values.length === 0)) ||
      isEmptyStem ||
      isEmptyDot
    )) {
      return {
        found: true,
        isExplicitNull: false,
        parseErrorAr: "أرقام الرسم البياني محذوفة من رد NotebookLM — اضغط «عدّل السؤال» لإدخال الأرقام مباشرة.",
        partialStatsSpec,
        rawTag: span.rawTag,
      };
    }

    return {
      found: true,
      isExplicitNull: false,
      spec: record as unknown as StructuredFigureSpec,
      partialStatsSpec,
      rawTag: span.rawTag,
    };
  } catch {
    return {
      found: true,
      isExplicitNull: false,
      parseErrorAr: "تعذر قراءة بيانات الشكل المنظمة (JSON غير مكتمل أو به خطأ تنسيقي).",
      rawTag: span.rawTag,
    };
  }
}

/**
 * يجرد جميع بطاقات `[شكل: ...]` من النص مع دعم المصفوفات المتداخلة بالكامل.
 */
export function stripStructuredFigureTagsFromText(rawText: string): string {
  if (!rawText) return "";
  let current = rawText;
  let guard = 0;
  while (guard < 20) {
    const span = findStructuredFigureTagSpan(current);
    if (!span) break;
    current = `${current.slice(0, span.start)} ${current.slice(span.end)}`;
    guard++;
  }
  return current.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
