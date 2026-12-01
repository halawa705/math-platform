/**
 * @file quadratic-curve-prompt-synthesizer.ts
 * @description مُركِّب ذكي لرسوم منحنيات الدوال التربيعية والمثلثات المرتبطة بها انطلاقاً من نص السؤال.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 170 سطراً) مع منع تسريب الإحداثيات في المراجعات.
 */

import type {
  CartesianGraphSpec,
  GraphPointSpec,
  GraphPolygonSpec,
} from "../../ssot/cartesian-graph-spec-ssot";
import { parseSignedCoeff, normalizeFractionAndMinusTokens } from "./linear-function-parser";
import { parseQuadraticFunction } from "./quadratic-function-parser";

export const MODULE_ID_QUADRATIC_CURVE_PROMPT_SYNTHESIZER =
  "quadratic_curve_prompt_synthesizer" as const;

const VISUAL_REF_RE =
  /الشكل\s*(?:المقابل|المجاور|المرسوم|الموضح|التالي)|مستعيناً?\s*بالشكل|من\s*الشكل/i;

const QUADRATIC_CUE_RE =
  /(?:منحنى\s*(?:الدالة|دالة)?|الدالة\s*التربيعية|د\s*\(\s*س\s*\)|[fg]\s*\(\s*x\s*\)|س\s*\^?\s*2|س²|x\s*\^?\s*2|x²)/i;

function cleanLatexEquationToRhs(rawPrompt: string): string | null {
  const normalized = normalizeFractionAndMinusTokens(rawPrompt)
    .replace(/\\\(|\\\)|\$/g, " ")
    .replace(/\s+/g, " ");

  const eqMatch = normalized.match(
    /(?:د\s*\(\s*س\s*\)|ر\s*\(\s*س\s*\)|[fghp]\s*\(\s*[xtس]\s*\)|ص|y)\s*=\s*([^،,؛؟\n]+?)(?=\s*(?:،|,|؛|؟|حيث|وكانت|وكان|فإذا|فما|أوجد|اوجد|احسب|إذا|تمثل|يمثل|$))/i
  );
  if (!eqMatch?.[1]) return null;

  return eqMatch[1]
    .replace(/\^\{?\s*2\s*\}?/g, "²")
    .replace(/(?<![a-zA-Z])[xt](?![a-zA-Z])|(?<![\u0621-\u064A])س(?![\u0621-\u064A])/gi, "س")
    .replace(/\s+/g, "")
    .trim();
}

function resolveQuadraticCoeffsFromRhs(
  rhs: string,
  promptText: string
): { a: number; b: number; c: number; hasSymbolicParam: boolean } | null {
  const parsed = parseQuadraticFunction(`ص = ${rhs}`);
  if (parsed) {
    return { a: parsed.a, b: parsed.b, c: parsed.c, hasSymbolicParam: false };
  }

  // معادلات بمجهول ثابتي مثل ك - س² أو م - س² أو س² - ك أو أ س²
  const constMinusSq = rhs.match(/^([a-z\u0621-\u064A])-س²$/i);
  if (constMinusSq) {
    const ptMatch = promptText.match(/\(\s*(-?\d+)\s*[,،]\s*0\s*\)/);
    const r = ptMatch ? Math.max(2, Math.abs(Number(ptMatch[1]))) : 2;
    return { a: -1, b: 0, c: r * r, hasSymbolicParam: true };
  }

  const sqMinusConst = rhs.match(/^س²-([a-z\u0621-\u064A])$/i);
  if (sqMinusConst) {
    const ptMatch = promptText.match(/\(\s*(-?\d+)\s*[,،]\s*0\s*\)/);
    const r = ptMatch ? Math.max(2, Math.abs(Number(ptMatch[1]))) : 2;
    return { a: 1, b: 0, c: -(r * r), hasSymbolicParam: true };
  }

  // حالة وجود حد خطي معلوم وثابت مجهول: x² - 6x + m مع طول قطعة أ ب على محور السينات
  const stdSymConst = rhs.match(/^([+-]?\d*)س²([+-]\d+)س[+-]([a-z\u0621-\u064A])$/i);
  if (stdSymConst) {
    const a = parseSignedCoeff(stdSymConst[1], 1);
    const b = Number(stdSymConst[2]);
    const vx = -b / (2 * a);
    const chordMatch = normalizeFractionAndMinusTokens(promptText).match(/(?:أ\s*ب|AB)\s*=\s*(\d+(?:\.\d+)?)/i);
    const halfChord = chordMatch ? Math.max(1, Number(chordMatch[1]) / 2) : 2;
    const c = a * (vx * vx - halfChord * halfChord);
    return { a, b, c, hasSymbolicParam: true };
  }

  // صيغة رأس رمزية: (س - ك)² + م
  if (/^\(?[+-]?(?:[a-z\u0621-\u064A])?\(?س[+-](?:[a-z\u0621-\u064A]|\d+)\)?²/i.test(rhs)) {
    const opensDown = /لأسفل|لاسفل|عظمى/.test(promptText);
    const a = opensDown ? -1 : 1;
    const h = 1;
    const k = opensDown ? 4 : -1;
    return { a, b: -2 * a * h, c: a * h * h + k, hasSymbolicParam: true };
  }

  const paramSq = rhs.match(/^([a-z\u0621-\u064A])س²(?:([+-]\d+(?:\.\d+)?))?$/i);
  if (paramSq) {
    const opensDown = /لأسفل|لاسفل|عظمى/.test(promptText);
    const cVal = paramSq[2] ? Number(paramSq[2]) : opensDown ? 4 : 0;
    return { a: opensDown ? -1 : 1, b: 0, c: cVal, hasSymbolicParam: true };
  }

  return null;
}

export function synthesizeQuadraticCurveFromPrompt(
  promptArabic: string,
  rawTagText?: string
): CartesianGraphSpec | undefined {
  const combined = `${rawTagText || ""} ${promptArabic}`.trim();
  const hasExplicitVisualPrompt = VISUAL_REF_RE.test(combined) || /منحنى\s*الدالة/i.test(rawTagText || "");
  if (!hasExplicitVisualPrompt || !QUADRATIC_CUE_RE.test(combined)) {
    return undefined;
  }

  const rhs = cleanLatexEquationToRhs(combined);
  const resolved = rhs ? resolveQuadraticCoeffsFromRhs(rhs, combined) : null;

  // حالة سؤال يصف المنحنى لفظياً بدون معادلة صريحة (مثلاً: يقطع محور السينات عند ...)
  const fallbackDown = /لأسفل|لاسفل|عظمى/.test(combined);
  const a = resolved?.a ?? (fallbackDown ? -1 : 1);
  const b = resolved?.b ?? 0;
  const c = resolved?.c ?? (fallbackDown ? 4 : -4);
  const hasSymbolicParam = resolved ? resolved.hasSymbolicParam : true;

  const vx = -b / (2 * a);
  const vy = a * vx * vx + b * vx + c;
  const disc = b * b - 4 * a * c;

  const points: GraphPointSpec[] = [];
  const polygons: GraphPolygonSpec[] = [];

  const wantsTriangle = /مثلث|المثلث/.test(combined);
  const xSegmentIsAB =
    /أ\s*ب\s*=|AB\s*=|يقطع\s*محور\s*السينات\s*في\s*أ\s*،\s*ب|(?:أ\s*و\s*ب|A\s*و\s*B)\s*هما\s*نقطتا\s*تقاطع.*(?:السينات|x)/i.test(
      combined
    );

  let xLeft = vx - 2;
  let xRight = vx + 2;
  if (disc > 0) {
    const r1 = (-b - Math.sqrt(disc)) / (2 * a);
    const r2 = (-b + Math.sqrt(disc)) / (2 * a);
    xLeft = Math.min(r1, r2);
    xRight = Math.max(r1, r2);
  }

  if (wantsTriangle && disc > 0) {
    const apexLabel = xSegmentIsAB ? "C" : "A";
    const leftLabel = xSegmentIsAB ? "A" : "B";
    const rightLabel = xSegmentIsAB ? "B" : "C";

    points.push(
      { x: vx, y: vy, label: apexLabel, hideCoordinates: true },
      { x: xLeft, y: 0, label: leftLabel, hideCoordinates: true },
      { x: xRight, y: 0, label: rightLabel, hideCoordinates: true }
    );
    polygons.push({
      vertices: [
        { x: vx, y: vy, label: apexLabel },
        { x: xLeft, y: 0, label: leftLabel },
        { x: xRight, y: 0, label: rightLabel },
      ],
      fillColor: "#0ea5e9",
      fillOpacity: 0.14,
      strokeColor: "#0369a1",
    });
  } else if (disc > 0 && xSegmentIsAB) {
    points.push(
      { x: vx, y: vy, hideCoordinates: true },
      { x: xLeft, y: 0, label: "A", hideCoordinates: true },
      { x: xRight, y: 0, label: "B", hideCoordinates: true }
    );
  } else {
    points.push({ x: vx, y: vy, label: "A", hideCoordinates: true });
    if (disc > 0) {
      points.push(
        { x: xLeft, y: 0, label: "B", hideCoordinates: true },
        { x: xRight, y: 0, label: "C", hideCoordinates: true }
      );
    }
  }

  const maxAbsX = Math.max(4, Math.ceil(Math.max(Math.abs(xLeft), Math.abs(xRight), Math.abs(vx)) + 1.5));
  const minY = Math.min(-2, Math.floor(vy - 1.5));
  const maxY = Math.max(2, Math.ceil(vy + 1.5));

  const asksUnknownValue =
    hasSymbolicParam ||
    /ما\s*(?:قيمة|إحداثي|احداثي|مساحة|طول|مجموعة\s*أصفار|رأس)|أوجد|اوجد|احسب/i.test(promptArabic);

  return {
    xMin: -maxAbsX,
    xMax: maxAbsX,
    yMin: minY,
    yMax: maxY,
    hideGridTicks: Boolean(resolved && asksUnknownValue),
    functions: [
      {
        kind: "quadratic",
        a,
        b,
        c,
        axisOfSymmetry: Math.abs(vx) > 0.01 ? vx : undefined,
      },
    ],
    points,
    polygons: polygons.length > 0 ? polygons : undefined,
  };
}
