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
import {
  extractPartialStatsSpec,
  normalizeRawStructuredStatsSpec,
  type PartialStatsFigureSpec,
} from "./structured-stats-spec-normalizer";
import { normalizeStructuredTemplateAlias } from "./structured-figure-template-aliases";
import {
  normalizeRawStructuredGeometrySpec,
  repairStrippedGeometryPointFields,
} from "./structured-geometry-spec-normalizer";
import { tryRecoverStrippedGeometryScene } from "./structured-geometry-scene-recovery";
import { recoverDanglingScenePoints } from "./structured-geometry-dangling-points-recovery";
import { normalizeAndRecoverPrimaryBarOrAreaRecord } from "./structured-primary-bar-and-area-normalizer";

export const MODULE_ID_STRUCTURED_FIGURE_JSON_EXTRACTOR =
  "structured_figure_json_extractor" as const;

export interface StructuredFigureTagSpan {
  readonly start: number;
  readonly end: number;
  readonly rawTag: string;
  readonly rawInner: string;
}

export type { PartialStatsFigureSpec };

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
  return out
    .replace(/\[\s*,\s*\]/g, "[null,null]")
    .replace(/\[\s*,/g, "[null,")
    .replace(/,\s*(?=,)/g, ",null")
    .replace(/\]\s*,\s*\]/g, "],null]")
    .replace(/,\s*([}\]])/g, "$1");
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

export function extractStructuredFigurePayload(
  rawText: string,
  contextPromptArabic?: string
): StructuredFigureExtractionResult {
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

  const strippedArrayFieldRe =
    /"(values|slices|counts|bins|rows|cols|topParts|leftParts|parts|topQuotients|innerDividends|cells|points|leaves)"\s*:\s*([},])/g;
  const strippedValuesDetected = strippedArrayFieldRe.test(normalized);
  const arrayRepaired = strippedValuesDetected
    ? normalized.replace(
        /"(values|slices|counts|bins|rows|cols|topParts|leftParts|parts|topQuotients|innerDividends|cells|points|leaves)"\s*:\s*([},])/g,
        '"$1":[]$2'
      )
    : normalized;
  const pointRepair = repairStrippedGeometryPointFields(arrayRepaired);
  const repairForParse = pointRepair.repaired;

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

    const rawRecord = normalizeStructuredTemplateAlias(parsed as Record<string, unknown>, contextPromptArabic);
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

    const statsNormalized = normalizeRawStructuredStatsSpec(rawRecord);
    const geomNormalized = normalizeRawStructuredGeometrySpec(statsNormalized, contextPromptArabic);
    let record = geomNormalized.record;
    const primaryNormalized = normalizeAndRecoverPrimaryBarOrAreaRecord(record, contextPromptArabic);
    record = primaryNormalized.record;
    if (primaryNormalized.recoveryDiagnosticAr) {
      return {
        found: true,
        isExplicitNull: false,
        parseErrorAr: primaryNormalized.recoveryDiagnosticAr,
        rawTag: span.rawTag,
      };
    }
    const isGeoScene = record.template === "geometry_scene" || record.template === "geometry_points";
    const hasSeedBase = Boolean(record.base);
    const existingPtCount =
      record.points && typeof record.points === "object"
        ? Object.keys(record.points as Record<string, unknown>).length
        : 0;
    const hasPolygons = Array.isArray(record.polygons) && record.polygons.length > 0;
    const hasMissingPts = geomNormalized.missingGeometryPoints.length > 0 || pointRepair.strippedPointsDetected;
    const hasConstraintHint = Boolean(contextPromptArabic && /\/\/|∥|\\parallel|⊥|على\s+استقامة/.test(contextPromptArabic));
    if (isGeoScene) {
      if (hasMissingPts || (existingPtCount === 0 && !hasSeedBase && !hasPolygons) || (hasConstraintHint && !hasSeedBase)) {
        const missingList = geomNormalized.missingGeometryPoints.length > 0
          ? geomNormalized.missingGeometryPoints
          : pointRepair.strippedPointsDetected
            ? ["_stripped"]
            : existingPtCount === 0
              ? ["_coordinate_free"]
              : [];
        const recovered = tryRecoverStrippedGeometryScene(
          record,
          missingList,
          contextPromptArabic
        );
        if (recovered.recovered) {
          record = recovered.record;
        } else if (hasMissingPts) {
          return {
            found: true,
            isExplicitNull: false,
            parseErrorAr: "إحداثيات بعض نقاط الشكل الهندسي محذوفة من رد NotebookLM.",
            rawTag: span.rawTag,
          };
        }
      }
      record = recoverDanglingScenePoints(record);
    }
    const partialStatsSpec = extractPartialStatsSpec(record);
    const stemRows = Array.isArray(record.rows) ? record.rows : Array.isArray(record.stems) ? record.stems : null;
    const isEmptyStem =
      record.template === "stem_and_leaf" &&
      Boolean(stemRows) &&
      stemRows!.every((s) => !Array.isArray((s as Record<string, unknown>)?.leaves) || ((s as Record<string, unknown>).leaves as unknown[]).length === 0);
    const isEmptyDot =
      record.template === "dot_plot" &&
      (!Array.isArray(record.values) || record.values.length === 0) &&
      (!record.counts || Object.keys(record.counts as Record<string, unknown>).length === 0);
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
