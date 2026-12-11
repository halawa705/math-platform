/**
 * @file notebooklm-exam-questions-parser.ts
 * @description محلل أسئلة الاختبارات والمراجعات وأوراق العمل الشامل (Universal Multi-Format Exam Parser).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 200 سطر).
 */

import type { QuestionAssessmentIR, MathQuestionPatternKind } from "../ir/question-assessment-ir";
import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { sanitizeNotebookLMCitationsAndLatex, healFourRaysHallucination } from "./notebooklm-citation-latex-sanitizer";
import { synthesizeEmptyMcqChoices } from "./mcq-empty-choice-synthesizer";
import type { CurriculumStageKind } from "./unsolicited-diagram-guard";
import { extractExamQuestionDiagrams, cleanExamStudentPromptArabic } from "./exam-question-diagram-extractor";
import { recoverAskedPromptFromFigureTag } from "./printable-question-self-healer-ssot";
import { enrichGraphingQuestionWithTableAndSolutionGraph } from "../geometry-engine/graph-compositor/function-graphing-solution-synthesizer";
import { enrichStandardDeviationSolutionWithTable } from "../statistics-engine/standard-deviation-solution-table-synthesizer";
import {
  isStudentAskedToConstructStatsChart,
  synthesizeBlankStudentNumberLineSvg,
  synthesizeStatisticalConstructionSolutionSvg,
} from "../statistics-engine/statistics-construction-solution-svg-synthesizer";
import {
  isStudentAskedToPlotCoordinateTask,
  synthesizeBlankGridFromGraphSpec,
  synthesizeBlankStudentCoordinateGridSvg,
  synthesizeCoordinateTaskSolutionSvg,
} from "../geometry-engine/analytic-function-family/blank-coordinate-grid-and-solution-synthesizer";
import { mergeLogicalSolutionSteps } from "./math-logical-solution-steps-merger";
import { cleanMarkdownBackticksFromMathStep, extractAndCleanSolutionStepFigures } from "./solution-step-figure-and-backtick-cleaner";
import {
  isBareLessonHeaderLine,
  isNonQuestionMetaBlock,
  stripNotebookLMSelfTalkMonologue,
  stripNotebookLMStageEnvelope,
} from "./notebooklm-stage-envelope-cleaner";
import { classifyMathQuestionDifficulty, stripDifficultyMarkerFromPrompt } from "./math-question-difficulty-classifier";
import { hasTrueSequentialDotNumbering, hasTrueSequentialParenthesesNumbering, splitUnnumberedQuestionParagraphs } from "./notebooklm-unnumbered-questions-splitter";
import { parseFreeformExamMarkdownToIR } from "./notebooklm-freeform-exam-markdown-fallback";
import {
  parseChoicesTupleFromBlock,
  stripInlineChoicesFromPromptText,
} from "./mcq-choice-markers-parser-helper";

export { parseChoicesTupleFromBlock, stripInlineChoicesFromPromptText, mergeLogicalSolutionSteps };

export const MODULE_ID_NOTEBOOKLM_EXAM_QUESTIONS_PARSER = "notebooklm_exam_questions_parser" as const;

export function resolveCorrectChoiceIndex(
  rawCorrect: string,
  choices: readonly [string, string, string, string] | undefined
): 0 | 1 | 2 | 3 | undefined {
  if (!choices || !rawCorrect) return undefined;
  const trimmed = rawCorrect.trim();
  const letterMatch = trimmed.match(/(?:^|\s)\(?([أابجدABCD1-4]|جـ)\)?(?:\s|$|[):-]|\\.(?!\\d))/i);
  const letterMap: Record<string, 0 | 1 | 2 | 3> = {
    أ: 0, ا: 0, A: 0, "1": 0, "١": 0, ب: 1, B: 1, "2": 1, "٢": 1,
    ج: 2, "جـ": 2, C: 2, "3": 2, "٣": 2, د: 3, D: 3, "4": 3, "٤": 3,
  };
  if (letterMatch?.[1] && letterMatch[1] in letterMap) return letterMap[letterMatch[1]];
  const exactIdx = choices.findIndex((c) => c.length > 0 && (c === trimmed || trimmed.includes(c) || c.includes(trimmed)));
  return exactIdx >= 0 && exactIdx <= 3 ? (exactIdx as 0 | 1 | 2 | 3) : 0;
}

function extractFieldMultiline(block: string, fieldPattern: string): string {
  const regex = new RegExp(
    `(?:^|\\n)\\s*(?:${fieldPattern})\\s*:[ \\t]*([\\s\\S]*?)(?=\\n\\s*(?:النمط|النوع|الدرس|الفكرة|الدرجة|النص|السؤال|المعطيات|المطلوب|البدائل|الاختيارات|الخيارات|الإجابة_الصحيحة|الإجابة الصحيحة|إجابة_الصحيحة|إجابة الصحيحة|الإجابة|إجابة|الإجابات_المقبولة|الإجابات المقبولة|خطوات_الحل|خطوات الحل|خطوات|البرهان_والخطوات|الحل|البرهان|الشرح|الإجابة_النهائية|الإجابة النهائية|الناتج_النهائي|الناتج النهائي|الرسم|رسم|الشكل|شكل|المحافظة|المصدر)\\s*:|$)`,
    "i"
  );
  return (block.match(regex)?.[1] ?? "").replace(/\s*---+\s*$/g, "").trim();
}

export function parseNotebookLMExamQuestionsToIR(params: {
  readonly rawText: string;
  readonly branchId: MathBranchId;
  readonly unitId: string;
  readonly lessonId: string;
  readonly lessonTitleArabic: string;
  readonly gradeId?: string;
  readonly stage?: CurriculumStageKind;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
  readonly disableMcqAutoDetection?: boolean;
}): readonly QuestionAssessmentIR[] {
  let { cleanedText } = sanitizeNotebookLMCitationsAndLatex(params.rawText);
  if (!cleanedText) return [];

  // إزالة علامات الاقتباس الافتتاحية والختامية إذا نسخ المستخدم الرد كاملاً بين تنصيص
  cleanedText = cleanedText.replace(/^[\s"“«]+|[\s"”»]+$/g, "").trim();

  let rawBlocks: string[] = [];
  let hasExplicitNumbering = false;
  if (/===\s*\[(?:QUESTION|سؤال|Q)\s*:\s*\d+\]/i.test(cleanedText)) {
    hasExplicitNumbering = true;
    rawBlocks = cleanedText.split(/===\s*\[(?:QUESTION|سؤال|Q)\s*:\s*\d+\][^\n]*===/i).map((b) => b.trim()).filter((b) => b.length > 6);
  } else if (/(?:^|\n)\s*(?:\[\d+\]|#\d+)(?:\s*[:.-]?\s+|\s*(?=\[))/m.test(cleanedText)) {
    hasExplicitNumbering = true;
    rawBlocks = cleanedText
      .split(/(?:^|\n)\s*(?=(?:\[\d+\]|#\d+)(?:\s*[:.-]?\s+|\s*(?=\[)))/m)
      .filter((b) => /^\s*(?:\[\d+\]|#\d+)/.test(b))
      .map((b) => b.replace(/^\s*(?:\[\d+\]|#\d+)\s*[:.-]?\s*/, "").trim())
      .filter((b) => b.length > 6 && !isNonQuestionMetaBlock(b));
  } else if (hasTrueSequentialParenthesesNumbering(cleanedText)) {
    hasExplicitNumbering = true;
    rawBlocks = cleanedText
      .split(/(?:^|\n)\s*(?=\(\d+\)\s+)/m)
      .filter((b) => /^\s*\(\d+\)\s+/.test(b))
      .map((b) => b.replace(/^\s*\(\d+\)\s*/, "").trim())
      .filter((b) => b.length > 6 && !isNonQuestionMetaBlock(b));
  } else if (hasTrueSequentialDotNumbering(cleanedText)) {
    hasExplicitNumbering = true;
    rawBlocks = cleanedText
      .split(/(?:^|\n)\s*(?=(?:(?:السؤال|سؤال)\s+(?:\[\d+\]|\(\d+\)|\d+|الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|[1-9]\d*)\s*[:.-]?|\d+[.)-]\s+))/m)
      .filter((b) => /^\s*(?:(?:السؤال|سؤال)\s+|\d+[.)-]\s+)/i.test(b))
      .map((b) => b.replace(/^\s*(?:(?:السؤال|سؤال)\s+(?:\[\d+\]|\(\d+\)|\d+|الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|[1-9]\d*)\s*[:.-]?|\d+[.)-]\s+)/, "").trim())
      .filter((b) => b.length > 8 && !isNonQuestionMetaBlock(b));
  }

  // معالجة ذكية في حال غياب الترقيم الصريح: فحص Markdown الحر أولاً ثم تقسيم الفقرات غير المرقمة
  if (
    rawBlocks.length === 0 &&
    /(?:^|\n)\s*(?:[-•*]\s*\(أ\)|#{1,4}\s+[\s\S]*\n\s*[-•*]?\s*\(أ\))/m.test(params.rawText)
  ) {
    const fallback = parseFreeformExamMarkdownToIR(params);
    if (fallback.length > 0) return fallback;
  }
  if (rawBlocks.length <= 1) {
    rawBlocks = splitUnnumberedQuestionParagraphs(cleanedText);
  }

  rawBlocks = rawBlocks.filter((b) => b.length > 5 && !isNonQuestionMetaBlock(b));
  if (rawBlocks.length === 0) {
    return parseFreeformExamMarkdownToIR(params);
  }

  // دمج الجداول المنفصلة أو الكتل الناقصة الملحقة بالمسألة السابقة لمنع تحول الجدول لسؤال مستقل بدون رأس
  const consolidated: string[] = [];
  for (const block of rawBlocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    const hasMcqChoices = /(?:^|\n)\s*\([أابجدA-D]\)/m.test(trimmed);
    const hasAnswerKey = /(?:الإجابة\s+الصحيحة|الناتج\s+النهائي)\s*[:：]/.test(trimmed);
    const hasQuestionStem = /(?:أوجد|احسب|اكتب|حدد|ما|هل|إذا|كم|مثل|ارسم|أكمل|كو[ّ]?ن|قارن|رتب|صنف|حلل|اختر|ضع|بي[ّ]?ن|وضح|استخدم|من\s+جدول|لاحظ\s+الجدول|قاعدة\s+النمط|(?:الجدول|البيانات)\s+(?:التالي|المقابل|الآتي|التالية|الآتية))/i.test(trimmed);
    const isTable =
      !hasMcqChoices &&
      !hasAnswerKey &&
      (trimmed.startsWith("|") || (!hasExplicitNumbering && /^\s*\|.*\|\s*$/m.test(trimmed) && !hasQuestionStem));
    if (isTable && consolidated.length > 0) {
      consolidated[consolidated.length - 1] = `${consolidated[consolidated.length - 1]}\n\n${trimmed}`;
    } else {
      consolidated.push(trimmed);
    }
  }
  rawBlocks = consolidated;

  return rawBlocks.map((block, idx): QuestionAssessmentIR => {
    const orderNumber = idx + 1;
    const rawKind = extractFieldMultiline(block, "النمط|النوع").toLowerCase();
    const rawLesson = extractFieldMultiline(block, "الدرس");
    const effectiveLessonTitle = rawLesson || params.lessonTitleArabic;
    const rawMarks = Number(extractFieldMultiline(block, "الدرجة"));
    const explicitPrompt = extractFieldMultiline(block, "النص|السؤال|نص المسألة");
    const rawGiven = extractFieldMultiline(block, "المعطيات");
    const rawRequired = extractFieldMultiline(block, "المطلوب");
    const rawCorrect = extractFieldMultiline(block, "الإجابة_الصحيحة|الإجابة الصحيحة");
    const rawSteps = extractFieldMultiline(block, "خطوات_الحل|خطوات الحل|البرهان_والخطوات|الحل|الشرح");
    const rawFinalAnswer = extractFieldMultiline(block, "الإجابة_النهائية|الإجابة النهائية|الناتج النهائي");
    const rawAccepted = extractFieldMultiline(block, "الإجابات_المقبولة|الإجابات المقبولة");
    const rawGov = extractFieldMultiline(block, "المحافظة|المصدر");
    const rawDrawing = extractFieldMultiline(block, "الرسم|رسم|الشكل|شكل");

    const fallbackPrompt = block
      .split(/\n\s*(?:الرسم|رسم|الشكل|شكل|البدائل|الاختيارات|الخيارات|الإجابة[_\s]*الصحيحة|إجابة[_\s]*الصحيحة|الإجابة[_\s]*النهائية|الناتج[_\s]*النهائي|خطوات[_\s]*الحل|البرهان|الحل|الشرح)\s*:/i)[0]
      ?.replace(/^(?:النمط|النوع|الدرس|الفكرة|الدرجة)\s*:.*$/gm, "")
      .replace(/\|\s*معرف\s*السؤال\s*:\s*[^\n|]+/gi, "")
      .replace(/^\[(?:اختر|أكمل|مقالي)\]\s*/i, "")
      .replace(/^\s*(?:\[\d+\]|#\d+)\s*[:.-]?\s*/, "")
      .trim();

    const basePrompt = healFourRaysHallucination(explicitPrompt || fallbackPrompt || block);
    const isExplicitMcqKind = /(?:اختر|mcq|multiple|اختيار)/i.test(rawKind);
    const rawChoices =
      params.disableMcqAutoDetection && !isExplicitMcqKind
        ? undefined
        : parseChoicesTupleFromBlock(block, rawKind);
    const promptWithoutChoices = rawChoices ? stripInlineChoicesFromPromptText(basePrompt) : basePrompt;
    const extractedDiagrams = extractExamQuestionDiagrams({
      block,
      basePrompt: promptWithoutChoices,
      rawDrawing,
      branchId: params.branchId,
      lessonId: params.lessonId,
      lessonTitleArabic: effectiveLessonTitle,
      orderNumber,
      gradeId: params.gradeId,
      stage: params.stage,
      notationLanguage: params.notationLanguage,
      numeralMode: params.numeralMode,
    });

    const modelSolutionStepsArabic = (
      rawSteps ? mergeLogicalSolutionSteps(stripNotebookLMSelfTalkMonologue(stripNotebookLMStageEnvelope(rawSteps))) : rawCorrect ? [stripNotebookLMSelfTalkMonologue(stripNotebookLMStageEnvelope(rawCorrect))] : []
    ).filter((l) => l.length > 0 && !isBareLessonHeaderLine(l));
    const finalCanonicalAnswerArabic =
      stripNotebookLMSelfTalkMonologue(stripNotebookLMStageEnvelope(rawFinalAnswer || rawCorrect)) ||
      modelSolutionStepsArabic[modelSolutionStepsArabic.length - 1] ||
      "";
    const synthResult = rawChoices
      ? synthesizeEmptyMcqChoices({ choices: rawChoices, solutionText: `${rawCorrect} ${finalCanonicalAnswerArabic}` })
      : undefined;
    const mcqChoicesArabic = synthResult?.choices;
    const synthesizedMcqIndices = synthResult && synthResult.synthesizedIndices.length > 0 ? synthResult.synthesizedIndices : undefined;
    const correctMcqChoiceIndex = resolveCorrectChoiceIndex(rawCorrect || rawFinalAnswer, mcqChoicesArabic);
    const inlineGovMatch = basePrompt.match(/(?:\{\s*(محافظة\s+[^}\n]+)\s*\}|\[\s*(محافظة\s+[^\]\n]+)\s*\]|\(\s*(محافظة\s+[^)\n]+)\s*\))/i);
    const resolvedGov = (rawGov || inlineGovMatch?.[1] || inlineGovMatch?.[2] || inlineGovMatch?.[3] || "").trim();
    const hasRenderedDiagram = Boolean(
      extractedDiagrams.attachedGeometryFigure || extractedDiagrams.graphSpec || extractedDiagrams.rawSvgMarkup
    );
    const cleanPrompt = stripDifficultyMarkerFromPrompt(cleanExamStudentPromptArabic(promptWithoutChoices, hasRenderedDiagram));

    const patternKind: MathQuestionPatternKind =
      rawKind.includes("mcq") || rawKind.includes("اختر") || rawKind.includes("multiple") || mcqChoicesArabic !== undefined ? "mcq"
        : rawKind.includes("short") || rawKind.includes("قصيرة") ? "direct_answer"
        : rawKind.includes("proof") || rawKind.includes("برهان") || rawKind.includes("مقالي") || rawKind.includes("essay") ? "proof_reasoning"
        : rawKind.includes("comp") || rawKind.includes("أكمل") ? "completion"
        : params.disableMcqAutoDetection ? "proof_reasoning" : "direct_answer";

    const resolvedPromptText =
      cleanPrompt || recoverAskedPromptFromFigureTag(promptWithoutChoices) || promptWithoutChoices;
    const graphingEnriched = enrichGraphingQuestionWithTableAndSolutionGraph({
      promptText: resolvedPromptText,
      solutionSteps: modelSolutionStepsArabic,
      modelAnswerText: finalCanonicalAnswerArabic,
    });
    const finalPromptArabic = graphingEnriched ? graphingEnriched.cleanPromptText : resolvedPromptText;
    const baseStepsAfterGraph = graphingEnriched ? graphingEnriched.enrichedSteps : modelSolutionStepsArabic;
    const baseAnsAfterGraph = graphingEnriched
      ? graphingEnriched.enrichedModelAnswer
      : finalCanonicalAnswerArabic;
    const stdDevEnriched = enrichStandardDeviationSolutionWithTable({
      promptText: finalPromptArabic,
      rawDrawingTagArabic: extractedDiagrams.rawDrawingTagArabic,
      solutionSteps: baseStepsAfterGraph,
      modelAnswerText: baseAnsAfterGraph,
      notationLanguage: params.notationLanguage,
    });
    const rawFinalSteps = stdDevEnriched ? stdDevEnriched.enrichedSteps : baseStepsAfterGraph;
    const cleanedSolFigs = extractAndCleanSolutionStepFigures({ steps: rawFinalSteps, figureIdPrefix: `q_${params.lessonId}_${orderNumber}`, notationLanguage: params.notationLanguage, numeralMode: params.numeralMode });
    const finalSolutionSteps = cleanedSolFigs.cleanSteps;
    const finalAnswerArabic = cleanMarkdownBackticksFromMathStep(stdDevEnriched ? stdDevEnriched.enrichedModelAnswer : baseAnsAfterGraph);
    const isStatsConstruction = isStudentAskedToConstructStatsChart(finalPromptArabic);
    const isCoordPlot = isStudentAskedToPlotCoordinateTask(finalPromptArabic);
    const solutionRawSvgMarkup = isStatsConstruction
      ? synthesizeStatisticalConstructionSolutionSvg({
          promptText: finalPromptArabic,
          solutionSteps: finalSolutionSteps,
          modelAnswerText: finalAnswerArabic,
          numeralMode: params.numeralMode,
        }) ?? undefined
      : isCoordPlot
        ? synthesizeCoordinateTaskSolutionSvg({
            promptText: finalPromptArabic,
            solutionSteps: finalSolutionSteps,
            modelAnswerText: finalAnswerArabic,
            numeralMode: params.numeralMode,
            notationLanguage: params.notationLanguage,
          }) ?? undefined
        : cleanedSolFigs.solutionRawSvgMarkup;
    const blankStudentAxisSvgMarkup = isStatsConstruction
      ? synthesizeBlankStudentNumberLineSvg({
          promptText: finalPromptArabic,
          solutionSteps: finalSolutionSteps,
          modelAnswerText: finalAnswerArabic,
          numeralMode: params.numeralMode,
        }) ?? undefined
      : isCoordPlot
        ? synthesizeBlankStudentCoordinateGridSvg({
            promptText: finalPromptArabic,
            numeralMode: params.numeralMode,
            notationLanguage: params.notationLanguage,
          }) ?? undefined
        : graphingEnriched?.solutionGraphSpec
          ? synthesizeBlankGridFromGraphSpec(
              graphingEnriched.solutionGraphSpec,
              params.numeralMode,
              params.notationLanguage
            )
          : undefined;

    return {
      questionId: `q_${params.lessonId}_${orderNumber}`, displayOrderNumber: orderNumber,
      branchId: params.branchId, unitId: params.unitId, lessonId: params.lessonId, lessonTitleArabic: effectiveLessonTitle,
      rawDrawingTagArabic: extractedDiagrams.rawDrawingTagArabic, patternKind,
      cognitiveDepth: classifyMathQuestionDifficulty({ rawBlock: block, promptArabic: finalPromptArabic || basePrompt, patternKind }),
      allocatedMarks: Number.isFinite(rawMarks) && rawMarks > 0 ? rawMarks : 2,
      estimatedSolveMinutes: patternKind === "proof_reasoning" ? 5 : 2,
      promptArabic: finalPromptArabic,
      givenDataArabic: rawGiven ? rawGiven.split("|").map((s) => s.trim()).filter(Boolean) : undefined,
      requiredToProveOrFindArabic: rawRequired || undefined,
      mcqChoicesArabic, correctMcqChoiceIndex, synthesizedMcqIndices,
      modelSolutionStepsArabic: finalSolutionSteps,
      finalCanonicalAnswerArabic: finalAnswerArabic,
      acceptedAnswersArabic: rawAccepted ? rawAccepted.split("|").map((s) => s.trim()).filter(Boolean) : undefined,
      figureDiagnosticsAr: extractedDiagrams.figureDiagnosticsAr,
      partialStatsFigureSpec: extractedDiagrams.partialStatsSpec,
      attachedGeometryFigure: graphingEnriched || isStatsConstruction ? undefined : extractedDiagrams.attachedGeometryFigure,
      graphSpec: graphingEnriched ? undefined : extractedDiagrams.graphSpec,
      solutionGraphSpec: graphingEnriched?.solutionGraphSpec ?? cleanedSolFigs.solutionGraphSpec,
      solutionRawSvgMarkup,
      blankStudentAxisSvgMarkup,
      rawSvgMarkup: graphingEnriched || isStatsConstruction ? undefined : extractedDiagrams.rawSvgMarkup,
      notationLanguage: params.notationLanguage, numeralMode: params.numeralMode,
      authenticCitation: resolvedGov && !resolvedGov.includes("غير مذكور") ? { governorateNameArabic: resolvedGov } : undefined,
      answerLinesCount: 0, hasDottedDivider: true,
    };
  });
}
