/**
 * @file structured-geometry-figure-builder.ts
 * @description المنسق والباني الحتمي لجميع قوالب الهندسة المستوية المهيكلة (`CanonicalGeometryFigureIR`).
 * يحول المواصفة المهيكلة إلى رسم متجهي خالٍ من الالتباس مع تشغيل بوابة التحقق الهندسي (`verifyGeometryFigure`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 225 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalCircleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";
import type {
  CircleFigureSpec,
  GeometryPointsFigureSpec,
  ParallelTransversalFigureSpec,
  PolygonRegularFigureSpec,
  StructuredFigureSpec,
} from "./structured-figure-spec-ssot";
import {
  buildStructuredQuadrilateralIR,
  buildStructuredTriangleIR,
} from "./structured-geometry-shapes-helper";

export const MODULE_ID_STRUCTURED_GEOMETRY_FIGURE_BUILDER =
  "structured_geometry_figure_builder" as const;

function buildStructuredCircleIR(
  spec: CircleFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const centerId = spec.center ?? "M";
  const r = 4;
  const vertices: CanonicalVertexNode[] = [{ id: centerId, label: centerId, position: { x: 0, y: 0 } }];
  const posMap = new Map<string, { x: number; y: number }>([[centerId, { x: 0, y: 0 }]]);

  for (const pt of spec.pointsOnCircle ?? []) {
    const rad = (pt.angleDeg * Math.PI) / 180;
    const pos = { x: Number((r * Math.cos(rad)).toFixed(3)), y: Number((r * Math.sin(rad)).toFixed(3)) };
    vertices.push({ id: pt.label, label: pt.label, position: pos });
    posMap.set(pt.label, pos);
  }

  const segments: CanonicalSegmentNode[] = [];
  if (spec.radiusLabel || spec.radius !== undefined) {
    const rimId = spec.pointsOnCircle?.[0]?.label ?? "A";
    if (!posMap.has(rimId)) {
      vertices.push({ id: rimId, label: rimId, position: { x: r, y: 0 } });
    }
    segments.push({
      id: `${figureId}_rad`,
      fromVertexId: centerId,
      toVertexId: rimId,
      lengthLabel: { value: spec.radiusLabel ?? String(spec.radius), unit: "سم", labelKind: "given" },
    });
  }

  for (const [a, b, lbl] of spec.chords ?? []) {
    if (posMap.has(a) && posMap.has(b)) {
      segments.push({
        id: `${figureId}_ch_${a}${b}`,
        fromVertexId: a,
        toVertexId: b,
        lengthLabel: lbl !== undefined ? { value: String(lbl), unit: "سم", labelKind: "given" } : undefined,
      });
    }
  }

  for (const tan of spec.tangents ?? []) {
    if (!posMap.has(tan.from)) {
      const toPt = posMap.get(tan.to) ?? { x: r, y: 0 };
      const radialLen = Math.hypot(toPt.x, toPt.y) || r;
      const tx = -toPt.y / radialLen;
      const ty = toPt.x / radialLen;
      const ext = { x: Number((toPt.x + tx * 4.2).toFixed(3)), y: Number((toPt.y + ty * 4.2).toFixed(3)) };
      vertices.push({ id: tan.from, label: tan.from, position: ext });
      posMap.set(tan.from, ext);
    }
    if (posMap.has(tan.from) && posMap.has(tan.to)) {
      segments.push({
        id: `${figureId}_tan_${tan.from}${tan.to}`,
        fromVertexId: tan.from,
        toVertexId: tan.to,
        lengthLabel: tan.length !== undefined ? { value: String(tan.length), unit: "سم", labelKind: "given" } : undefined,
      });
    }
  }

  const angles: CanonicalAngleNode[] = (spec.angles ?? [])
    .filter((a) => posMap.has(a.vertex) && posMap.has(a.arm1) && posMap.has(a.arm2))
    .map((a, idx) => ({
      id: `${figureId}_ang_${idx}`,
      vertexId: a.vertex,
      arm1VertexId: a.arm1,
      arm2VertexId: a.arm2,
      degreesLabel: a.label,
      isRightAngle: a.right,
      degrees: a.right ? 90 : undefined,
      labelKind: a.label === "؟" ? "unknown" : "given",
    }));

  const circles: CanonicalCircleNode[] = [{ id: `${figureId}_c0`, centerVertexId: centerId, radius: r }];
  return { figureId, familyId: "circle_family", branchId: "circle_base_radius_chord", titleArabic: spec.title || `الدائرة ${centerId}`, notationLanguage, vertices, segments, angles, circles };
}

function buildStructuredParallelTransversalIR(
  spec: ParallelTransversalFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const [l1a, l1b] = spec.line1Labels ?? ["A", "B"];
  const [l2a, l2b] = spec.line2Labels ?? ["C", "D"];
  const [t1, t2] = spec.transversalLabels ?? ["E", "F"];
  const [i1, i2] = spec.intersectionLabels ?? ["M", "N"];

  const rad = (spec.givenAngleDeg * Math.PI) / 180;
  const dy = 3.6;
  const dxShift = Math.abs(Math.cos(rad)) < 0.08 ? 0 : dy / Math.tan(rad);
  const halfShift = dxShift / 2;

  const vertices: CanonicalVertexNode[] = [
    { id: l1a, label: l1a, position: { x: -4.5, y: dy / 2 }, hideVertexDot: true },
    { id: l1b, label: l1b, position: { x: 4.5, y: dy / 2 }, hideVertexDot: true },
    { id: l2a, label: l2a, position: { x: -4.5, y: -dy / 2 }, hideVertexDot: true },
    { id: l2b, label: l2b, position: { x: 4.5, y: -dy / 2 }, hideVertexDot: true },
    { id: i1, label: i1, position: { x: Number(halfShift.toFixed(3)), y: dy / 2 } },
    { id: i2, label: i2, position: { x: Number((-halfShift).toFixed(3)), y: -dy / 2 } },
    { id: t1, label: t1, position: { x: Number((halfShift + dxShift * 0.45).toFixed(3)), y: dy * 0.95 }, hideVertexDot: true },
    { id: t2, label: t2, position: { x: Number((-halfShift - dxShift * 0.45).toFixed(3)), y: -dy * 0.95 }, hideVertexDot: true },
  ];

  const segments: CanonicalSegmentNode[] = [
    { id: `${figureId}_l1`, fromVertexId: l1a, toVertexId: l1b, isLine: true, arrowAtStart: true, arrowAtEnd: true, parallelArrows: 1 },
    { id: `${figureId}_l2`, fromVertexId: l2a, toVertexId: l2b, isLine: true, arrowAtStart: true, arrowAtEnd: true, parallelArrows: 1 },
    { id: `${figureId}_tr`, fromVertexId: t2, toVertexId: t1, isLine: true, arrowAtStart: true, arrowAtEnd: true },
  ];

  const angles: CanonicalAngleNode[] = [
    { id: `${figureId}_ang_given`, vertexId: i1, arm1VertexId: l1b, arm2VertexId: t1, degrees: spec.givenAngleDeg, degreesLabel: `${spec.givenAngleDeg}°`, labelKind: "given" },
    { id: `${figureId}_ang_asked`, vertexId: i2, arm1VertexId: l2b, arm2VertexId: i1, degreesLabel: "؟", labelKind: "unknown" },
  ];

  return {
    figureId, familyId: "quadrilateral_family", branchId: "quad_parallelogram_diagonals",
    titleArabic: spec.title || "مستقيمان متوازيان وقاطع", notationLanguage, vertices, segments, angles,
  };
}

function buildStructuredPolygonRegularIR(
  spec: PolygonRegularFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const n = Math.max(3, Math.min(12, spec.sidesCount));
  const defaultNames = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
  const r = 4;
  const vertices: CanonicalVertexNode[] = [];
  const polyIds: string[] = [];

  for (let i = 0; i < n; i++) {
    const label = spec.vertices?.[i] ?? defaultNames[i];
    const angle = Math.PI / 2 - (2 * Math.PI * i) / n;
    vertices.push({
      id: label,
      label,
      position: { x: Number((r * Math.cos(angle)).toFixed(3)), y: Number((r * Math.sin(angle)).toFixed(3)) },
    });
    polyIds.push(label);
  }

  const segments: CanonicalSegmentNode[] = polyIds.map((id, idx) => ({
    id: `${figureId}_e${idx}`,
    fromVertexId: id,
    toVertexId: polyIds[(idx + 1) % n],
    tickMarks: 1,
    lengthLabel: idx === 0 && spec.sideLength !== undefined
      ? { value: String(spec.sideLength), unit: "سم", labelKind: "given" }
      : undefined,
  }));

  return {
    figureId, familyId: "quadrilateral_family", branchId: "quad_rectangle_square_rhombus",
    titleArabic: spec.title || `مضلع منتظم ذو ${n} أضلاع`, notationLanguage, vertices, segments, angles: [], polygons: [polyIds],
  };
}

function buildStructuredGeometryPointsIR(
  spec: GeometryPointsFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const vertices: CanonicalVertexNode[] = Object.entries(spec.points).map(([label, [x, y]]) => ({
    id: label,
    label,
    position: { x, y },
  }));

  const segments: CanonicalSegmentNode[] = spec.segments.map((s, idx) => ({
    id: `${figureId}_s${idx}`,
    fromVertexId: s.from,
    toVertexId: s.to,
    tickMarks: s.ticks,
    parallelArrows: s.parallel,
    strokeStyle: s.dashed ? "dashed" : "solid",
    isRay: s.ray,
    isLine: s.line,
    arrowAtEnd: s.ray || s.line,
    arrowAtStart: s.line,
    lengthLabel: s.label !== undefined
      ? { value: String(s.label), unit: s.unit ?? "سم", labelKind: s.label === "؟" ? "unknown" : "given" }
      : undefined,
  }));

  const angles: CanonicalAngleNode[] = (spec.angles ?? []).map((a, idx) => ({
    id: `${figureId}_a${idx}`,
    vertexId: a.vertex,
    arm1VertexId: a.arm1,
    arm2VertexId: a.arm2,
    degrees: a.right ? 90 : a.degrees,
    degreesLabel: a.label,
    isRightAngle: a.right,
    isReflex: a.reflex,
    arcCount: a.arcCount,
    labelKind: a.label === "؟" ? "unknown" : "given",
  }));

  const circles: CanonicalCircleNode[] = (spec.circles ?? []).map((c, idx) => ({
    id: `${figureId}_c${idx}`,
    centerVertexId: c.center,
    radius: c.radius,
    strokeStyle: c.dashed ? "dashed" : "solid",
  }));

  return {
    figureId,
    familyId: "triangle_family",
    branchId: "triangle_base_general",
    titleArabic: spec.title || "شكل هندسي",
    notationLanguage,
    vertices,
    segments,
    angles,
    circles: circles.length > 0 ? circles : undefined,
    polygons: spec.polygons,
    shadedRegions: spec.shaded?.map((vertexIds, idx) => ({ id: `${figureId}_sh${idx}`, vertexIds, patternStyle: "diagonal_hatch" })),
  };
}

export function buildStructuredGeometryFigure(
  spec: StructuredFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): { readonly figure?: CanonicalGeometryFigureIR; readonly diagnosticsAr?: readonly string[] } {
  let figure: CanonicalGeometryFigureIR | undefined;

  if (spec.template === "triangle") figure = buildStructuredTriangleIR(spec, figureId, notationLanguage);
  else if (spec.template === "quadrilateral") figure = buildStructuredQuadrilateralIR(spec, figureId, notationLanguage);
  else if (spec.template === "circle") figure = buildStructuredCircleIR(spec, figureId, notationLanguage);
  else if (spec.template === "parallel_transversal") figure = buildStructuredParallelTransversalIR(spec, figureId, notationLanguage);
  else if (spec.template === "polygon_regular") figure = buildStructuredPolygonRegularIR(spec, figureId, notationLanguage);
  else if (spec.template === "geometry_points") figure = buildStructuredGeometryPointsIR(spec, figureId, notationLanguage);

  if (!figure) return {};
  const report = verifyGeometryFigure(figure);
  const errors = report.issues.filter((i) => i.severity === "error").map((i) => i.message);
  if (errors.length > 0) {
    return { diagnosticsAr: errors };
  }
  const warnings = report.issues.filter((i) => i.severity === "warning").map((i) => i.message);
  return { figure, diagnosticsAr: warnings.length > 0 ? warnings : undefined };
}
