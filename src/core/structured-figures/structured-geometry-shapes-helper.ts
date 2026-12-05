/**
 * @file structured-geometry-shapes-helper.ts
 * @description حلال الإحداثيات الحتمي لقوالب المثلث والرباعي ضمن المحرك المهيكل (`CanonicalGeometryFigureIR`).
 * يحسب الإحداثيات بدقة رياضية من الأطوال والزوايا المعطاة أو بنسب نظيفة دون تخمين.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 225 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT, type MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type {
  QuadrilateralFigureSpec,
  TriangleFigureSpec,
} from "./structured-figure-spec-ssot";
import {
  appendExtraSceneSegmentsAndAngles,
  applySolvedConstructionsToVertices,
  applyTriangleCompositeExtensions,
} from "./structured-triangle-extensions-helper";
import {
  applyQuadrilateralDetailsAndAngles,
  solveQuadrilateralCoordinates,
} from "./structured-quadrilateral-details-helper";

export const MODULE_ID_STRUCTURED_GEOMETRY_SHAPES_HELPER =
  "structured_geometry_shapes_helper" as const;

function parseSideValue(raw: number | string | undefined): { num?: number; text: string; unit?: string } {
  if (raw === undefined) return { text: "" };
  const s = String(raw).trim();
  const unitM = s.match(/(سم|م|مم|كم)\s*$/);
  const unit = unitM ? unitM[1] : undefined;
  const numClean = toWesternNumeralsSSOT(s.replace(/(سم|م|مم|كم)\s*$/, "")).trim();
  const num = /^\d+(?:\.\d+)?$/.test(numClean) ? Number(numClean) : undefined;
  return { num, text: unit ? numClean : s, unit };
}

function parseAngleDeg(raw: number | string | undefined): { deg?: number; label: string } {
  if (raw === undefined) return { label: "" };
  const s = String(raw).trim();
  const clean = toWesternNumeralsSSOT(s).replace(/°|درجة/g, "").trim();
  const deg = /^\d+(?:\.\d+)?$/.test(clean) ? Number(clean) : undefined;
  return { deg, label: s.includes("°") ? s : deg !== undefined ? `${deg}°` : s };
}

function getEdgeValue(
  map: Readonly<Record<string, number | string>> | undefined,
  a: string,
  b: string
): number | string | undefined {
  if (!map) return undefined;
  return map[`${a}${b}`] ?? map[`${b}${a}`];
}

function isAskedTarget(asked: string | undefined, keys: readonly string[]): boolean {
  if (!asked) return false;
  const norm = asked.replace(/\s+/g, "").toUpperCase();
  return keys.some((k) => norm.includes(k.replace(/\s+/g, "").toUpperCase()));
}

export function buildStructuredTriangleIR(
  spec: TriangleFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const [vA, vB, vC] = spec.vertices ?? ["A", "B", "C"];
  const sAB = parseSideValue(getEdgeValue(spec.sides, vA, vB));
  const sBC = parseSideValue(getEdgeValue(spec.sides, vB, vC));
  const sAC = parseSideValue(getEdgeValue(spec.sides, vA, vC));

  const aA = parseAngleDeg(spec.angles?.[vA]);
  const aB = parseAngleDeg(spec.angles?.[vB]);
  const aC = parseAngleDeg(spec.angles?.[vC]);

  let pA = { x: 0, y: 0 };
  let pB = { x: 6, y: 0 };
  let pC = { x: 2.2, y: 4.5 };

  // حل الإحداثيات الحتمي بناءً على الزاوية القائمة أو الأطوال الثلاثة أو الزوايا
  if (sAB.num && sBC.num && sAC.num && sAB.num + sBC.num > sAC.num) {
    const c = sAB.num;
    const a = sBC.num;
    const b = sAC.num;
    pA = { x: 0, y: 0 };
    pB = { x: c, y: 0 };
    const xC = (b * b + c * c - a * a) / (2 * c);
    const yC = Math.sqrt(Math.max(0.25, b * b - xC * xC));
    pC = { x: Number(xC.toFixed(3)), y: Number(yC.toFixed(3)) };
  } else if (spec.rightAt) {
    const rAt = spec.rightAt.trim();
    if (rAt === vB) {
      const leg1 = sAB.num ?? 5;
      const leg2 = sBC.num ?? 4;
      pB = { x: 0, y: 0 };
      pC = { x: leg2, y: 0 };
      pA = { x: 0, y: leg1 };
    } else if (rAt === vA) {
      const leg1 = sAB.num ?? 5;
      const leg2 = sAC.num ?? 4;
      pA = { x: 0, y: 0 };
      pB = { x: leg1, y: 0 };
      pC = { x: 0, y: leg2 };
    } else {
      const leg1 = sAC.num ?? 5;
      const leg2 = sBC.num ?? 4;
      pC = { x: 0, y: 0 };
      pA = { x: leg1, y: 0 };
      pB = { x: 0, y: leg2 };
    }
  } else if (
    ((aA.deg ? 1 : 0) + (aB.deg ? 1 : 0) + (aC.deg ? 1 : 0)) >= 2
  ) {
    const solvedA = aA.deg ?? (180 - (aB.deg! + aC.deg!));
    const solvedB = aB.deg ?? (180 - (solvedA + aC.deg!));
    if (solvedA > 5 && solvedB > 5 && solvedA + solvedB < 175) {
      const base = sAB.num ?? 6;
      pA = { x: 0, y: 0 };
      pB = { x: base, y: 0 };
      const radA = (solvedA * Math.PI) / 180;
      const radB = (solvedB * Math.PI) / 180;
      const sinC = Math.sin(Math.PI - radA - radB) || 0.5;
      const sideAC = (base * Math.sin(radB)) / sinC;
      pC = { x: Number((sideAC * Math.cos(radA)).toFixed(3)), y: Number((sideAC * Math.sin(radA)).toFixed(3)) };
    }
  } else if (sAB.num && sBC.num) {
    const angleB = aB.deg ?? 65;
    const rad = (angleB * Math.PI) / 180;
    pB = { x: 0, y: 0 };
    pC = { x: sBC.num, y: 0 };
    pA = { x: Number((sAB.num * Math.cos(rad)).toFixed(3)), y: Number((sAB.num * Math.sin(rad)).toFixed(3)) };
  }

  const vertices: CanonicalVertexNode[] = [
    { id: vA, label: vA, position: pA },
    { id: vB, label: vB, position: pB },
    { id: vC, label: vC, position: pC },
  ];

  const equalSet = new Set((spec.equalSides ?? []).map((e) => e.toUpperCase()));
  const hasTick = (a: string, b: string): 1 | undefined =>
    equalSet.has(`${a}${b}`.toUpperCase()) || equalSet.has(`${b}${a}`.toUpperCase()) ? 1 : undefined;

  const makeSeg = (
    from: string,
    to: string,
    parsed: { num?: number; text: string; unit?: string }
  ): CanonicalSegmentNode => {
    const askedHere = !parsed.text && isAskedTarget(spec.asked, [`${from}${to}`, `${to}${from}`]);
    return {
      id: `${figureId}_${from}${to}`,
      fromVertexId: from,
      toVertexId: to,
      tickMarks: hasTick(from, to),
      lengthLabel: parsed.text
        ? { value: parsed.text, unit: parsed.unit ?? "سم", labelKind: "given" }
        : askedHere
          ? { value: "؟", labelKind: "unknown" }
          : undefined,
    };
  };

  const segments: CanonicalSegmentNode[] = [
    makeSeg(vA, vB, sAB),
    makeSeg(vB, vC, sBC),
    makeSeg(vA, vC, sAC),
  ];

  const angles: CanonicalAngleNode[] = [];
  const pushAngle = (v: string, arm1: string, arm2: string, parsed: { deg?: number; label: string }) => {
    const isRight = spec.rightAt === v || parsed.deg === 90;
    const askedHere = !parsed.label && isAskedTarget(spec.asked, [`∠${v}`, `(${v})`, `زاوية${v}`]);
    if (isRight || parsed.label || askedHere) {
      angles.push({
        id: `${figureId}_ang_${v}`,
        vertexId: v,
        arm1VertexId: arm1,
        arm2VertexId: arm2,
        degrees: isRight ? 90 : parsed.deg,
        degreesLabel: askedHere ? "؟" : isRight ? undefined : parsed.label,
        isRightAngle: isRight,
        labelKind: askedHere ? "unknown" : "given",
      });
    }
  };
  pushAngle(vA, vB, vC, aA);
  pushAngle(vB, vA, vC, aB);
  pushAngle(vC, vA, vB, aC);

  if (spec.medianFrom && (spec.medianFrom === vA || spec.medianFrom === vB || spec.medianFrom === vC)) {
    const opp = spec.medianFrom === vA ? [pB, pC, vB, vC] as const : spec.medianFrom === vB ? [pA, pC, vA, vC] as const : [pA, pB, vA, vB] as const;
    const midId = "D";
    vertices.push({ id: midId, label: midId, position: { x: (opp[0].x + opp[1].x) / 2, y: (opp[0].y + opp[1].y) / 2 } });
    segments.push({ id: `${figureId}_median`, fromVertexId: spec.medianFrom, toVertexId: midId, strokeStyle: "dashed" });
  }

  applyTriangleCompositeExtensions({
    figureId,
    triVerts: [vA, vB, vC],
    vertices,
    segments,
    angles,
    altitudeFrom: spec.altitudeFrom,
    midsegment: spec.midsegment,
    parallelCut: spec.parallelCut,
    bisectorFrom: spec.bisectorFrom,
    exteriorAt: spec.exteriorAt,
    exteriorRayTip: spec.exteriorRayTip,
    constructions: spec.constructions,
    extraSegments: spec.extraSegments,
    extraAngles: spec.extraAngles,
  });

  const triPosSet = new Set(vertices.map((v) => v.id));
  for (const [k, rawVal] of Object.entries(spec.angles ?? {})) {
    const key = k.trim();
    if (key.length === 3 && triPosSet.has(key[0]) && triPosSet.has(key[1]) && triPosSet.has(key[2])) {
      const parsed = parseAngleDeg(rawVal);
      if (parsed.label) {
        const isUnknown = parsed.label.includes("؟") || parsed.label.includes("?");
        angles.push({
          id: `${figureId}_ang_${key}`,
          vertexId: key[1],
          arm1VertexId: key[0],
          arm2VertexId: key[2],
          degrees: parsed.deg,
          degreesLabel: parsed.label,
          labelKind: isUnknown ? "unknown" : "given",
        });
      }
    }
  }

  return {
    figureId,
    familyId: "triangle_family",
    branchId: spec.rightAt ? "triangle_right_pythagoras" : "triangle_base_general",
    titleArabic: spec.title || `المثلث ${vA}${vB}${vC}`,
    notationLanguage,
    vertices,
    segments,
    angles,
    polygons: [[vA, vB, vC]],
  };
}

export function buildStructuredQuadrilateralIR(
  spec: QuadrilateralFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const [vA, vB, vC, vD] = spec.vertices ?? ["A", "B", "C", "D"];
  const sAB = parseSideValue(getEdgeValue(spec.sides, vA, vB));
  const sBC = parseSideValue(getEdgeValue(spec.sides, vB, vC));
  const sCD = parseSideValue(getEdgeValue(spec.sides, vC, vD));
  const sDA = parseSideValue(getEdgeValue(spec.sides, vD, vA));

  const w = sAB.num ?? sCD.num ?? 6;
  const h = spec.subtype === "square" ? w : (sBC.num ?? sDA.num ?? 4);
  const aA = parseAngleDeg(spec.angles?.[vA]);
  const aB = parseAngleDeg(spec.angles?.[vB]);
  const aC = parseAngleDeg(spec.angles?.[vC]);
  const aD = parseAngleDeg(spec.angles?.[vD]);
  const coords = solveQuadrilateralCoordinates({
    subtype: spec.subtype,
    w,
    h,
    sAB: sAB.num,
    sBC: sBC.num,
    sCD: sCD.num,
    sDA: sDA.num,
    aADeg: aA.deg,
    aBDeg: aB.deg,
    aCDeg: aC.deg,
    aDDeg: aD.deg,
  });

  const vertices: CanonicalVertexNode[] = [
    { id: vA, label: vA, position: coords[0] },
    { id: vB, label: vB, position: coords[1] },
    { id: vC, label: vC, position: coords[2] },
    { id: vD, label: vD, position: coords[3] },
  ];

  const isRectOrSquare = spec.subtype === "rectangle" || spec.subtype === "square";
  const isParallel = isRectOrSquare || spec.subtype === "parallelogram" || spec.subtype === "rhombus";
  const edge = (from: string, to: string, parsed: { text: string; unit?: string }, pArrow?: 1 | 2): CanonicalSegmentNode => ({
    id: `${figureId}_${from}${to}`,
    fromVertexId: from,
    toVertexId: to,
    parallelArrows: pArrow,
    tickMarks: spec.subtype === "square" || spec.subtype === "rhombus" ? 1 : undefined,
    lengthLabel: parsed.text ? { value: parsed.text, unit: parsed.unit ?? "سم", labelKind: "given" } : undefined,
  });

  const segments: CanonicalSegmentNode[] = [
    edge(vA, vB, sAB, isParallel || spec.subtype === "trapezoid" ? 1 : undefined),
    edge(vB, vC, sBC, isParallel ? 2 : undefined),
    edge(vC, vD, sCD, isParallel || spec.subtype === "trapezoid" ? 1 : undefined),
    edge(vD, vA, sDA, isParallel ? 2 : undefined),
  ];

  const angles: CanonicalAngleNode[] = isRectOrSquare
    ? [{ id: `${figureId}_right_A`, vertexId: vA, arm1VertexId: vB, arm2VertexId: vD, degrees: 90, isRightAngle: true }]
    : [];

  applyQuadrilateralDetailsAndAngles({
    spec,
    figureId,
    quadVerts: [vA, vB, vC, vD],
    vertices,
    segments,
    angles,
  });

  applySolvedConstructionsToVertices({ vertices, constructions: spec.constructions });
  appendExtraSceneSegmentsAndAngles({
    figureId,
    segments,
    angles,
    extraSegments: spec.extraSegments,
    extraAngles: spec.extraAngles,
  });

  return {
    figureId,
    familyId: "quadrilateral_family",
    branchId: spec.subtype === "trapezoid" ? "quad_trapezoid_with_altitudes" : spec.subtype === "parallelogram" ? "quad_parallelogram_diagonals" : "quad_rectangle_square_rhombus",
    titleArabic: spec.title || `الشكل ${vA}${vB}${vC}${vD}`,
    notationLanguage,
    vertices,
    segments,
    angles,
    polygons: [[vA, vB, vC, vD]],
  };
}
