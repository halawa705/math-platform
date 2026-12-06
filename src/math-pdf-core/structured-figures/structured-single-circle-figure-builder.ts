/**
 * @file structured-single-circle-figure-builder.ts
 * @description الباني الحتمي الشامل لقالب الدائرة الواحدة (`circle`): يدعم الأقطار، الأوتار،
 * العمود من المركز على الوتر (مع زاوية قائمة وعلامات تنصيف)، المماسين من نقطة خارجية، القواطع،
 * الرباعي الدائري والمثلث المرسوم داخل الدائرة، والدوائر متحدة المركز بالرموز الإنجليزية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 270 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalCircleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { CircleFigureSpec } from "./structured-extended-geometry-spec-types";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";
import { applyCircleTangentsAndSecants } from "./structured-circle-tangents-secants-helper";
import {
  appendExtraSceneSegmentsAndAngles,
  applySolvedConstructionsToVertices,
} from "./structured-triangle-extensions-helper";

export const MODULE_ID_STRUCTURED_SINGLE_CIRCLE_FIGURE_BUILDER =
  "structured_single_circle_figure_builder" as const;

const DEFAULT_RIM_ANGLES = [135, 45, -45, -135, 90, 0, 180, -90] as const;

export function buildStructuredSingleCircleIR(
  spec: CircleFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const centerId = (spec.center ?? "M").trim() || "M";
  const r = 4;
  const vertices: CanonicalVertexNode[] = [{ id: centerId, label: centerId, position: { x: 0, y: 0 } }];
  const posMap = new Map<string, { x: number; y: number }>([[centerId, { x: 0, y: 0 }]]);
  const segments: CanonicalSegmentNode[] = [];
  const angles: CanonicalAngleNode[] = [];
  const circles: CanonicalCircleNode[] = [{ id: `${figureId}_c0`, centerVertexId: centerId, radius: r }];

  const addRimPoint = (label: string, angleDeg: number): { x: number; y: number } => {
    const clean = label.trim();
    const existing = posMap.get(clean);
    if (existing) return existing;
    const rad = (angleDeg * Math.PI) / 180;
    const pos = { x: Number((r * Math.cos(rad)).toFixed(3)), y: Number((r * Math.sin(rad)).toFixed(3)) };
    vertices.push({ id: clean, label: clean, position: pos });
    posMap.set(clean, pos);
    return pos;
  };

  (spec.pointsOnCircle ?? []).forEach((rawPt, idx) => {
    if (typeof rawPt === "string") {
      addRimPoint(rawPt, DEFAULT_RIM_ANGLES[idx % DEFAULT_RIM_ANGLES.length]);
    } else if (rawPt && typeof rawPt === "object" && rawPt.label) {
      const deg = typeof rawPt.angleDeg === "number" && Number.isFinite(rawPt.angleDeg)
        ? rawPt.angleDeg
        : DEFAULT_RIM_ANGLES[idx % DEFAULT_RIM_ANGLES.length];
      addRimPoint(rawPt.label, deg);
    }
  });

  if (spec.inscribedPolygon && spec.inscribedPolygon.vertices.length >= 3) {
    const polyVerts = spec.inscribedPolygon.vertices;
    const presetAngles = polyVerts.length === 4 ? [132, 42, -38, -142] : [92, -145, -35];
    polyVerts.forEach((v, idx) => {
      const baseDeg = idx < presetAngles.length ? presetAngles[idx] : 90 - (idx * 360) / polyVerts.length;
      addRimPoint(v, baseDeg);
    });
    for (let i = 0; i < polyVerts.length; i++) {
      const a = polyVerts[i];
      const b = polyVerts[(i + 1) % polyVerts.length];
      const rawSide = spec.inscribedPolygon.sides?.[`${a}${b}`] ?? spec.inscribedPolygon.sides?.[`${b}${a}`];
      segments.push({
        id: `${figureId}_poly_${a}${b}`,
        fromVertexId: a,
        toVertexId: b,
        lengthLabel: rawSide !== undefined ? parseEdgeLengthLabel(rawSide) : undefined,
      });
    }
    if (spec.inscribedPolygon.diagonals && polyVerts.length === 4) {
      segments.push(
        { id: `${figureId}_diag1`, fromVertexId: polyVerts[0], toVertexId: polyVerts[2] },
        { id: `${figureId}_diag2`, fromVertexId: polyVerts[1], toVertexId: polyVerts[3] }
      );
    }
    for (const [k, rawAng] of Object.entries(spec.inscribedPolygon.angles ?? {})) {
      const vIdx = polyVerts.indexOf(k.trim());
      if (vIdx >= 0) {
        const prev = polyVerts[(vIdx - 1 + polyVerts.length) % polyVerts.length];
        const next = polyVerts[(vIdx + 1) % polyVerts.length];
        const lbl = String(rawAng).trim();
        angles.push({
          id: `${figureId}_poly_ang_${k}`,
          vertexId: k.trim(),
          arm1VertexId: prev,
          arm2VertexId: next,
          degreesLabel: lbl,
          isRightAngle: lbl === "90" || lbl === "90°",
          labelKind: lbl.includes("؟") || lbl.includes("?") ? "unknown" : "given",
        });
      }
    }
  }

  for (const [a, b, lbl] of spec.diameters ?? []) {
    if (!posMap.has(a) && !posMap.has(b)) {
      addRimPoint(a, 180);
      addRimPoint(b, 0);
    } else if (posMap.has(a) && !posMap.has(b)) {
      const pA = posMap.get(a)!;
      const deg = (Math.atan2(pA.y, pA.x) * 180) / Math.PI;
      addRimPoint(b, deg + 180);
    } else if (!posMap.has(a) && posMap.has(b)) {
      const pB = posMap.get(b)!;
      const deg = (Math.atan2(pB.y, pB.x) * 180) / Math.PI;
      addRimPoint(a, deg + 180);
    }
    segments.push({
      id: `${figureId}_diam_${a}${b}`,
      fromVertexId: a,
      toVertexId: b,
      lengthLabel: lbl !== undefined ? parseEdgeLengthLabel(lbl) : undefined,
    });
  }

  for (const [a, b, lbl] of spec.chords ?? []) {
    if (!posMap.has(a)) addRimPoint(a, 150);
    if (!posMap.has(b)) addRimPoint(b, 30);
    segments.push({
      id: `${figureId}_ch_${a}${b}`,
      fromVertexId: a,
      toVertexId: b,
      lengthLabel: lbl !== undefined ? parseEdgeLengthLabel(lbl) : undefined,
    });
  }

  for (const perp of spec.perpToChords ?? []) {
    const [a, b] = perp.chord;
    const pA = posMap.get(a) ?? addRimPoint(a, 210);
    const pB = posMap.get(b) ?? addRimPoint(b, -30);
    const footId = (perp.foot ?? "D").trim() || "D";
    const mid = { x: Number(((pA.x + pB.x) / 2).toFixed(3)), y: Number(((pA.y + pB.y) / 2).toFixed(3)) };
    if (!posMap.has(footId)) {
      vertices.push({ id: footId, label: footId, position: mid });
      posMap.set(footId, mid);
    }
    const existingChordIdx = segments.findIndex(
      (s) => (s.fromVertexId === a && s.toVertexId === b) || (s.fromVertexId === b && s.toVertexId === a)
    );
    if (existingChordIdx >= 0) segments.splice(existingChordIdx, 1);
    const tick = perp.equalHalfTicks === false ? undefined : (1 as const);
    segments.push(
      { id: `${figureId}_ch_h1_${a}${footId}`, fromVertexId: a, toVertexId: footId, tickMarks: tick },
      { id: `${figureId}_ch_h2_${footId}${b}`, fromVertexId: footId, toVertexId: b, tickMarks: tick },
      {
        id: `${figureId}_perp_${centerId}${footId}`,
        fromVertexId: centerId,
        toVertexId: footId,
        lengthLabel: perp.lengthLabel !== undefined ? parseEdgeLengthLabel(perp.lengthLabel) : undefined,
      }
    );
    angles.push({ id: `${figureId}_perp_rt_${footId}`, vertexId: footId, arm1VertexId: centerId, arm2VertexId: b, degrees: 90, isRightAngle: true });
  }

  applyCircleTangentsAndSecants({
    spec,
    figureId,
    centerId,
    r,
    vertices,
    segments,
    angles,
    circles,
    posMap,
    addRimPoint,
  });

  if (spec.radiusLabel || spec.radius !== undefined) {
    const firstRim = vertices.find((v) => v.id !== centerId)?.id ?? "A";
    if (!posMap.has(firstRim)) addRimPoint(firstRim, 0);
    segments.push({
      id: `${figureId}_rad`,
      fromVertexId: centerId,
      toVertexId: firstRim,
      lengthLabel: parseEdgeLengthLabel(spec.radiusLabel ?? spec.radius) ?? { value: String(spec.radius ?? ""), unit: "سم", labelKind: "given" },
    });
  }

  for (const a of spec.angles ?? []) {
    if (posMap.has(a.vertex) && posMap.has(a.arm1) && posMap.has(a.arm2)) {
      angles.push({
        id: `${figureId}_ang_${angles.length}`,
        vertexId: a.vertex,
        arm1VertexId: a.arm1,
        arm2VertexId: a.arm2,
        degreesLabel: a.label,
        isRightAngle: a.right,
        degrees: a.right ? 90 : undefined,
        labelKind: a.label === "؟" ? "unknown" : "given",
      });
    }
  }

  applySolvedConstructionsToVertices({ vertices, constructions: spec.constructions });
  appendExtraSceneSegmentsAndAngles({ figureId, segments, angles, extraSegments: spec.extraSegments, extraAngles: spec.extraAngles });

  return {
    figureId,
    familyId: "circle_family",
    branchId: spec.externalTangents ? "circle_two_tangents_from_external_point" : spec.perpToChords?.length ? "circle_perpendicular_from_center_to_chord" : "circle_base_radius_chord",
    titleArabic: spec.title || `الدائرة ${centerId}`,
    notationLanguage,
    vertices,
    segments,
    angles,
    circles,
  };
}
