/**
 * @file solution-step-figure-and-backtick-cleaner.ts
 * @description مستخرج ومُنظّف بطاقات `[شكل: {...}]` وعلامات الاقتباس البرمجية (backticks) داخل خطوات الحل:
 * يحول أي جدول تكراري أو رسم بياني في الحل إلى SVG حقيقي (`solutionRawSvgMarkup` / `solutionGraphSpec`)
 * ويمنع تسرب كود JSON الخام أو `` `120-` `` إلى كراسة الإجابة المطبوعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import type { CartesianGraphSpec } from "../ssot/cartesian-graph-spec-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import {
  findStructuredFigureTagSpan,
  stripStructuredFigureTagsFromText,
} from "../structured-figures/structured-figure-json-extractor";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";

export const MODULE_ID_SOLUTION_STEP_FIGURE_AND_BACKTICK_CLEANER =
  "solution_step_figure_and_backtick_cleaner" as const;

export function cleanMarkdownBackticksFromMathStep(text: string): string {
  if (!text) return "";
  return text.replace(/`([^`\n]+)`/g, "$1").trim();
}

export function extractAndCleanSolutionStepFigures(params: {
  readonly steps: readonly string[];
  readonly figureIdPrefix: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
}): {
  readonly cleanSteps: readonly string[];
  readonly solutionRawSvgMarkup?: string;
  readonly solutionGraphSpec?: CartesianGraphSpec;
} {
  const { steps, figureIdPrefix, notationLanguage = "english", numeralMode = "western" } = params;
  let solutionRawSvgMarkup: string | undefined;
  let solutionGraphSpec: CartesianGraphSpec | undefined;
  const cleanSteps: string[] = [];

  steps.forEach((rawStep, idx) => {
    let working = rawStep || "";
    const span = findStructuredFigureTagSpan(working);
    if (span && !solutionRawSvgMarkup && !solutionGraphSpec) {
      const resolved = resolveStructuredFigureFromInput({
        rawText: span.rawTag,
        figureId: `${figureIdPrefix}_solfig_${idx}`,
        notationLanguage,
        numeralMode,
      });
      if (resolved.handled && !resolved.isExplicitNull) {
        if (resolved.rawSvgMarkup) solutionRawSvgMarkup = resolved.rawSvgMarkup;
        else if (resolved.graphSpec) solutionGraphSpec = resolved.graphSpec;
      }
    }
    working = cleanMarkdownBackticksFromMathStep(stripStructuredFigureTagsFromText(working));
    if (working.length > 0 && !/^(?:رسم|الشكل|شكل)\s*[:：]?\s*$/i.test(working)) {
      cleanSteps.push(working);
    }
  });

  return { cleanSteps, solutionRawSvgMarkup, solutionGraphSpec };
}
