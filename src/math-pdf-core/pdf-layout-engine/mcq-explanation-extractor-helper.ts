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

const UPPER_GRADE_ONLY_RE =
  /أثبت\s+أن|اثبت\s+أن|البرهان\s*:|إثبات\s+أن|الدالة\s+التربيعية|دالة\s+تربيعية|معادلة\s+المستقيم|المثلث\s+[أ-ي]{3}|جا\s|جتا\s|ظا\s|\\sin|\\cos|\\tan/;
const PRIMARY_GRADE_BADGE_RE = /ابتدائي|١ب|٢ب|٣ب|٤ب|٥ب|٦ب|1ب|2ب|3ب|4ب|5ب|6ب/;
const PRIMARY_TOPIC_CUE_RE =
  /ساعة الإيقاف|شريط القياس|جدول علامات العد|علامات العد|خريطة المسار|خارج قسمة|المقسوم عليه|بالطريقة الرأسية|عشرات الألوف|مئات الألوف|الألوف|ذهنياً|أجزاء من مائة|جزءًا من مائة|جزءًا من ألف|نموذج مساحة المستطيل|القيمة المكانية|الأعداد العشرية|الكسر العشري/;

export function isPrimaryLevelQuestionsList(
  questions: readonly PrintableMathQuestionItem[]
): boolean {
  if (questions.length === 0) return false;
  if (questions.some((q) => PRIMARY_GRADE_BADGE_RE.test(q.branchBadgeAr || ""))) {
    return true;
  }
  if (questions.some((q) => UPPER_GRADE_ONLY_RE.test(q.promptAr || ""))) {
    return false;
  }
  return questions.some((q) => PRIMARY_TOPIC_CUE_RE.test(q.promptAr || ""));
}

export function buildAnswerBookletEssaySectionTitle(params: {
  readonly hasMcqExplanationsSection: boolean;
  readonly isPrimaryLevel: boolean;
}): string {
  const base = params.isPrimaryLevel
    ? "شرح وإجابات الأسئلة المقالية"
    : "شرح وإجابات الأسئلة المقالية والبرهان";
  return params.hasMcqExplanationsSection ? `ثانياً: ${base}` : base;
}
