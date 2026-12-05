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
  StructuredFigureSpec,
} from "./structured-figure-spec-ssot";
import {
  buildStructuredParallelTransversalIR,
  buildStructuredPolygonRegularIR,
} from "./structured-parallel-polygon-builder";
import {
  buildStructuredQuadrilateralIR,
  buildStructuredTriangleIR,
} from "./structured-geometry-shapes-helper";
import { buildStructuredGeometrySceneIR } from "./structured-geometry-scene-builder";
import { buildStructuredSolid3DFigureIR } from "./structured-solid3d-figure-builder";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";
import {
  appendExtraSceneSegmentsAndAngles,
  applySolvedConstructionsToVertices,
} from "./structured-triangle-extensions-helper";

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
      lengthLabel: parseEdgeLengthLabel(spec.radiusLabel ?? spec.radius) ?? { value: String(spec.radius ?? ""), unit: "سم", labelKind: "given" },
    });
  }

  for (const [a, b, lbl] of spec.chords ?? []) {
    if (posMap.has(a) && posMap.has(b)) {
      segments.push({
        id: `${figureId}_ch_${a}${b}`,
        fromVertexId: a,
        toVertexId: b,
        lengthLabel: lbl !== undefined ? parseEdgeLengthLabel(lbl) : undefined,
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
        lengthLabel: tan.length !== undefined ? parseEdgeLengthLabel(tan.length) : undefined,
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
  applySolvedConstructionsToVertices({ vertices, constructions: spec.constructions });
  appendExtraSceneSegmentsAndAngles({
    figureId,
    segments,
    angles,
    extraSegments: spec.extraSegments,
    extraAngles: spec.extraAngles,
  });
  return { figureId, familyId: "circle_family", branchId: "circle_base_radius_chord", titleArabic: spec.title || `الدائرة ${centerId}`, notationLanguage, vertices, segments, angles, circles };
}

export function buildStructuredGeometryFigure(
  spec: StructuredFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): { readonly figure?: CanonicalGeometryFigureIR; readonly diagnosticsAr?: readonly string[] } {
  let figure: CanonicalGeometryFigureIR | undefined;

  if (spec.template === "geometry_points" || spec.template === "geometry_scene") {
    const scene = buildStructuredGeometrySceneIR(spec, figureId, notationLanguage);
    if (scene.errorsAr && scene.errorsAr.length > 0) {
      return { diagnosticsAr: scene.errorsAr };
    }
    figure = scene.figure;
  } else if (spec.template === "solid_3d") {
    figure = buildStructuredSolid3DFigureIR(spec, figureId, notationLanguage);
  } else if (spec.template === "triangle") figure = buildStructuredTriangleIR(spec, figureId, notationLanguage);
  else if (spec.template === "quadrilateral") figure = buildStructuredQuadrilateralIR(spec, figureId, notationLanguage);
  else if (spec.template === "circle") figure = buildStructuredCircleIR(spec, figureId, notationLanguage);
  else if (spec.template === "parallel_transversal") figure = buildStructuredParallelTransversalIR(spec, figureId, notationLanguage);
  else if (spec.template === "polygon_regular") figure = buildStructuredPolygonRegularIR(spec, figureId, notationLanguage);

  if (!figure) return {};
  if (figure.rawSvgMarkup) {
    return { figure };
  }
  const report = verifyGeometryFigure(figure);
  const nonFatalSchematicRules = new Set(["length-scale", "length-order", "angle-degrees", "tick-equality", "parallel-marks"]);
  const isSchematicScene = spec.template === "geometry_scene" && Boolean(spec.isSchematicInput);
  const fatalErrors = report.issues
    .filter((i) => i.severity === "error" && (!isSchematicScene || !nonFatalSchematicRules.has(i.rule)))
    .map((i) => i.message);
  if (fatalErrors.length > 0) {
    return { diagnosticsAr: fatalErrors };
  }
  const warnings = report.issues
    .filter((i) => i.severity === "warning" || (isSchematicScene && i.severity === "error" && nonFatalSchematicRules.has(i.rule)))
    .map((i) => (i.severity === "error" ? `تحذير تخطيطي: ${i.message}` : i.message));
  return { figure, diagnosticsAr: warnings.length > 0 ? warnings : undefined };
}
