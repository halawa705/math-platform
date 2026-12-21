/**
 * @file area-model-solution-svg-synthesizer.ts
 * @description منشئ تلقائي حتمي لنموذج مساحة المستطيل (ضرب وقسمة) داخل بطاقة الحل النموذجي فقط،
 * لمسائل المقال التي تطلب من الطالب استخدام نموذج مساحة المستطيل دون أن تحتوي على رسم مسبق،
 * لضمان عدم تسريب الرسم في ورقة الطالب مع توفير نموذج بصري كامل في كراسة الإجابات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import { renderAreaModelToSvg } from "./area-model-arithmetic-svg-builder";
import {
  decomposeNumberToExpandedForm,
  isStudentAskedToConstructAreaModel,
  normalizeDigitsToWestern,
  type AreaModelDivisionSpec,
  type AreaModelMultiplicationSpec,
  type DivisionAreaColumnStep,
} from "./area-model-decomposer-ssot";

export const MODULE_ID_AREA_MODEL_SOLUTION_SVG_SYNTHESIZER =
  "area_model_solution_svg_synthesizer" as const;

export interface SynthesizeAreaModelSolutionSvgParams {
  readonly promptText: string;
  readonly solutionSteps?: readonly string[];
  readonly modelAnswerText?: string;
  readonly hasPreDrawnFigure?: boolean;
  readonly isMcq?: boolean;
}

const EXTERNAL_DIAGRAM_REF_RE = /(?:المقابل|المقابلة|المجاور|المجاورة|المرسوم|المرسومة|الموضح|الموضحة)/i;
const ERROR_ANALYSIS_RE = /حلل\s+الأخطاء|اكتشف\s+الخطأ|أخطأ\s+/i;
const AREA_MODEL_MENTION_RE = /نموذج\s+(?:مساحة\s+)?المستطيل/i;
const DIVISION_CUE_RE =
  /قسمة|خارج\s*(?:قسمة|القسمة)|وز[ّ]?ع|قس[ّ]?م|توزيع|تقسيم|بالتساوي\s+على|نصيب\s+كل/i;
const MULTIPLICATION_CUE_RE = /حاصل\s+ضرب|ناتج\s+ضرب|لعملية\s+الضرب|مسألة\s+الضرب/i;

function normalizeArithmeticText(raw: string): string {
  return normalizeDigitsToWestern(raw || "")
    .replace(/[`$]/g, " ")
    .replace(/\\\(|\\\)/g, " ")
    .replace(/\\times/gi, "×")
    .replace(/\\div/gi, "÷")
    .replace(/(?<=\d),(?=\d{3}\b)/g, "")
    .replace(/(?:مقسم(?:\s*إلى)?|شبكة|أجزاء|خانات)\s*[0-9]+\s*[×x*]\s*[0-9]+/gi, " ");
}

function buildDivisionColumns(
  dividend: number,
  divisor: number
): { readonly columns: DivisionAreaColumnStep[]; readonly finalRemainder?: string } | null {
  if (
    !Number.isInteger(dividend) ||
    !Number.isInteger(divisor) ||
    divisor < 2 ||
    dividend < divisor ||
    dividend > 1_000_000
  ) {
    return null;
  }

  const columns: DivisionAreaColumnStep[] = [];
  let rem = dividend;
  const placeMultipliers = [10000, 1000, 100, 10, 1];

  for (const place of placeMultipliers) {
    const stepUnit = divisor * place;
    if (rem >= stepUnit) {
      const digit = Math.min(9, Math.floor(rem / stepUnit));
      const qPart = digit * place;
      const sub = qPart * divisor;
      const nextRem = rem - sub;
      columns.push({
        topQuotient: String(qPart),
        partialDividend: String(rem),
        subtractedProduct: String(sub),
        bottomRemainder: String(nextRem),
      });
      rem = nextRem;
    }
  }

  if (columns.length === 0 || columns.length > 5) return null;
  return {
    columns,
    finalRemainder: rem > 0 ? String(rem) : undefined,
  };
}

function tryBuildDivisionSolutionSvg(promptNorm: string, solNorm: string): string | null {
  let pair: readonly [number, number] | null = null;

  const explicitPrompt = promptNorm.match(/(\d+(?:\.\d+)?)\s*÷\s*(\d+(?:\.\d+)?)/);
  if (explicitPrompt) {
    pair = [Number(explicitPrompt[1]), Number(explicitPrompt[2])];
  } else {
    const wordMatch = promptNorm.match(
      /(\d+(?:\.\d+)?)\s*[^.\n÷×]{0,40}?(?:بالتساوي\s+)?على\s+(\d+(?:\.\d+)?)/
    );
    if (wordMatch) {
      pair = [Number(wordMatch[1]), Number(wordMatch[2])];
    } else {
      const explicitSol = solNorm.match(/(\d+(?:\.\d+)?)\s*÷\s*(\d+(?:\.\d+)?)/);
      if (explicitSol) {
        pair = [Number(explicitSol[1]), Number(explicitSol[2])];
      }
    }
  }

  if (!pair) return null;
  const [dividend, divisor] = pair;
  const built = buildDivisionColumns(dividend, divisor);
  if (!built) return null;

  const spec: AreaModelDivisionSpec = {
    kind: "division",
    divisor: String(divisor),
    topQuotients: built.columns.map((c) => c.topQuotient),
    cellProducts: built.columns.map((c) => c.subtractedProduct ?? c.partialDividend),
    totalDividend: String(dividend),
    columns: built.columns,
    finalRemainder: built.finalRemainder,
  };
  return renderAreaModelToSvg(spec, { numeralMode: "western" });
}

function formatProductExact(aStr: string, bStr: string): string {
  const nA = Number(aStr);
  const nB = Number(bStr);
  if (!Number.isFinite(nA) || !Number.isFinite(nB)) return "؟";
  const prod = nA * nB;
  return Number.isInteger(prod) ? String(prod) : parseFloat(prod.toFixed(6)).toString();
}

function tryBuildMultiplicationSolutionSvg(promptNorm: string, solNorm: string): string | null {
  const mulPrompt = promptNorm.match(/(\d+(?:\.\d+)?)\s*[×*]\s*(\d+(?:\.\d+)?)/);
  const mulSol = !mulPrompt ? solNorm.match(/(\d+(?:\.\d+)?)\s*[×*]\s*(\d+(?:\.\d+)?)/) : null;
  const m = mulPrompt ?? mulSol;
  if (!m) return null;

  const d1 = decomposeNumberToExpandedForm(m[1]);
  const d2 = decomposeNumberToExpandedForm(m[2]);
  if (
    d1.length < 1 ||
    d1.length > 4 ||
    d2.length < 1 ||
    d2.length > 4 ||
    Math.max(d1.length, d2.length) < 2
  ) {
    return null;
  }

  const topColumns = d1.length >= d2.length ? d1 : d2;
  const sideRows = d1.length >= d2.length ? d2 : d1;
  const cellValues = sideRows.map((r) => topColumns.map((c) => formatProductExact(r, c)));

  const spec: AreaModelMultiplicationSpec = {
    kind: "multiplication",
    topColumns,
    sideRows,
    cellValues,
  };
  return renderAreaModelToSvg(spec, { numeralMode: "western" });
}

/**
 * يولّد نموذج مساحة المستطيل النموذجي داخل الحل فقط متى كان السؤال يطلب من الطالب رسمه أو استخدامه.
 */
export function synthesizeAreaModelSolutionSvg(
  params: SynthesizeAreaModelSolutionSvgParams
): string | null {
  if (params.isMcq || params.hasPreDrawnFigure) return null;
  const hasSolution =
    (params.solutionSteps && params.solutionSteps.length > 0) ||
    Boolean(params.modelAnswerText?.trim());
  if (!hasSolution) return null;

  const rawPrompt = (params.promptText || "").trim();
  if (!rawPrompt) return null;
  if (EXTERNAL_DIAGRAM_REF_RE.test(rawPrompt) || ERROR_ANALYSIS_RE.test(rawPrompt)) {
    return null;
  }

  const asksAreaModel =
    isStudentAskedToConstructAreaModel(rawPrompt, false) || AREA_MODEL_MENTION_RE.test(rawPrompt);
  if (!asksAreaModel) return null;

  const promptNorm = normalizeArithmeticText(rawPrompt);
  const solNorm = normalizeArithmeticText(
    [...(params.solutionSteps ?? []), params.modelAnswerText ?? ""].join("\n")
  );

  const isDivision =
    (promptNorm.includes("÷") || DIVISION_CUE_RE.test(promptNorm)) &&
    !MULTIPLICATION_CUE_RE.test(promptNorm) &&
    !promptNorm.includes("×");

  return isDivision
    ? tryBuildDivisionSolutionSvg(promptNorm, solNorm)
    : tryBuildMultiplicationSolutionSvg(promptNorm, solNorm);
}
