/**
 * @file essay-answer-steps-reconciler.ts
 * @description مصحح ذري لمطابقة الناتج النهائي في الأسئلة المقالية مع آخر خطوة في الحل النموذجي
 * عند حدوث سهو عددي أو رمزي من النموذج اللغوي (مثل ناتج التبسيط الأخير)، مع حماية الإجابات متعددة الأجزاء والمجموعات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 90 سطراً).
 */

import type { MathQuestionPatternKind } from "../ir/question-assessment-ir";

export const MODULE_ID_ESSAY_ANSWER_STEPS_RECONCILER =
  "essay_answer_steps_reconciler" as const;

const PROTECTED_ANSWER_PREFIX_RE = /^(?:رأس\s*المنحنى|المجال|نعم|لا|\(\d+\))/;
const SINGLE_VAR_LHS_RE = /^[a-zA-Z](?:_\d+)?$/;

function normalizeMathForCompare(expr: string): string {
  return expr.replace(/\\left|\\right/g, "").replace(/\s+/g, "").trim();
}

function extractFinalSimplifiedRhsFromLastStep(lastStep: string): string | null {
  const mathMatches = Array.from(lastStep.matchAll(/\$([^$]+)\$/g));
  if (mathMatches.length === 0) return null;
  const lastMath = mathMatches[mathMatches.length - 1][1].trim();
  if (!lastMath || !lastMath.includes("=")) return null;
  if (/[<>]|\\le\b|\\ge\b|\\neq\b|\\in\b|\\mathbb\{R\}|\\emptyset/.test(lastMath)) return null;

  const segments = lastMath.split(/\s*=\s*/).map((s) => s.trim());
  const rhs = segments[segments.length - 1] ?? "";
  if (!rhs || /^\{.*\}$/.test(rhs) || rhs.includes("\\implies")) return null;

  const lhs = segments[0] ?? "";
  if (segments.length === 2 && SINGLE_VAR_LHS_RE.test(lhs) && !rhs.includes("\\frac")) {
    return null;
  }
  return rhs;
}

export function reconcileEssayFinalAnswerWithSteps(params: {
  readonly patternKind: MathQuestionPatternKind;
  readonly rawKind?: string;
  readonly finalAnswerArabic: string;
  readonly solutionStepsArabic: readonly string[];
}): string {
  const { patternKind, rawKind = "", finalAnswerArabic, solutionStepsArabic } = params;
  if (patternKind === "mcq" || /\bproof\b|برهان/i.test(rawKind)) return finalAnswerArabic;

  const trimmed = (finalAnswerArabic || "").trim();
  if (!trimmed || PROTECTED_ANSWER_PREFIX_RE.test(trimmed)) return finalAnswerArabic;

  const mathSegments = Array.from(trimmed.matchAll(/\$([^$]+)\$/g));
  if (mathSegments.length === 0) return finalAnswerArabic;
  // حماية الإجابات ذات القيمتين مثل "$y^{20}$ ، $m^{6}n^{2}$" (مع استثناء "، المجال $...$")
  if (mathSegments.length >= 2 && !/،\s*المجال/.test(trimmed)) return finalAnswerArabic;

  const leadingMatch = trimmed.match(/^\$([^$]+)\$([\s\S]*)$/);
  if (!leadingMatch) return finalAnswerArabic;
  const leadingExpr = leadingMatch[1].trim();
  const trailingSuffix = leadingMatch[2] ?? "";
  if (/^\{.*\}$/.test(leadingExpr) || leadingExpr.includes("=") || /\\mathbb\{R\}|\\emptyset/.test(leadingExpr)) {
    return finalAnswerArabic;
  }

  const nonEmptySteps = solutionStepsArabic.map((s) => s.trim()).filter(Boolean);
  if (nonEmptySteps.length === 0) return finalAnswerArabic;
  const stepRhs = extractFinalSimplifiedRhsFromLastStep(nonEmptySteps[nonEmptySteps.length - 1]);
  if (!stepRhs) return finalAnswerArabic;

  if (normalizeMathForCompare(leadingExpr) === normalizeMathForCompare(stepRhs)) {
    return finalAnswerArabic;
  }
  return `$${stepRhs}$${trailingSuffix}`;
}
