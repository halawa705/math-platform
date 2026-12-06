/**
 * @file structured-pythagoras-squares-figure-builder.ts
 * @description الباني الحتمي لشكل المربعات الثلاثة المنشأة على أضلاع المثلث القائم (`pythagoras_squares` — 2ع).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 150 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT, type MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { PythagorasSquaresFigureSpec } from "./structured-extended-geometry-spec-types";

export const MODULE_ID_STRUCTURED_PYTHAGORAS_SQUARES_FIGURE_BUILDER =
  "structured_pythagoras_squares_figure_builder" as const;

export function buildStructuredPythagorasSquaresIR(
  spec: PythagorasSquaresFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const [vTop, vRight, vBot] = spec.vertices ?? ["A", "B", "C"];
  const legY = spec.leg1 && spec.leg1 > 0 ? Math.max(2, Math.min(6, spec.leg1)) : 3;
  const legX = spec.leg2 && spec.leg2 > 0 ? Math.max(2.5, Math.min(8, spec.leg2)) : 4;

  // تحويل المثلث والمربعات الثلاثة إلى SVG متجهي حتمي مضبوط الحواف
  const B = { x: 0, y: 0 };
  const A = { x: 0, y: -legY };
  const C = { x: legX, y: 0 };

  const sqLeft = [{ x: 0, y: 0 }, { x: -legY, y: 0 }, { x: -legY, y: -legY }, { x: 0, y: -legY }];
  const sqBot = [{ x: 0, y: 0 }, { x: legX, y: 0 }, { x: legX, y: legX }, { x: 0, y: legX }];
  const dx = C.x - A.x;
  const dy = C.y - A.y;
  // متجه عمودي للخارج على الوتر AC (فوق/يمين)
  const nx = dy;
  const ny = -dx;
  const sqHyp = [A, C, { x: C.x + nx, y: C.y + ny }, { x: A.x + nx, y: A.y + ny }];

  const allPts = [...sqLeft, ...sqBot, ...sqHyp];
  const minX = Math.min(...allPts.map((p) => p.x));
  const maxX = Math.max(...allPts.map((p) => p.x));
  const minY = Math.min(...allPts.map((p) => p.y));
  const maxY = Math.max(...allPts.map((p) => p.y));

  const scale = 200 / Math.max(maxX - minX, maxY - minY, 1);
  const pad = 28;
  const w = Math.ceil((maxX - minX) * scale + pad * 2);
  const h = Math.ceil((maxY - minY) * scale + pad * 2);
  const px = (p: { x: number; y: number }) => `${((p.x - minX) * scale + pad).toFixed(1)},${((p.y - minY) * scale + pad).toFixed(1)}`;
  const sx = (x: number) => (x - minX) * scale + pad;
  const sy = (y: number) => (y - minY) * scale + pad;

  const getAreaLbl = (u: string, v: string, fallback: string) => {
    const raw = spec.areaLabels?.[`${u}${v}`] ?? spec.areaLabels?.[`${v}${u}`];
    if (raw === undefined) return fallback;
    return toWesternNumeralsSSOT(String(raw)).trim();
  };
  const getSideLbl = (u: string, v: string) => {
    const raw = spec.sideLabels?.[`${u}${v}`] ?? spec.sideLabels?.[`${v}${u}`];
    return raw !== undefined ? toWesternNumeralsSSOT(String(raw)).trim() : "";
  };

  const centerOf = (pts: readonly { x: number; y: number }[]) => ({
    x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
    y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
  });

  const cL = centerOf(sqLeft);
  const cB = centerOf(sqBot);
  const cH = centerOf(sqHyp);

  const lLbl = getAreaLbl(vTop, vRight, getSideLbl(vTop, vRight));
  const bLbl = getAreaLbl(vRight, vBot, getSideLbl(vRight, vBot));
  const hLbl = getAreaLbl(vTop, vBot, getSideLbl(vTop, vBot) || "؟");

  const rtSz = Math.min(12, Math.min(legX, legY) * scale * 0.28);
  const bx = sx(B.x);
  const by = sy(B.y);

  const rawSvgMarkup =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" class="w-full h-auto select-none" style="background:#ffffff">` +
    `<polygon points="${sqLeft.map(px).join(" ")}" fill="#DBEAFE" fill-opacity="0.7" stroke="#1E40AF" stroke-width="1.4" />` +
    `<polygon points="${sqBot.map(px).join(" ")}" fill="#DCFCE7" fill-opacity="0.7" stroke="#166534" stroke-width="1.4" />` +
    `<polygon points="${sqHyp.map(px).join(" ")}" fill="#FEF3C7" fill-opacity="0.75" stroke="#B45309" stroke-width="1.5" />` +
    `<polygon points="${[A, B, C].map(px).join(" ")}" fill="#FFFFFF" stroke="#0F172A" stroke-width="2" />` +
    `<polyline points="${bx.toFixed(1)},${(by - rtSz).toFixed(1)} ${(bx + rtSz).toFixed(1)},${(by - rtSz).toFixed(1)} ${(bx + rtSz).toFixed(1)},${by.toFixed(1)}" fill="none" stroke="#0F172A" stroke-width="1.3" />` +
    `<text x="${(sx(A.x) - 8).toFixed(1)}" y="${(sy(A.y) - 6).toFixed(1)}" font-size="11" font-weight="900" fill="#0F172A">${vTop}</text>` +
    `<text x="${(bx - 11).toFixed(1)}" y="${(by + 12).toFixed(1)}" font-size="11" font-weight="900" fill="#0F172A">${vRight}</text>` +
    `<text x="${(sx(C.x) + 8).toFixed(1)}" y="${(sy(C.y) + 12).toFixed(1)}" font-size="11" font-weight="900" fill="#0F172A">${vBot}</text>` +
    (lLbl ? `<text x="${sx(cL.x).toFixed(1)}" y="${(sy(cL.y) + 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="#1E3A8A">${lLbl}</text>` : "") +
    (bLbl ? `<text x="${sx(cB.x).toFixed(1)}" y="${(sy(cB.y) + 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="#14532D">${bLbl}</text>` : "") +
    (hLbl ? `<text x="${sx(cH.x).toFixed(1)}" y="${(sy(cH.y) + 4).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#92400E">${hLbl}</text>` : "") +
    `</svg>`;

  return {
    figureId,
    familyId: "triangle_family",
    branchId: "triangle_right_pythagoras",
    titleArabic: spec.title || "مربعات فيثاغورس",
    notationLanguage,
    vertices: [
      { id: vTop, label: vTop, position: A },
      { id: vRight, label: vRight, position: B },
      { id: vBot, label: vBot, position: C },
    ],
    segments: [
      { id: `${figureId}_ab`, fromVertexId: vTop, toVertexId: vRight },
      { id: `${figureId}_bc`, fromVertexId: vRight, toVertexId: vBot },
      { id: `${figureId}_ac`, fromVertexId: vTop, toVertexId: vBot },
    ],
    angles: [{ id: `${figureId}_rt`, vertexId: vRight, arm1VertexId: vTop, arm2VertexId: vBot, degrees: 90, isRightAngle: true }],
    rawSvgMarkup,
  };
}
