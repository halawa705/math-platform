/**
 * @file coordinate-plane-distance-and-projection-builder.ts
 * @description راسم البعد بين نقطتين (أفقياً ورأسياً ومائلاً بمثلث قائم منقّط) ومسقط نقطة أو قطعة مستقيمة
 * على محوري الإحداثيات في المستوى الديكارتي دون تسريب الإجابة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 200 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../../ssot/geometry-archetype-ssot";
import {
  localizeGeometricVertexLabelSSOT,
  type MathNotationLanguage,
} from "../../ssot/numeral-and-unit-ssot";
import type { ParsedCoordinatePoint } from "./coordinate-plane-polygon-plotter";

export const MODULE_ID_COORDINATE_PLANE_DISTANCE_AND_PROJECTION_BUILDER =
  "coordinate_plane_distance_and_projection_builder" as const;

export function resolveAnalyticGridRange(pts: readonly { x: number; y: number }[], forceFourQuad = false) {
  const isFirst = !forceFourQuad && pts.every((p) => p.x >= 0 && p.y >= 0);
  const minX = isFirst ? 0 : Math.floor(Math.min(-3, ...pts.map((p) => p.x)) - 1);
  const maxX = Math.ceil(Math.max(4, ...pts.map((p) => p.x)) + 1.5);
  const minY = isFirst ? 0 : Math.floor(Math.min(-3, ...pts.map((p) => p.y)) - 1);
  const maxY = Math.ceil(Math.max(4, ...pts.map((p) => p.y)) + 1.5);
  return {
    quadrantMode: (isFirst ? "first_quadrant" : "four_quadrant") as "first_quadrant" | "four_quadrant",
    xRange: [minX, maxX] as readonly [number, number],
    yRange: [minY, maxY] as readonly [number, number],
  };
}

export function formatAnalyticPtLabel(
  pt: ParsedCoordinatePoint,
  notation: MathNotationLanguage,
  fallback = ""
): string {
  const raw = pt.name || fallback;
  if (!raw) return `(${pt.x}, ${pt.y})`;
  const usesArabic = /^[\u0621-\u064A]/.test(raw);
  const name = usesArabic ? localizeGeometricVertexLabelSSOT(raw, notation) : raw;
  return `${name}(${pt.x}, ${pt.y})`;
}

export function buildDistanceBetweenPointsFigure(
  figureId: string,
  p1: ParsedCoordinatePoint,
  p2: ParsedCoordinatePoint,
  notation: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const range = resolveAnalyticGridRange([p1, p2], p1.x < 0 || p1.y < 0 || p2.x < 0 || p2.y < 0);
  const v1: CanonicalVertexNode = { id: `${figureId}_d1`, label: formatAnalyticPtLabel(p1, notation, "A"), position: { x: p1.x, y: p1.y } };
  const v2: CanonicalVertexNode = { id: `${figureId}_d2`, label: formatAnalyticPtLabel(p2, notation, "B"), position: { x: p2.x, y: p2.y } };
  const vertices: CanonicalVertexNode[] = [v1, v2];
  const segments: CanonicalSegmentNode[] = [
    { id: `${figureId}_dist_seg`, fromVertexId: v1.id, toVertexId: v2.id, lengthLabel: { value: "؟", labelKind: "unknown" } },
  ];
  const angles: CanonicalAngleNode[] = [];

  if (Math.abs(p1.x - p2.x) > 1e-6 && Math.abs(p1.y - p2.y) > 1e-6) {
    const corner: CanonicalVertexNode = { id: `${figureId}_rc`, label: "", hideVertexDot: true, position: { x: p2.x, y: p1.y } };
    vertices.push(corner);
    segments.push(
      { id: `${figureId}_dx`, fromVertexId: v1.id, toVertexId: corner.id, strokeStyle: "dashed" },
      { id: `${figureId}_dy`, fromVertexId: corner.id, toVertexId: v2.id, strokeStyle: "dashed" }
    );
    angles.push({ id: `${figureId}_ra`, vertexId: corner.id, arm1VertexId: v1.id, arm2VertexId: v2.id, isRightAngle: true, degrees: 90 });
  }

  return {
    figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic: "البعد بين نقطتين في المستوى الإحداثي",
    notationLanguage: notation,
    coordinateGrid: { enabled: true, ...range, showGridLines: true, showAxesArrows: true, showTickNumbers: true },
    vertices,
    segments,
    angles,
  };
}

export function buildNumericProjectionFigure(
  figureId: string,
  pts: readonly ParsedCoordinatePoint[],
  desc: string,
  givensPart: string,
  notation: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const p1 = pts[0];
  const p2 = pts[1];
  const onBoth = /المحورين/i.test(desc) || (/محور\s*(?:السينات|x|س)/i.test(desc) && /محور\s*(?:الصادات|y|ص)/i.test(desc));
  const onX = onBoth || /محور\s*(?:السينات|x|س)|المسقط\s*السيني/i.test(desc) || !/محور\s*(?:الصادات|y|ص)|المسقط\s*الصادي/i.test(desc);
  const onY = onBoth || /محور\s*(?:الصادات|y|ص)|المسقط\s*الصادي/i.test(desc);
  const asksToFindProjection =
    /(?:أوجد|احسب|ما\s*هو)[^.\n؛;]{0,35}?(?:إحداثي(?:ي|ا)?\s*مسقط|مسقط\s*(?:كل\s*)?(?:نقطة|النقط))/i.test(desc) &&
    !/طول\s*مسقط/i.test(desc);

  const usedPts = p2 ? [p1, p2] : [p1];
  const range = resolveAnalyticGridRange(usedPts, true);
  const v1: CanonicalVertexNode = { id: `${figureId}_v1`, label: formatAnalyticPtLabel(p1, notation, "A"), position: { x: p1.x, y: p1.y } };
  const vertices: CanonicalVertexNode[] = [v1];
  const segments: CanonicalSegmentNode[] = [];
  const n1 = p1.name || "A";

  if (p2) {
    const v2: CanonicalVertexNode = { id: `${figureId}_v2`, label: formatAnalyticPtLabel(p2, notation, "B"), position: { x: p2.x, y: p2.y } };
    vertices.push(v2);
    segments.push({ id: `${figureId}_sMain`, fromVertexId: v1.id, toVertexId: v2.id });
    const n2 = p2.name || "B";
    const dx = Math.abs(p2.x - p1.x);
    const dy = Math.abs(p2.y - p1.y);
    const hasExplicitProjLen = (val: number) =>
      new RegExp(`(?:طول(?:ه|ها)?|المسقط[^\\d]{0,16})\\s*=?\\s*${val}(?:\\s*وحد(?:ة|ات))?`, "i").test(givensPart);

    if (onX) {
      const x1p: CanonicalVertexNode = {
        id: `${figureId}_vx1`,
        label: asksToFindProjection ? `${n1}'` : `${n1}'(${p1.x}, 0)`,
        position: { x: p1.x, y: 0 },
        hideVertexDot: p1.y === 0,
      };
      const x2p: CanonicalVertexNode = {
        id: `${figureId}_vx2`,
        label: asksToFindProjection ? `${n2}'` : `${n2}'(${p2.x}, 0)`,
        position: { x: p2.x, y: 0 },
        hideVertexDot: p2.y === 0 || p1.x === p2.x,
      };
      vertices.push(x1p, x2p);
      if (p1.y !== 0) segments.push({ id: `${figureId}_sDx1`, fromVertexId: v1.id, toVertexId: x1p.id, strokeStyle: "dashed" });
      if (p2.y !== 0) segments.push({ id: `${figureId}_sDx2`, fromVertexId: v2.id, toVertexId: x2p.id, strokeStyle: "dashed" });
      if (dx > 0) {
        segments.push({
          id: `${figureId}_sProjX`,
          fromVertexId: x1p.id,
          toVertexId: x2p.id,
          ...(hasExplicitProjLen(dx) ? { lengthLabel: { value: `${dx} وحدات` } } : {}),
        });
      }
    }
    if (onY) {
      const suf = onX ? "''" : "'";
      const y1p: CanonicalVertexNode = {
        id: `${figureId}_vy1`,
        label: asksToFindProjection ? `${n1}${suf}` : `${n1}${suf}(0, ${p1.y})`,
        position: { x: 0, y: p1.y },
        hideVertexDot: p1.x === 0,
      };
      const y2p: CanonicalVertexNode = {
        id: `${figureId}_vy2`,
        label: asksToFindProjection ? `${n2}${suf}` : `${n2}${suf}(0, ${p2.y})`,
        position: { x: 0, y: p2.y },
        hideVertexDot: p2.x === 0 || p1.y === p2.y,
      };
      vertices.push(y1p, y2p);
      if (p1.x !== 0) segments.push({ id: `${figureId}_sDy1`, fromVertexId: v1.id, toVertexId: y1p.id, strokeStyle: "dashed" });
      if (p2.x !== 0) segments.push({ id: `${figureId}_sDy2`, fromVertexId: v2.id, toVertexId: y2p.id, strokeStyle: "dashed" });
      if (dy > 0) {
        segments.push({
          id: `${figureId}_sProjY`,
          fromVertexId: y1p.id,
          toVertexId: y2p.id,
          ...(hasExplicitProjLen(dy) ? { lengthLabel: { value: `${dy} وحدات` } } : {}),
        });
      }
    }
  } else {
    if (onX && Math.abs(p1.y) > 1e-6) {
      const x1p: CanonicalVertexNode = { id: `${figureId}_vx1`, label: `${n1}'`, position: { x: p1.x, y: 0 } };
      vertices.push(x1p);
      segments.push({ id: `${figureId}_sDx1`, fromVertexId: v1.id, toVertexId: x1p.id, strokeStyle: "dashed" });
    }
    if (onY && Math.abs(p1.x) > 1e-6) {
      const y1p: CanonicalVertexNode = { id: `${figureId}_vy1`, label: `${n1}${onX ? "''" : "'"}`, position: { x: 0, y: p1.y } };
      vertices.push(y1p);
      segments.push({ id: `${figureId}_sDy1`, fromVertexId: v1.id, toVertexId: y1p.id, strokeStyle: "dashed" });
    }
  }

  return {
    figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic: `مسقط ${p2 ? `القطعة ${n1}${p2.name || "B"}` : `النقطة ${n1}`} في المستوى الإحداثي`,
    notationLanguage: notation,
    coordinateGrid: { enabled: true, ...range, showGridLines: true, showAxesArrows: true, showTickNumbers: true },
    vertices,
    segments,
    angles: [],
  };
}
