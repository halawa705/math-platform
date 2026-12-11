/**
 * @file long-division-and-algorithm-space-detector.ts
 * @description كاشف ذري لمسائل القسمة المطولة وخوارزمية التجزئة ونماذج مساحة المستطيل المطلوب من الطالب رسمها،
 * لتخصيص فراغ حل رأسي مناسب (6 أسطر للقسمة المطولة الحقيقية، 4 أسطر لنموذج مساحة المستطيل) مع استبعاد
 * مسائل ترتيب العمليات، القسمة الذهنية على قوى العشرة، والمعادلات المحلولة مسبقاً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_LONG_DIVISION_AND_ALGORITHM_SPACE_DETECTOR =
  "long_division_and_algorithm_space_detector" as const;

const ORDER_OF_OPS_RE = /(?:التعبير\s+العددي|ترتيب\s+العمليات)/i;
const SOLVED_DIV_EQ_RE = /\d+(?:\.\d+)?\s*(?:÷|\\div)\s*\d+(?:\.\d+)?\s*=\s*\d+/;
const STRICT_ALGORITHM_ASK_RE =
  /(?:القسمة\s*المطولة|خوارزمية\s*القسمة|القسمة\s*بالتجزئة|نموذج\s*مساحة\s*المستطيل\s*للقسمة)/i;
const EXPLICIT_LONG_DIV_RE =
  /(?:القسمة\s*المطولة|خوارزمية\s*القسمة|القسمة\s*بالتجزئة|نموذج\s*مساحة\s*المستطيل\s*للقسمة|أوجد\s*خارج\s*(?:قسمة|القسمة)|خارج\s*القسمة\s*والباقي|اقسم\s*باستخدام|أوجد\s*ناتج\s*(?:عملية\s*)?القسمة)/i;
const DIVISION_WORD_PROBLEM_RE =
  /(?:تقسيم(?:هم|ها|ه)?|توزيع(?:هم|ها|ه)?|تعبئتها\s+في|وزع(?:ت|ها)?\s+الباقي|بالتساوي\s+على|يحتوي\s+كل\s+(?:ملف|علبة|صندوق|كيس|منها)\s+على)/;
const STUDENT_AREA_MODEL_DRAW_RE =
  /(?:باستخدام|مستخدماً?|استخدم|املأ|ارسم)\s+نموذج\s+مساحة\s+المستطيل/i;
const STUDENT_NUMBER_LINE_DRAW_RE =
  /(?:ارسم|مث[ّ]?ل|عي[ّ]?ن)\s+(?:[\u0600-\u06FF\d\s،,\.\-]+\s+)?(?:على\s+)?خط\s+الأعداد/i;

const isPowerOfTenStr = (raw: string): boolean => /^(?:10+|0\.0*1)$/.test(raw.trim());

export function isBasicMentalDivisionFact(dividend: number, divisorNum: number): boolean {
  return (
    Number.isInteger(dividend) &&
    Number.isInteger(divisorNum) &&
    divisorNum >= 1 &&
    divisorNum <= 12 &&
    dividend < 100
  );
}

function extractDivisionPairs(normalized: string): ReadonlyArray<{
  readonly dividend: number;
  readonly divisorStr: string;
  readonly divisorNum: number;
  readonly hasEqualsAfter: boolean;
}> {
  const out: Array<{ dividend: number; divisorStr: string; divisorNum: number; hasEqualsAfter: boolean }> = [];
  const re = /(\d+(?:\.\d+)?)\s*(?:÷|\\div)\s*(\d+(?:\.\d+)?)(\s*=\s*\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(normalized)) !== null) {
    out.push({
      dividend: Number(m[1]),
      divisorStr: m[2],
      divisorNum: Number(m[2]),
      hasEqualsAfter: Boolean(m[3]),
    });
  }
  return out;
}

export function isLongDivisionEssayPrompt(promptAr: string): boolean {
  const normalized = toWesternNumeralsSSOT(promptAr || "").replace(/,/g, "");
  if (!normalized || ORDER_OF_OPS_RE.test(normalized)) return false;

  const hasExplicitAlgorithmAsk =
    /(?:القسمة\s*المطولة|خوارزمية\s*القسمة|القسمة\s*بالتجزئة|نموذج\s*مساحة\s*المستطيل\s*للقسمة|أوجد\s*ناتج\s*(?:عملية\s*)?القسمة)/i.test(
      normalized
    );
  if (SOLVED_DIV_EQ_RE.test(normalized) && !hasExplicitAlgorithmAsk) return false;

  const divPairs = extractDivisionPairs(normalized);
  if (
    !STRICT_ALGORITHM_ASK_RE.test(normalized) &&
    divPairs.length > 0 &&
    divPairs.every((p) => isPowerOfTenStr(p.divisorStr) || isBasicMentalDivisionFact(p.dividend, p.divisorNum))
  ) {
    return false;
  }

  if (EXPLICIT_LONG_DIV_RE.test(normalized)) return true;

  const hasMixedArithmetic = /[+\-×]|\\times/.test(
    normalized.replace(/نموذج\s+مساحة\s+المستطيل/g, "")
  );
  if (
    !hasMixedArithmetic &&
    divPairs.some(
      (p) =>
        !p.hasEqualsAfter &&
        !isPowerOfTenStr(p.divisorStr) &&
        !isBasicMentalDivisionFact(p.dividend, p.divisorNum) &&
        p.divisorNum >= 0.02 &&
        (p.dividend >= 100 || !Number.isInteger(p.dividend) || !Number.isInteger(p.divisorNum) || p.divisorNum >= 13)
    )
  ) {
    return true;
  }

  if (DIVISION_WORD_PROBLEM_RE.test(normalized)) {
    const nums = Array.from(normalized.matchAll(/\d+(?:\.\d+)?/g)).map((m) => Number(m[0]));
    if (nums.length >= 2) {
      const maxNum = Math.max(...nums);
      const hasMultiDigitDivisor = nums.some(
        (n) => n >= 11 && n < maxNum && !isPowerOfTenStr(String(n))
      );
      if (maxNum >= 100 && hasMultiDigitDivisor) return true;
    }
  }

  return false;
}

export function isStudentAreaModelDrawingPrompt(
  promptAr: string,
  hasPreDrawnFigure: boolean
): boolean {
  if (hasPreDrawnFigure) return false;
  return STUDENT_AREA_MODEL_DRAW_RE.test(promptAr || "");
}

export function isStudentNumberLineDrawingPrompt(
  promptAr: string,
  hasPreDrawnFigure: boolean
): boolean {
  if (hasPreDrawnFigure) return false;
  return STUDENT_NUMBER_LINE_DRAW_RE.test(promptAr || "");
}

export function resolveMinimumAlgorithmAnswerLines(
  question: PrintableMathQuestionItem
): number {
  const isMcq =
    question.kind === "mcq" ||
    (Array.isArray(question.mcqChoicesAr) && question.mcqChoicesAr.length > 0);
  if (isMcq) return 0;

  const prompt = question.promptAr || "";
  if (isLongDivisionEssayPrompt(prompt)) return 6;

  const hasPreDrawnFigure = Boolean(
    question.geometryFigure || question.graphSpec || question.rawSvgMarkup
  );
  if (isStudentAreaModelDrawingPrompt(prompt, hasPreDrawnFigure)) return 4;
  if (isStudentNumberLineDrawingPrompt(prompt, hasPreDrawnFigure)) return 4;

  return 0;
}
