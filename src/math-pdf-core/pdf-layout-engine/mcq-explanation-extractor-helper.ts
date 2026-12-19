/**
 * @file mcq-explanation-extractor-helper.ts
 * @description مساعد ذري لاستخراج وتنظيف خطوات شرح أسئلة الاختيار من متعدد (MCQ) داخل كراسة الإجابات:
 * يستبعد الأسطر الفارغة أو التي تقتصر على تكرار حرف/قيمة الإجابة الصحيحة وحدها.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";

export const MODULE_ID_MCQ_EXPLANATION_EXTRACTOR_HELPER =
  "mcq_explanation_extractor_helper" as const;

function normalizeBareAnswerToken(text: string): string {
  return text
    .replace(/^(?:الإجابة[_\s]*الصحيحة|إجابة[_\s]*الصحيحة|الإجابة|الناتج[_\s]*النهائي|الإجابة[_\s]*النهائية)\s*[:：]\s*/i, "")
    .replace(/^\(\s*(?:أ|ا|ب|جـ?|د|A|B|C|D)\s*\)\s*/i, "")
    .replace(/^(?:أ|ب|جـ|د|A|B|C|D)\s*[)\].:-]\s*/i, "")
    .replace(/\\\(|\\\)|\$/g, "")
    .replace(/[\s،,.;:()[\]{}"'«»\-–—•*]/g, "")
    .toLowerCase();
}

function isBareChoiceLetterOnly(text: string): boolean {
  const cleaned = text
    .replace(/^(?:الإجابة[_\s]*الصحيحة|إجابة[_\s]*الصحيحة|الإجابة)\s*[:：]\s*/i, "")
    .trim();
  return /^\(?\s*(?:أ|ا|ب|جـ?|د|A|B|C|D)\s*\)?$/i.test(cleaned);
}

export function getCleanMcqExplanationSteps(
  question: PrintableMathQuestionItem
): readonly string[] {
  if (question.kind !== "mcq") return [];
  const rawSteps = question.solutionStepsAr ?? [];
  if (rawSteps.length === 0) return [];

  const correctChoiceText =
    question.correctMcqIndex !== undefined && question.mcqChoicesAr
      ? question.mcqChoicesAr[question.correctMcqIndex] ?? ""
      : "";
  const normCorrect = normalizeBareAnswerToken(correctChoiceText);

  const meaningful: string[] = [];
  for (const raw of rawSteps) {
    const step = (raw ?? "")
      .trim()
      .replace(/^(?:خطوات[_\s]*الحل|الحل|الشرح)\s*[:：]\s*/i, "")
      .replace(/^(?:[-•*–—]\s+)+/, "")
      .trim();
    if (!step || /^[-–—•*|:،.,\s]+$/.test(step)) continue;
    if (isBareChoiceLetterOnly(step)) continue;

    // تجاهل الخطوة إذا كانت مجرد إعادة لنفس الإجابة الصحيحة المختارة بلا أي شرح
    const normStep = normalizeBareAnswerToken(step);
    if (normCorrect.length > 0 && normStep === normCorrect && step.length <= correctChoiceText.length + 28) {
      continue;
    }
    if (
      /^(?:الإجابة[_\s]*الصحيحة|إجابة[_\s]*الصحيحة)\s*[:：]/i.test(raw.trim()) &&
      rawSteps.length === 1
    ) {
      continue;
    }
    meaningful.push(step);
  }
  return meaningful;
}

export function hasMeaningfulMcqExplanation(
  question: PrintableMathQuestionItem
): boolean {
  return question.kind === "mcq" && getCleanMcqExplanationSteps(question).length > 0;
}
