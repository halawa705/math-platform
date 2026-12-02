/**
 * @file coordinate-triangle-median-and-bisecting-builder.ts
 * @description راسم الدوائر بالمركز وطرف القطر، والمثلث ومتوسطه، والقطعتين المتناصفتين، والتنصيف المتتالي على استقامة واحدة
 * في المستوى الإحداثي بدون تسريب الحل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 295 سطراً).
 */

import type {
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../../ssot/numeral-and-unit-ssot";
import type { ParsedCoordinatePoint } from "./coordinate-plane-polygon-plotter";
import {
  formatAnalyticPtLabel,
  resolveAnalyticGridRange,
} from "./coordinate-plane-distance-and-projection-builder";
import { formatUnknownCoordinateQuestionLabel } from "./coordinate-quadrant-and-projection-leak-guard";

export const MODULE_ID_COORDINATE_TRIANGLE_MEDIAN_AND_BISECTING_BUILDER =
  "coordinate_triangle_median_and_bisecting_builder" as const;

function makeCoordFigure(params: {
  readonly figureId: string;
  readonly titleArabic: string;
  readonly notation: MathNotationLanguage;
  readonly rangePts: readonly { x: number; y: number }[];
  readonly forceFourQuad?: boolean;
  readonly vertices: readonly CanonicalVertexNode[];
  readonly segments: readonly CanonicalSegmentNode[];
  readonly circles?: CanonicalGeometryFigureIR["circles"];
  readonly polygons?: CanonicalGeometryFigureIR["polygons"];
}): CanonicalGeometryFigureIR {
  const range = resolveAnalyticGridRange(params.rangePts, params.forceFourQuad);
  return {
    figureId: params.figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic: params.titleArabic,
    notationLanguage: params.notation,
    coordinateGrid: { enabled: true, ...range, showGridLines: true, showAxesArrows: true, showTickNumbers: true },
    vertices: [...params.vertices],
    segments: [...params.segments],
    angles: [],
    ...(params.circles ? { circles: params.circles } : {}),
    ...(params.polygons ? { polygons: params.polygons } : {}),
  };
}

export function tryBuildCoordinateCircleCenterOrDiameterFigure(opts: {
  readonly figureId: string;
  readonly cleanDesc: string;
  readonly points: readonly ParsedCoordinatePoint[];
  readonly notation: MathNotationLanguage;
}): CanonicalGeometryFigureIR | undefined {
  const { figureId, cleanDesc, points, notation } = opts;
  if (!/دائرة/i.test(cleanDesc) || !/(?:قطر|مركز)/i.test(cleanDesc) || points.length < 2) {
    return undefined;
  }

  let centerIdx = -1;
  for (let i = 0; i < points.length; i += 1) {
    const nm = points[i].name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (nm && new RegExp(`(?:مركزها|مركز\\s*الدائرة)\\s*(?:هو\\s*)?(?:النقطة\\s*)?${nm}\\b`, "i").test(cleanDesc)) {
      centerIdx = i;
      break;
    }
  }

  if (centerIdx >= 0) {
    const centerPt = points[centerIdx];
    const endPt = points[centerIdx === 0 ? 1 : 0];
    const ux = Number((2 * centerPt.x - endPt.x).toFixed(2));
    const uy = Number((2 * centerPt.y - endPt.y).toFixed(2));
    const radius = Math.hypot(endPt.x - centerPt.x, endPt.y - centerPt.y);
    if (radius <= 1e-6) return undefined;

    const diamNameMatch = cleanDesc.match(/\b([A-Z]{2})\s*(?:قطر|قطراً)/i);
    const askPtMatch = cleanDesc.match(/(?:أوجد|احسب)[\s\S]{0,40}?النقطة\s*([A-Zأ-ي])/i);
    let unknownName = askPtMatch?.[1] ?? "";
    if (!unknownName && diamNameMatch?.[1]) {
      const [c1, c2] = diamNameMatch[1].split("");
      unknownName = c1 === endPt.name ? c2 : c1;
    }
    if (!unknownName || unknownName === centerPt.name || unknownName === endPt.name) {
      unknownName = endPt.name === "B" ? "A" : "B";
    }

    const vEnd: CanonicalVertexNode = { id: `${figureId}_cend`, label: formatAnalyticPtLabel(endPt, notation, "A"), position: { x: endPt.x, y: endPt.y } };
    const vCenter: CanonicalVertexNode = { id: `${figureId}_ccen`, label: formatAnalyticPtLabel(centerPt, notation, "M"), position: { x: centerPt.x, y: centerPt.y } };
    const vUnk: CanonicalVertexNode = { id: `${figureId}_cunk`, label: formatUnknownCoordinateQuestionLabel(unknownName, notation), labelKind: "unknown", position: { x: ux, y: uy } };

    return makeCoordFigure({
      figureId,
      titleArabic: "دائرة معلوم مركزها وأحد طرفي قطرها",
      notation,
      rangePts: [centerPt, endPt, { x: ux, y: uy }, { x: centerPt.x - radius, y: centerPt.y - radius }, { x: centerPt.x + radius, y: centerPt.y + radius }],
      forceFourQuad: true,
      vertices: [vEnd, vCenter, vUnk],
      segments: [
        { id: `${figureId}_cr1`, fromVertexId: vEnd.id, toVertexId: vCenter.id, strokeStyle: "solid", tickMarks: 1 },
        { id: `${figureId}_cr2`, fromVertexId: vCenter.id, toVertexId: vUnk.id, strokeStyle: "dashed", tickMarks: 1 },
      ],
      circles: [{ id: `${figureId}_circle`, centerVertexId: vCenter.id, radius }],
    });
  }

  const p1 = points[0];
  const p2 = points[1];
  const cx = (p1.x + p2.x) / 2;
  const cy = (p1.y + p2.y) / 2;
  const radius = Math.hypot(p2.x - p1.x, p2.y - p1.y) / 2;
  if (radius <= 1e-6) return undefined;

  const v1: CanonicalVertexNode = { id: `${figureId}_d1`, label: formatAnalyticPtLabel(p1, notation, "A"), position: { x: p1.x, y: p1.y } };
  const v2: CanonicalVertexNode = { id: `${figureId}_d2`, label: formatAnalyticPtLabel(p2, notation, "B"), position: { x: p2.x, y: p2.y } };
  const vCenter: CanonicalVertexNode = { id: `${figureId}_dcen`, label: formatUnknownCoordinateQuestionLabel("M", notation), labelKind: "unknown", position: { x: cx, y: cy } };

  return makeCoordFigure({
    figureId,
    titleArabic: "دائرة قطرها في المستوى الإحداثي",
    notation,
    rangePts: [p1, p2, { x: cx - radius, y: cy - radius }, { x: cx + radius, y: cy + radius }],
    forceFourQuad: p1.x < 0 || p1.y < 0 || p2.x < 0 || p2.y < 0,
    vertices: [v1, v2, vCenter],
    segments: [
      { id: `${figureId}_ds1`, fromVertexId: v1.id, toVertexId: vCenter.id, strokeStyle: "solid", tickMarks: 1 },
      { id: `${figureId}_ds2`, fromVertexId: vCenter.id, toVertexId: v2.id, strokeStyle: "solid", tickMarks: 1 },
    ],
    circles: [{ id: `${figureId}_circle`, centerVertexId: vCenter.id, radius }],
  });
}

export function tryBuildTriangleMedianCoordinateFigure(opts: {
  readonly figureId: string;
  readonly cleanDesc: string;
  readonly points: readonly ParsedCoordinatePoint[];
  readonly notation: MathNotationLanguage;
}): CanonicalGeometryFigureIR | undefined {
  const { figureId, cleanDesc, points, notation } = opts;
  if (points.length !== 3 || !/(?:مثلث|Δ)/i.test(cleanDesc) || !/منتصف/i.test(cleanDesc)) {
    return undefined;
  }

  const byName = new Map(points.map((p, idx) => [p.name.toUpperCase(), idx]));
  const midMatch = cleanDesc.match(/(?:النقطة\s+)?([A-Za-z])\s*(?:هي\s*)?منتصف\s*(?:الضلع\s*|القطعة\s*)?([A-Za-z]{2})\b/i);
  const sideChars = midMatch?.[2]?.toUpperCase().split("") ?? [points[1].name.toUpperCase(), points[2].name.toUpperCase()];
  const iA = byName.get(sideChars[0]) ?? 1;
  const iB = byName.get(sideChars[1]) ?? 2;
  const iOpp = [0, 1, 2].find((i) => i !== iA && i !== iB) ?? 0;

  const pOpp = points[iOpp];
  const pS1 = points[iA];
  const pS2 = points[iB];
  const dPos = { x: Number(((pS1.x + pS2.x) / 2).toFixed(2)), y: Number(((pS1.y + pS2.y) / 2).toFixed(2)) };
  const midLabelName = midMatch?.[1]?.toUpperCase() || "D";

  const vOpp: CanonicalVertexNode = { id: `${figureId}_tOpp`, label: formatAnalyticPtLabel(pOpp, notation, "A"), position: { x: pOpp.x, y: pOpp.y } };
  const vS1: CanonicalVertexNode = { id: `${figureId}_tS1`, label: formatAnalyticPtLabel(pS1, notation, "B"), position: { x: pS1.x, y: pS1.y } };
  const vS2: CanonicalVertexNode = { id: `${figureId}_tS2`, label: formatAnalyticPtLabel(pS2, notation, "C"), position: { x: pS2.x, y: pS2.y } };
  const vD: CanonicalVertexNode = { id: `${figureId}_tD`, label: formatUnknownCoordinateQuestionLabel(midLabelName, notation), labelKind: "unknown", position: dPos };

  const vertices: CanonicalVertexNode[] = [vOpp, vS1, vS2, vD];
  for (const mMatch of cleanDesc.matchAll(
    /(?:النقطة\s*)?([A-Za-z])\s*(?:هي\s*)?منتصف\s*(?:القطعة\s*(?:المستقيمة\s*)?(?:المتوسطة\s*)?)?([A-Za-z]{2})\b/gi
  )) {
    const ptChar = mMatch[1].toUpperCase();
    const segChars = mMatch[2].toUpperCase();
    if (ptChar !== midLabelName && segChars.includes(pOpp.name.toUpperCase()) && segChars.includes(midLabelName)) {
      vertices.push({
        id: `${figureId}_tM`,
        label: formatUnknownCoordinateQuestionLabel(ptChar, notation),
        labelKind: "unknown",
        position: { x: Number(((pOpp.x + dPos.x) / 2).toFixed(2)), y: Number(((pOpp.y + dPos.y) / 2).toFixed(2)) },
      });
      break;
    }
  }

  return makeCoordFigure({
    figureId,
    titleArabic: "المثلث ومتوسطه في المستوى الإحداثي",
    notation,
    rangePts: [pOpp, pS1, pS2],
    vertices,
    segments: [
      { id: `${figureId}_ts1`, fromVertexId: vOpp.id, toVertexId: vS1.id },
      { id: `${figureId}_ts2`, fromVertexId: vOpp.id, toVertexId: vS2.id },
      { id: `${figureId}_tb1`, fromVertexId: vS1.id, toVertexId: vD.id, tickMarks: 1 },
      { id: `${figureId}_tb2`, fromVertexId: vD.id, toVertexId: vS2.id, tickMarks: 1 },
      { id: `${figureId}_tmed`, fromVertexId: vOpp.id, toVertexId: vD.id, strokeStyle: "dashed" },
    ],
    polygons: [[vOpp.id, vS1.id, vS2.id]],
  });
}

export function tryBuildSharedMidpointBisectingSegmentsFigure(opts: {
  readonly figureId: string;
  readonly cleanDesc: string;
  readonly points: readonly ParsedCoordinatePoint[];
  readonly notation: MathNotationLanguage;
}): CanonicalGeometryFigureIR | undefined {
  const { figureId, cleanDesc, points, notation } = opts;
  if (
    points.length !== 3 ||
    /مثلث|متوازي|مستطيل|معين|مربع|شكل\s*رباعي/i.test(cleanDesc) ||
    !/(?:نفسها\s*منتصف|هي\s*أيضاً\s*منتصف|ينصف\s*كل\s*منهما)/i.test(cleanDesc)
  ) {
    return undefined;
  }

  const segMatches = [...cleanDesc.matchAll(/منتصف\s*(?:القطعة\s*(?:المستقيمة\s*)?)?([A-Z]{2})\b/gi)];
  if (segMatches.length < 2) return undefined;
  const seg1 = segMatches[0][1].toUpperCase();
  const seg2 = segMatches[1][1].toUpperCase();

  const pA = points.find((p) => p.name.toUpperCase() === seg1[0]);
  const pB = points.find((p) => p.name.toUpperCase() === seg1[1]);
  const pC = points.find((p) => !seg1.includes(p.name.toUpperCase()));
  if (!pA || !pB || !pC) return undefined;

  const mx = Number(((pA.x + pB.x) / 2).toFixed(2));
  const my = Number(((pA.y + pB.y) / 2).toFixed(2));
  const dx = Number((2 * mx - pC.x).toFixed(2));
  const dy = Number((2 * my - pC.y).toFixed(2));
  const unkName = (seg2[0] === pC.name.toUpperCase() ? seg2[1] : seg2[0]) || "D";
  const midName = cleanDesc.match(/النقطة\s*([A-Z])\s*[^.\n؛;]{0,20}منتصف/i)?.[1]?.toUpperCase() || "M";

  const vA: CanonicalVertexNode = { id: `${figureId}_bA`, label: formatAnalyticPtLabel(pA, notation, "A"), position: { x: pA.x, y: pA.y } };
  const vB: CanonicalVertexNode = { id: `${figureId}_bB`, label: formatAnalyticPtLabel(pB, notation, "B"), position: { x: pB.x, y: pB.y } };
  const vC: CanonicalVertexNode = { id: `${figureId}_bC`, label: formatAnalyticPtLabel(pC, notation, "C"), position: { x: pC.x, y: pC.y } };
  const vM: CanonicalVertexNode = { id: `${figureId}_bM`, label: formatUnknownCoordinateQuestionLabel(midName, notation), labelKind: "unknown", position: { x: mx, y: my } };
  const vD: CanonicalVertexNode = { id: `${figureId}_bD`, label: formatUnknownCoordinateQuestionLabel(unkName, notation), labelKind: "unknown", position: { x: dx, y: dy } };

  return makeCoordFigure({
    figureId,
    titleArabic: "قطعتان متناصفتان في نقطة واحدة",
    notation,
    rangePts: [pA, pB, pC, { x: dx, y: dy }],
    forceFourQuad: true,
    vertices: [vA, vB, vC, vM, vD],
    segments: [
      { id: `${figureId}_bs1`, fromVertexId: vA.id, toVertexId: vM.id, tickMarks: 1 },
      { id: `${figureId}_bs2`, fromVertexId: vM.id, toVertexId: vB.id, tickMarks: 1 },
      { id: `${figureId}_bs3`, fromVertexId: vC.id, toVertexId: vM.id },
      { id: `${figureId}_bs4`, fromVertexId: vM.id, toVertexId: vD.id, strokeStyle: "dashed" },
    ],
  });
}

export function tryBuildSequentialCollinearMidpointsFigure(opts: {
  readonly figureId: string;
  readonly cleanDesc: string;
  readonly points: readonly ParsedCoordinatePoint[];
  readonly notation: MathNotationLanguage;
}): CanonicalGeometryFigureIR | undefined {
  const { figureId, cleanDesc, points, notation } = opts;
  if (points.length !== 2) return undefined;

  const matches = [
    ...cleanDesc.matchAll(/(?:النقطة\s*)?([A-Z])\s*(?:هي\s*)?منتصف\s*(?:القطعة\s*(?:المستقيمة\s*)?)?([A-Z]{2})\b/gi),
  ];
  if (matches.length < 2) return undefined;

  const m1 = matches[0][1].toUpperCase();
  const seg1 = matches[0][2].toUpperCase();
  const m2 = matches[1][1].toUpperCase();
  const seg2 = matches[1][2].toUpperCase();

  const tMap = new Map<string, number>([[seg1[0], 0], [seg1[1], 1], [m1, 0.5]]);
  const s2a = tMap.get(seg2[0]);
  const s2b = tMap.get(seg2[1]);
  if (s2a === undefined || s2b === undefined) return undefined;
  tMap.set(m2, (s2a + s2b) / 2);

  const p0 = points[0];
  const p1 = points[1];
  const t0 = tMap.get(p0.name.toUpperCase());
  const t1 = tMap.get(p1.name.toUpperCase());
  if (t0 === undefined || t1 === undefined || Math.abs(t1 - t0) < 1e-6) return undefined;

  const lerp = (t: number) => ({
    x: Number((p0.x + ((t - t0) / (t1 - t0)) * (p1.x - p0.x)).toFixed(2)),
    y: Number((p0.y + ((t - t0) / (t1 - t0)) * (p1.y - p0.y)).toFixed(2)),
  });

  const positions = [...tMap.entries()].sort((a, b) => a[1] - b[1]).map(([letter, t]) => ({ letter, pos: lerp(t) }));
  const vertices: CanonicalVertexNode[] = positions.map(({ letter, pos }, idx) => {
    const known = points.find((pt) => pt.name.toUpperCase() === letter);
    return known
      ? { id: `${figureId}_seq_${idx}`, label: formatAnalyticPtLabel(known, notation, letter), position: pos }
      : { id: `${figureId}_seq_${idx}`, label: formatUnknownCoordinateQuestionLabel(letter, notation), labelKind: "unknown", position: pos };
  });

  const segments: CanonicalSegmentNode[] = [];
  for (let i = 0; i < vertices.length - 1; i += 1) {
    segments.push({
      id: `${figureId}_sseq_${i}`,
      fromVertexId: vertices[i].id,
      toVertexId: vertices[i + 1].id,
      strokeStyle: vertices[i].labelKind === "unknown" && vertices[i + 1].labelKind === "unknown" ? "dashed" : "solid",
      tickMarks: 1,
    });
  }

  return makeCoordFigure({
    figureId,
    titleArabic: "تنصيف متتالٍ على قطعة مستقيمة",
    notation,
    rangePts: positions.map((item) => item.pos),
    forceFourQuad: positions.some((item) => item.pos.x < 0 || item.pos.y < 0),
    vertices,
    segments,
  });
}
