/**
 * @file long-division-and-algorithm-space-detector.ts
 * @description كاشف ذري لمسائل القسمة المطولة وخوارزمية التجزئة ونماذج مساحة المستطيل المطلوب من الطالب رسمها،
 * لتخصيص فراغ حل رأسي مناسب (6 أسطر للقسمة المطولة، 4 أسطر لنموذج مساحة المستطيل) ومنع ضغطها في 3 أعمدة ضيقة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_LONG_DIVISION_AND_ALGORITHM_SPACE_DETECTOR =
  "long_division_and_algorithm_space_detector" as const;

const LONG_DIVISION_KEYWORDS_RE =
  /(?:القسمة\s*المطولة|خوارزمية\s*القسمة|القسمة\s*بالتجزئة|نموذج\s*مساحة\s*المستطيل\s*للقسمة|أوجد\s*خارج\s*(?:قسمة|القسمة)|خارج\s*القسمة\s*والباقي|اقسم\s*باستخدام)/i;

const MULTI_DIGIT_DIVISION_EXPR_RE = /\d{2,}(?:[.,]\d+)?\s*(?:÷|\\div)\s*\d+/;

const STUDENT_AREA_MODEL_DRAW_RE =
  /(?:باستخدام|مستخدماً?|استخدم|املأ|ارسم)\s+نموذج\s+مساحة\s+المستطيل/i;

export function isLongDivisionEssayPrompt(promptAr: string): boolean {
  const normalized = toWesternNumeralsSSOT(promptAr || "").replace(/,/g, "");
  if (LONG_DIVISION_KEYWORDS_RE.test(normalized)) return true;
  return MULTI_DIGIT_DIVISION_EXPR_RE.test(normalized);
}

export function isStudentAreaModelDrawingPrompt(
  promptAr: string,
  hasPreDrawnFigure: boolean
): boolean {
  if (hasPreDrawnFigure) return false;
  return STUDENT_AREA_MODEL_DRAW_RE.test(promptAr || "");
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

  return 0;
}
