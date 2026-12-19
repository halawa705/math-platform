/**
 * @file structured-pythagoras-squares-figure-builder.ts
 * @description الباني الحتمي لشكل المربعات الثلاثة المنشأة على أضلاع المثلث القائم (`pythagoras_squares` — 2ع):
 * يستنتج أطوال الساقين تلقائياً من المساحات أو الأضلاع المعطاة، ويحترم `rightAt` ونظام الأرقام العربية/الغربية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { PythagorasSquaresFigureSpec } from "./structured-extended-geometry-spec-types";

export const MODULE_ID_STRUCTURED_PYTHAGORAS_SQUARES_FIGURE_BUILDER =
  "structured_pythagoras_squares_figure_builder" as const;

function parsePurePositive(raw: string | number | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/(سم²|سم|م²|م|مم|كم|وحدة)/g, "").trim();
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export function buildStructuredPythagorasSquaresIR(
  spec: PythagorasSquaresFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  numeralMode: NumeralDisplayMode = "western"
): CanonicalGeometryFigureIR {
  const rawVerts = spec.vertices ?? ["A", "B", "C"];
  const rightV = spec.rightAt && rawVerts.includes(spec.rightAt) ? spec.rightAt : rawVerts[1];
  const others = rawVerts.filter((v) => v !== rightV);
  const vTop = others[0] ?? "A";
  const vRight = rightV;
  const vBot = others[1] ?? "C";

  const lookupMap = (map: Readonly<Record<string, string | number>> | undefined, u: string, v: string) =>
    map ? (map[`${u}${v}`] ?? map[`${v}${u}`]) : undefined;

  const side1 = parsePurePositive(lookupMap(spec.sideLabels, vTop, vRight));
  const side2 = parsePurePositive(lookupMap(spec.sideLabels, vRight, vBot));
  const area1 = parsePurePositive(lookupMap(spec.areaLabels, vTop, vRight));
  const area2 = parsePurePositive(lookupMap(spec.areaLabels, vRight, vBot));

  const rawLegY = spec.leg1 && spec.leg1 > 0 ? spec.leg1 : side1 ?? (area1 ? Math.sqrt(area1) : 3);
  const rawLegX = spec.leg2 && spec.leg2 > 0 ? spec.leg2 : side2 ?? (area2 ? Math.sqrt(area2) : 4);
  const legScale = 4.2 / Math.max(rawLegX, rawLegY, 1);
  const legY = Math.max(1.9, rawLegY * legScale);
  const legX = Math.max(1.9, rawLegX * legScale);

  const B = { x: 0, y: 0 };
  const A = { x: 0, y: -legY };
  const C = { x: legX, y: 0 };

  const sqLeft = [{ x: 0, y: 0 }, { x: -legY, y: 0 }, { x: -legY, y: -legY }, { x: 0, y: -legY }];
  const sqBot = [{ x: 0, y: 0 }, { x: legX, y: 0 }, { x: legX, y: legX }, { x: 0, y: legX }];
  const dx = C.x - A.x;
  const dy = C.y - A.y;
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

  const fmtLbl = (raw: string | number | undefined, fallback = ""): string => {
    const val = raw !== undefined ? String(raw).trim() : fallback;
    return val ? formatNumeralsByModeSSOT(val, numeralMode) : "";
  };

  const centerOf = (pts: readonly { x: number; y: number }[]) => ({
    x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
    y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
  });

  const cL = centerOf(sqLeft);
  const cB = centerOf(sqBot);
  const cH = centerOf(sqHyp);

  const lLbl = fmtLbl(lookupMap(spec.areaLabels, vTop, vRight) ?? lookupMap(spec.sideLabels, vTop, vRight));
  const bLbl = fmtLbl(lookupMap(spec.areaLabels, vRight, vBot) ?? lookupMap(spec.sideLabels, vRight, vBot));
  const hLbl = fmtLbl(lookupMap(spec.areaLabels, vTop, vBot) ?? lookupMap(spec.sideLabels, vTop, vBot), "؟");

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
