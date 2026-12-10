/**
 * @file essay-answer-steps-reconciler.ts
 * @description كاشف ذري لمطابقة الناتج النهائي في الأسئلة المقالية والواجب مع آخر خطوة في الحل النموذجي،
 * يُصدر تحذيراً ومقترح تصحيح مرئي للمعلم عند وجود تعارض عددي أو رمزي دون تعديل صامت للبيانات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 90 سطراً).
 */

export const MODULE_ID_ESSAY_ANSWER_STEPS_RECONCILER =
  "essay_answer_steps_reconciler" as const;

export interface EssayAnswerStepsMismatchSuggestion {
  readonly currentAnswerAr: string;
  readonly suggestedAnswerAr: string;
  readonly currentExprAr: string;
  readonly suggestedExprAr: string;
}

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

export function detectEssayAnswerStepsMismatch(params: {
  readonly isMcq: boolean;
  readonly isProofOnly?: boolean;
  readonly finalAnswerArabic?: string;
  readonly solutionStepsArabic?: readonly string[];
}): EssayAnswerStepsMismatchSuggestion | null {
  if (params.isMcq || params.isProofOnly) return null;

  const trimmed = (params.finalAnswerArabic || "").trim();
  if (!trimmed || PROTECTED_ANSWER_PREFIX_RE.test(trimmed)) return null;

  const mathSegments = Array.from(trimmed.matchAll(/\$([^$]+)\$/g));
  if (mathSegments.length === 0) return null;
  if (mathSegments.length >= 2 && !/،\s*المجال/.test(trimmed)) return null;

  const leadingMatch = trimmed.match(/^\$([^$]+)\$([\s\S]*)$/);
  if (!leadingMatch) return null;
  const leadingExpr = leadingMatch[1].trim();
  const trailingSuffix = leadingMatch[2] ?? "";
  if (/^\{.*\}$/.test(leadingExpr) || leadingExpr.includes("=") || /\\mathbb\{R\}|\\emptyset/.test(leadingExpr)) {
    return null;
  }

  const nonEmptySteps = (params.solutionStepsArabic ?? []).map((s) => s.trim()).filter(Boolean);
  if (nonEmptySteps.length === 0) return null;
  const stepRhs = extractFinalSimplifiedRhsFromLastStep(nonEmptySteps[nonEmptySteps.length - 1]);
  if (!stepRhs) return null;

  if (normalizeMathForCompare(leadingExpr) === normalizeMathForCompare(stepRhs)) {
    return null;
  }

  return {
    currentAnswerAr: trimmed,
    suggestedAnswerAr: `$${stepRhs}$${trailingSuffix}`,
    currentExprAr: `$${leadingExpr}$`,
    suggestedExprAr: `$${stepRhs}$`,
  };
}
