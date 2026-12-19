/**
 * @file function-graphing-solution-synthesizer.ts
 * @description المحرك الموحد الشامل لأسئلة التمثيل البياني للدوال والعلاقات («مثل بيانياً»، «ارسم منحنى...»):
 * - يمنع تسريب الجدول أو الرسم البياني في متن السؤال للطالب نهائياً.
 * - يبني جدول قيم بأعداد صحيحة متمركزة حول نقطة رأس المنحنى (3 نقاط يمين و3 نقاط يسار) أو ضمن الفترة المعطاة.
 * - يولّد `solutionGraphSpec` المطابق رياضياً بنسبة 100% للجدول ليُعرض حصرياً في الإجابات النموذجية والأمثلة المحلولة عبر كل القوالب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 245 سطراً).
 */

import type {
  CartesianGraphSpec,
  GraphFunctionSpec,
  GraphPointSpec,
} from "../../ssot/cartesian-graph-spec-ssot";
import {
  normalizeFractionAndMinusTokens,
  parseLinearFunctionOrInequality,
} from "./linear-function-parser";
import { parseQuadraticFunction } from "./quadratic-function-parser";
import {
  isSystemGraphingQuestionPrompt,
  parseImplicitLinearEquation,
  synthesizeSystemGraphingSolution,
} from "./system-graphing-solution-synthesizer";
import { isStudentAskedToPlotCoordinateTask } from "../analytic-function-family/blank-coordinate-grid-and-solution-synthesizer";

export const MODULE_ID_FUNCTION_GRAPHING_SOLUTION_SYNTHESIZER =
  "function_graphing_solution_synthesizer" as const;

const FUNCTION_GRAPHING_CUE_RE =
  /(?:^|[\s،.:؛\-و])(?:مثل|مثّل)\s+(?:الدالة|العلاقة|المستقيم|منحنى|بيانياً|بيانيا)|(?:^|[\s،.:؛\-و])(?:مثل|مثّل)(?![أ-ي])[^.؟\n]{0,45}بياني(?:اً|ا)?|ارسم\s+(?:منحنى\s+الدالة|الشكل\s+البياني\s+للدالة|بيان\s+الدالة|المستقيم\s+الممثل)/i;

const EXPLICIT_GIVEN_GRAPH_CUE_RE =
  /(?:في|من)\s+الشكل\s+(?:المقابل|المجاور|المرسوم|الموضح)|المنحنى\s+المقابل|الرسم\s+(?:البياني\s+)?المقابل/i;

const STATS_CHART_EXCLUSION_RE =
  /(?:مدرج|أعمدة\s*بيانية|(?:ال)?قطاعات?\s*(?:ال)?دائرية|مخطط\s*(?:ال)?(?:صندوق|نقاط|ساق)|(?:ال)?ساق\s*و(?:ال)?أوراق|مضلع\s*تكراري|منحنى\s*(?:ال)?(?:تكراري|متجمع)|(?:ال)?جدول\s*(?:ال)?(?:تكراري|متجمع)|(?:ال)?توزيع\s*(?:ال)?تكراري|متجمع\s*(?:صاعد|هابط|نازل)|الحدود\s*العليا|البيانات\s*الآتية\s*(?:بمدرج|بالأعمدة|بمخطط))/i;

export function isFunctionGraphingQuestionPrompt(promptText: string): boolean {
  if (!promptText) return false;
  if (STATS_CHART_EXCLUSION_RE.test(promptText)) return false;
  if (isStudentAskedToPlotCoordinateTask(promptText)) return false;
  if (EXPLICIT_GIVEN_GRAPH_CUE_RE.test(promptText) && !/(?:^|[\s،.:؛\-و])(?:مثل|مثّل)\s+بياني/i.test(promptText)) return false;
  return FUNCTION_GRAPHING_CUE_RE.test(promptText) || isSystemGraphingQuestionPrompt(promptText);
}

export function stripLeakedTableFromGraphingPrompt(promptText: string): string {
  if (!promptText || !promptText.includes("|")) return promptText;
  if (!isFunctionGraphingQuestionPrompt(promptText)) return promptText;
  return promptText
    .split(/\r?\n/)
    .filter((line) => !/^\s*\|.*\|?\s*$/.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

interface ParsedPromptFunctionInfo {
  readonly fnSpec: GraphFunctionSpec;
  readonly indepVar: string;
  readonly depLabel: string;
  readonly isArabicNotation: boolean;
}

function formatNumCompact(v: number): string {
  const rounded = Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(2));
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function evalFnValue(fn: GraphFunctionSpec, x: number): number {
  if (fn.kind === "quadratic") return fn.a * x * x + fn.b * x + fn.c;
  if (fn.kind === "linear") return fn.a * x + fn.b;
  if (fn.kind === "horizontal_line") return fn.a;
  return 0;
}

function extractFunctionSpecFromPrompt(promptText: string): ParsedPromptFunctionInfo | null {
  const cleaned = normalizeFractionAndMinusTokens(promptText)
    .replace(/\\\(|\\\)|\$/g, " ")
    .replace(/\s+/g, " ");

  const eqMatch = cleaned.match(
    /(?:([دقر])\s*\(\s*([سصن])\s*\)|([fghp])\s*\(\s*([xt])\s*\)|(?<![0-9a-zA-Z\u0621-\u064A])(?:(ص)|(y)))\s*=\s*([^،؛؟\n]+?)(?=\s*(?:\.(?=\s|$)|،|؛|؟|مستعين|متخذ|في\s*الفترة|على\s*الفترة|لقيم|حيث|\\in|∈|و\s*من|من\s*الرسم|ثم\s+أوجد|ثم\s+استنتج|فأوجد|$))/i
  );
  if (!eqMatch) {
    const imp = parseImplicitLinearEquation(cleaned);
    if (imp && (imp.kind === "linear" || imp.kind === "horizontal_line")) {
      const isArabicNotation = !/\bx\b|\by\b/i.test(cleaned);
      return { fnSpec: imp, indepVar: isArabicNotation ? "س" : "x", depLabel: isArabicNotation ? "ص" : "y", isArabicNotation };
    }
    return null;
  }

  const isArabicNotation = Boolean(eqMatch[1] || eqMatch[5]);
  const indepVar = eqMatch[2] || eqMatch[4] || (eqMatch[5] ? "س" : "x");
  const fnSymbol = eqMatch[1] || eqMatch[3];
  const depLabel = fnSymbol ? `${fnSymbol}(${indepVar})` : eqMatch[5] || eqMatch[6] || "y";

  const rawRhs = eqMatch[7]
    .replace(/\s*\.\s*$/, "")
    .replace(/\s*,\s*$/, "")
    .replace(/\^\{?\s*2\s*\}?/g, "²")
    .replace(new RegExp(`\\b${indepVar}\\b`, "g"), "س")
    .trim();

  const normalizedEq = `ص = ${rawRhs}`;
  const quad = parseQuadraticFunction(normalizedEq, cleaned);
  if (quad) return { fnSpec: quad, indepVar, depLabel, isArabicNotation };

  const lin = parseLinearFunctionOrInequality(normalizedEq);
  if (lin && (lin.kind === "linear" || lin.kind === "horizontal_line")) {
    return { fnSpec: lin, indepVar, depLabel, isArabicNotation };
  }

  return null;
}

function extractClosedIntervalBounds(promptText: string): readonly [number, number] | null {
  const norm = normalizeFractionAndMinusTokens(promptText).replace(/\\\(|\\\)|\$/g, " ");
  const m =
    norm.match(/\[\s*([+-]?\d+(?:\.\d+)?)\s*[,،]\s*([+-]?\d+(?:\.\d+)?)\s*\]/) ??
    norm.match(/([+-]?\d+(?:\.\d+)?)\s*(?:<=|\\leq|\\le|≤)\s*[a-zA-Z\u0621-\u064A]\s*(?:<=|\\leq|\\le|≤)\s*([+-]?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(b - a) >= 2 ? [Math.min(a, b), Math.max(a, b)] : null;
}

function parseCellNumericValue(cell: string): number | null {
  const cleaned = normalizeFractionAndMinusTokens(cell)
    .replace(/\$|\\\(|\\\)|\\text\{[^{}]*\}|\s+/g, "")
    .trim();
  if (!cleaned || !/^[+-]?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function extractPointsFromExistingTable(steps: readonly string[]): readonly GraphPointSpec[] | null {
  const tableStep = steps.find((s) => /^\s*\|.*\|/m.test(s));
  if (!tableStep) return null;
  const rows = tableStep
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith("|") && !/^\|[\s\-:|]+\|?$/.test(l))
    .map((l) => l.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()));
  if (rows.length < 2) return null;

  // أفقي: صف قيم المتغير المستقل وصف قيم الدالة
  if (rows[0].length >= 4 && rows[1].length >= 4) {
    const pts: GraphPointSpec[] = [];
    for (let c = 1; c < Math.min(rows[0].length, rows[1].length); c++) {
      const x = parseCellNumericValue(rows[0][c]);
      const y = parseCellNumericValue(rows[1][c]);
      if (x !== null && y !== null) pts.push({ x, y, style: "solid", hideCoordinates: true });
    }
    if (pts.length >= 3) return pts;
  }

  // عمودي: عمودان وصفوف متعددة
  if (rows[0].length === 2 && rows.length >= 4) {
    const pts: GraphPointSpec[] = [];
    for (let r = 1; r < rows.length; r++) {
      const x = parseCellNumericValue(rows[r][0]);
      const y = parseCellNumericValue(rows[r][1]);
      if (x !== null && y !== null) pts.push({ x, y, style: "solid", hideCoordinates: true });
    }
    if (pts.length >= 3) return pts;
  }
  return null;
}

function computeIntegerDomainXValues(fnSpec: GraphFunctionSpec, promptText: string): number[] {
  const explicit = extractClosedIntervalBounds(promptText);
  if (explicit) {
    const start = Math.ceil(explicit[0]);
    const end = Math.floor(explicit[1]);
    if (end - start >= 2 && end - start <= 8) {
      const out: number[] = [];
      for (let x = start; x <= end; x++) out.push(x);
      return out;
    }
  }

  if (fnSpec.kind === "quadratic") {
    const vx = -fnSpec.b / (2 * fnSpec.a);
    if (Math.abs(vx - Math.round(vx)) < 1e-6) {
      const center = Math.round(vx);
      return [center - 3, center - 2, center - 1, center, center + 1, center + 2, center + 3];
    }
    const left = Math.floor(vx);
    const right = Math.ceil(vx);
    return [left - 2, left - 1, left, right, right + 1, right + 2];
  }

  const step = [1, 2, 3, 4, 5].find((d) => Math.abs(fnSpec.a * d - Math.round(fnSpec.a * d)) < 1e-6) ?? 1;
  return [-2 * step, -step, 0, step, 2 * step];
}

export function enrichGraphingQuestionWithTableAndSolutionGraph(params: {
  readonly promptText: string;
  readonly solutionSteps?: readonly string[];
  readonly modelAnswerText?: string;
}): {
  readonly cleanPromptText: string;
  readonly enrichedSteps: readonly string[];
  readonly enrichedModelAnswer: string;
  readonly solutionGraphSpec?: CartesianGraphSpec;
} | null {
  if (!isFunctionGraphingQuestionPrompt(params.promptText)) return null;

  const cleanPromptText = stripLeakedTableFromGraphingPrompt(params.promptText);
  const existingSteps = (params.solutionSteps ?? []).map((s) => s.trim()).filter(Boolean);
  if (isSystemGraphingQuestionPrompt(cleanPromptText)) {
    const sysRes = synthesizeSystemGraphingSolution({
      promptText: cleanPromptText, existingSteps, modelAnswerText: params.modelAnswerText,
    });
    if (sysRes) return sysRes;
  }
  const parsedFn = extractFunctionSpecFromPrompt(cleanPromptText);
  if (!parsedFn) {
    return { cleanPromptText, enrichedSteps: existingSteps, enrichedModelAnswer: params.modelAnswerText || existingSteps.join(" ⇐ ") };
  }

  const { fnSpec, indepVar, depLabel } = parsedFn;
  const existingTablePoints = extractPointsFromExistingTable(existingSteps);
  const hasExistingTable = existingTablePoints !== null;

  const xValues = hasExistingTable
    ? existingTablePoints.map((p) => p.x)
    : computeIntegerDomainXValues(fnSpec, cleanPromptText);
  const yValues = hasExistingTable
    ? existingTablePoints.map((p) => p.y)
    : xValues.map((x) => evalFnValue(fnSpec, x));

  const tableMarkdown = [
    `| $${indepVar}$ | ${xValues.map((x) => `$${formatNumCompact(x)}$`).join(" | ")} |`,
    `| ${Array(xValues.length + 1).fill("---").join(" | ")} |`,
    `| $${depLabel}$ | ${yValues.map((y) => `$${formatNumCompact(y)}$`).join(" | ")} |`,
  ].join("\n");

  const vx = fnSpec.kind === "quadratic" ? -fnSpec.b / (2 * fnSpec.a) : 0;
  const vy = fnSpec.kind === "quadratic" ? evalFnValue(fnSpec, vx) : 0;
  const orderedPairCount = (step: string): number =>
    (step.match(/\(\s*[+-]?\d+(?:\.\d+)?\s*[,،]\s*[+-]?\d+(?:\.\d+)?\s*\)/g) ?? []).length;
  const filteredSteps = existingSteps.filter(
    (s) =>
      !/(?:تكوين\s+جدول|الأزواج\s+المرتبة\s+هي|نكوّن\s+جدول|بالتعويض\s+نحصل\s+على\s+(?:النقاط|الأزواج)|جدول\s+القيم)/i.test(s) &&
      orderedPairCount(s) < 4
  );

  let enrichedSteps: string[];
  if (hasExistingTable) {
    enrichedSteps = existingSteps;
  } else if (filteredSteps.length > 0) {
    enrichedSteps = [tableMarkdown, ...filteredSteps];
  } else if (fnSpec.kind === "quadratic") {
    const vxStr = formatNumCompact(vx);
    const vyStr = formatNumCompact(vy);
    const extremumLabel = fnSpec.a > 0 ? "القيمة الصغرى" : "القيمة العظمى";
    enrichedSteps = [
      tableMarkdown,
      `من الجدول والتمثيل البياني: نقطة رأس المنحنى هي $(${vxStr}, ${vyStr})$`,
      `معادلة محور التماثل: $${indepVar} = ${vxStr}$، و${extremumLabel} للدالة تساوي $${vyStr}$`,
      `الناتج النهائي: رأس المنحنى $(${vxStr}, ${vyStr})$ ، محور التماثل: $${indepVar} = ${vxStr}$ ، ${extremumLabel}: $${vyStr}$`,
    ];
  } else {
    enrichedSteps = [tableMarkdown, `الناتج النهائي: المستقيم يمر بالنقاط الموضحة بالجدول ويمثّل الدالة بيانياً`];
  }

  const plotPoints: GraphPointSpec[] = xValues.map((x, idx) => ({
    x, y: Number(yValues[idx].toFixed(2)), style: "solid", hideCoordinates: true,
  }));
  if (fnSpec.kind === "quadratic" && !xValues.some((x) => Math.abs(x - vx) < 1e-4)) {
    plotPoints.push({ x: Number(vx.toFixed(2)), y: Number(vy.toFixed(2)), style: "solid", hideCoordinates: true });
  }

  const allX = plotPoints.map((p) => p.x);
  const allY = plotPoints.map((p) => p.y);
  const solutionGraphSpec: CartesianGraphSpec = {
    xMin: Math.min(-2, Math.floor(Math.min(...allX) - 1)),
    xMax: Math.max(2, Math.ceil(Math.max(...allX) + 1)),
    yMin: Math.min(-2, Math.floor(Math.min(...allY) - 1.5)),
    yMax: Math.max(2, Math.ceil(Math.max(...allY) + 1.5)),
    hideGridTicks: false,
    xAxisLabel: indepVar !== "x" && indepVar !== "س" ? indepVar : undefined,
    yAxisLabel: depLabel !== "f(x)" && depLabel !== "y" && depLabel !== "ص" && depLabel !== "د(س)" ? depLabel : undefined,
    functions: [{
      ...fnSpec,
      domain: { min: Math.min(...allX), max: Math.max(...allX), includeMin: true, includeMax: true },
      axisOfSymmetry: fnSpec.kind === "quadratic" ? Number(vx.toFixed(2)) : undefined,
    }],
    points: plotPoints,
  };

  return {
    cleanPromptText,
    enrichedSteps,
    enrichedModelAnswer: enrichedSteps[enrichedSteps.length - 1] || params.modelAnswerText || "",
    solutionGraphSpec,
  };
}
