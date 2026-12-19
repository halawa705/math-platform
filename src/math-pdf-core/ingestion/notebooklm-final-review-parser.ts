/**
 * @file notebooklm-final-review-parser.ts
 * @description محلل ودامج مراحل المراجعة النهائية الشاملة ومراجعات الشهور الثلاث:
 * 1. المرحلة ١ (`stage1Raw`): أسئلة الاختيار من متعدد (MCQ) وإجابتها الصحيحة تحت كل سؤال.
 * 2. المرحلة ٢ (`stage2Raw`): الأسئلة المقالية والبرهان الاستدلالي.
 * 3. المرحلة ٣ (`stage3Raw` - اختيارية): إجابات الأسئلة المقالية الصادرة في المرحلة ٢ وربطها تلقائياً بكل سؤال مقالي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 185 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import {
  convertQuestionAssessmentIRToPrintableItem,
  type PrintableMathQuestionItem,
} from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { sanitizeNotebookLMCitationsAndLatex } from "./notebooklm-citation-latex-sanitizer";
import { parseNotebookLMExamQuestionsToIR } from "./notebooklm-exam-questions-parser";
import { healPrintableMathQuestionItem } from "./printable-question-self-healer-ssot";
import { splitRawSolutionStepsMathSafe } from "./math-safe-solution-steps-splitter";
import {
  isBareLessonHeaderLine,
  isNonQuestionMetaBlock,
} from "./notebooklm-stage-envelope-cleaner";
import type { CurriculumStageKind } from "./unsolicited-diagram-guard";
import {
  getDefaultNumeralAndNotationForGradeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import { buildStemAndLeafPlotSvgMarkup, parseStemAndLeafSpecFromText } from "../statistics-engine/stem-and-leaf-plot-svg-builder";
import { findStructuredFigureTagSpan, stripStructuredFigureTagsFromText } from "../structured-figures/structured-figure-json-extractor";
import { cleanMarkdownBackticksFromMathStep, extractAndCleanSolutionStepFigures } from "./solution-step-figure-and-backtick-cleaner";

const STAGE3_HEADER_LINE_PREFIX_REGEX =
  /^(?:(?:حل|إجابة)\s*(?:السؤال|المسألة|التمرين)?\s*[:.-]?\s*(?:\[\d+\]|\(\d+\)|#?\d+)?|(?:السؤال|المسألة|سؤال|س)\s*(?:\[\d+\]|\(\d+\)|#?\d+)?|===\s*\[[^\n\]]+\]|\[\d+\]|\(\d+\)|#\d+(?=\s|\[|:|$))\s*[:.-]?\s*/i;

const STAGE3_STEP_NUMBERED_PREFIX_REGEX =
  /^(?:(?:حل|إجابة)\s+(?:السؤال|المسألة|التمرين)\s*(?:\[\d+\]|\(\d+\)|#?\d+)\s*[:.-]?|(?:السؤال|سؤال|س)\s*(?:\[\d+\]|\(\d+\)|#\d+|\d+)\s*[:.-]|===\s*\[[^\n\]]+\]|\[\d+\]\s*|\(\d+\)\s*|#\d+\b\s*|\d+[.)-]\s*)\s*/i;

export const MODULE_ID_NOTEBOOKLM_FINAL_REVIEW_PARSER =
  "notebooklm_final_review_parser" as const;

const ARABIC_ORDINAL_INDEX_MAP: Record<string, number> = {
  الأولى: 1, الأول: 1, الثانية: 2, الثاني: 2, الثالثة: 3, الثالث: 3, الرابعة: 4, الرابع: 4,
  الخامسة: 5, الخامس: 5, السادسة: 6, السادس: 6, السابعة: 7, السابع: 7, الثامنة: 8, الثامن: 8,
  التاسعة: 9, التاسع: 9, العاشرة: 10, العاشر: 10, "الحادية عشرة": 11, "الحادي عشر": 11,
  "الثانية عشرة": 12, "الثاني عشر": 12, "الثالثة عشرة": 13, "الثالث عشر": 13,
  "الرابعة عشرة": 14, "الرابع عشر": 14, "الخامسة عشرة": 15, "الخامس عشر": 15,
  "السادسة عشرة": 16, "السادس عشر": 16, "السابعة عشرة": 17, "السابع عشر": 17,
  "الثامنة عشرة": 18, "الثامن عشر": 18, "التاسعة عشرة": 19, "التاسع عشر": 19,
  العشرون: 20, العشرين: 20, الثلاثون: 30, الثلاثين: 30,
};

function cleanConversationalIntro(text: string): string {
  return text.trim().replace(
    /^(?:(?:إليك|فيما\s+يلي|مرحباً|أهلاً|نقدم|نموذج\s+(?:إجابة|الإجابة)|كراسة\s+الإجابة|حلول\s+المسائل|المرحلة\s+الثالثة|إجابات\s+المسائل)[^\n:]*[:\n]+)+/i,
    ""
  ).trim();
}

const STRONG_SOLUTION_HEADER_SPLIT_REGEX =
  /(?:^|\n)[ \t]*(?=(?:#{1,6}\s+|[-•*]\s+)?(?:(?:حل|إجابة)\s*(?:السؤال|المسألة|التمرين)(?:\s*[:.-]?\s*(?:\[\d+\]|\(\d+\)|#?\d+|الأولى?|الثاني?ة?|الثالثة?|الرابعة?|الخامسة?|السادسة?|السابعة?|الثامنة?|التاسعة?|العاشرة?|الحادي\s*عشر|الثاني\s*عشر))?|(?:حل|إجابة)\s*[:.-]?\s*(?:\[\d+\]|\(\d+\)|#\d+)|(?:السؤال|المسألة|سؤال|س)\s+(?:\[\d+\]|\(\d+\)|#?\d+|الأولى?|الثاني?ة?|الثالثة?|الرابعة?|الخامسة?|السادسة?|السابعة?|الثامنة?|التاسعة?|العاشرة?|الحادي\s*عشر|الثاني\s*عشر)|===\s*\[(?:SOLUTION|حل|QUESTION|إجابة)|\[\d+\]|\(\d+\)|#\d+\s*[:.-]?))/i;

const STRONG_HEADER_FIRST_LINE_TEST =
  /^(?:#{1,6}\s+|[-•*]\s+)?(?:(?:حل|إجابة)\s*(?:السؤال|المسألة|التمرين)|(?:حل|إجابة)\s*[:.-]?\s*(?:\[\d+\]|\(\d+\)|#\d+)|===\s*\[(?:SOLUTION|حل|QUESTION|إجابة)|(?:السؤال|المسألة|سؤال|س)\s+(?:\[\d+\]|\(\d+\)|#?\d+)|\[\d+\]|\(\d+\)|#\d+\b)/i;

const BARE_NUMBERED_HEADER_SPLIT_REGEX =
  /(?:^|\n)[ \t]*(?=\d+[.)-]\s+)/i;

function splitStage3Blocks(cleaned: string): {
  readonly blocks: readonly string[];
  readonly usedStrongHeaders: boolean;
} {
  const strongBlocks = cleaned
    .split(STRONG_SOLUTION_HEADER_SPLIT_REGEX)
    .map((b) => b.trim())
    .filter((b) => b.length > 5);
  if (
    strongBlocks.length >= 2 ||
    (strongBlocks.length === 1 && STRONG_HEADER_FIRST_LINE_TEST.test(strongBlocks[0]))
  ) {
    return {
      blocks: strongBlocks.filter((b) => STRONG_HEADER_FIRST_LINE_TEST.test(b)),
      usedStrongHeaders: true,
    };
  }

  let blocks = cleaned
    .split(BARE_NUMBERED_HEADER_SPLIT_REGEX)
    .map((b) => b.trim())
    .filter((b) => b.length > 5);
  if (blocks.length <= 1) {
    const stepSplits = cleaned
      .split(/(?:^|\n)\s*(?=خطوات[_\s]الحل\s*:)/i)
      .map((b) => b.trim())
      .filter((b) => b.length > 5);
    if (stepSplits.length > 1) {
      blocks = stepSplits;
    } else {
      const dblSplits = cleaned
        .split(/\n{2,}/)
        .map((b) => b.trim())
        .filter((b) => b.length > 5);
      if (dblSplits.length > 1) {
        blocks = dblSplits;
      }
    }
  }
  return { blocks, usedStrongHeaders: false };
}

function extractStage3EssaySolutionsByNumber(
  stage3Cleaned: string,
  _mcqOffset: number = 0
): Map<number, readonly string[]> {
  const map = new Map<number, readonly string[]>();
  if (!stage3Cleaned) return map;

  const sanitized = stage3Cleaned.replace(/^[\s"“«]+|[\s"”»]+$/g, "").trim();
  const cleaned = cleanConversationalIntro(sanitized);
  const { blocks: rawBlocks, usedStrongHeaders } = splitStage3Blocks(cleaned);

  const seqMap = new Map<number, readonly string[]>();
  let seq = 1;
  let pendingLeadingTableForNext: string | null = null;
  const isMdTableLine = (s: string) => s.trim().startsWith("|") && (s.match(/\|/g) ?? []).length >= 2;

  for (const block of rawBlocks) {
    const hasMathOrSolutionTags =
      /(?:خطوات[_\s]الحل|الناتج[_\s]النهائي|الحل\s*:|[=\-+$\times\div\le\ge])/i.test(block);
    if (!hasMathOrSolutionTags) {
      continue;
    }

    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const firstLine = lines[0] ?? "";
    const digitMatch = usedStrongHeaders
      ? firstLine.match(
          /^(?:#{1,6}\s+|[-•*]\s+)?(?:(?:حل|إجابة)\s*(?:السؤال|المسألة|التمرين)?\s*[:.-]?\s*(?:\[(\d+)\]|\((\d+)\)|#?(\d+))|(?:السؤال|المسألة|سؤال|س)\s*(?:\[(\d+)\]|\((\d+)\)|#?(\d+))|===\s*\[(?:SOLUTION|حل|QUESTION|إجابة)\s*:\s*(\d+)\]|\[(\d+)\]|\((\d+)\)|#(\d+)\b)/i
        )
      : firstLine.match(
          /^(?:#{1,6}\s+|[-•*]\s+)?(?:(?:حل|إجابة)\s*(?:السؤال|المسألة|التمرين)?\s*[:.-]?\s*(?:\[(\d+)\]|\((\d+)\)|#?(\d+))|(?:السؤال|المسألة|سؤال|س)\s*(?:\[(\d+)\]|\((\d+)\)|#?(\d+))|===\s*\[(?:SOLUTION|حل|QUESTION|إجابة)\s*:\s*(\d+)\]|\[(\d+)\]|\((\d+)\)|#(\d+)\b|(\d+)[.)-]\s+)/i
        );
    const matchedDigit =
      digitMatch?.[1] || digitMatch?.[2] || digitMatch?.[3] ||
      digitMatch?.[4] || digitMatch?.[5] || digitMatch?.[6] ||
      digitMatch?.[7] || digitMatch?.[8] || digitMatch?.[9] ||
      digitMatch?.[10] || digitMatch?.[11];
    const stripStepBullet = (s: string) => s.trim().replace(/^(?:[-•*–—]\s+)+/, "").trim();
    const isMeaningfulStep = (s: string) => s.length > 0 && !/^[-–—•*|:،.,\s]+$/.test(s);
    const steps: string[] = [];
    if (pendingLeadingTableForNext) {
      steps.push(pendingLeadingTableForNext);
      pendingLeadingTableForNext = null;
    }
    let sawFinalAnswer = false;

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const rawLine = lines[lineIdx].trim();
      if (/^#{1,6}\s+(?:أولاً|ثانياً|ثالثاً|رابعاً|خامساً|سادساً|سابعاً|ثامناً|تاسعاً|عاشراً|الدرس|الوحدة)/i.test(rawLine) || /^#{2,6}\s*$/.test(rawLine)) {
        continue;
      }
      if (isBareLessonHeaderLine(rawLine)) {
        continue;
      }
      // Group contiguous Markdown table rows into a single multi-line step!
      if (isMdTableLine(rawLine)) {
        const tableLines: string[] = [];
        while (lineIdx < lines.length && isMdTableLine(lines[lineIdx])) {
          tableLines.push(lines[lineIdx].trim());
          lineIdx++;
        }
        lineIdx--; // compensate for loop increment
        const tableBlock = tableLines.join("\n");
        if (sawFinalAnswer) {
          // Trailing table placed between Question #N final answer and Question #(N+1) -> attach to #(N+1)!
          pendingLeadingTableForNext = tableBlock;
        } else {
          steps.push(tableBlock);
        }
        continue;
      }
      let line = lines[lineIdx]
        .replace(/^(?:#{1,6}\s+|[-•*]\s+)/, "")
        .replace(
          lineIdx === 0 ? STAGE3_HEADER_LINE_PREFIX_REGEX : STAGE3_STEP_NUMBERED_PREFIX_REGEX,
          ""
        )
        .trim();

      if (!line || /^[-*_]{3,}$/.test(line) || /^(?:💡|📄|📋|📝)?\s*هل\s+(?:ننتقل|ترغب|تود)\b/i.test(line) || isNonQuestionMetaBlock(line)) continue;

      const lineTag = findStructuredFigureTagSpan(line)?.rawTag;
      const lineWithoutTags = stripStructuredFigureTagsFromText(line);
      if (/^خطوات[_\s]الحل\s*:\s*/i.test(lineWithoutTags)) {
        const afterColon = lineWithoutTags.replace(/^خطوات[_\s]الحل\s*:\s*/i, "").trim();
        if (afterColon) {
          steps.push(
            ...splitRawSolutionStepsMathSafe(afterColon).map(stripStepBullet).filter(isMeaningfulStep)
          );
        }
      } else if (/^(?:الناتج[_\s]النهائي|الإجابة[_\s]النهائية)/i.test(lineWithoutTags)) {
        sawFinalAnswer = true;
        steps.push(lineWithoutTags);
      } else if (lineWithoutTags) {
        const parts = splitRawSolutionStepsMathSafe(lineWithoutTags).map(stripStepBullet).filter(isMeaningfulStep);
        steps.push(...parts);
      }
      if (lineTag) steps.push(lineTag);
    }

    if (steps.length > 0) {
      const currentSeq = seq++;
      seqMap.set(currentSeq, steps);
      if (matchedDigit) {
        map.set(Number(matchedDigit), steps);
      } else {
        const ordinalMatch = block.match(
          /^(?:(?:حل|إجابة)?\s*(?:السؤال|المسألة)\s+(الأولى|الأول|الثانية|الثاني|الثالثة|الثالث|الرابعة|الرابع|الخامسة|الخامس|السادسة|السادس|السابعة|السابع|الثامنة|الثامن|التاسعة|التاسع|العاشرة|العاشر))/i
        );
        const ordinalKey = ordinalMatch?.[1];
        if (ordinalKey && ARABIC_ORDINAL_INDEX_MAP[ordinalKey]) {
          map.set(ARABIC_ORDINAL_INDEX_MAP[ordinalKey], steps);
        }
      }
    }
  }
  for (const [k, v] of seqMap) {
    if (!map.has(k)) map.set(k, v);
  }
  return map;
}

/**
 * يدمج ردود المراحل الثلاث للمراجعة النهائية:
 * - المرحلة ١: أسئلة الاختيار من متعدد وإجابتها
 * - المرحلة ٢: الأسئلة المقالية والبرهان
 * - المرحلة ٣ (اختيارية): إجابات الأسئلة المقالية (ترتبط تلقائياً بأسئلة المرحلة ٢)
 */
export function mergeFinalReviewThreeStagesToPrintableItems(params: {
  readonly stage1Raw: string;
  readonly stage2Raw?: string;
  readonly stage3Raw?: string;
  readonly branchId: MathBranchId;
  readonly branchNameAr: string;
  readonly titleArabic: string;
  readonly gradeId?: string;
  readonly stage?: CurriculumStageKind;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
}): readonly PrintableMathQuestionItem[] {
  const gradeDefaults = getDefaultNumeralAndNotationForGradeSSOT(params.gradeId || "");
  const numeralMode = params.numeralMode ?? gradeDefaults.numeralMode;
  const notationLanguage = params.notationLanguage ?? gradeDefaults.notationLanguage;
  const cleanS1 = sanitizeNotebookLMCitationsAndLatex(params.stage1Raw || "").cleanedText;
  const cleanS2 = sanitizeNotebookLMCitationsAndLatex(params.stage2Raw || "").cleanedText;
  const cleanS3 = sanitizeNotebookLMCitationsAndLatex(params.stage3Raw || "").cleanedText;
  const resultItems: PrintableMathQuestionItem[] = [];
  if (cleanS1) {
    const s1Questions = parseNotebookLMExamQuestionsToIR({
      rawText: cleanS1, branchId: params.branchId, unitId: "review-mcq-unit", lessonId: "review-mcq",
      lessonTitleArabic: params.titleArabic, gradeId: params.gradeId, stage: params.stage, notationLanguage, numeralMode,
    });
    s1Questions.forEach((q, idx) => {
      const base = convertQuestionAssessmentIRToPrintableItem(q, params.branchNameAr);
      resultItems.push(healPrintableMathQuestionItem({
        ...base, id: `rev-mcq-${idx + 1}`, questionNumber: resultItems.length + 1,
        ideaBannerTitleAr: idx === 0 ? `أولاً: أسئلة الاختيار من متعدد (${s1Questions.length} سؤالاً)` : undefined,
      }, q.rawDrawingTagArabic));
    });
  }
  const s1Count = resultItems.length;
  const essaySolutionsMap = extractStage3EssaySolutionsByNumber(cleanS3, s1Count);
  if (cleanS2) {
    const s2Essays = parseNotebookLMExamQuestionsToIR({
      rawText: cleanS2, branchId: params.branchId, unitId: "review-essay-unit", lessonId: "review-essay",
      lessonTitleArabic: params.titleArabic, gradeId: params.gradeId, stage: params.stage, notationLanguage, numeralMode, disableMcqAutoDetection: true,
    });

    s2Essays.forEach((q, idx) => {
      const essayOrder = idx + 1;
      const globalQuestionNum = resultItems.length + 1;
      const base = convertQuestionAssessmentIRToPrintableItem(q, params.branchNameAr);
      const matchedSteps =
        essaySolutionsMap.get(essayOrder) ??
        essaySolutionsMap.get(s1Count + essayOrder) ??
        essaySolutionsMap.get(globalQuestionNum);

      const rawSteps =
        matchedSteps && matchedSteps.length > 0
          ? matchedSteps
          : base.solutionStepsAr && base.solutionStepsAr.some((s) => s.trim().length > 0)
            ? base.solutionStepsAr.filter((s) => s.trim().length > 0)
            : undefined;
      const cleanedSol = rawSteps
        ? extractAndCleanSolutionStepFigures({ steps: rawSteps, figureIdPrefix: `rev_essay_${essayOrder}`, notationLanguage, numeralMode })
        : undefined;
      const finalSteps = cleanedSol && cleanedSol.cleanSteps.length > 0 ? cleanedSol.cleanSteps : undefined;

      const itemWithSolutions: PrintableMathQuestionItem = {
        ...base,
        id: `rev-essay-${essayOrder}`,
        questionNumber: resultItems.length + 1,
        marks: q.allocatedMarks > 1 ? q.allocatedMarks : 3,
        modelAnswerAr: finalSteps && finalSteps.length > 0 ? finalSteps.join(" ⇐ ") : cleanMarkdownBackticksFromMathStep(base.modelAnswerAr),
        solutionStepsAr: finalSteps,
        solutionRawSvgMarkup: base.solutionRawSvgMarkup ?? cleanedSol?.solutionRawSvgMarkup,
        solutionGraphSpec: base.solutionGraphSpec ?? cleanedSol?.solutionGraphSpec,
        ideaBannerTitleAr: idx === 0 ? `ثانياً: الأسئلة المقالية والبرهان (${s2Essays.length} مسألة)` : undefined,
      };
      const needsStemRecovery =
        !itemWithSolutions.rawSvgMarkup &&
        (itemWithSolutions.partialStatsFigureSpec?.template === "stem_and_leaf" ||
          (/الساق\s*والأوراق|ساق\s*وأوراق/i.test(itemWithSolutions.promptAr) && /من\s+مخطط|يوضح\s+مخطط/i.test(itemWithSolutions.promptAr)));
      const recoveredStem = needsStemRecovery && finalSteps?.length ? parseStemAndLeafSpecFromText(finalSteps.join("\n")) : null;
      const itemFinal: PrintableMathQuestionItem = recoveredStem
        ? {
            ...itemWithSolutions,
            rawSvgMarkup: buildStemAndLeafPlotSvgMarkup({ ...recoveredStem, keyArabic: recoveredStem.keyArabic ?? itemWithSolutions.partialStatsFigureSpec?.keyArabic }, { numeralMode }),
            partialStatsFigureSpec: undefined,
            figureDiagnosticsAr: undefined,
          }
        : itemWithSolutions;

      resultItems.push(healPrintableMathQuestionItem(itemFinal, q.rawDrawingTagArabic));
    });
  } else if (cleanS3 && resultItems.length === 0) {
    const s3Fallback = parseNotebookLMExamQuestionsToIR({
      rawText: cleanS3, branchId: params.branchId, unitId: "review-s3-unit", lessonId: "review-s3",
      lessonTitleArabic: params.titleArabic, gradeId: params.gradeId, notationLanguage, numeralMode,
    });
    s3Fallback.forEach((q) =>
      resultItems.push(convertQuestionAssessmentIRToPrintableItem(q, params.branchNameAr))
    );
  }

  return resultItems;
}
