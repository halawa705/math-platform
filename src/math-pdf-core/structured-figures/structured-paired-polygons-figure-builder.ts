/**
 * @file structured-paired-polygons-figure-builder.ts
 * @description الباني الحتمي للمثلثات والمضلعات المتطابقة أو المتشابهة المرسومة جنباً إلى جنب (`paired_polygons`):
 * يغطي حالات التطابق في 2ع (علامات الأضلاع المتساوية والزوايا المتناظرة) والتشابه في 3ع.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 235 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { PairedPolygonsFigureSpec } from "./structured-extended-geometry-spec-types";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_STRUCTURED_PAIRED_POLYGONS_FIGURE_BUILDER =
  "structured_paired_polygons_figure_builder" as const;

function buildPolygonCoords(
  shape: "triangle" | "quadrilateral",
  subtype: PairedPolygonsFigureSpec["quadSubtype"],
  rightAtIdx: number,
  xOffset: number,
  scale: number
): Array<{ x: number; y: number }> {
  if (shape === "triangle") {
    const basePts =
      rightAtIdx >= 0
        ? [
            { x: 0, y: 3.3 },
            { x: 0, y: 0 },
            { x: 4.4, y: 0 },
          ]
        : [
            { x: 1.5, y: 3.6 },
            { x: 0, y: 0 },
            { x: 4.4, y: 0 },
          ];
    return basePts.map((p) => ({
      x: Number((xOffset + p.x * scale).toFixed(3)),
      y: Number((p.y * scale).toFixed(3)),
    }));
  }

  let quadPts = [
    { x: 0.7, y: 3.2 },
    { x: 4.1, y: 3.2 },
    { x: 4.9, y: 0 },
    { x: 0, y: 0 },
  ];
  if (subtype === "rectangle" || subtype === "square") {
    const w = subtype === "square" ? 3.2 : 4.4;
    quadPts = [{ x: 0, y: 3.2 }, { x: w, y: 3.2 }, { x: w, y: 0 }, { x: 0, y: 0 }];
  } else if (subtype === "parallelogram") {
    quadPts = [{ x: 1.1, y: 3.0 }, { x: 4.7, y: 3.0 }, { x: 3.6, y: 0 }, { x: 0, y: 0 }];
  } else if (subtype === "rhombus") {
    quadPts = [{ x: 1.4, y: 2.8 }, { x: 4.2, y: 2.8 }, { x: 2.8, y: 0 }, { x: 0, y: 0 }];
  }
  return quadPts.map((p) => ({
    x: Number((xOffset + p.x * scale).toFixed(3)),
    y: Number((p.y * scale).toFixed(3)),
  }));
}

export function buildStructuredPairedPolygonsIR(
  spec: PairedPolygonsFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const isQuad = spec.shape === "quadrilateral" || (spec.leftVertices?.length ?? 0) === 4;
  const shape: "triangle" | "quadrilateral" = isQuad ? "quadrilateral" : "triangle";
  const leftVerts = spec.leftVertices && spec.leftVertices.length >= 3
    ? spec.leftVertices
    : isQuad ? ["A", "B", "C", "D"] : ["A", "B", "C"];
  const rightVerts = spec.rightVertices && spec.rightVertices.length >= 3
    ? spec.rightVertices
    : isQuad ? ["E", "F", "G", "H"] : ["D", "E", "F"];

  const isCongruent = spec.mode === "congruent";
  const scale = isCongruent ? 1 : (spec.scaleRatio && spec.scaleRatio > 0 ? Math.max(0.45, Math.min(1.35, spec.scaleRatio)) : 0.76);

  const rightAtLeftIdx = spec.rightAtLeft ? leftVerts.indexOf(spec.rightAtLeft) : -1;
  const rightAtRightIdx = spec.rightAtRight ? rightVerts.indexOf(spec.rightAtRight) : rightAtLeftIdx;
  const leftCoords = buildPolygonCoords(shape, spec.quadSubtype, rightAtLeftIdx, 0, 1);
  const rightCoords = buildPolygonCoords(shape, spec.quadSubtype, rightAtRightIdx, 6.6, scale);

  const leftIds = leftVerts.map((v) => `L_${v}`);
  const rightIds = rightVerts.map((v) => `R_${v}`);
  const vertices: CanonicalVertexNode[] = [
    ...leftVerts.map((v, i) => ({ id: leftIds[i], label: v, position: leftCoords[i % leftCoords.length] })),
    ...rightVerts.map((v, i) => ({ id: rightIds[i], label: v, position: rightCoords[i % rightCoords.length] })),
  ];

  const tickMap = new Map<string, 1 | 2 | 3>();
  (spec.matchingSideTicks ?? []).forEach(([e1, e2], idx) => {
    const t = (Math.min(3, idx + 1) as 1 | 2 | 3);
    tickMap.set(e1.toUpperCase(), t);
    tickMap.set(e2.toUpperCase(), t);
  });

  const arcMap = new Map<string, 1 | 2>();
  (spec.matchingAngleArcs ?? []).forEach(([v1, v2], idx) => {
    const a = (Math.min(2, idx + 1) as 1 | 2);
    arcMap.set(v1.toUpperCase(), a);
    arcMap.set(v2.toUpperCase(), a);
  });

  const segments: CanonicalSegmentNode[] = [];
  const pushEdges = (
    verts: readonly string[],
    ids: readonly string[],
    prefix: "L" | "R",
    sideMap?: Readonly<Record<string, string | number>>
  ) => {
    for (let i = 0; i < verts.length; i++) {
      const u = verts[i];
      const v = verts[(i + 1) % verts.length];
      const uid = ids[i];
      const vid = ids[(i + 1) % ids.length];
      const rawLen = sideMap?.[`${u}${v}`] ?? sideMap?.[`${v}${u}`];
      const tick = tickMap.get(`${u}${v}`.toUpperCase()) ?? tickMap.get(`${v}${u}`.toUpperCase());
      segments.push({
        id: `${figureId}_seg_${prefix}_${u}${v}`,
        fromVertexId: uid,
        toVertexId: vid,
        tickMarks: tick,
        lengthLabel: rawLen !== undefined ? parseEdgeLengthLabel(rawLen) : undefined,
      });
    }
  };
  pushEdges(leftVerts, leftIds, "L", spec.leftSides);
  pushEdges(rightVerts, rightIds, "R", spec.rightSides);

  const angles: CanonicalAngleNode[] = [];
  const pushAngles = (
    verts: readonly string[],
    ids: readonly string[],
    prefix: "L" | "R",
    angMap?: Readonly<Record<string, string | number>>,
    rightVert?: string
  ) => {
    for (let i = 0; i < verts.length; i++) {
      const curr = verts[i];
      const currId = ids[i];
      const prevId = ids[(i - 1 + ids.length) % ids.length];
      const nextId = ids[(i + 1) % ids.length];
      const rawVal = angMap?.[curr];
      const isRight = rightVert === curr || String(rawVal ?? "").replace(/[°\s]/g, "") === "90";
      const arcCount = arcMap.get(curr.toUpperCase());
      if (isRight || rawVal !== undefined || arcCount) {
        const lbl = rawVal !== undefined ? String(rawVal).trim() : undefined;
        angles.push({
          id: `${figureId}_ang_${prefix}_${curr}`,
          vertexId: currId,
          arm1VertexId: prevId,
          arm2VertexId: nextId,
          isRightAngle: isRight,
          degrees: isRight ? 90 : undefined,
          degreesLabel: isRight ? undefined : lbl,
          arcCount,
          labelKind: lbl && (lbl.includes("؟") || lbl.includes("?")) ? "unknown" : "given",
        });
      }
    }
  };
  pushAngles(leftVerts, leftIds, "L", spec.leftAngles, spec.rightAtLeft);
  pushAngles(rightVerts, rightIds, "R", spec.rightAngles, spec.rightAtRight);

  return {
    figureId,
    familyId: isQuad ? "quadrilateral_family" : "triangle_family",
    branchId: isQuad ? "quad_rectangle_square_rhombus" : "triangle_base_general",
    titleArabic: spec.title || (isCongruent ? "شكلان متطابقان" : "شكلان متشابهان"),
    notationLanguage,
    vertices,
    segments,
    angles,
    polygons: [leftIds, rightIds],
  };
}
