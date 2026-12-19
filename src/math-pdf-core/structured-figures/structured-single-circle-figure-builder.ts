/**
 * @file structured-single-circle-figure-builder.ts
 * @description الباني الحتمي الشامل لقالب الدائرة الواحدة (`circle`):
 * يجمع الرباعي الدائري المضبوط بالزوايا الحقيقية، العمود من المركز على الوتر بدقة فيثاغورس،
 * المماسات والقواطع الدقيقة عبر `@flatten-js/core`، وتقاطع الأوتار داخل الدائرة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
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
  applyCirclePerpToChordsExact,
  applyInscribedPolygonAndExteriorRay,
  detectAndSplitIntersectingChords,
  parsePureCircleNum,
} from "./structured-circle-inscribed-and-chords-helper";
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
  notationLanguage: MathNotationLanguage,
  contextPromptArabic?: string
): CanonicalGeometryFigureIR {
  const centerId = (spec.center ?? "M").trim() || "M";
  const r = 4;
  const vertices: CanonicalVertexNode[] = [{ id: centerId, label: centerId, position: { x: 0, y: 0 }, isHighlightCenter: true }];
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

  // احترام الزاوية المركزية أو المحيطية المعطاة رقمياً عند وضع أول نقطتين على المحيط
  const givenCentral = (spec.angles ?? []).find((a) => a.vertex === centerId && parsePureCircleNum(a.label));
  if (givenCentral && !posMap.has(givenCentral.arm1) && !posMap.has(givenCentral.arm2)) {
    const deg = Math.max(24, Math.min(165, parsePureCircleNum(givenCentral.label)!));
    addRimPoint(givenCentral.arm1, 90 + deg / 2);
    addRimPoint(givenCentral.arm2, 90 - deg / 2);
  }

  const inscribedPoly = applyInscribedPolygonAndExteriorRay({
    spec,
    figureId,
    r,
    vertices,
    segments,
    angles,
    posMap,
    addRimPoint,
  });

  for (const [a, b, lbl] of spec.diameters ?? []) {
    if (!posMap.has(a) && !posMap.has(b)) {
      addRimPoint(a, 180);
      addRimPoint(b, 0);
    } else if (posMap.has(a) && !posMap.has(b)) {
      const pA = posMap.get(a)!;
      addRimPoint(b, (Math.atan2(pA.y, pA.x) * 180) / Math.PI + 180);
    } else if (!posMap.has(a) && posMap.has(b)) {
      const pB = posMap.get(b)!;
      addRimPoint(a, (Math.atan2(pB.y, pB.x) * 180) / Math.PI + 180);
    }
    segments.push({
      id: `${figureId}_diam_${a}${b}`,
      fromVertexId: a,
      toVertexId: b,
      lengthLabel: lbl !== undefined ? parseEdgeLengthLabel(lbl) : undefined,
    });
  }

  const perpChordKeys = new Set(
    (spec.perpToChords ?? []).map((p) => [p.chord[0], p.chord[1]].sort().join("|"))
  );
  const wantsChordIntersection = Boolean(
    spec.chordIntersectionLabel ||
      /(?:∩|\\cap)\s*(?:\\overline\{)?[A-Z]{2}(?:\})?\s*=|يتقاطعان?\s+في/i.test(contextPromptArabic ?? "")
  );
  const defaultChordArcs: ReadonlyArray<readonly [number, number]> = wantsChordIntersection
    ? [[142, -28], [46, -142], [190, 20], [100, -90]]
    : [[150, 30], [-150, -30], [210, 120], [60, -60]];
  (spec.chords ?? []).forEach(([a, b, lbl], idx) => {
    const ck = [a, b].sort().join("|");
    if (!perpChordKeys.has(ck)) {
      const [d1, d2] = defaultChordArcs[idx % defaultChordArcs.length];
      if (!posMap.has(a)) addRimPoint(a, d1);
      if (!posMap.has(b)) addRimPoint(b, d2);
    }
    segments.push({
      id: `${figureId}_ch_${a}${b}`,
      fromVertexId: a,
      toVertexId: b,
      lengthLabel: lbl !== undefined ? parseEdgeLengthLabel(lbl) : undefined,
    });
  });

  applyCirclePerpToChordsExact({ spec, figureId, centerId, r, vertices, segments, angles, posMap, addRimPoint });
  detectAndSplitIntersectingChords({ spec, figureId, vertices, segments, posMap, contextPromptArabic });
  applyCircleTangentsAndSecants({ spec, figureId, centerId, r, vertices, segments, angles, circles, posMap, addRimPoint });

  // اختيار نقطة تقع فعلاً على محيط الدائرة (وليس مسقط العمود D أو نقطة خارجية P) لرسم نصف القطر
  if (spec.radiusLabel || spec.radius !== undefined) {
    const rimVert = vertices.find(
      (v) => v.id !== centerId && Math.abs(Math.hypot(v.position.x, v.position.y) - r) < 0.2
    );
    const firstRim = rimVert?.id ?? "A";
    if (!posMap.has(firstRim)) addRimPoint(firstRim, 0);
    const alreadyDrawn = segments.some(
      (s) => (s.fromVertexId === centerId && s.toVertexId === firstRim) || (s.fromVertexId === firstRim && s.toVertexId === centerId)
    );
    const rLbl = parseEdgeLengthLabel(spec.radiusLabel ?? spec.radius) ?? { value: String(spec.radius ?? ""), unit: "سم", labelKind: "given" as const };
    if (!alreadyDrawn) {
      segments.push({ id: `${figureId}_rad`, fromVertexId: centerId, toVertexId: firstRim, lengthLabel: rLbl });
    }
  }

  for (const a of spec.angles ?? []) {
    if (posMap.has(a.vertex) && posMap.has(a.arm1) && posMap.has(a.arm2)) {
      const degNum = parsePureCircleNum(a.label);
      const isRight = Boolean(a.right) || (degNum === 90 && !a.label?.includes("؟"));
      angles.push({
        id: `${figureId}_ang_${angles.length}`,
        vertexId: a.vertex,
        arm1VertexId: a.arm1,
        arm2VertexId: a.arm2,
        degrees: isRight ? 90 : degNum,
        degreesLabel: isRight ? undefined : a.label,
        isRightAngle: isRight,
        labelKind: a.label?.includes("؟") || a.label?.includes("?") ? "unknown" : "given",
      });
    }
  }

  applySolvedConstructionsToVertices({ vertices, constructions: spec.constructions });
  appendExtraSceneSegmentsAndAngles({ figureId, segments, angles, extraSegments: spec.extraSegments, extraAngles: spec.extraAngles });

  return {
    figureId,
    familyId: "circle_family",
    branchId: spec.externalTangents ? "circle_two_tangents_from_external_point" : spec.perpToChords?.length ? "circle_perpendicular_from_center_to_chord" : inscribedPoly ? "circle_inscribed_cyclic_quadrilateral" : "circle_base_radius_chord",
    titleArabic: spec.title || `الدائرة ${centerId}`,
    notationLanguage,
    vertices,
    segments,
    angles,
    circles,
    ...(inscribedPoly ? { polygons: [inscribedPoly] } : {}),
  };
}
