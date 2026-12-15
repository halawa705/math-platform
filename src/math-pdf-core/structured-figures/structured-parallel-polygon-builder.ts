/**
 * @file structured-parallel-polygon-builder.ts
 * @description الباني المتقدم لقوالب التوازي والقاطع (`parallel_transversal`) والمضلعات المنتظمة
 * وإضافاتها (`polygon_regular`: الشعاع الخارجي، المربع الملاصق، وامتدادات الأضلاع).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type {
  ParallelTransversalFigureSpec,
  PolygonRegularFigureSpec,
} from "./structured-figure-spec-ssot";
import { solveGeometryConstructions } from "./structured-geometry-constructions-solver";
import {
  parseEdgeLengthLabel,
  resolveSideDefaultUnit,
} from "./structured-geometry-segment-splitter-helper";
import { buildStructuredThalesParallelLinesIR } from "./structured-thales-parallel-lines-builder";

export const MODULE_ID_STRUCTURED_PARALLEL_POLYGON_BUILDER =
  "structured_parallel_polygon_builder" as const;

const ANGLE_POS_SPEC: Readonly<Record<string, readonly ["i1" | "i2", string, string]>> = {
  interior_top: ["i1", "__l1_r", "__i2"],
  interior_bottom: ["i2", "__l2_r", "__i1"],
  alt_1: ["i1", "__l1_l", "__i2"],
  alternate_1: ["i1", "__l1_l", "__i2"],
  alt_2: ["i2", "__l2_r", "__i1"],
  alternate_2: ["i2", "__l2_r", "__i1"],
  corresponding_1: ["i1", "__l1_r", "__t_t"],
  corresponding_2: ["i2", "__l2_r", "__i1"],
  top_right_ext: ["i1", "__l1_r", "__t_t"],
  top_right: ["i1", "__l1_r", "__t_t"],
  top_left_ext: ["i1", "__l1_l", "__t_t"],
  top_left: ["i1", "__l1_l", "__t_t"],
  top_right_int: ["i1", "__l1_r", "__i2"],
  top_left_int: ["i1", "__l1_l", "__i2"],
  bottom_right_int: ["i2", "__l2_r", "__i1"],
  bottom_right: ["i2", "__l2_r", "__i1"],
  bottom_left_int: ["i2", "__l2_l", "__i1"],
  bottom_left: ["i2", "__l2_l", "__i1"],
  bottom_right_ext: ["i2", "__l2_r", "__t_b"],
  bottom_left_ext: ["i2", "__l2_l", "__t_b"],
};

export function buildStructuredParallelTransversalIR(
  spec: ParallelTransversalFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  if (
    (spec.transversals && Object.keys(spec.transversals).length > 0) ||
    (spec.parallelLineLabels && spec.parallelLineLabels.length >= 3)
  ) {
    return buildStructuredThalesParallelLinesIR(spec, figureId, notationLanguage);
  }
  const [l1a, l1b] = spec.line1Labels ?? ["A", "B"];
  const [l2a, l2b] = spec.line2Labels ?? ["C", "D"];
  const [t1, t2] = spec.transversalLabels ?? ["E", "F"];
  const sharedA = l1a && (t1 === l1a || t2 === l1a);
  const sharedC = l2a && (t1 === l2a || t2 === l2a);
  const [defI1, defI2] = spec.intersectionLabels ?? [sharedA ? l1a : "M", sharedC ? l2a : "N"];

  const hasExplicitGivenDeg =
    spec.givenAngleDeg !== undefined &&
    Number.isFinite(spec.givenAngleDeg) &&
    spec.givenAngleDeg > 5 &&
    spec.givenAngleDeg < 175;
  const deg = hasExplicitGivenDeg ? (spec.givenAngleDeg as number) : 60;
  const rad = (deg * Math.PI) / 180;
  const dy = 3.6;
  const dxShift = Math.abs(Math.cos(rad)) < 0.08 ? 0 : dy / Math.tan(rad);
  const halfShift = dxShift / 2;

  const isNamedLinesOnly = !l1b && !l2b && !t2;
  const vertices: CanonicalVertexNode[] = [
    { id: "__l1_l", label: sharedA || isNamedLinesOnly ? "" : l1a, position: { x: -4.5, y: dy / 2 }, hideVertexDot: true },
    { id: "__l1_r", label: isNamedLinesOnly ? l1a : l1b, position: { x: 4.5, y: dy / 2 }, hideVertexDot: true },
    { id: "__l2_l", label: sharedC || isNamedLinesOnly ? "" : l2a, position: { x: -4.5, y: -dy / 2 }, hideVertexDot: true },
    { id: "__l2_r", label: isNamedLinesOnly ? l2a : l2b, position: { x: 4.5, y: -dy / 2 }, hideVertexDot: true },
    { id: "__i1", label: isNamedLinesOnly ? "" : defI1, position: { x: Number(halfShift.toFixed(3)), y: dy / 2 }, hideVertexDot: isNamedLinesOnly },
    { id: "__i2", label: isNamedLinesOnly ? "" : defI2, position: { x: Number((-halfShift).toFixed(3)), y: -dy / 2 }, hideVertexDot: isNamedLinesOnly },
    { id: "__t_t", label: sharedA || sharedC ? "" : t1, position: { x: Number((halfShift + dxShift * 0.45).toFixed(3)), y: dy * 0.95 }, hideVertexDot: true },
    { id: "__t_b", label: sharedA || sharedC || isNamedLinesOnly ? "" : t2, position: { x: Number((-halfShift - dxShift * 0.45).toFixed(3)), y: -dy * 0.95 }, hideVertexDot: true },
  ];

  const segments: CanonicalSegmentNode[] = [
    { id: `${figureId}_l1`, fromVertexId: "__l1_l", toVertexId: "__l1_r", isLine: true, arrowAtStart: true, arrowAtEnd: true, parallelArrows: 1 },
    { id: `${figureId}_l2`, fromVertexId: "__l2_l", toVertexId: "__l2_r", isLine: true, arrowAtStart: true, arrowAtEnd: true, parallelArrows: 1 },
    { id: `${figureId}_tr`, fromVertexId: "__t_b", toVertexId: "__t_t", isLine: true, arrowAtStart: true, arrowAtEnd: true },
  ];

  const angles: CanonicalAngleNode[] = [];
  const entries = Object.entries(spec.angleLabels ?? {});
  if (entries.length > 0) {
    entries.forEach(([posKey, label], idx) => {
      const target = ANGLE_POS_SPEC[posKey] ?? (idx === 0 ? ANGLE_POS_SPEC.interior_top : ANGLE_POS_SPEC.interior_bottom);
      const vertexId = target[0] === "i1" ? "__i1" : "__i2";
      angles.push({
        id: `${figureId}_ang_${idx}`,
        vertexId,
        arm1VertexId: target[1],
        arm2VertexId: target[2],
        degreesLabel: label,
        labelKind: label.includes("؟") || label.includes("?") ? "unknown" : "given",
      });
    });
  } else if (hasExplicitGivenDeg) {
    angles.push(
      { id: `${figureId}_ang_given`, vertexId: "__i1", arm1VertexId: "__l1_r", arm2VertexId: "__t_t", degrees: deg, degreesLabel: `${deg}°`, labelKind: "given" },
      { id: `${figureId}_ang_asked`, vertexId: "__i2", arm1VertexId: "__l2_r", arm2VertexId: "__i1", degreesLabel: "؟", labelKind: "unknown" }
    );
  }

  const baseTitle = spec.title || "مستقيمان متوازيان وقاطع";
  const isSchematicOnly = !hasExplicitGivenDeg && entries.length === 0;
  const titleArabic =
    isSchematicOnly && !baseTitle.includes("غير مرسوم بمقياس رسم")
      ? `${baseTitle} (غير مرسوم بمقياس رسم)`
      : baseTitle;

  return {
    figureId,
    familyId: "quadrilateral_family",
    branchId: "quad_parallelogram_diagonals",
    titleArabic,
    notationLanguage,
    vertices,
    segments,
    angles,
  };
}

export function buildStructuredPolygonRegularIR(
  spec: PolygonRegularFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  contextPromptArabic?: string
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

  const posMap = new Map(vertices.map((v) => [v.id, v.position]));
  const parsedSideLen = spec.sideLength !== undefined ? parseEdgeLengthLabel(spec.sideLength) : undefined;
  const resolvedUnit = parsedSideLen
    ? resolveSideDefaultUnit({ value: parsedSideLen.value, explicitUnit: parsedSideLen.unit, contextPromptArabic })
    : undefined;
  const segments: CanonicalSegmentNode[] = polyIds.map((id, idx) => ({
    id: `${figureId}_e${idx}`,
    fromVertexId: id,
    toVertexId: polyIds[(idx + 1) % n],
    tickMarks: 1,
    lengthLabel:
      idx === 0 && parsedSideLen
        ? { value: parsedSideLen.value, ...(resolvedUnit ? { unit: resolvedUnit } : {}), labelKind: parsedSideLen.labelKind }
        : undefined,
  }));
  const angles: CanonicalAngleNode[] = [];

  // 1. الشعاع الخارجي مثل "CF"
  if (spec.exteriorRay && spec.exteriorRay.length >= 2) {
    const baseId = spec.exteriorRay[0];
    const tipId = spec.exteriorRay[1];
    const idx = polyIds.indexOf(baseId);
    if (idx !== -1 && !posMap.has(tipId)) {
      const prevId = polyIds[(idx - 1 + n) % n];
      const pPrev = posMap.get(prevId)!;
      const pBase = posMap.get(baseId)!;
      const len = Math.hypot(pBase.x - pPrev.x, pBase.y - pPrev.y) || 1;
      const tipPos = {
        x: Number((pBase.x + ((pBase.x - pPrev.x) / len) * 3.0).toFixed(3)),
        y: Number((pBase.y + ((pBase.y - pPrev.y) / len) * 3.0).toFixed(3)),
      };
      vertices.push({ id: tipId, label: tipId, position: tipPos, hideVertexDot: true });
      posMap.set(tipId, tipPos);
      segments.push({ id: `${figureId}_ext_${tipId}`, fromVertexId: baseId, toVertexId: tipId, isRay: true, arrowAtEnd: true });
    }
  }

  // 2. المربع الملاصق لأحد الأضلاع مثل ["H","G","I","J"]
  if (spec.attachedSquare && spec.attachedSquare.length === 4) {
    const existing = spec.attachedSquare.filter((id) => posMap.has(id));
    const added = spec.attachedSquare.filter((id) => !posMap.has(id));
    if (existing.length === 2 && added.length === 2) {
      const [hId, gId] = existing;
      const [iId, jId] = added;
      const pH = posMap.get(hId)!;
      const pG = posMap.get(gId)!;
      const dx = pG.x - pH.x;
      const dy = pG.y - pH.y;
      let nx = -dy;
      let ny = dx;
      const midX = (pH.x + pG.x) / 2;
      const midY = (pH.y + pG.y) / 2;
      if (nx * midX + ny * midY < 0) { nx = -nx; ny = -ny; }
      const pI = { x: Number((pG.x + nx).toFixed(3)), y: Number((pG.y + ny).toFixed(3)) };
      const pJ = { x: Number((pH.x + nx).toFixed(3)), y: Number((pH.y + ny).toFixed(3)) };
      vertices.push({ id: iId, label: iId, position: pI }, { id: jId, label: jId, position: pJ });
      posMap.set(iId, pI);
      posMap.set(jId, pJ);
      segments.push(
        { id: `${figureId}_sq1`, fromVertexId: gId, toVertexId: iId, tickMarks: 1 },
        { id: `${figureId}_sq2`, fromVertexId: iId, toVertexId: jId, tickMarks: 1 },
        { id: `${figureId}_sq3`, fromVertexId: jId, toVertexId: hId, tickMarks: 1 }
      );
      angles.push({ id: `${figureId}_sq_rt`, vertexId: gId, arm1VertexId: hId, arm2VertexId: iId, isRightAngle: true, degrees: 90 });
    }
  }

  // 3. امتدادات ضلعين خارجيين يتقاطعان في نقطة مثل [["F","A","G"],["C","B","G"]]
  if (spec.extensions && spec.extensions.length === 2) {
    const [e1, e2] = spec.extensions;
    if (e1.length === 3 && e2.length === 3 && e1[2] === e2[2] && !posMap.has(e1[2])) {
      const basePts: Record<string, readonly [number, number]> = {};
      for (const [k, p] of posMap.entries()) basePts[k] = [p.x, p.y];
      const solved = solveGeometryConstructions(basePts, [{ op: "intersect_lines", id: e1[2], a1: e1[0], a2: e1[1], b1: e2[0], b2: e2[1] }]);
      const inter = solved.pointsMap.get(e1[2]);
      if (inter) {
        vertices.push({ id: e1[2], label: e1[2], position: inter });
        posMap.set(e1[2], inter);
        segments.push(
          { id: `${figureId}_x1`, fromVertexId: e1[1], toVertexId: e1[2], strokeStyle: "dashed" },
          { id: `${figureId}_x2`, fromVertexId: e2[1], toVertexId: e2[2], strokeStyle: "dashed" }
        );
      }
    }
  }

  // 4. زوايا المضلع (بأحرف ثلاثية أو حرف واحد)
  for (const [key, rawVal] of Object.entries(spec.angles ?? {})) {
    const k = key.trim();
    const label = String(rawVal).trim();
    if (k.length === 3 && posMap.has(k[0]) && posMap.has(k[1]) && posMap.has(k[2])) {
      angles.push({ id: `${figureId}_pa_${k}`, vertexId: k[1], arm1VertexId: k[0], arm2VertexId: k[2], degreesLabel: label, labelKind: label.includes("؟") ? "unknown" : "given" });
    } else if (k.length === 1 && polyIds.includes(k)) {
      const i = polyIds.indexOf(k);
      angles.push({ id: `${figureId}_pa_${k}`, vertexId: k, arm1VertexId: polyIds[(i - 1 + n) % n], arm2VertexId: polyIds[(i + 1) % n], degreesLabel: label, labelKind: label.includes("؟") ? "unknown" : "given" });
    }
  }

  return {
    figureId,
    familyId: "quadrilateral_family",
    branchId: "quad_rectangle_square_rhombus",
    titleArabic: spec.title || `مضلع منتظم ذو ${n} أضلاع`,
    notationLanguage,
    vertices,
    segments,
    angles,
    polygons: [polyIds],
  };
}
