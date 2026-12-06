/**
 * @file system-graphing-solution-synthesizer.ts
 * @description مُركِّب الحلول البيانية للأنظمة ثنائية المعادلات (مستقيمان أو منحنى تربيعي مع مستقيم) والمعادلات الخطية الضمنية:
 * يحسب نقاط التقاطع بدقة جبرية، يبني جدول قيم مشترك بالأعداد الصحيحة، ويولّد `solutionGraphSpec` متعدد المنحنيات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 235 سطراً).
 */

import type {
  CartesianGraphSpec,
  GraphFunctionSpec,
  GraphPointSpec,
} from "../../ssot/cartesian-graph-spec-ssot";
import {
  normalizeFractionAndMinusTokens,
  parseLinearFunctionOrInequality,
  parseSignedCoeff,
  parseSignedNumber,
} from "./linear-function-parser";
import { parseQuadraticFunction } from "./quadratic-function-parser";

export const MODULE_ID_SYSTEM_GRAPHING_SOLUTION_SYNTHESIZER =
  "system_graphing_solution_synthesizer" as const;

const SYSTEM_GRAPHING_CUE_RE =
  /(?:أوجد|اوجد|حل|حُل|مثل|مثّل)[^.؟\n]{0,45}بياني(?:اً|ا)?[^.؟\n]{0,65}(?:معادلتين|المعادلتين|نظام|المستقيمين|نقط(?:تي|ة)\s*تقاطع|تقاطع)|(?:معادلتين|المعادلتين|المستقيمين|نقط(?:تي|ة)\s*تقاطع)[^.؟\n]{0,45}بياني(?:اً|ا)?/i;

export function isSystemGraphingQuestionPrompt(promptText: string): boolean {
  return Boolean(promptText) && SYSTEM_GRAPHING_CUE_RE.test(promptText);
}

const IMP_NUM = "(?:\\d+(?:\\.\\d+)?(?:\\/\\d+(?:\\.\\d+)?)?|\\.\\d+)";
const IMP_SIGNED_NUM = `[+-]?${IMP_NUM}`;
const IMP_OPT_COEFF = `(?:[+-]?${IMP_NUM}|[+-])?`;

export function parseImplicitLinearEquation(rawSegment: string): GraphFunctionSpec | null {
  const s = normalizeFractionAndMinusTokens(rawSegment)
    .replace(/\\\(|\\\)|\$/g, "")
    .replace(/\s+/g, "")
    .replace(/[x]/gi, "س")
    .replace(/[y]/gi, "ص");

  const stdMatch = s.match(new RegExp(`(${IMP_OPT_COEFF})س([+-](?:${IMP_NUM})?)ص=(${IMP_SIGNED_NUM})`, "u"));
  if (stdMatch) {
    const bigA = parseSignedCoeff(stdMatch[1], 1);
    const bigB = parseSignedCoeff(stdMatch[2], 1);
    const bigC = parseSignedNumber(stdMatch[3], 0);
    if (Math.abs(bigB) > 1e-6) {
      return { kind: "linear", a: -bigA / bigB, b: bigC / bigB, c: 0, label: rawSegment.trim() };
    }
    if (Math.abs(bigA) > 1e-6) {
      return { kind: "vertical_line", a: bigC / bigA, b: 0, c: 0, label: rawSegment.trim() };
    }
  }

  const zeroMatch = s.match(
    new RegExp(`(${IMP_OPT_COEFF})س([+-](?:${IMP_NUM})?)ص(${IMP_SIGNED_NUM})=0`, "u")
  );
  if (zeroMatch) {
    const bigA = parseSignedCoeff(zeroMatch[1], 1);
    const bigB = parseSignedCoeff(zeroMatch[2], 1);
    const bigC = parseSignedNumber(zeroMatch[3], 0);
    if (Math.abs(bigB) > 1e-6) {
      return { kind: "linear", a: -bigA / bigB, b: -bigC / bigB, c: 0, label: rawSegment.trim() };
    }
  }

  return null;
}

function fmtCompact(v: number): string {
  const r = Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(2));
  return Number.isInteger(r) ? String(r) : String(r);
}

function evalFn(fn: GraphFunctionSpec, x: number): number {
  if (fn.kind === "quadratic") return fn.a * x * x + fn.b * x + fn.c;
  if (fn.kind === "linear") return fn.a * x + fn.b;
  if (fn.kind === "horizontal_line") return fn.a;
  return 0;
}

function extractMultipleFunctionsFromPrompt(promptText: string): {
  readonly fns: readonly GraphFunctionSpec[];
  readonly indepVar: string;
  readonly isArabic: boolean;
} {
  const normalized = normalizeFractionAndMinusTokens(promptText)
    .replace(/\\\(|\\\)|\$/g, " ")
    .replace(/\s+/g, " ");

  const eqMatches = normalized.match(
    /(?:(?:د|ر|ق)\s*\(\s*[سصن]\s*\)|[fghp]\s*\(\s*[xt]\s*\)|\b[yص])\s*=\s*[^،,؛؟\n]+?(?=\s*(?:،|,|؛|؟|و(?=\s*(?:المستقيم|[fghp]\(|[دقر]\(|[yص]\s*=|[-+\d\w]))|مستعين|في\s*الفترة|بياني|$))|(?:^|[\s:：،,])(?:[-+]?\d*(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?\s*)?[xس]\s*[+-]\s*(?:\d*(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?\s*)?[yص]\s*(?:=\s*[^،,؛؟\n]+|(?:[+-]\s*[^=،,؛؟\n]+)=\s*0)/gi
  ) ?? [];

  const parsed: GraphFunctionSpec[] = [];
  const seenKeys = new Set<string>();
  const isArabic = /د\s*\(|ر\s*\(|ص\s*=|[سص]/i.test(normalized) && !/[fgh]\s*\(\s*x\s*\)|y\s*=|\bx\b/i.test(normalized);
  const indepVar = isArabic ? "س" : "x";

  for (const rawSeg of eqMatches) {
    const cleanSeg = rawSeg
      .replace(/^(?:المعادلتين|المعادلة|المستقيمين|المستقيم|المنحنى|الدالة)\s*[:：]?\s*/i, "")
      .replace(/^و\s+/, "")
      .trim();

    const fn =
      parseQuadraticFunction(cleanSeg, normalized) ??
      parseLinearFunctionOrInequality(cleanSeg) ??
      parseImplicitLinearEquation(cleanSeg);
    if (!fn) continue;
    const key = `${fn.kind}:${fn.a.toFixed(3)}:${fn.b.toFixed(3)}:${fn.c.toFixed(3)}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      parsed.push(fn);
    }
  }

  return { fns: parsed, indepVar, isArabic };
}

export function synthesizeSystemGraphingSolution(params: {
  readonly promptText: string;
  readonly existingSteps: readonly string[];
  readonly modelAnswerText?: string;
}): {
  readonly cleanPromptText: string;
  readonly enrichedSteps: readonly string[];
  readonly enrichedModelAnswer: string;
  readonly solutionGraphSpec?: CartesianGraphSpec;
} | null {
  const { fns, indepVar, isArabic } = extractMultipleFunctionsFromPrompt(params.promptText);
  if (fns.length < 2) return null;

  const fn1 = fns[0];
  const fn2 = fns[1];
  const quadFn = fn1.kind === "quadratic" ? fn1 : fn2.kind === "quadratic" ? fn2 : null;
  const linFn = fn1.kind === "linear" ? fn1 : fn2.kind === "linear" ? fn2 : null;

  const intersectionPts: GraphPointSpec[] = [];
  let xValues: number[] = [-2, -1, 0, 1, 2];

  if (fn1.kind === "linear" && fn2.kind === "linear") {
    if (Math.abs(fn1.a - fn2.a) > 1e-6) {
      const ix = (fn2.b - fn1.b) / (fn1.a - fn2.a);
      const iy = fn1.a * ix + fn1.b;
      intersectionPts.push({ x: Number(ix.toFixed(2)), y: Number(iy.toFixed(2)), style: "solid", hideCoordinates: false });
      const center = Math.round(ix);
      xValues = [center - 2, center - 1, center, center + 1, center + 2];
    }
  } else if (quadFn && linFn) {
    const qa = quadFn.a;
    const qb = quadFn.b - linFn.a;
    const qc = quadFn.c - linFn.b;
    const disc = qb * qb - 4 * qa * qc;
    if (disc >= 0 && Math.abs(qa) > 1e-6) {
      const r1 = (-qb - Math.sqrt(disc)) / (2 * qa);
      const r2 = (-qb + Math.sqrt(disc)) / (2 * qa);
      intersectionPts.push({ x: Number(r1.toFixed(2)), y: Number(evalFn(linFn, r1).toFixed(2)), style: "solid", hideCoordinates: false });
      if (Math.abs(r2 - r1) > 1e-4) {
        intersectionPts.push({ x: Number(r2.toFixed(2)), y: Number(evalFn(linFn, r2).toFixed(2)), style: "solid", hideCoordinates: false });
      }
    }
    const vCenter = Math.round(-quadFn.b / (2 * quadFn.a));
    xValues = [vCenter - 3, vCenter - 2, vCenter - 1, vCenter, vCenter + 1, vCenter + 2, vCenter + 3];
  } else {
    return null;
  }

  const label1 = quadFn ? (isArabic ? "د(س)" : "f(x)") : isArabic ? "ص_1" : "y_1";
  const label2 = quadFn ? (isArabic ? "ر(س)" : "y") : isArabic ? "ص_2" : "y_2";
  const rowFn1 = quadFn ?? fn1;
  const rowFn2 = quadFn ? (linFn ?? fn2) : fn2;

  const y1Vals = xValues.map((x) => evalFn(rowFn1, x));
  const y2Vals = xValues.map((x) => evalFn(rowFn2, x));

  const tableMarkdown = [
    `| $${indepVar}$ | ${xValues.map((x) => `$${fmtCompact(x)}$`).join(" | ")} |`,
    `| ${Array(xValues.length + 1).fill("---").join(" | ")} |`,
    `| $${label1}$ | ${y1Vals.map((y) => `$${fmtCompact(y)}$`).join(" | ")} |`,
    `| $${label2}$ | ${y2Vals.map((y) => `$${fmtCompact(y)}$`).join(" | ")} |`,
  ].join("\n");

  const hasExistingTable = params.existingSteps.some((s) => /^\s*\|.*\|/m.test(s));
  let enrichedSteps: string[];
  if (hasExistingTable) {
    enrichedSteps = [...params.existingSteps];
  } else if (params.existingSteps.length > 0) {
    enrichedSteps = [tableMarkdown, ...params.existingSteps];
  } else if (intersectionPts.length > 0) {
    const ptsText = intersectionPts.map((p) => `(${fmtCompact(p.x)}, ${fmtCompact(p.y)})`).join(" ، ");
    enrichedSteps = [
      tableMarkdown,
      `برسم المعادلتين في نفس المستوى الإحداثي نجد التقاطع عند $${ptsText}$`,
      `الناتج النهائي: مجموعة الحل $= \\{${ptsText}\\}$`,
    ];
  } else {
    enrichedSteps = [
      tableMarkdown,
      `المستقيمان متوازيان ولا يتقاطعان، إذن الناتج النهائي: مجموعة الحل $= \\emptyset$`,
    ];
  }

  const allX = [...xValues, ...intersectionPts.map((p) => p.x)];
  const allY = [...y1Vals, ...y2Vals, ...intersectionPts.map((p) => p.y)];
  const solutionGraphSpec: CartesianGraphSpec = {
    xMin: Math.min(-2, Math.floor(Math.min(...allX) - 1)),
    xMax: Math.max(2, Math.ceil(Math.max(...allX) + 1)),
    yMin: Math.min(-2, Math.floor(Math.min(...allY) - 1.5)),
    yMax: Math.max(2, Math.ceil(Math.max(...allY) + 1.5)),
    hideGridTicks: false,
    functions: [
      { ...rowFn1, domain: { min: Math.min(...allX), max: Math.max(...allX), includeMin: true, includeMax: true } },
      { ...rowFn2, domain: { min: Math.min(...allX), max: Math.max(...allX), includeMin: true, includeMax: true } },
    ],
    points: intersectionPts,
  };

  return {
    cleanPromptText: params.promptText,
    enrichedSteps,
    enrichedModelAnswer: enrichedSteps[enrichedSteps.length - 1] || params.modelAnswerText || "",
    solutionGraphSpec,
  };
}
