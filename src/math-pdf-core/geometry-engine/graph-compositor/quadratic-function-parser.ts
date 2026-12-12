/**
 * @file quadratic-function-parser.ts
 * @description محلل الدوال والمنحنيات التربيعية على المستوى الإحداثي (المرحلة 3.1 + 3.4):
 * - ص = aس² + bس + c
 * - صيغة الرأس: ص = a(س - h)² + k
 * - استخراج إحداثيات الرأس ومحور التماثل تلقائياً بدقة هندسية حتمية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (< 150 سطراً).
 */

import type { GraphFunctionSpec, GraphPointSpec } from "@math-pdf-core/ssot/cartesian-graph-spec-ssot";
import {
  normalizeFractionAndMinusTokens,
  parseSignedCoeff,
  parseSignedNumber,
} from "./linear-function-parser";

export const MODULE_ID_QUADRATIC_FUNCTION_PARSER = "quadratic_function_parser" as const;

const QUAD_NUM = "(?:\\d+(?:\\.\\d+)?(?:\\/\\d+(?:\\.\\d+)?)?|\\.\\d+)";
const QUAD_SIGNED_NUM = `[+-]?${QUAD_NUM}`;
const QUAD_COEFF = `(?:[+-]?${QUAD_NUM}|[+-])?`;

function normalizeQuadraticSyntax(raw: string): string {
  return normalizeFractionAndMinusTokens(raw)
    .replace(/\s+/g, "")
    .replace(/د\(س\)|ر\(س\)|ق\(س\)|[fghp]\([xt]\)|y/gi, "ص")
    .replace(/[xtن]/gi, "س")
    .replace(/\^\{?2\}?|²/g, "²");
}

function parseLinearPolyTerms(expr: string): { b: number; c: number } | null {
  const clean = expr.replace(/\s+/g, "");
  if (!clean || /[()²]/.test(clean)) return null;
  const termRe = new RegExp(`[+-]?(?:${QUAD_NUM})?(?:س)?`, "gu");
  const terms = clean.match(termRe)?.filter(Boolean);
  if (!terms || terms.join("") !== clean) return null;
  let b = 0;
  let c = 0;
  for (const term of terms) {
    if (term.endsWith("س")) {
      b += parseSignedCoeff(term.slice(0, -1), 1);
    } else if (new RegExp(`^[+-]?${QUAD_NUM}$`).test(term)) {
      c += parseSignedNumber(term, 0);
    } else {
      return null;
    }
  }
  return b !== 0 ? { b, c } : null;
}

function parseGeneralPolyAnyOrder(rhs: string): { a: number; b: number; c: number } | null {
  if (!rhs || /[()]/.test(rhs)) return null;
  const termRe = new RegExp(`[+-]?(?:${QUAD_NUM})?(?:س²|س)?`, "gu");
  const terms = rhs.match(termRe)?.filter(Boolean);
  if (!terms || terms.join("") !== rhs) return null;
  let a = 0;
  let b = 0;
  let c = 0;
  for (const term of terms) {
    if (term.endsWith("س²")) {
      a += parseSignedCoeff(term.slice(0, -2), 1);
    } else if (term.endsWith("س")) {
      b += parseSignedCoeff(term.slice(0, -1), 1);
    } else if (new RegExp(`^[+-]?${QUAD_NUM}$`).test(term)) {
      c += parseSignedNumber(term, 0);
    } else {
      return null;
    }
  }
  return Math.abs(a) > 1e-9 ? { a, b, c } : null;
}

export function parseQuadraticFunction(
  rawLine: string,
  contextText = ""
): GraphFunctionSpec | null {
  const s = normalizeQuadraticSyntax(rawLine);
  let m: RegExpMatchArray | null;

  let a = 0;
  let b = 0;
  let c = 0;
  let matched = false;

  // 1. صيغة الرأس: ص = a(س [+-] h)² [+-] k
  if ((m = s.match(new RegExp(`^ص=(${QUAD_COEFF})\\(س([+-]${QUAD_NUM})?\\)([²])([+-]${QUAD_NUM})?$`, "u")))) {
    a = parseSignedCoeff(m[1], 1);
    const negH = m[2] ? parseSignedNumber(m[2], 0) : 0;
    const h = -negH;
    const k = m[4] ? parseSignedNumber(m[4], 0) : 0;
    // تحويل الرأس إلى الصورة القياسية: a(س - h)² + k = aس² - 2ahس + (ah² + k)
    b = -2 * a * h;
    c = a * h * h + k;
    matched = true;
  }
  // 2. صيغة الرأس المعكوسة: ص = k ± a(س [+-] h)²
  else if ((m = s.match(new RegExp(`^ص=(${QUAD_SIGNED_NUM})([+-](?:${QUAD_NUM})?)\\(س([+-]${QUAD_NUM})?\\)²$`, "u")))) {
    const k = parseSignedNumber(m[1], 0);
    a = parseSignedCoeff(m[2], 1);
    const negH = m[3] ? parseSignedNumber(m[3], 0) : 0;
    const h = -negH;
    b = -2 * a * h;
    c = a * h * h + k;
    matched = true;
  }
  // 3. الصورة المحللة بعامل مشترك: ص = kس(pس ± q)
  else if ((m = s.match(new RegExp(`^ص=(${QUAD_COEFF})س\\(([^()]+)\\)$`, "u")))) {
    const k = parseSignedCoeff(m[1], 1);
    const lin = parseLinearPolyTerms(m[2]);
    if (lin) {
      a = k * lin.b;
      b = k * lin.c;
      c = 0;
      matched = true;
    }
  }
  // 4. الصورة المحللة لقوسين: ص = k(p1س ± q1)(p2س ± q2)
  else if ((m = s.match(new RegExp(`^ص=(${QUAD_COEFF})\\(([^()]+)\\)\\(([^()]+)\\)$`, "u")))) {
    const k = parseSignedCoeff(m[1], 1);
    const lin1 = parseLinearPolyTerms(m[2]);
    const lin2 = parseLinearPolyTerms(m[3]);
    if (lin1 && lin2) {
      a = k * lin1.b * lin2.b;
      b = k * (lin1.b * lin2.c + lin2.b * lin1.c);
      c = k * lin1.c * lin2.c;
      matched = true;
    }
  }
  // 5. الصورة العامة بأي ترتيب للحدود: ص = 2س - س² أو ص = aس² + bس + c أو ص = c ± aس²
  else if (s.startsWith("ص=")) {
    const poly = parseGeneralPolyAnyOrder(s.slice(2));
    if (poly) {
      a = poly.a;
      b = poly.b;
      c = poly.c;
      matched = true;
    }
  }

  if (!matched || a === 0) return null;

  // حساب الرأس ومحور التماثل
  const vx = -b / (2 * a);
  const vy = a * vx * vx + b * vx + c;

  const showVertex = /(?:رأس|نقطة\s*الرأس|القيمة\s*العظمى|القيمة\s*الصغرى)/i.test(contextText);
  const showAxis = /(?:محور\s*التماثل|خط\s*التماثل)/i.test(contextText);

  const vertexPoint: GraphPointSpec | undefined = showVertex
    ? { x: Number(vx.toFixed(2)), y: Number(vy.toFixed(2)), label: "رأس المنحنى", style: "solid" }
    : undefined;

  const axisOfSymmetry = showAxis ? Number(vx.toFixed(2)) : undefined;

  return {
    kind: "quadratic",
    a,
    b,
    c,
    label: rawLine.trim(),
    vertexPoint,
    axisOfSymmetry,
  };
}
