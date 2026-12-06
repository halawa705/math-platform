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
import { stripMathDelimitersForCoordParsing } from "./coordinate-quadrant-and-projection-leak-guard";

export const MODULE_ID_COORDINATE_PLANE_DISTANCE_AND_PROJECTION_BUILDER =
  "coordinate_plane_distance_and_projection_builder" as const;

export function resolveAnalyticGridRange(pts: readonly { x: number; y: number }[], forceFourQuad = false) {
  const isFirst = !forceFourQuad && pts.every((p) => p.x >= 0 && p.y >= 0);
  const minX = isFirst ? 0 : Math.floor(Math.min(-3, ...pts.map((p) => p.x)) - 1.5);
  const maxX = Math.ceil(Math.max(4, ...pts.map((p) => p.x)) + 1.5);
  const minY = isFirst ? 0 : Math.floor(Math.min(-3, ...pts.map((p) => p.y)) - 1.5);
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
  pts: readonly ParsedCoordinatePoint[],
  cleanDesc: string,
  notation: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const p1 = pts[0];
  const p2 = pts[1];
  const unknownSym = notation === "arabic" ? "؟" : "?";
  const hasSeparateSecondPair =
    pts.length >= 4 &&
    /بين\s*(?:ال)?نقطتين[\s\S]*?بين\s*(?:ال)?نقطتين/i.test(cleanDesc);

  if (hasSeparateSecondPair) {
    const used = pts.slice(0, 4);
    const range = resolveAnalyticGridRange(used, used.some((p) => p.x < 0 || p.y < 0));
    const verts: CanonicalVertexNode[] = used.map((pt, idx) => ({
      id: `${figureId}_dp_${idx}`,
      label: formatAnalyticPtLabel(pt, notation, String.fromCharCode(65 + idx)),
      position: { x: pt.x, y: pt.y },
    }));
    return {
      figureId,
      familyId: "analytic_coordinate_family",
      branchId: "triangle_base_general",
      titleArabic: "البعد بين نقطتين في المستوى الإحداثي",
      notationLanguage: notation,
      coordinateGrid: { enabled: true, ...range, showGridLines: true, showAxesArrows: true, showTickNumbers: true },
      vertices: verts,
      segments: [
        { id: `${figureId}_dist_1`, fromVertexId: verts[0].id, toVertexId: verts[1].id, lengthLabel: { value: unknownSym, labelKind: "unknown" } },
        { id: `${figureId}_dist_2`, fromVertexId: verts[2].id, toVertexId: verts[3].id, lengthLabel: { value: unknownSym, labelKind: "unknown" } },
      ],
      angles: [],
    };
  }

  const range = resolveAnalyticGridRange([p1, p2], p1.x < 0 || p1.y < 0 || p2.x < 0 || p2.y < 0);
  const v1: CanonicalVertexNode = { id: `${figureId}_d1`, label: formatAnalyticPtLabel(p1, notation, "A"), position: { x: p1.x, y: p1.y } };
  const v2: CanonicalVertexNode = { id: `${figureId}_d2`, label: formatAnalyticPtLabel(p2, notation, "B"), position: { x: p2.x, y: p2.y } };
  const vertices: CanonicalVertexNode[] = [v1, v2];
  const segments: CanonicalSegmentNode[] = [
    { id: `${figureId}_dist_seg`, fromVertexId: v1.id, toVertexId: v2.id, lengthLabel: { value: unknownSym, labelKind: "unknown" } },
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
  notation: MathNotationLanguage,
  isWorkedExample = false
): CanonicalGeometryFigureIR | undefined {
  const cleanDesc = stripMathDelimitersForCoordParsing(desc);
  const hasExplicitX = /محور\s*(?:السينات|x|س|التماس|الأفقي)|المسقط\s*السيني/i.test(cleanDesc);
  const hasExplicitY = /محور\s*(?:الصادات|y|ص|الرأسي)|المسقط\s*الصادي/i.test(cleanDesc);
  const onBoth = /المحورين|كلا\s*المحورين/i.test(cleanDesc) || (hasExplicitX && hasExplicitY);
  const onX = onBoth || hasExplicitX || !hasExplicitY;
  const onY = onBoth || hasExplicitY;

  const isSegmentProj =
    /(?:قطعة|القطعة|طول\s*مسقط|\b[A-Z]{2}\b)/i.test(cleanDesc) &&
    !/كل\s*(?:نقطة|من\s*النقط|من\s*النقاط)/i.test(cleanDesc);

  const asksProjectionCoords =
    /(?:طرفي\s*مسقط|إحداثي(?:ي|ا)?\s*(?:طرفي\s*)?مسقط|أوجد\s*مسقط\s*القطعة)/i.test(cleanDesc) &&
    !/طول\s*مسقط/i.test(cleanDesc);

  const p1 = pts[0];
  const p2 = pts[1];

  // منع تسريب إحداثيات المسقط على المحور في أسئلة الطالب عند طلب طرفي المسقط أو إحداثياته
  if (!isWorkedExample && (!isSegmentProj || !p2)) return undefined;
  if (!isWorkedExample && asksProjectionCoords && p2) {
    const range = resolveAnalyticGridRange([p1, p2], true);
    const v1: CanonicalVertexNode = { id: `${figureId}_v1`, label: formatAnalyticPtLabel(p1, notation, "A"), position: { x: p1.x, y: p1.y } };
    const v2: CanonicalVertexNode = { id: `${figureId}_v2`, label: formatAnalyticPtLabel(p2, notation, "B"), position: { x: p2.x, y: p2.y } };
    return {
      figureId,
      familyId: "analytic_coordinate_family",
      branchId: "triangle_base_general",
      titleArabic: `القطعة ${p1.name || "A"}${p2.name || "B"} في المستوى الإحداثي`,
      notationLanguage: notation,
      coordinateGrid: { enabled: true, ...range, showGridLines: true, showAxesArrows: true, showTickNumbers: true },
      vertices: [v1, v2],
      segments: [{ id: `${figureId}_sMain`, fromVertexId: v1.id, toVertexId: v2.id }],
      angles: [],
    };
  }

  const asksToFindProjection =
    /(?:أوجد|احسب|ما\s*هو)[^.\n؛;]{0,35}?(?:إحداثي(?:ي|ا)?\s*مسقط|طرفي\s*مسقط|مسقط\s*(?:كل\s*)?(?:نقطة|النقط))/i.test(cleanDesc) &&
    !/طول\s*مسقط/i.test(cleanDesc);

  const usedPts = isSegmentProj && p2 ? [p1, p2] : pts.slice(0, 4);
  const range = resolveAnalyticGridRange(usedPts, true);
  const vertices: CanonicalVertexNode[] = [];
  const segments: CanonicalSegmentNode[] = [];

  if (isSegmentProj && p2) {
    const v1: CanonicalVertexNode = { id: `${figureId}_v1`, label: formatAnalyticPtLabel(p1, notation, "A"), position: { x: p1.x, y: p1.y } };
    const v2: CanonicalVertexNode = { id: `${figureId}_v2`, label: formatAnalyticPtLabel(p2, notation, "B"), position: { x: p2.x, y: p2.y } };
    vertices.push(v1, v2);
    segments.push({ id: `${figureId}_sMain`, fromVertexId: v1.id, toVertexId: v2.id });
    const n1 = p1.name || "A";
    const n2 = p2.name || "B";
    const dx = Math.abs(p2.x - p1.x);
    const dy = Math.abs(p2.y - p1.y);
    const hasExplicitProjLen = (val: number) =>
      new RegExp(`(?:طول(?:ه|ها)?|المسقط[^\\d]{0,16})\\s*=?\\s*${val}(?:\\s*وحد(?:ة|ات))?`, "i").test(givensPart);

    if (onX) {
      const x1p: CanonicalVertexNode = { id: `${figureId}_vx1`, label: asksToFindProjection ? `${n1}'` : `${n1}'(${p1.x}, 0)`, position: { x: p1.x, y: 0 }, hideVertexDot: p1.y === 0 };
      const x2p: CanonicalVertexNode = { id: `${figureId}_vx2`, label: asksToFindProjection ? `${n2}'` : `${n2}'(${p2.x}, 0)`, position: { x: p2.x, y: 0 }, hideVertexDot: p2.y === 0 || p1.x === p2.x };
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
      const y1p: CanonicalVertexNode = { id: `${figureId}_vy1`, label: asksToFindProjection ? `${n1}${suf}` : `${n1}${suf}(0, ${p1.y})`, position: { x: 0, y: p1.y }, hideVertexDot: p1.x === 0 };
      const y2p: CanonicalVertexNode = { id: `${figureId}_vy2`, label: asksToFindProjection ? `${n2}${suf}` : `${n2}${suf}(0, ${p2.y})`, position: { x: 0, y: p2.y }, hideVertexDot: p2.x === 0 || p1.y === p2.y };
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
    usedPts.forEach((pt, idx) => {
      const n = pt.name || String.fromCharCode(65 + idx);
      const vp: CanonicalVertexNode = { id: `${figureId}_pt_${idx}`, label: formatAnalyticPtLabel(pt, notation, n), position: { x: pt.x, y: pt.y } };
      vertices.push(vp);
      if (onX && Math.abs(pt.y) > 1e-6) {
        const xp: CanonicalVertexNode = { id: `${figureId}_vx_${idx}`, label: `${n}'(${pt.x}, 0)`, position: { x: pt.x, y: 0 } };
        vertices.push(xp);
        segments.push({ id: `${figureId}_sdx_${idx}`, fromVertexId: vp.id, toVertexId: xp.id, strokeStyle: "dashed" });
      }
      if (onY && Math.abs(pt.x) > 1e-6) {
        const yp: CanonicalVertexNode = { id: `${figureId}_vy_${idx}`, label: `${n}${onX ? "''" : "'"}(0, ${pt.y})`, position: { x: 0, y: pt.y } };
        vertices.push(yp);
        segments.push({ id: `${figureId}_sdy_${idx}`, fromVertexId: vp.id, toVertexId: yp.id, strokeStyle: "dashed" });
      }
    });
  }

  return {
    figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic: `مسقط ${isSegmentProj && p2 ? `القطعة ${p1.name || "A"}${p2.name || "B"}` : `النقطة ${p1.name || "A"}`} في المستوى الإحداثي`,
    notationLanguage: notation,
    coordinateGrid: { enabled: true, ...range, showGridLines: true, showAxesArrows: true, showTickNumbers: true },
    vertices,
    segments,
    angles: [],
  };
}
