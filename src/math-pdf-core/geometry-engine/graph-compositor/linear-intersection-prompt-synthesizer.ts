/**
 * @file linear-intersection-prompt-synthesizer.ts
 * @description مُركِّب ذري لرسوم الدوال الخطية والمستقيمات المتقاطعة مع محوري الإحداثيات ومثلث التقاطع ΔAOB من نص السؤال.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً) مع منع تسريب الإحداثيات.
 */

import type {
  CartesianGraphSpec,
  GraphPointSpec,
  GraphPolygonSpec,
} from "../../ssot/cartesian-graph-spec-ssot";
import {
  normalizeFractionAndMinusTokens,
  parseLinearFunctionOrInequality,
  parseSignedCoeff,
  parseSignedNumber,
} from "./linear-function-parser";

export const MODULE_ID_LINEAR_INTERSECTION_PROMPT_SYNTHESIZER =
  "linear_intersection_prompt_synthesizer" as const;

const VISUAL_REF_RE =
  /الشكل\s*(?:المقابل|المجاور|المرسوم|الموضح|التالي)|مستعيناً?\s*بالشكل|من\s*الشكل/i;

const LINEAR_CUE_RE =
  /(?:المستقيم|دالة\s*خطية|يقطع\s*محور(?:ي)?\s*الإحداثيات|د\s*\(\s*س\s*\)|[fg]\s*\(\s*x\s*\))/i;

const QUADRATIC_GUARD_RE = /²|\^2|\^\{2\}|تربيعية|منحنى/i;
const STUDENT_DRAW_GUARD_RE = /(?:مثل|مثّل)[^.؟\n]{0,45}بياني(?:اً|ا)?|ارسم/i;

function resolveLinearEquationFromPrompt(
  promptArabic: string,
  rawTagText?: string
): { m: number; b: number; hasSymbolicParam: boolean } | null {
  const combined = normalizeFractionAndMinusTokens(`${rawTagText || ""} ${promptArabic}`)
    .replace(/\\\(|\\\)|\$/g, " ")
    .replace(/\s+/g, " ");

  // ١. صورة دالة صريحة: f(x) = mx + b أو د(س) = م س + جـ
  const explicitFn = combined.match(
    /(?:د\s*\(\s*س\s*\)|ر\s*\(\s*س\s*\)|[fgh]\s*\(\s*x\s*\)|ص|y)\s*=\s*([^،؛؟\n]+?)(?=\s*(?:،|؛|؟|حيث|وكانت|فإذا|فما|أوجد|احسب|إذا|يمثل|يقطع|$))/i
  );
  if (explicitFn?.[1]) {
    const parsed = parseLinearFunctionOrInequality(`ص = ${explicitFn[1].trim()}`);
    if (parsed && parsed.kind === "linear" && Math.abs(parsed.a) > 1e-6 && Math.abs(parsed.b) > 1e-6) {
      return { m: parsed.a, b: parsed.b, hasSymbolicParam: false };
    }
  }

  // ٢. صورة قياسية ضمنية: Ax + By = C أو Ax + By + C = 0
  const compact = combined.replace(/\s+/g, "");
  const stdEqMatch = compact.match(
    /([+-]?(?:\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)?)?[xس]([+-](?:\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)?)[yص]=(?:([+-]?\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?))/i
  );
  if (stdEqMatch) {
    const bigA = parseSignedCoeff(stdEqMatch[1], 1);
    const bigB = parseSignedCoeff(stdEqMatch[2], 1);
    const bigC = parseSignedNumber(stdEqMatch[3], 0);
    if (Math.abs(bigA) > 1e-6 && Math.abs(bigB) > 1e-6 && Math.abs(bigC) > 1e-6) {
      return { m: -bigA / bigB, b: bigC / bigB, hasSymbolicParam: false };
    }
  }

  const zeroEqMatch = compact.match(
    /([+-]?(?:\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)?)?[xس]([+-](?:\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)?)[yص]([+-]\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)=0/i
  );
  if (zeroEqMatch) {
    const bigA = parseSignedCoeff(zeroEqMatch[1], 1);
    const bigB = parseSignedCoeff(zeroEqMatch[2], 1);
    const bigC = parseSignedNumber(zeroEqMatch[3], 0);
    if (Math.abs(bigA) > 1e-6 && Math.abs(bigB) > 1e-6 && Math.abs(bigC) > 1e-6) {
      return { m: -bigA / bigB, b: -bigC / bigB, hasSymbolicParam: false };
    }
  }

  // ٣. معادلة خطية بمجهول رمزي مثل kx + 6 أو 2x + k أو مع ذكر يقطع محوري الإحداثيات
  const xPt = combined.match(/\(\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*0\s*\)/);
  const yPt = combined.match(/\(\s*0\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\)/);
  const bFromPt = yPt ? Number(yPt[1]) : undefined;
  const xFromPt = xPt ? Number(xPt[1]) : undefined;

  const symSlopeMatch = explicitFn?.[1]?.replace(/\s+/g, "").match(
    /^([+-]?[a-z\u0621-\u064A])[xس]([+-]\d+(?:\.\d+)?)$/i
  );
  if (symSlopeMatch) {
    const bVal = parseSignedNumber(symSlopeMatch[2], 4);
    const xIntVal = xFromPt && Math.abs(xFromPt) > 1e-6 ? xFromPt : bVal > 0 ? 2 : -2;
    return { m: -bVal / xIntVal, b: bVal, hasSymbolicParam: true };
  }

  const symInterceptMatch = explicitFn?.[1]?.replace(/\s+/g, "").match(
    /^([+-]?\d*(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)?[xس]([+-][a-z\u0621-\u064A])$/i
  );
  if (symInterceptMatch) {
    const mVal = parseSignedCoeff(symInterceptMatch[1], 1);
    const bVal = bFromPt && Math.abs(bFromPt) > 1e-6 ? bFromPt : 4;
    return { m: mVal, b: bVal, hasSymbolicParam: true };
  }

  if (xFromPt && bFromPt && Math.abs(xFromPt) > 1e-6 && Math.abs(bFromPt) > 1e-6) {
    return { m: -bFromPt / xFromPt, b: bFromPt, hasSymbolicParam: true };
  }

  if (/يقطع\s*محور(?:ي)?\s*الإحداثيات/i.test(combined)) {
    return { m: -2, b: 4, hasSymbolicParam: true };
  }

  return null;
}

export function synthesizeLinearIntersectionFromPrompt(
  promptArabic: string,
  rawTagText?: string
): CartesianGraphSpec | undefined {
  const combined = `${rawTagText || ""} ${promptArabic}`.trim();
  if (QUADRATIC_GUARD_RE.test(combined) || STUDENT_DRAW_GUARD_RE.test(combined)) {
    return undefined;
  }

  const hasVisualRef = VISUAL_REF_RE.test(combined) || /مستقيم|دالة\s*خطية/i.test(rawTagText || "");
  if (!hasVisualRef || !LINEAR_CUE_RE.test(combined)) {
    return undefined;
  }

  const resolved = resolveLinearEquationFromPrompt(promptArabic, rawTagText);
  if (!resolved) return undefined;

  const { m, b, hasSymbolicParam } = resolved;
  const xInt = Number((-b / m).toFixed(2));
  const yInt = Number(b.toFixed(2));

  const yAxisIsA =
    /محور\s*الصادات\s*في\s*(?:النقطة\s*)?أ|المحور\s*y\s*في\s*(?:النقطة\s*)?A/i.test(combined);
  const xLabel = yAxisIsA ? "B" : "A";
  const yLabel = yAxisIsA ? "A" : "B";

  const points: GraphPointSpec[] = [
    { x: 0, y: 0, label: "O", hideCoordinates: true },
    { x: xInt, y: 0, label: xLabel, hideCoordinates: true },
    { x: 0, y: yInt, label: yLabel, hideCoordinates: true },
  ];

  const wantsTriangle = /مثلث|المثلث|مساحة/.test(combined);
  const polygons: GraphPolygonSpec[] = wantsTriangle
    ? [
        {
          vertices: [
            { x: 0, y: 0, label: "O" },
            { x: xInt, y: 0, label: xLabel },
            { x: 0, y: yInt, label: yLabel },
          ],
          fillColor: "#14b8a6",
          fillOpacity: 0.15,
          strokeColor: "#0f766e",
        },
      ]
    : [];

  const maxAbsX = Math.max(4, Math.ceil(Math.abs(xInt) + 1.5));
  const minY = Math.min(-2, Math.floor(Math.min(0, yInt) - 1.5));
  const maxY = Math.max(2, Math.ceil(Math.max(0, yInt) + 1.5));

  const asksUnknown =
    hasSymbolicParam ||
    /ما\s*(?:قيمة|إحداثي|احداثي|مساحة|طول|ميل)|أوجد|اوجد|احسب/i.test(promptArabic);

  return {
    xMin: -maxAbsX,
    xMax: maxAbsX,
    yMin: minY,
    yMax: maxY,
    hideGridTicks: asksUnknown,
    functions: [{ kind: "linear", a: m, b, c: 0 }],
    points,
    polygons: polygons.length > 0 ? polygons : undefined,
  };
}
