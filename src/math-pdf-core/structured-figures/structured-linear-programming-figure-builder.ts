/**
 * @file structured-linear-programming-figure-builder.ts
 * @description الباني الحتمي المتجهي لقالب مناطق حل المتباينات والبرمجة الخطية (`linear_programming_region`)
 * لمنهج الأول الثانوي (ترم ٢): يحسب منطقة الحل بدقة باستخدام قص المضلع بنصف المستويات (Sutherland-Hodgman)،
 * ويحدد الرؤوس وتسمية منطقة الحل باستخدام `polylabel`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import polylabel from "polylabel";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type {
  LinearInequalityConstraintSpec,
  LinearProgrammingRegionFigureSpec,
} from "./structured-curriculum-expansion-spec-types";

export const MODULE_ID_STRUCTURED_LINEAR_PROGRAMMING_FIGURE_BUILDER =
  "structured_linear_programming_figure_builder" as const;

type Pt2 = [number, number];
const r1 = (n: number) => Number(n.toFixed(1));
const r2 = (n: number) => Number(n.toFixed(2));

function clipPolygonHalfPlane(
  poly: readonly Pt2[],
  a: number,
  b: number,
  c: number,
  keepLessOrEqual: boolean
): Pt2[] {
  if (poly.length === 0) return [];
  const sign = keepLessOrEqual ? 1 : -1;
  const evalFn = (p: Pt2) => sign * (a * p[0] + b * p[1] - c);
  const inside = (p: Pt2) => evalFn(p) <= 1e-7;
  const intersect = (p1: Pt2, p2: Pt2): Pt2 => {
    const v1 = evalFn(p1);
    const v2 = evalFn(p2);
    const denom = v1 - v2;
    if (Math.abs(denom) < 1e-9) return p1;
    const t = Math.max(0, Math.min(1, v1 / denom));
    return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
  };

  const out: Pt2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i];
    const prev = poly[(i - 1 + poly.length) % poly.length];
    const curIn = inside(cur);
    const prevIn = inside(prev);
    if (curIn) {
      if (!prevIn) out.push(intersect(prev, cur));
      out.push(cur);
    } else if (prevIn) {
      out.push(intersect(prev, cur));
    }
  }
  return out;
}

function dedupeVertices(poly: readonly Pt2[]): Pt2[] {
  const out: Pt2[] = [];
  for (const p of poly) {
    if (!out.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-3)) {
      out.push(p);
    }
  }
  return out;
}

function clipLineToBox(
  ineq: LinearInequalityConstraintSpec,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number
): [Pt2, Pt2] | null {
  const { a, b, c } = ineq;
  const hits: Pt2[] = [];
  const pushIfValid = (x: number, y: number) => {
    if (x >= xMin - 1e-6 && x <= xMax + 1e-6 && y >= yMin - 1e-6 && y <= yMax + 1e-6) {
      if (!hits.some((h) => Math.hypot(h[0] - x, h[1] - y) < 1e-3)) {
        hits.push([x, y]);
      }
    }
  };
  if (Math.abs(b) > 1e-7) {
    pushIfValid(xMin, (c - a * xMin) / b);
    pushIfValid(xMax, (c - a * xMax) / b);
  }
  if (Math.abs(a) > 1e-7) {
    pushIfValid((c - b * yMin) / a, yMin);
    pushIfValid((c - b * yMax) / a, yMax);
  }
  return hits.length >= 2 ? [hits[0], hits[1]] : null;
}

function formatCoord(n: number, fmt: (s: string | number) => string): string {
  const rounded = Math.abs(n - Math.round(n)) < 0.02 ? Math.round(n) : r2(n);
  return fmt(rounded);
}

export function buildStructuredLinearProgrammingIR(
  spec: LinearProgrammingRegionFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage = "english",
  numeralMode: NumeralDisplayMode = "western"
): CanonicalGeometryFigureIR {
  const fmt = (s: string | number) => formatNumeralsByModeSSOT(String(s), numeralMode);
  const nonNeg = spec.nonNegativeOnly !== false;

  // Estimate natural intercepts to auto-frame nicely
  let maxXHint = 6;
  let maxYHint = 6;
  for (const inq of spec.inequalities) {
    if (Math.abs(inq.a) > 1e-6 && inq.c / inq.a > 0) maxXHint = Math.max(maxXHint, inq.c / inq.a);
    if (Math.abs(inq.b) > 1e-6 && inq.c / inq.b > 0) maxYHint = Math.max(maxYHint, inq.c / inq.b);
  }
  const xMin = spec.xMin ?? (nonNeg ? -1 : -Math.ceil(maxXHint * 0.5) - 1);
  const xMax = spec.xMax ?? Math.min(30, Math.ceil(maxXHint) + 1);
  const yMin = spec.yMin ?? (nonNeg ? -1 : -Math.ceil(maxYHint * 0.5) - 1);
  const yMax = spec.yMax ?? Math.min(30, Math.ceil(maxYHint) + 1);

  let feasible: Pt2[] = [
    [xMin, yMin],
    [xMax, yMin],
    [xMax, yMax],
    [xMin, yMax],
  ];
  if (nonNeg) {
    feasible = clipPolygonHalfPlane(feasible, 1, 0, 0, false); // x >= 0
    feasible = clipPolygonHalfPlane(feasible, 0, 1, 0, false); // y >= 0
  }
  for (const inq of spec.inequalities) {
    feasible = clipPolygonHalfPlane(feasible, inq.a, inq.b, inq.c, inq.op === "<=" || inq.op === "<");
  }
  feasible = dedupeVertices(feasible);

  const viewW = 245;
  const viewH = 185;
  const pad = 26;
  const spanX = Math.max(1, xMax - xMin);
  const spanY = Math.max(1, yMax - yMin);
  const scale = Math.min((viewW - pad * 2) / spanX, (viewH - pad * 2) / spanY);
  const ox = (viewW - spanX * scale) / 2;
  const oy = (viewH - spanY * scale) / 2;
  const toX = (x: number) => r1(ox + (x - xMin) * scale);
  const toY = (y: number) => r1(viewH - oy - (y - yMin) * scale);

  const parts: string[] = [];
  const xStep = spanX > 14 ? 2 : 1;
  const yStep = spanY > 14 ? 2 : 1;

  for (let x = Math.ceil(xMin); x <= Math.floor(xMax); x += xStep) {
    const sx = toX(x);
    parts.push(`<line x1="${sx}" y1="${toY(yMin)}" x2="${sx}" y2="${toY(yMax)}" stroke="#E2E8F0" stroke-width="0.75" />`);
    if (x !== 0) parts.push(`<text x="${sx}" y="${r1(Math.min(viewH - 6, toY(0) + 11))}" text-anchor="middle" font-size="7.2" fill="#64748B">${fmt(x)}</text>`);
  }
  for (let y = Math.ceil(yMin); y <= Math.floor(yMax); y += yStep) {
    const sy = toY(y);
    parts.push(`<line x1="${toX(xMin)}" y1="${sy}" x2="${toX(xMax)}" y2="${sy}" stroke="#E2E8F0" stroke-width="0.75" />`);
    if (y !== 0) parts.push(`<text x="${r1(Math.max(12, toX(0) - 6))}" y="${r1(sy + 2.5)}" text-anchor="end" font-size="7.2" fill="#64748B">${fmt(y)}</text>`);
  }

  // Feasible polygon shading
  if (feasible.length >= 3) {
    const d = `M ${feasible.map((p) => `${toX(p[0])} ${toY(p[1])}`).join(" L ")} Z`;
    parts.push(`<path d="${d}" fill="#0D9488" fill-opacity="0.22" stroke="none" />`);
  }

  // Axes
  parts.push(`<line x1="${toX(xMin) - 3}" y1="${toY(0)}" x2="${toX(xMax) + 6}" y2="${toY(0)}" stroke="#334155" stroke-width="1.35" />`);
  parts.push(`<line x1="${toX(0)}" y1="${toY(yMin) + 3}" x2="${toX(0)}" y2="${toY(yMax) - 6}" stroke="#334155" stroke-width="1.35" />`);
  parts.push(`<text x="${toX(xMax) + 10}" y="${toY(0) + 3}" font-size="8.8" font-weight="800" fill="#0F172A">x</text>`);
  parts.push(`<text x="${toX(0)}" y="${toY(yMax) - 10}" text-anchor="middle" font-size="8.8" font-weight="800" fill="#0F172A">y</text>`);

  // Boundary lines
  const palette = ["#0F172A", "#2563EB", "#D97706", "#7C3AED"];
  spec.inequalities.forEach((inq, idx) => {
    const clipped = clipLineToBox(inq, xMin, xMax, yMin, yMax);
    if (!clipped) return;
    const isStrict = inq.op === "<" || inq.op === ">";
    const col = palette[idx % palette.length];
    parts.push(`<line x1="${toX(clipped[0][0])}" y1="${toY(clipped[0][1])}" x2="${toX(clipped[1][0])}" y2="${toY(clipped[1][1])}" stroke="${col}" stroke-width="1.7" ${isStrict ? 'stroke-dasharray="4,3"' : ""} />`);
    if (inq.label) {
      const mx = r1((toX(clipped[0][0]) + toX(clipped[1][0])) / 2);
      const my = r1((toY(clipped[0][1]) + toY(clipped[1][1])) / 2 - 5);
      parts.push(`<text x="${mx}" y="${my}" text-anchor="middle" font-size="7.6" font-weight="700" fill="${col}" paint-order="stroke" stroke="#FFFFFF" stroke-width="2.6">${fmt(inq.label)}</text>`);
    }
  });

  // Corner vertices
  if (spec.showVertices !== false && feasible.length >= 3) {
    for (const p of feasible) {
      const sx = toX(p[0]), sy = toY(p[1]);
      parts.push(`<circle cx="${sx}" cy="${sy}" r="2.7" fill="#0D9488" stroke="#FFFFFF" stroke-width="0.9" />`);
      if (p[0] > xMin + 0.05 && p[0] < xMax - 0.05 && p[1] > yMin + 0.05 && p[1] < yMax - 0.05) {
        const lbl = `(${formatCoord(p[0], fmt)}, ${formatCoord(p[1], fmt)})`;
        parts.push(`<text x="${r1(sx)}" y="${r1(sy - 6)}" text-anchor="middle" font-size="7.4" font-weight="800" fill="#0F172A" paint-order="stroke" stroke="#FFFFFF" stroke-width="2.5">${lbl}</text>`);
      }
    }
  }

  // Region label inside feasible polygon via polylabel
  if (feasible.length >= 3) {
    const ring: Pt2[] = feasible.map((p) => [toX(p[0]), toY(p[1])]);
    ring.push(ring[0]);
    const center = polylabel([ring], 1.0);
    const lbl = spec.regionLabel ?? "منطقة الحل";
    parts.push(`<text x="${r1(center[0])}" y="${r1(center[1] + 3)}" text-anchor="middle" font-size="8.2" font-weight="800" fill="#0F766E" paint-order="stroke" stroke="#FFFFFF" stroke-width="2.5">${fmt(lbl)}</text>`);
  }

  const rawSvgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" dir="ltr" viewBox="0 0 ${viewW} ${viewH}" preserveAspectRatio="xMidYMid meet" style="max-height:100%;direction:ltr" class="w-full h-auto select-none">${parts.join("")}</svg>`;

  return {
    figureId,
    familyId: "analytic_coordinate_family",
    branchId: "quad_parallelogram_diagonals",
    titleArabic: spec.title || "منطقة حل المتباينات",
    notationLanguage,
    vertices: [{ id: "O", label: "O", position: { x: 0, y: 0 }, hideVertexDot: true }],
    segments: [],
    angles: [],
    rawSvgMarkup,
  };
}
