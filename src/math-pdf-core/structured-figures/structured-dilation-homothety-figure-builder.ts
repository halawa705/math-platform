/**
 * @file structured-dilation-homothety-figure-builder.ts
 * @description الباني الحتمي لقالب التمدد الهندسي (`dilation_figure`) المقرر في الصف الثالث الإعدادي:
 * يدعم التكبير (k > 1) والتصغير (0 < k < 1) بمركز خارجي أو رأس مشترك أو مركز داخلي بأشعة متقطعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import type {
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { DilationFigureSpec } from "./structured-extended-geometry-spec-types";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_STRUCTURED_DILATION_HOMOTHETY_FIGURE_BUILDER =
  "structured_dilation_homothety_figure_builder" as const;

export function buildStructuredDilationIR(
  spec: DilationFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const kRaw = spec.scaleFactor && spec.scaleFactor > 0 ? spec.scaleFactor : 2;
  const k = Math.max(0.35, Math.min(2.6, kRaw));
  const centerMode = spec.centerMode ?? "external";
  const centerId = (spec.center ?? (centerMode === "shared_vertex" ? "A" : "C")).trim() || "C";

  const origVerts = spec.originalVertices && spec.originalVertices.length >= 2
    ? spec.originalVertices
    : ["A", "B", "D"];
  const imgVerts = spec.imageVertices && spec.imageVertices.length === origVerts.length
    ? spec.imageVertices
    : origVerts.map((v) => (v.includes("'") ? v : `${v}'`));

  const baseShapeCoords = (n: number): Array<{ x: number; y: number }> => {
    if (n === 2) return [{ x: 2.2, y: 2.4 }, { x: 2.2, y: 0.4 }];
    if (n === 3) {
      return centerMode === "interior"
        ? [{ x: 0, y: 2.5 }, { x: -2.2, y: -1.4 }, { x: 2.3, y: -1.4 }]
        : centerMode === "shared_vertex"
          ? [{ x: 0, y: 3.6 }, { x: -2.0, y: 0 }, { x: 2.4, y: 0 }]
          : [{ x: 2.2, y: 2.5 }, { x: 1.5, y: 0.3 }, { x: 3.6, y: 0.9 }];
    }
    return centerMode === "interior"
      ? [{ x: -1.6, y: 1.6 }, { x: 1.8, y: 1.5 }, { x: 2.1, y: -1.5 }, { x: -1.8, y: -1.6 }]
      : [{ x: 1.8, y: 2.4 }, { x: 3.6, y: 2.4 }, { x: 3.8, y: 0.6 }, { x: 1.9, y: 0.6 }];
  };

  const rawPts = baseShapeCoords(origVerts.length);
  const centerPos = centerMode === "shared_vertex" ? rawPts[0] : { x: 0, y: 0 };

  const vertices: CanonicalVertexNode[] = [];
  if (centerMode !== "shared_vertex") {
    vertices.push({ id: centerId, label: centerId, position: centerPos });
  }
  origVerts.forEach((v, idx) => {
    const p = rawPts[idx % rawPts.length];
    vertices.push({ id: v, label: v, position: { x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)) } });
  });
  imgVerts.forEach((iv, idx) => {
    if (centerMode === "shared_vertex" && idx === 0 && iv === origVerts[0]) return;
    const p = rawPts[idx % rawPts.length];
    const ip = {
      x: Number((centerPos.x + k * (p.x - centerPos.x)).toFixed(3)),
      y: Number((centerPos.y + k * (p.y - centerPos.y)).toFixed(3)),
    };
    vertices.push({ id: iv, label: iv, position: ip });
  });

  const segments: CanonicalSegmentNode[] = [];
  for (let i = 0; i < origVerts.length; i++) {
    const nxt = (i + 1) % origVerts.length;
    if (origVerts.length === 2 && i > 0) break;
    const u1 = origVerts[i];
    const v1 = origVerts[nxt];
    const s1 = spec.originalSides?.[`${u1}${v1}`] ?? spec.originalSides?.[`${v1}${u1}`];
    segments.push({
      id: `${figureId}_o_${u1}${v1}`,
      fromVertexId: u1,
      toVertexId: v1,
      lengthLabel: s1 !== undefined ? parseEdgeLengthLabel(s1) : undefined,
    });
    const u2 = imgVerts[i];
    const v2 = imgVerts[nxt];
    const s2 = spec.imageSides?.[`${u2}${v2}`] ?? spec.imageSides?.[`${v2}${u2}`];
    segments.push({
      id: `${figureId}_i_${u2}${v2}`,
      fromVertexId: u2,
      toVertexId: v2,
      lengthLabel: s2 !== undefined ? parseEdgeLengthLabel(s2) : undefined,
    });
  }

  for (let i = 0; i < origVerts.length; i++) {
    const targetVert = k >= 1 ? imgVerts[i] : origVerts[i];
    if (targetVert === centerId) continue;
    const rLbl = spec.rayLabels?.[`${centerId}${origVerts[i]}`] ?? spec.rayLabels?.[`${centerId}${imgVerts[i]}`];
    segments.push({
      id: `${figureId}_ray_${i}`,
      fromVertexId: centerId,
      toVertexId: targetVert,
      strokeStyle: "dashed",
      lengthLabel: rLbl !== undefined ? parseEdgeLengthLabel(rLbl) : undefined,
    });
  }

  return {
    figureId,
    familyId: "triangle_family",
    branchId: "triangle_thales_parallel_line",
    titleArabic: spec.title || `التمدد من المركز ${centerId}`,
    notationLanguage,
    vertices,
    segments,
    angles: [],
    ...(origVerts.length >= 3 ? { polygons: [origVerts, imgVerts] } : {}),
  };
}
