/**
 * @file printable-question-self-healer-ssot.ts
 * @description حارس الاسترداد الذاتي الموحد لأسئلة المنصة عبر المراكز الأربعة (المذكرة، الاختبار/النماذج، المراجعة النهائية، ورقة العمل):
 * يمنع اختفاء متن السؤال أو تحوله لنقطة، يسترد جملة `المطلوب` من وسم الرسم عند غياب المتن الخارجي،
 * ويزيل أي بدائل أو عبارات محادثة متسربة من المتن أو الحلول.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطراً).
 */

import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { healStrippedRootsAndIntervalsInQuestion } from "./notebooklm-stripped-roots-and-intervals-healer";
import {
  stripNotebookLMStageEnvelope,
  stripNotebookLMSelfTalkMonologue,
} from "./notebooklm-stage-envelope-cleaner";
import { enrichGraphingQuestionWithTableAndSolutionGraph } from "../geometry-engine/graph-compositor/function-graphing-solution-synthesizer";
import {
  isStudentAskedToPlotCoordinateTask,
  synthesizeBlankGridFromGraphSpec,
  synthesizeBlankStudentCoordinateGridSvg,
  synthesizeCoordinateTaskSolutionSvg,
} from "../geometry-engine/analytic-function-family/blank-coordinate-grid-and-solution-synthesizer";
import { enrichStandardDeviationSolutionWithTable } from "../statistics-engine/standard-deviation-solution-table-synthesizer";
import {
  isStudentAskedToConstructStatsChart,
  synthesizeBlankStudentNumberLineSvg,
  synthesizeStatisticalConstructionSolutionSvg,
} from "../statistics-engine/statistics-construction-solution-svg-synthesizer";
import { synthesizeAreaModelSolutionSvg } from "../geometry-engine/arithmetic-area-model/area-model-solution-svg-synthesizer";

export const MODULE_ID_PRINTABLE_QUESTION_SELF_HEALER_SSOT =
  "printable_question_self_healer_ssot" as const;

export function hasMeaningfulPromptText(text: string): boolean {
  return (text || "").replace(/[\s.,،؛:!؟?\-*•#_()\[\]\/\\|]+/g, "").length >= 4;
}

export function recoverAskedPromptFromFigureTag(rawTextWithTag: string): string {
  if (!rawTextWithTag) return "";
  const match = rawTextWithTag.match(
    /(?:\[\s*)?(رسم\s*(?:هندسي|بياني|إحصائي|احصائي|توضيحي|تخطيطي)|نموذج\s*بصري)\s*:\s*([^\]\n]+)\]?/i
  );
  if (!match) return "";

  const header = match[1] || "";
  const inner = (match[2] || "").replace(/\]\s*$/, "").trim();
  const isVisualModel = /نموذج\s*(?:مساحة|بصري|تجزئة|شريطي)|^\s*نموذج\b/i.test(`${header} ${inner}`);
  const prefix = isVisualModel ? "من النموذج المقابل" : "في الشكل المقابل";

  if (!isVisualModel) {
    const desc = inner
      .replace(/[;؛]\s*/g, "، ")
      .replace(/\bالمطلوب\s*:\s*/i, "والمطلوب: ")
      .trim();
    return desc ? `${prefix}: ${desc}` : `${prefix}، أجب عما يلي:`;
  }

  const askedMatch = inner.match(
    /(?:^|[.;؛،\s])المطلوب\s*[:=]?\s*([^\]\n]+)/i
  );
  if (askedMatch?.[1]) {
    const cleanAsked = askedMatch[1].replace(/[.\]]+$/g, "").trim();
    if (hasMeaningfulPromptText(cleanAsked)) {
      return `${prefix}، المطلوب: ${cleanAsked}`;
    }
  }

  const verbMatch = inner.match(
    /(?:^|[.;؛،\s])((?:أوجد|احسب|استنتج|حدد|قارن|ما\s+(?:هي|هو|قيمة|مسألة)|كم)\s+[^\]\n]+)/i
  );
  if (verbMatch?.[1]) {
    const cleanVerb = verbMatch[1].replace(/[.\]]+$/g, "").trim();
    if (hasMeaningfulPromptText(cleanVerb)) {
      return `${prefix}، ${cleanVerb}`;
    }
  }

  return `${prefix}، أجب عما يلي:`;
}

function stripLeakedMcqOptionsBlock(text: string): string {
  if (!text) return "";
  const lines = text.split("\n");
  const out: string[] = [];
  for (const line of lines) {
    if (/^\s*[-•*]?\s*(?:\(\s*(?:أ|ا)\s*\)|أ\s*[)\].:-])/.test(line.trim())) {
      break;
    }
    const inlineIdx = line.search(
      /(?:^|\s+)(?:\(\s*(?:أ|ا)\s*\)|أ\s*[)\].:-])(?:\s|$)[\s\S]*?(?:\(\s*ب\s*\)|ب\s*[)\].:-])(?:\s|$)/i
    );
    if (inlineIdx >= 0) {
      if (inlineIdx > 2) out.push(line.slice(0, inlineIdx).trim());
      break;
    }
    out.push(line);
  }
  return out.join("\n").trim();
}

export function healPrintableMathQuestionItem(
  item: PrintableMathQuestionItem,
  rawSourceWithTag?: string
): PrintableMathQuestionItem {
  let promptAr = stripNotebookLMSelfTalkMonologue(stripNotebookLMStageEnvelope(item.promptAr || ""));

  if (item.kind === "mcq" && item.mcqChoicesAr && item.mcqChoicesAr.length >= 4) {
    promptAr = stripLeakedMcqOptionsBlock(promptAr);
  }

  if (!hasMeaningfulPromptText(promptAr)) {
    const recovered = recoverAskedPromptFromFigureTag(
      rawSourceWithTag || item.rawSvgMarkup || ""
    );
    if (recovered) {
      promptAr = recovered;
    }
  }

  const cleanLine = (raw: string) =>
    stripNotebookLMSelfTalkMonologue(stripNotebookLMStageEnvelope(raw || ""));
  const cleanModelAnswer = cleanLine(item.modelAnswerAr || "");
  const cleanSteps = item.solutionStepsAr
    ? item.solutionStepsAr
        .map((s) => {
          const cleaned = cleanLine(s);
          const afterFinalPrefix = cleaned
            .replace(/^(?:الناتج\s*النهائي|الإجابة\s*النهائية)\s*:\s*/i, "")
            .trim();
          if (
            !cleaned ||
            /^(?:أولاً|ثانياً|ثالثاً|رابعاً|خامساً|سادساً|سابعاً|ثامناً|تاسعاً|عاشراً)\s*:\s*الدرس(?=\s|$)/i.test(
              afterFinalPrefix
            )
          ) {
            return "";
          }
          return cleaned;
        })
        .filter((s) => s.length > 0)
    : undefined;

  const resolvedPrompt = promptAr || item.promptAr;
  const graphingEnriched = enrichGraphingQuestionWithTableAndSolutionGraph({
    promptText: resolvedPrompt,
    solutionSteps: cleanSteps,
    modelAnswerText: cleanModelAnswer,
  });

  if (graphingEnriched) {
    const resolvedSolGraph = graphingEnriched.solutionGraphSpec ?? item.solutionGraphSpec;
    const blankGraphGrid =
      item.blankStudentAxisSvgMarkup ??
      (resolvedSolGraph ? synthesizeBlankGridFromGraphSpec(resolvedSolGraph) : undefined);
    return healStrippedRootsAndIntervalsInQuestion({
      ...item,
      promptAr: graphingEnriched.cleanPromptText || resolvedPrompt,
      modelAnswerAr: graphingEnriched.enrichedModelAnswer || cleanModelAnswer,
      solutionStepsAr:
        graphingEnriched.enrichedSteps.length > 0 ? graphingEnriched.enrichedSteps : undefined,
      graphSpec: undefined,
      geometryFigure: undefined,
      rawSvgMarkup: undefined,
      solutionGraphSpec: resolvedSolGraph,
      blankStudentAxisSvgMarkup: blankGraphGrid,
    });
  }

  const isCoordPlottingTask = isStudentAskedToPlotCoordinateTask(resolvedPrompt);
  if (isCoordPlottingTask) {
    const blankCoordGrid =
      item.blankStudentAxisSvgMarkup ??
      synthesizeBlankStudentCoordinateGridSvg({ promptText: resolvedPrompt }) ??
      undefined;
    const solvedCoordSvg =
      item.solutionRawSvgMarkup ??
      synthesizeCoordinateTaskSolutionSvg({
        promptText: resolvedPrompt,
        solutionSteps: cleanSteps,
        modelAnswerText: cleanModelAnswer,
      }) ??
      undefined;
    return healStrippedRootsAndIntervalsInQuestion({
      ...item,
      promptAr: resolvedPrompt,
      modelAnswerAr: cleanModelAnswer,
      solutionStepsAr: cleanSteps && cleanSteps.length > 0 ? cleanSteps : undefined,
      geometryFigure: undefined,
      graphSpec: undefined,
      rawSvgMarkup: undefined,
      blankStudentAxisSvgMarkup: blankCoordGrid,
      solutionRawSvgMarkup: solvedCoordSvg,
    });
  }

  const isStatsConstruction = isStudentAskedToConstructStatsChart(resolvedPrompt);
  const hasGivenStatsSourceFigure =
    Boolean(item.geometryFigure || item.rawSvgMarkup) &&
    (/(?:المقابل|المجاور)/i.test(resolvedPrompt) ||
      item.geometryFigure?.branchId === "stats_frequency_distribution_table" ||
      (item.geometryFigure?.branchId === "stats_histogram_columns" &&
        !/ارسم\s*مدرج|مثل[\s\S]{0,40}بمدرج/i.test(resolvedPrompt)) ||
      (item.geometryFigure?.branchId === "stats_pie_circular_sectors" &&
        !/ارسم\s*قطاع|مثل[\s\S]{0,40}بالقطاعات/i.test(resolvedPrompt)));
  const synthesizedStatsSolutionSvg = isStatsConstruction
    ? item.solutionRawSvgMarkup ??
      synthesizeStatisticalConstructionSolutionSvg({
        promptText: resolvedPrompt,
        solutionSteps: cleanSteps,
        modelAnswerText: cleanModelAnswer,
      }) ??
      undefined
    : item.solutionRawSvgMarkup;
  const blankStudentAxisSvgMarkup = isStatsConstruction
    ? item.blankStudentAxisSvgMarkup ??
      synthesizeBlankStudentNumberLineSvg({
        promptText: resolvedPrompt,
        solutionSteps: cleanSteps,
        modelAnswerText: cleanModelAnswer,
      }) ??
      undefined
    : item.blankStudentAxisSvgMarkup;

  const stdDevEnriched = enrichStandardDeviationSolutionWithTable({
    promptText: resolvedPrompt,
    rawDrawingTagArabic: rawSourceWithTag,
    solutionSteps: cleanSteps,
    modelAnswerText: cleanModelAnswer,
  });

  if (stdDevEnriched || isStatsConstruction) {
    const shouldStripStudentFigure = isStatsConstruction && !hasGivenStatsSourceFigure;
    return healStrippedRootsAndIntervalsInQuestion({
      ...item,
      promptAr: resolvedPrompt,
      modelAnswerAr: stdDevEnriched?.enrichedModelAnswer || cleanModelAnswer,
      solutionStepsAr: stdDevEnriched
        ? stdDevEnriched.enrichedSteps.length > 0
          ? stdDevEnriched.enrichedSteps
          : undefined
        : cleanSteps && cleanSteps.length > 0
          ? cleanSteps
          : undefined,
      geometryFigure: shouldStripStudentFigure ? undefined : item.geometryFigure,
      rawSvgMarkup: shouldStripStudentFigure ? undefined : item.rawSvgMarkup,
      solutionRawSvgMarkup: synthesizedStatsSolutionSvg,
      blankStudentAxisSvgMarkup,
    });
  }

  const hasPreDrawn = Boolean(item.geometryFigure || item.graphSpec || item.rawSvgMarkup);
  const synthesizedAreaModelSolSvg =
    !item.solutionRawSvgMarkup && !item.solutionGraphSpec
      ? synthesizeAreaModelSolutionSvg({
          promptText: resolvedPrompt,
          solutionSteps: cleanSteps,
          modelAnswerText: cleanModelAnswer,
          hasPreDrawnFigure: hasPreDrawn,
          isMcq: item.kind === "mcq" || Boolean(item.mcqChoicesAr && item.mcqChoicesAr.length >= 2),
        }) ?? undefined
      : item.solutionRawSvgMarkup;

  return healStrippedRootsAndIntervalsInQuestion({
    ...item,
    promptAr: resolvedPrompt,
    modelAnswerAr: cleanModelAnswer,
    solutionStepsAr: cleanSteps && cleanSteps.length > 0 ? cleanSteps : undefined,
    ...(synthesizedAreaModelSolSvg ? { solutionRawSvgMarkup: synthesizedAreaModelSolSvg } : {}),
  });
}
