/**
 * @file notebooklm-worksheet-questions-block-parser.ts
 * @description محلل كتل الأمثلة المحلولة (`=== [EXAMPLE: n] ===`) وأسئلة ورقة العمل (`=== [QUESTION: n] ===`)،
 * يدعم استخراج رقم الفكرة، النوع (MCQ / ESSAY)، الدرجة، الرسم الهندسي، البدائل، والإجابة النموذجية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 175 سطراً).
 */

import { cleanStudentFacingMathPromptSSOT } from "./notebooklm-citation-latex-sanitizer";
import { synthesizeEmptyMcqChoices } from "./mcq-empty-choice-synthesizer";
import { normalizeArabicDigitsToWestern } from "./notebooklm-worksheet-laws-table-parser";
import { findStructuredFigureTagSpan } from "../structured-figures/structured-figure-json-extractor";
import {
  hasMeaningfulPromptText,
  recoverAskedPromptFromFigureTag,
} from "./printable-question-self-healer-ssot";
import {
  mergeLogicalSolutionSteps,
  parseChoicesTupleFromBlock,
  resolveCorrectChoiceIndex,
  stripInlineChoicesFromPromptText,
} from "./notebooklm-exam-questions-parser";

export const MODULE_ID_NOTEBOOKLM_WORKSHEET_QUESTIONS_BLOCK_PARSER =
  "notebooklm_worksheet_questions_block_parser" as const;

export interface ParsedWorksheetQuestion {
  readonly questionNumber: number;
  readonly ideaNumber?: number;
  readonly kind: "mcq" | "essay";
  readonly marks: number;
  readonly promptText: string;
  readonly diagramDesc?: string;
  readonly choices?: readonly [string, string, string, string];
  readonly synthesizedMcqIndices?: readonly number[];
  readonly correctIndex?: 0 | 1 | 2 | 3;
  readonly rawSolution?: string;
  readonly steps: readonly string[];
  readonly isWorkedExample?: boolean;
}

export function parseWorksheetWorkedExamplesBlocks(raw: string): ParsedWorksheetQuestion[] {
  const results: ParsedWorksheetQuestion[] = [];
  const splits = raw.split(/===\s*\[(?:EXAMPLE|مثال)\s*:\s*([0-9٠-٩]+)\]([^=\n]*)===/i);

  let seq = 1;
  for (let i = 1; i < splits.length; i += 3) {
    const numRaw = normalizeArabicDigitsToWestern(splits[i] ?? "");
    const exNum = parseInt(numRaw, 10) || seq++;
    const attrs = splits[i + 1] ?? "";
    const ideaMatch = normalizeArabicDigitsToWestern(attrs).match(/الفكرة\s*:\s*(\d+)/i);
    const ideaNumber = ideaMatch ? parseInt(ideaMatch[1], 10) : undefined;

    const chunk = splits[i + 2] ?? "";
    const nextBoundary = chunk.search(/===\s*\[/);
    const body = nextBoundary !== -1 ? chunk.slice(0, nextBoundary) : chunk;

    const promptMatch = body.match(
      /النص\s*:\s*([\s\S]*?)(?=(?:(?:\r?\n|\|)\s*(?:الرسم|خطوات_الحل|خطوات\s*الحل|البرهان_والخطوات|الناتج_النهائي|الإجابة_الصحيحة)\s*:|===|$))/i
    );
    const rawPromptBeforeClean = (promptMatch?.[1] || body)
      .replace(/^(?:\s*\|\s*)+|(?:\s*\|\s*)+$/g, "")
      .trim();
    const structuredSpan = findStructuredFigureTagSpan(body);
    const diagMatch =
      body.match(
        /الرسم\s*:\s*`?[ \t]*(\[(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:[^\]]+\])[ \t]*`?/i
      ) ??
      rawPromptBeforeClean.match(
        /(\[(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:[^\]]+\])/i
      );
    const cleanedPrompt = cleanStudentFacingMathPromptSSOT(rawPromptBeforeClean);
    const promptText = hasMeaningfulPromptText(cleanedPrompt)
      ? cleanedPrompt
      : recoverAskedPromptFromFigureTag(rawPromptBeforeClean || diagMatch?.[1] || "") || cleanedPrompt;

    const stepsMatch = body.match(
      /(?:خطوات_الحل|خطوات\s*الحل|البرهان_والخطوات)\s*:\s*([\s\S]*?)(?=(?:(?:\r?\n|\|)\s*(?:الناتج_النهائي|الإجابة_الصحيحة)\s*:|===|$))/i
    );
    const rawSteps = (stepsMatch?.[1]?.trim() || "")
      .replace(/^(?:\s*\|\s*)+|(?:\s*\|\s*)+$/g, "")
      .trim();
    const ansMatch = body.match(
      /(?:الناتج_النهائي|الإجابة_الصحيحة)\s*:\s*([\s\S]*?)(?=(?:\r?\n\s*(?:===|---)|$))/i
    );
    const rawSolution = cleanStudentFacingMathPromptSSOT(
      (ansMatch?.[1]?.trim() || "").replace(/^(?:\s*\|\s*)+|(?:\s*\|\s*)+$/g, "").trim()
    );
    const baseSteps = mergeLogicalSolutionSteps(rawSteps || rawSolution);
    const lastStepNorm = (baseSteps[baseSteps.length - 1] ?? "").replace(/\s+/g, "");
    const rawSolNorm = rawSolution.replace(/\s+/g, "");
    const steps =
      rawSolution && (baseSteps.length === 0 || (rawSolNorm && !lastStepNorm.includes(rawSolNorm)))
        ? [...baseSteps, rawSolution]
        : baseSteps;

    results.push({
      questionNumber: exNum,
      ideaNumber,
      kind: "essay",
      marks: 0,
      promptText,
      diagramDesc: structuredSpan?.rawTag ?? diagMatch?.[1],
      rawSolution: rawSolution || steps[steps.length - 1] || "",
      steps,
      isWorkedExample: true,
    });
  }

  return results;
}

export function parseWorksheetQuestionsBlocks(raw: string): ParsedWorksheetQuestion[] {
  const results: ParsedWorksheetQuestion[] = [];
  const splits = raw.split(/===\s*\[(?:QUESTION|سؤال)\s*:\s*([0-9٠-٩]+)\]([^=\n]*)===/i);

  let seq = 1;
  for (let i = 1; i < splits.length; i += 3) {
    const qNumRaw = normalizeArabicDigitsToWestern(splits[i] ?? "");
    const qNum = parseInt(qNumRaw, 10) || seq++;
    const attrs = splits[i + 1] ?? "";

    const ideaMatch = normalizeArabicDigitsToWestern(attrs).match(/الفكرة\s*:\s*(\d+)/i);
    const ideaNumber = ideaMatch ? parseInt(ideaMatch[1], 10) : undefined;

    const typeRaw = (attrs.match(/النوع\s*:\s*([^|\n]+)/i)?.[1] ?? "MCQ").trim().toUpperCase();
    const isMcq = typeRaw.includes("MCQ") || typeRaw.includes("اختر");

    const marksRaw = normalizeArabicDigitsToWestern(
      attrs.match(/الدرجة\s*:\s*(\d+)/i)?.[1] ?? "2"
    );
    const marks = parseInt(marksRaw, 10) || 2;

    const chunk = splits[i + 2] ?? "";
    const nextBoundary = chunk.search(/===\s*\[/);
    const body = nextBoundary !== -1 ? chunk.slice(0, nextBoundary) : chunk;

    const promptMatch = body.match(
      /النص\s*:\s*([\s\S]*?)(?=(?:(?:\r?\n|\|)\s*(?:الرسم|البدائل|الإجابة_الصحيحة|البرهان_والخطوات|خطوات\s*الحل)\s*:|===|$))/i
    );
    let promptText = (promptMatch?.[1] || body)
      .replace(/^(?:\s*\|\s*)+|(?:\s*\|\s*)+$/g, "")
      .trim();
    const structuredSpan = findStructuredFigureTagSpan(body);
    const diagMatch =
      body.match(
        /الرسم\s*:\s*`?[ \t]*(\[(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:[^\]]+\])[ \t]*`?/i
      ) ??
      promptText.match(
        /(\[(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:[^\]]+\])/i
      );
    const choicesSliceMatch = body.match(
      /(?:البدائل|الاختيارات|الخيارات)\s*:\s*([\s\S]*?)(?=(?:(?:\r?\n|\|)\s*(?:الإجابة_الصحيحة|الإجابة\s*الصحيحة|البرهان_والخطوات|خطوات_الحل|خطوات\s*الحل|الرسم)\s*:|===|$))/i
    );
    const choicesSource = choicesSliceMatch
      ? `البدائل: ${choicesSliceMatch[1].trim()}`
      : body.split(/(?:\r?\n|\|)\s*(?:الإجابة_الصحيحة|الإجابة\s*الصحيحة|البرهان_والخطوات|خطوات_الحل)\s*:/i)[0];
    const rawChoices = isMcq ? parseChoicesTupleFromBlock(choicesSource) : undefined;
    const rawPromptBeforeClean = stripInlineChoicesFromPromptText(promptText)
      .replace(/^(?:\s*\|\s*)+|(?:\s*\|\s*)+$/g, "")
      .trim();
    const cleanedPrompt = cleanStudentFacingMathPromptSSOT(rawPromptBeforeClean);
    promptText = hasMeaningfulPromptText(cleanedPrompt)
      ? cleanedPrompt
      : recoverAskedPromptFromFigureTag(rawPromptBeforeClean || diagMatch?.[1] || "") || cleanedPrompt;

    const ansMatch = body.match(/الإجابة_الصحيحة\s*:\s*([^\n|]+)/i);
    const rawCorrect = cleanStudentFacingMathPromptSSOT(
      (ansMatch?.[1]?.trim() || "")
        .replace(/^(?:\s*\|\s*)+|(?:\s*\|\s*)+$/g, "")
        .trim()
    );
    const cleanedRawChoices = rawChoices
      ? (rawChoices.map((c) =>
          c.replace(/\s*\|\s*(?:الإجابة_الصحيحة|الإجابة\s*الصحيحة|البرهان_والخطوات|خطوات_الحل)[\s\S]*$/i, "")
            .replace(/^(?:\s*\|\s*)+|(?:\s*\|\s*)+$/g, "")
            .trim()
        ) as unknown as readonly [string, string, string, string])
      : undefined;
    const synthResult = cleanedRawChoices
      ? synthesizeEmptyMcqChoices({ choices: cleanedRawChoices, solutionText: rawCorrect })
      : undefined;
    const choices = synthResult?.choices;
    const synthesizedMcqIndices =
      synthResult && synthResult.synthesizedIndices.length > 0
        ? synthResult.synthesizedIndices
        : undefined;
    const correctIndex =
      isMcq && choices ? resolveCorrectChoiceIndex(rawCorrect, choices) : undefined;

    const stepsMatch = body.match(/(?:البرهان_والخطوات|خطوات\s*الحل)\s*:\s*([\s\S]*?)$/i);
    const rawSteps = (stepsMatch?.[1]?.trim() || rawCorrect)
      .replace(/^(?:\s*\|\s*)+|(?:\s*\|\s*)+$/g, "")
      .trim();
    const steps = mergeLogicalSolutionSteps(rawSteps);

    results.push({
      questionNumber: qNum,
      ideaNumber,
      kind: isMcq ? "mcq" : "essay",
      marks,
      promptText,
      diagramDesc: structuredSpan?.rawTag ?? diagMatch?.[1],
      choices,
      synthesizedMcqIndices,
      correctIndex,
      rawSolution: rawCorrect,
      steps,
      isWorkedExample: false,
    });
  }

  return results;
}
