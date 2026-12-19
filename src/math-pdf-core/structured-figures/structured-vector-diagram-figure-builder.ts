/**
 * @file structured-vector-diagram-figure-builder.ts
 * @description الباني الحتمي المتجهي لقالب المتجهات والقطعة المستقيمة الموجهة (`vector_diagram`)
 * لمنهج الأول الثانوي (ترم ٢): جمع المتجهات، متوازي الأضلاع، الصورة القطبية، وشبكة إحداثية اختيارية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  localizeGeometricVertexLabelSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { VectorDiagramFigureSpec } from "./structured-curriculum-expansion-spec-types";

export const MODULE_ID_STRUCTURED_VECTOR_DIAGRAM_FIGURE_BUILDER =
  "structured_vector_diagram_figure_builder" as const;

const r1 = (n: number) => Number(n.toFixed(1));

export function buildStructuredVectorDiagramIR(
  spec: VectorDiagramFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage = "english",
  numeralMode: NumeralDisplayMode = "western"
): CanonicalGeometryFigureIR {
  const showGrid = spec.showGrid !== false;
  const fmt = (v: string | number) => formatNumeralsByModeSSOT(String(v), numeralMode);
  const vLbl = (v: string) => localizeGeometricVertexLabelSSOT(v, notationLanguage);

  const allXs = [0];
  const allYs = [0];
  for (const vec of spec.vectors) {
    const [fx, fy] = vec.from ?? [0, 0];
    allXs.push(fx, vec.to[0]);
    allYs.push(fy, vec.to[1]);
  }
  for (const pt of spec.points ?? []) {
    allXs.push(pt.at[0]);
    allYs.push(pt.at[1]);
  }

  const xMin = spec.xMin ?? Math.min(-1, Math.floor(Math.min(...allXs)) - 1);
  const xMax = spec.xMax ?? Math.max(4, Math.ceil(Math.max(...allXs)) + 1);
  const yMin = spec.yMin ?? Math.min(-1, Math.floor(Math.min(...allYs)) - 1);
  const yMax = spec.yMax ?? Math.max(4, Math.ceil(Math.max(...allYs)) + 1);

  const viewW = 240;
  const viewH = 180;
  const pad = 24;
  const spanX = Math.max(1, xMax - xMin);
  const spanY = Math.max(1, yMax - yMin);
  const scale = Math.min((viewW - pad * 2) / spanX, (viewH - pad * 2) / spanY);
  const ox = (viewW - spanX * scale) / 2;
  const oy = (viewH - spanY * scale) / 2;
  const toX = (x: number) => r1(ox + (x - xMin) * scale);
  const toY = (y: number) => r1(viewH - oy - (y - yMin) * scale);

  const parts: string[] = [];

  if (showGrid) {
    for (let x = Math.ceil(xMin); x <= Math.floor(xMax); x++) {
      const sx = toX(x);
      parts.push(`<line x1="${sx}" y1="${toY(yMin)}" x2="${sx}" y2="${toY(yMax)}" stroke="#E2E8F0" stroke-width="0.8" />`);
      if (x !== 0 && (spanX <= 12 || x % 2 === 0)) {
        parts.push(`<text x="${sx}" y="${r1(Math.min(viewH - 6, Math.max(14, toY(0) + 11)))}" text-anchor="middle" font-size="7.5" fill="#64748B">${fmt(x)}</text>`);
      }
    }
    for (let y = Math.ceil(yMin); y <= Math.floor(yMax); y++) {
      const sy = toY(y);
      parts.push(`<line x1="${toX(xMin)}" y1="${sy}" x2="${toX(xMax)}" y2="${sy}" stroke="#E2E8F0" stroke-width="0.8" />`);
      if (y !== 0 && (spanY <= 12 || y % 2 === 0)) {
        parts.push(`<text x="${r1(Math.max(10, Math.min(viewW - 10, toX(0) - 7)))}" y="${r1(sy + 2.5)}" text-anchor="end" font-size="7.5" fill="#64748B">${fmt(y)}</text>`);
      }
    }
    // Axes
    const axY = Math.max(pad, Math.min(viewH - pad, toY(0)));
    const axX = Math.max(pad, Math.min(viewW - pad, toX(0)));
    parts.push(`<line x1="${toX(xMin) - 4}" y1="${axY}" x2="${toX(xMax) + 6}" y2="${axY}" stroke="#475569" stroke-width="1.2" />`);
    parts.push(`<line x1="${axX}" y1="${toY(yMin) + 4}" x2="${axX}" y2="${toY(yMax) - 6}" stroke="#475569" stroke-width="1.2" />`);
    parts.push(`<text x="${toX(xMax) + 10}" y="${axY + 3}" font-size="9" font-weight="800" fill="#0F172A">x</text>`);
    parts.push(`<text x="${axX}" y="${toY(yMax) - 10}" text-anchor="middle" font-size="9" font-weight="800" fill="#0F172A">y</text>`);
  }

  // Optional parallelogram completion for first two vectors from origin
  if (spec.showParallelogramCompletion && spec.vectors.length >= 2) {
    const v1 = spec.vectors[0];
    const v2 = spec.vectors[1];
    const o = v1.from ?? [0, 0];
    const sx = v1.to[0] + v2.to[0] - o[0];
    const sy = v1.to[1] + v2.to[1] - o[1];
    parts.push(
      `<line x1="${toX(v1.to[0])}" y1="${toY(v1.to[1])}" x2="${toX(sx)}" y2="${toY(sy)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="4,3" />`,
      `<line x1="${toX(v2.to[0])}" y1="${toY(v2.to[1])}" x2="${toX(sx)}" y2="${toY(sy)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="4,3" />`
    );
  }

  // Optional polar angle arc from +x axis
  if (spec.polarAngle && spec.polarAngle.deg > 0 && spec.polarAngle.deg < 360) {
    const deg = spec.polarAngle.deg;
    const rad = (deg * Math.PI) / 180;
    const arcR = 22;
    const ox0 = toX(0);
    const oy0 = toY(0);
    const ex = r1(ox0 + arcR * Math.cos(rad));
    const ey = r1(oy0 - arcR * Math.sin(rad));
    const large = deg > 180 ? 1 : 0;
    parts.push(`<path d="M ${r1(ox0 + arcR)} ${oy0} A ${arcR} ${arcR} 0 ${large} 0 ${ex} ${ey}" fill="none" stroke="#D97706" stroke-width="1.35" />`);
    const lx = r1(ox0 + (arcR + 10) * Math.cos(rad / 2));
    const ly = r1(oy0 - (arcR + 10) * Math.sin(rad / 2) + 3);
    const lbl = spec.polarAngle.label ? fmt(spec.polarAngle.label) : `${fmt(deg)}°`;
    parts.push(`<text x="${lx}" y="${ly}" text-anchor="middle" font-size="8.8" font-weight="800" fill="#B45309" paint-order="stroke" stroke="#FFFFFF" stroke-width="2.6">${lbl}</text>`);
  }

  // Draw vectors with crisp arrowheads
  const colorOf = (c?: "primary" | "accent" | "resultant") =>
    c === "resultant" ? "#DC2626" : c === "accent" ? "#0D9488" : "#0F172A";

  for (const vec of spec.vectors) {
    const [fx, fy] = vec.from ?? [0, 0];
    const [tx, ty] = vec.to;
    const x1 = toX(fx), y1 = toY(fy), x2 = toX(tx), y2 = toY(ty);
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const col = colorOf(vec.color);
    const dash = vec.dashed ? `stroke-dasharray="4,3"` : "";
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${r1(x2 - ux * 5)}" y2="${r1(y2 - uy * 5)}" stroke="${col}" stroke-width="2.1" stroke-linecap="round" ${dash} />`);
    parts.push(`<polygon points="${x2},${y2} ${r1(x2 - ux * 8.5 + nx * 3.4)},${r1(y2 - uy * 8.5 + ny * 3.4)} ${r1(x2 - ux * 8.5 - nx * 3.4)},${r1(y2 - uy * 8.5 - ny * 3.4)}" fill="${col}" />`);
    if (vec.label) {
      const mx = r1((x1 + x2) / 2 + nx * 11);
      const my = r1((y1 + y2) / 2 + ny * 11 + 3);
      parts.push(`<text x="${mx}" y="${my}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${col}" paint-order="stroke" stroke="#FFFFFF" stroke-width="3">${fmt(vec.label)}</text>`);
    }
  }

  for (const pt of spec.points ?? []) {
    const px = toX(pt.at[0]), py = toY(pt.at[1]);
    parts.push(`<circle cx="${px}" cy="${py}" r="2.7" fill="#0D9488" stroke="#FFFFFF" stroke-width="0.9" />`);
    parts.push(`<text x="${r1(px + 8)}" y="${r1(py - 6)}" font-size="9.5" font-weight="800" fill="#0D9488" paint-order="stroke" stroke="#FFFFFF" stroke-width="2.6">${vLbl(pt.label)}</text>`);
  }

  const rawSvgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" dir="ltr" viewBox="0 0 ${viewW} ${viewH}" preserveAspectRatio="xMidYMid meet" style="max-height:100%;direction:ltr" class="w-full h-auto select-none">${parts.join("")}</svg>`;

  return {
    figureId,
    familyId: "analytic_coordinate_family",
    branchId: "quad_parallelogram_diagonals",
    titleArabic: spec.title || "تمثيل المتجهات",
    notationLanguage,
    vertices: [{ id: "O", label: "O", position: { x: 0, y: 0 } }],
    segments: [],
    angles: [],
    rawSvgMarkup,
  };
}
