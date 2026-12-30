/**
 * @file structured-geometry-shapes-helper.ts
 * @description حلال الإحداثيات الحتمي لقوالب المثلث والرباعي ضمن المحرك المهيكل (`CanonicalGeometryFigureIR`).
 * يحسب الإحداثيات بدقة رياضية من الأطوال والزوايا المعطاة أو بنسب نظيفة دون تخمين.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 225 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalInteriorBadgeNode,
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
  applyRichTriangleConstructions,
} from "./structured-triangle-constructions-builder";
import {
  solveCanonicalTriangleCoordinates,
} from "./structured-triangle-coordinates-solver";
import {
  applyQuadrilateralDetailsAndAngles,
  solveQuadrilateralCoordinates,
} from "./structured-quadrilateral-details-helper";
import { solveAdvancedQuadrilateralCoordinates } from "./structured-quadrilateral-constructions-builder";
import {
  collectTrapezoidRightVertices,
  detectTrapezoidParallelBasePair,
} from "./structured-trapezoid-coordinates-solver";
import { resolveSideDefaultUnit } from "./structured-geometry-segment-splitter-helper";
import { resolveRectangleDimensionsFromDiagonalAngle } from "./structured-rectangle-diagonal-angle-solver";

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
  const trimmed = asked.trim();
  const isAngleQuery = keys.some((k) => k.includes("∠") || k.includes("زاوية"));
  if (!isAngleQuery && /(?:محيط|مساحة|متساوي|ينصف|نوع|متوازي|منتصف|الفترة|⊥|\/\/)/i.test(trimmed)) {
    return false;
  }
  const cleanTokens = trimmed
    .replace(/\\overline|\\angle|△|Δ|∠/g, " ")
    .toUpperCase()
    .split(/[\s،,=+()؟?]+/)
    .filter(Boolean);
  return keys.some((k) => {
    const cleanKey = k.replace(/[∠()]/g, "").replace(/^زاوية/, "").toUpperCase();
    return cleanTokens.includes(cleanKey);
  });
}

export function buildStructuredTriangleIR(
  spec: TriangleFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  contextPromptArabic?: string
): CanonicalGeometryFigureIR {
  const [vA, vB, vC] = spec.vertices ?? ["A", "B", "C"];
  const sAB = parseSideValue(getEdgeValue(spec.sides, vA, vB));
  const sBC = parseSideValue(getEdgeValue(spec.sides, vB, vC));
  const sAC = parseSideValue(getEdgeValue(spec.sides, vA, vC));

  const aA = parseAngleDeg(spec.angles?.[vA]);
  const aB = parseAngleDeg(spec.angles?.[vB]);
  const aC = parseAngleDeg(spec.angles?.[vC]);

  const [pA, pB, pC] = solveCanonicalTriangleCoordinates(spec);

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
    const unit = parsed.text
      ? resolveSideDefaultUnit({ value: parsed.text, explicitUnit: parsed.unit, contextPromptArabic })
      : undefined;
    return {
      id: `${figureId}_${from}${to}`,
      fromVertexId: from,
      toVertexId: to,
      tickMarks: hasTick(from, to),
      lengthLabel: parsed.text
        ? { value: parsed.text, ...(unit ? { unit } : {}), labelKind: "given" }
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

  const interiorBadges: CanonicalInteriorBadgeNode[] = [];
  applyTriangleCompositeExtensions({
    figureId,
    triVerts: [vA, vB, vC],
    vertices,
    segments,
    angles,
    sides: spec.sides,
    altitudeFrom: spec.altitudeFrom,
    midsegment: spec.midsegment,
    parallelCut: spec.parallelCut,
    bisectorFrom: spec.bisectorFrom,
    exteriorAt: spec.exteriorAt,
    exteriorRayTip: spec.exteriorRayTip,
    constructions: spec.constructions,
    extraAngles: spec.extraAngles,
  });
  applyRichTriangleConstructions({
    spec,
    figureId,
    triVerts: [vA, vB, vC],
    vertices,
    segments,
    angles,
    interiorBadges,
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
    ...(interiorBadges.length > 0 ? { interiorBadges } : {}),
  };
}

export function buildStructuredQuadrilateralIR(
  spec: QuadrilateralFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  contextPromptArabic?: string
): CanonicalGeometryFigureIR {
  const [vA, vB, vC, vD] = spec.vertices ?? ["A", "B", "C", "D"];
  const sAB = parseSideValue(getEdgeValue(spec.sides, vA, vB));
  const sBC = parseSideValue(getEdgeValue(spec.sides, vB, vC));
  const sCD = parseSideValue(getEdgeValue(spec.sides, vC, vD));
  const sDA = parseSideValue(getEdgeValue(spec.sides, vD, vA));
  const sAC = parseSideValue(getEdgeValue(spec.sides, vA, vC));
  const sBD = parseSideValue(getEdgeValue(spec.sides, vB, vD));
  const diagNum = sAC.num ?? sBD.num;

  const fixedWidth = sAB.num ?? sCD.num;
  const fixedHeight = sBC.num ?? sDA.num;
  const rectDiagDims =
    spec.subtype === "rectangle" && (spec.diagonals || spec.intersection)
      ? resolveRectangleDimensionsFromDiagonalAngle({
          vertices: [vA, vB, vC, vD],
          intersection: spec.intersection,
          angles: spec.angles,
          contextPromptArabic: contextPromptArabic ?? spec.contextHintAr,
          fixedWidth,
          fixedHeight,
        })
      : null;

  const w = rectDiagDims?.w ?? fixedWidth ?? 6;
  const h =
    spec.subtype === "square"
      ? w
      : (rectDiagDims?.h ??
        fixedHeight ??
        (spec.subtype === "rectangle" && diagNum !== undefined && diagNum > w
          ? Number(Math.sqrt(diagNum * diagNum - w * w).toFixed(3))
          : 4));
  const aA = parseAngleDeg(spec.angles?.[vA]);
  const aB = parseAngleDeg(spec.angles?.[vB]);
  const aC = parseAngleDeg(spec.angles?.[vC]);
  const aD = parseAngleDeg(spec.angles?.[vD]);
  const trapBasePair =
    spec.subtype === "trapezoid"
      ? detectTrapezoidParallelBasePair({
          vertices: [vA, vB, vC, vD],
          parallelGroups: spec.parallelGroups,
          contextPromptArabic: contextPromptArabic ?? spec.contextHintAr,
          sides: spec.sides,
        })
      : "AB_CD";
  const trapRightVerts =
    spec.subtype === "trapezoid"
      ? collectTrapezoidRightVertices({
          vertices: [vA, vB, vC, vD],
          rightAngles: spec.rightAngles,
          angles: spec.angles,
          contextPromptArabic: contextPromptArabic ?? spec.contextHintAr,
        })
      : undefined;
  const coords =
    solveAdvancedQuadrilateralCoordinates(spec) ??
    solveQuadrilateralCoordinates({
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
      parallelBasePair: trapBasePair,
      rightVerts: trapRightVerts,
      vertices: [vA, vB, vC, vD],
    });

  const vertices: CanonicalVertexNode[] = [
    { id: vA, label: vA, position: coords[0] },
    { id: vB, label: vB, position: coords[1] },
    { id: vC, label: vC, position: coords[2] },
    { id: vD, label: vD, position: coords[3] },
  ];

  const isRectOrSquare = spec.subtype === "rectangle" || spec.subtype === "square";
  const isParallel = isRectOrSquare || spec.subtype === "parallelogram" || spec.subtype === "rhombus";
  const isUnitlessDiag = diagNum !== undefined && !sAC.unit && !sBD.unit && !sAB.unit;
  const edge = (from: string, to: string, parsed: { text: string; unit?: string }, pArrow?: 1 | 2): CanonicalSegmentNode => {
    const unit = parsed.text && !isUnitlessDiag
      ? resolveSideDefaultUnit({ value: parsed.text, explicitUnit: parsed.unit, contextPromptArabic })
      : parsed.unit;
    return {
      id: `${figureId}_${from}${to}`,
      fromVertexId: from,
      toVertexId: to,
      parallelArrows: pArrow,
      tickMarks: spec.subtype === "square" || spec.subtype === "rhombus" ? 1 : undefined,
      lengthLabel: parsed.text ? { value: parsed.text, ...(unit ? { unit } : {}), labelKind: "given" } : undefined,
    };
  };

  const isTrapADBC = spec.subtype === "trapezoid" && trapBasePair === "AD_BC";
  const isTrapABCD = spec.subtype === "trapezoid" && trapBasePair === "AB_CD";
  const segments: CanonicalSegmentNode[] = [
    edge(vA, vB, sAB, isParallel || isTrapABCD ? 1 : undefined),
    edge(vB, vC, sBC, isParallel ? 2 : isTrapADBC ? 1 : undefined),
    edge(vC, vD, sCD, isParallel || isTrapABCD ? 1 : undefined),
    edge(vD, vA, sDA, isParallel ? 2 : isTrapADBC ? 1 : undefined),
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
