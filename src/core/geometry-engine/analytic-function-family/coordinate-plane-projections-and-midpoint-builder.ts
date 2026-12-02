/**
 * @file coordinate-plane-projections-and-midpoint-builder.ts
 * @description راسم بارامتري شامل للمستوى الإحداثي الديكارتي:
 * - منتصف قطعة مستقيمة (التطبيق المباشر + المسائل العكسية لإيجاد الطرف المجهول دون خطأ أو تسريب).
 * - تقسيم القطعة المستقيمة إلى 4 أجزاء متساوية أو بنسبة معلومة (1 ثانوي).
 * - يفوّض رسم البعد بين نقطتين والمساقط إلى `coordinate-plane-distance-and-projection-builder.ts`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 235 سطراً).
 */

import type {
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../../ssot/geometry-archetype-ssot";
import {
  localizeGeometricVertexLabelSSOT,
  type MathNotationLanguage,
} from "../../ssot/numeral-and-unit-ssot";
import { splitGivensAndAskedTail } from "../verification/geometry-solution-leak-guard";
import {
  extractCoordinatePointsIncludingUnnamed,
  type ParsedCoordinatePoint,
} from "./coordinate-plane-polygon-plotter";
import {
  buildDistanceBetweenPointsFigure,
  buildNumericProjectionFigure,
  formatAnalyticPtLabel,
  resolveAnalyticGridRange,
} from "./coordinate-plane-distance-and-projection-builder";
import {
  formatUnknownCoordinateQuestionLabel,
  isDiscretePointsProjectionLeakPrompt,
  isQuadrantOrAxisIdentificationLeakPrompt,
  stripMathDelimitersForCoordParsing,
} from "./coordinate-quadrant-and-projection-leak-guard";
import {
  tryBuildCoordinateCircleCenterOrDiameterFigure,
  tryBuildSequentialCollinearMidpointsFigure,
  tryBuildSharedMidpointBisectingSegmentsFigure,
  tryBuildTriangleMedianCoordinateFigure,
} from "./coordinate-triangle-median-and-bisecting-builder";

export const MODULE_ID_COORDINATE_PLANE_PROJECTIONS_AND_MIDPOINT_BUILDER =
  "coordinate_plane_projections_and_midpoint_builder" as const;

function buildSymbolicMidpointFormulaFigure(
  figureId: string,
  notation: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const vA: CanonicalVertexNode = { id: `${figureId}_vA`, label: "A(x₁, y₁)", position: { x: 1.5, y: 1.8 } };
  const vB: CanonicalVertexNode = { id: `${figureId}_vB`, label: "B(x₂, y₂)", position: { x: 5.2, y: 4.8 } };
  const vM: CanonicalVertexNode = { id: `${figureId}_vM`, label: "M", position: { x: 3.35, y: 3.3 } };
  return {
    figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic: "إحداثيا منتصف قطعة مستقيمة",
    notationLanguage: notation,
    coordinateGrid: {
      enabled: true,
      quadrantMode: "first_quadrant",
      xRange: [0, 6.5],
      yRange: [0, 6],
      showGridLines: true,
      showAxesArrows: true,
      showTickNumbers: false,
    },
    vertices: [vA, vB, vM],
    segments: [
      { id: `${figureId}_sAM`, fromVertexId: vA.id, toVertexId: vM.id, tickMarks: 1 },
      { id: `${figureId}_sMB`, fromVertexId: vM.id, toVertexId: vB.id, tickMarks: 1 },
    ],
    angles: [],
  };
}

function detectDeclaredMidpointIndex(
  norm: string,
  points: readonly ParsedCoordinatePoint[]
): { midIdx: number; endIdx: number; unknownName: string } | null {
  if (points.length < 2) return null;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    const nameEsc = p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const isOriginMid =
      p.x === 0 &&
      p.y === 0 &&
      /(?:نقطة\s*الأصل|O\s*\(\s*0\s*[,،]\s*0\s*\))[^.\n؛;]{0,30}(?:هي\s*)?منتصف/i.test(norm);
    const isNamedMid =
      Boolean(p.name) &&
      new RegExp(
        `${nameEsc}\\s*(?:\\([^)]*\\))?[^.\\n؛;]{0,28}?(?:هي\\s*|يتمركز\\s*(?:تماماً?\\s*)?في\\s*|تقع\\s*في\\s*|مركزها\\s*[^.\\n؛;]{0,18})?منتصف|مركزها\\s*(?:النقطة\\s*)?${nameEsc}`,
        "i"
      ).test(norm);

    if (isOriginMid || isNamedMid) {
      const endIdx = i === 0 ? 1 : 0;
      const candidateLetters: string[] = [];
      const segPairM = norm.match(/منتصف\s*(?:القطعة\s*(?:المستقيمة\s*)?)?([A-Z]{2})\b/i);
      if (segPairM?.[1]) candidateLetters.push(...segPairM[1].toUpperCase().split(""));
      const betweenPairM = norm.match(/بين\s*(?:اللاعبين\s*|النقطتين\s*|الموقعين\s*)?([A-Z])\s*و\s*([A-Z])\b/i);
      if (betweenPairM) candidateLetters.push(betweenPairM[1].toUpperCase(), betweenPairM[2].toUpperCase());
      const askTargetM = norm.match(
        /(?:أوجد|احسب)[^.\n؛;]{0,55}?(?:النقطة|الطرف|اللاعب|الموقع|المحطة|الهدف)\s*([A-Zأ-ي])\b/i
      );
      if (askTargetM?.[1]) candidateLetters.push(askTargetM[1].toUpperCase());

      const midUpper = p.name.toUpperCase();
      const endUpper = points[endIdx].name.toUpperCase();
      const distinct = candidateLetters.find((ch) => ch !== midUpper && ch !== endUpper);
      const unknownName = distinct || (endUpper === "B" ? "A" : "B");
      return { midIdx: i, endIdx, unknownName };
    }
  }
  return null;
}

function buildReverseMidpointFigure(
  figureId: string,
  midPt: ParsedCoordinatePoint,
  endPt: ParsedCoordinatePoint,
  unknownName: string,
  notation: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const ux = Number((2 * midPt.x - endPt.x).toFixed(2));
  const uy = Number((2 * midPt.y - endPt.y).toFixed(2));
  const range = resolveAnalyticGridRange([midPt, endPt, { x: ux, y: uy }], true);

  const vEnd: CanonicalVertexNode = { id: `${figureId}_vEnd`, label: formatAnalyticPtLabel(endPt, notation, "A"), position: { x: endPt.x, y: endPt.y } };
  const vMid: CanonicalVertexNode = { id: `${figureId}_vMid`, label: formatAnalyticPtLabel(midPt, notation, notation === "arabic" ? "م" : "M"), position: { x: midPt.x, y: midPt.y } };
  const vUnk: CanonicalVertexNode = {
    id: `${figureId}_vUnk`,
    label: formatUnknownCoordinateQuestionLabel(unknownName, notation),
    labelKind: "unknown",
    position: { x: ux, y: uy },
  };

  return {
    figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic: "إيجاد أحد طرفي القطعة بمعلومية المنتصف والطرف الآخر",
    notationLanguage: notation,
    coordinateGrid: { enabled: true, ...range, showGridLines: true, showAxesArrows: true, showTickNumbers: true },
    vertices: [vEnd, vMid, vUnk],
    segments: [
      { id: `${figureId}_sEM`, fromVertexId: vEnd.id, toVertexId: vMid.id, tickMarks: 1 },
      { id: `${figureId}_sMU`, fromVertexId: vMid.id, toVertexId: vUnk.id, tickMarks: 1, strokeStyle: "dashed" },
    ],
    angles: [],
  };
}

function buildNumericMidpointOrDivisionFigure(
  figureId: string,
  p1: ParsedCoordinatePoint,
  p2: ParsedCoordinatePoint,
  givensPart: string,
  fullDesc: string,
  notation: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const isFourParts = /أربعة\s*أجزاء\s*متساوية|4\s*أجزاء\s*متساوية/i.test(fullDesc);
  const mx = Number(((p1.x + p2.x) / 2).toFixed(2));
  const my = Number(((p1.y + p2.y) / 2).toFixed(2));
  const range = resolveAnalyticGridRange([p1, p2, { x: mx, y: my }]);
  const v1: CanonicalVertexNode = { id: `${figureId}_vp1`, label: formatAnalyticPtLabel(p1, notation, "A"), position: { x: p1.x, y: p1.y } };
  const v2: CanonicalVertexNode = { id: `${figureId}_vp2`, label: formatAnalyticPtLabel(p2, notation, "B"), position: { x: p2.x, y: p2.y } };

  if (isFourParts) {
    const namedDivs = fullDesc.match(/(?:النقط|النقاط)\s*([A-Z])\s*[,،و]\s*([A-Z])\s*[,،و]\s*([A-Z])\b/);
    const divNames: readonly string[] = namedDivs
      ? [namedDivs[1], namedDivs[2], namedDivs[3]]
      : ["P₁", "P₂", "P₃"];
    const tPts = [0.25, 0.5, 0.75].map((t, i) => ({
      id: `${figureId}_div_${i}`,
      label: formatUnknownCoordinateQuestionLabel(divNames[i], notation),
      labelKind: "unknown" as const,
      position: { x: Number((p1.x + t * (p2.x - p1.x)).toFixed(2)), y: Number((p1.y + t * (p2.y - p1.y)).toFixed(2)) },
    }));
    const chain = [v1, ...tPts, v2];
    const segments: CanonicalSegmentNode[] = [];
    for (let i = 0; i < chain.length - 1; i += 1) {
      segments.push({ id: `${figureId}_dseg_${i}`, fromVertexId: chain[i].id, toVertexId: chain[i + 1].id, tickMarks: 1 });
    }
    return {
      figureId,
      familyId: "analytic_coordinate_family",
      branchId: "triangle_base_general",
      titleArabic: "تقسيم القطعة المستقيمة إلى أربعة أجزاء متساوية",
      notationLanguage: notation,
      coordinateGrid: { enabled: true, ...range, showGridLines: true, showAxesArrows: true, showTickNumbers: true },
      vertices: chain,
      segments,
      angles: [],
    };
  }

  const declaredMidM =
    fullDesc.match(/(?:النقطة|المحطة|الموقع|الحكم)\s*([A-Z])\b[^.\n؛;]{0,30}?منتصف/i) ??
    fullDesc.match(/إحداثي(?:ا|ي|ات)?\s*(?:موقع\s*)?(?:النقطة\s*|المحطة\s*|الحكم\s*)?([A-Z])\b[^.\n؛;]{0,25}?منتصف/i);
  const rawMidName =
    declaredMidM?.[1] && declaredMidM[1] !== p1.name && declaredMidM[1] !== p2.name
      ? declaredMidM[1]
      : /^[\u0621-\u064A]/.test(p1.name)
        ? localizeGeometricVertexLabelSSOT("M", notation)
        : "M";
  const midGivenInPrompt = new RegExp(`[A-Za-zأ-ي]?\\s*\\(\\s*${mx}\\s*[,،]\\s*${my}\\s*\\)`, "i").test(givensPart);
  const vM: CanonicalVertexNode = {
    id: `${figureId}_vM`,
    label: midGivenInPrompt ? `${rawMidName}(${mx}, ${my})` : formatUnknownCoordinateQuestionLabel(rawMidName, notation),
    labelKind: midGivenInPrompt ? "given" : "unknown",
    position: { x: mx, y: my },
  };
  return {
    figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic: `إحداثيا منتصف القطعة ${p1.name}${p2.name}`,
    notationLanguage: notation,
    coordinateGrid: { enabled: true, ...range, showGridLines: true, showAxesArrows: true, showTickNumbers: true },
    vertices: [v1, v2, vM],
    segments: [
      { id: `${figureId}_s1M`, fromVertexId: v1.id, toVertexId: vM.id, tickMarks: 1 },
      { id: `${figureId}_sM2`, fromVertexId: vM.id, toVertexId: v2.id, tickMarks: 1 },
    ],
    angles: [],
  };
}

export function tryBuildParametricCoordinateAnalysisFigure(opts: {
  readonly figureId: string;
  readonly description: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly isWorkedExample?: boolean;
}): CanonicalGeometryFigureIR | undefined {
  const norm = stripMathDelimitersForCoordParsing(opts.description || "");
  if (!norm) return undefined;
  const notation = opts.notationLanguage || "english";

  if (
    !opts.isWorkedExample &&
    (isQuadrantOrAxisIdentificationLeakPrompt(norm) || isDiscretePointsProjectionLeakPrompt(norm))
  ) {
    return undefined;
  }

  const { givensPart } = splitGivensAndAskedTail(norm);
  const givenPts = extractCoordinatePointsIncludingUnnamed(givensPart);
  const allPts = extractCoordinatePointsIncludingUnnamed(norm);
  const points = givenPts.length > 0 ? givenPts : allPts;

  const circleFig = tryBuildCoordinateCircleCenterOrDiameterFigure({
    figureId: opts.figureId,
    cleanDesc: norm,
    points,
    notation,
  });
  if (circleFig) return circleFig;

  const triMedianFig = tryBuildTriangleMedianCoordinateFigure({
    figureId: opts.figureId,
    cleanDesc: norm,
    points,
    notation,
  });
  if (triMedianFig) return triMedianFig;

  const bisectingFig = tryBuildSharedMidpointBisectingSegmentsFigure({
    figureId: opts.figureId,
    cleanDesc: norm,
    points,
    notation,
  });
  if (bisectingFig) return bisectingFig;

  const seqMidFig = tryBuildSequentialCollinearMidpointsFigure({
    figureId: opts.figureId,
    cleanDesc: norm,
    points,
    notation,
  });
  if (seqMidFig) return seqMidFig;

  const isQuadrilateralCoord = /متوازي\s*(?:ال)?أضلاع|مستطيل|مربع|معين|شكل\s*رباعي/i.test(norm);

  if (
    !isQuadrilateralCoord &&
    /(?:إحداثي(?:ا|ي|ات)?\s*(?:نقطة\s*|موقع\s*)?منتصف|منتصف\s*(?:ال)?قطعة|منتصف\s*[A-Za-zأ-ي]{2}\b|نقطة\s*منتصف|منتصف\s*(?:ال)?مسافة|منتصف(?:هما|ها)|تقسم\s*(?:ال)?قطعة|أربعة\s*أجزاء\s*متساوية|تقسيم\s*(?:ال)?قطعة)/i.test(norm)
  ) {
    if (points.length >= 2) {
      const rev = detectDeclaredMidpointIndex(givensPart || norm, points);
      if (rev) {
        return buildReverseMidpointFigure(opts.figureId, points[rev.midIdx], points[rev.endIdx], rev.unknownName, notation);
      }
      return buildNumericMidpointOrDivisionFigure(opts.figureId, points[0], points[1], givensPart, norm, notation);
    }
    if (
      /(?:إحداثي(?:ا|ي)?\s*منتصف\s*(?:ال)?قطعة|مستوى\s*(?:ال)?إحداثي|محور(?:ي)?\s*(?:ال)?إحداثيات|\(\s*[xXyYسص]\s*[,،])/i.test(norm) &&
      !/مثلث|Δ|تقاطع\s*متوسطات|تلاقي\s*متوسطات/i.test(norm)
    ) {
      return buildSymbolicMidpointFormulaFigure(opts.figureId, notation);
    }
  }

  if (/(?:مسقط|إسقاط|اسقاط)/i.test(norm) && points.length >= 1) {
    return buildNumericProjectionFigure(opts.figureId, points, norm, givensPart, notation, opts.isWorkedExample);
  }

  if (/(?:البعد(?:\s*(?:الأفقي|الرأسي))?\s*بين\s*(?:ال)?نقطتين|المسافة(?:\s*(?:الأفقية|الرأسية))?\s*بين\s*(?:ال)?نقطتين)/i.test(norm) && points.length >= 2) {
    return buildDistanceBetweenPointsFigure(opts.figureId, points, norm, notation);
  }

  return undefined;
}
