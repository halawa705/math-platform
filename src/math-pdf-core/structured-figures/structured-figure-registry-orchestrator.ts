/**
 * @file structured-figure-registry-orchestrator.ts
 * @description نقطة الدخول الوحيدة والمنسق العام لمحرك الرسوم المهيكلة (`[شكل: {...}]`).
 * يستخرج البطاقة، يتحقق رياضياً، ثم يوجّه إلى الباني المختص دون أي تخمين نصي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import type { CartesianGraphSpec } from "../ssot/cartesian-graph-spec-ssot";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import {
  extractStructuredFigurePayload,
  type PartialStatsFigureSpec,
} from "./structured-figure-json-extractor";
import { validateStructuredFigureMath } from "./structured-figure-math-validator";
import { buildStructuredGeometryFigure } from "./structured-geometry-figure-builder";
import { enrichMissingConstructionsFromPrompt } from "./geometry-prompt-constructions-auto-enricher";
import { enrichGeometryFigureMarkingsFromPrompt } from "./geometry-prompt-markings-auto-enricher";
import {
  buildStructuredCartesianGraph,
  buildStructuredNumberLineFigure,
} from "./structured-graph-figure-builder";
import { buildStructuredPrimaryFigure } from "./structured-primary-figure-builder";
import { buildStructuredStatisticsFigure } from "./structured-statistics-figure-builder";

export const MODULE_ID_STRUCTURED_FIGURE_REGISTRY_ORCHESTRATOR =
  "structured_figure_registry_orchestrator" as const;

export interface StructuredFigureResolutionResult {
  readonly handled: boolean;
  readonly isExplicitNull?: boolean;
  readonly figure?: CanonicalGeometryFigureIR;
  readonly graphSpec?: CartesianGraphSpec;
  readonly rawSvgMarkup?: string;
  readonly diagnosticsAr?: readonly string[];
  readonly partialStatsSpec?: PartialStatsFigureSpec;
  readonly rawTag?: string;
}

export function resolveStructuredFigureFromInput(params: {
  readonly rawText: string;
  readonly figureId: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
  readonly contextPromptArabic?: string;
}): StructuredFigureResolutionResult {
  const {
    rawText,
    figureId,
    notationLanguage = "english",
    numeralMode = "western",
    contextPromptArabic,
  } = params;

  const extracted = extractStructuredFigurePayload(rawText, contextPromptArabic);
  if (!extracted.found) {
    return { handled: false };
  }

  if (extracted.isExplicitNull) {
    return {
      handled: true,
      isExplicitNull: true,
      diagnosticsAr: [
        extracted.nullReasonAr || "الشكل غير مدعوم في مكتبة القوالب — يرجى مراجعته أو رسمه يدوياً.",
      ],
      rawTag: extracted.rawTag,
    };
  }

  if (extracted.parseErrorAr || !extracted.spec) {
    return {
      handled: true,
      diagnosticsAr: [extracted.parseErrorAr || "تعذر قراءة بيانات الشكل المنظمة."],
      partialStatsSpec: extracted.partialStatsSpec,
      rawTag: extracted.rawTag,
    };
  }

  const validation = validateStructuredFigureMath(extracted.spec);
  if (!validation.isValid) {
    return {
      handled: true,
      diagnosticsAr: validation.errorsAr,
      partialStatsSpec: extracted.partialStatsSpec,
      rawTag: extracted.rawTag,
    };
  }

  const spec = extracted.spec;
  if (spec.template === "cartesian_graph") {
    return {
      handled: true,
      graphSpec: buildStructuredCartesianGraph(spec),
      diagnosticsAr: validation.warningsAr.length > 0 ? validation.warningsAr : undefined,
      rawTag: extracted.rawTag,
    };
  }

  if (spec.template === "number_line") {
    const figure = buildStructuredNumberLineFigure(spec, figureId, notationLanguage, numeralMode);
    return {
      handled: true,
      figure,
      rawSvgMarkup: figure.rawSvgMarkup,
      diagnosticsAr: validation.warningsAr.length > 0 ? validation.warningsAr : undefined,
      rawTag: extracted.rawTag,
    };
  }

  const statsFig = buildStructuredStatisticsFigure(spec, figureId, notationLanguage, numeralMode);
  if (statsFig) {
    return {
      handled: true,
      figure: statsFig,
      rawSvgMarkup: statsFig.rawSvgMarkup,
      diagnosticsAr: validation.warningsAr.length > 0 ? validation.warningsAr : undefined,
      rawTag: extracted.rawTag,
    };
  }

  const primaryFig = buildStructuredPrimaryFigure(spec, figureId, notationLanguage, numeralMode);
  if (primaryFig) {
    return {
      handled: true,
      figure: primaryFig,
      rawSvgMarkup: primaryFig.rawSvgMarkup,
      diagnosticsAr: validation.warningsAr.length > 0 ? validation.warningsAr : undefined,
      rawTag: extracted.rawTag,
    };
  }

  const geom = buildStructuredGeometryFigure(spec, figureId, notationLanguage, contextPromptArabic);
  const withConstructions = geom.figure
    ? enrichMissingConstructionsFromPrompt(geom.figure, contextPromptArabic)
    : undefined;
  const enrichedFigure = withConstructions
    ? enrichGeometryFigureMarkingsFromPrompt(withConstructions, contextPromptArabic)
    : undefined;
  const combinedDiag = [...validation.warningsAr, ...(geom.diagnosticsAr ?? [])];
  return {
    handled: true,
    figure: enrichedFigure,
    rawSvgMarkup: enrichedFigure?.rawSvgMarkup,
    diagnosticsAr: combinedDiag.length > 0 ? combinedDiag : undefined,
    rawTag: extracted.rawTag,
  };
}
