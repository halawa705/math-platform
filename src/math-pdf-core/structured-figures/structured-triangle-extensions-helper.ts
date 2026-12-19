/**
 * @file structured-triangle-extensions-helper.ts
 * @description مساعد إضافات المثلث والمضلع الرباعي: ينفذ الارتفاع (`altitudeFrom`)، والقطعة بين
 * المنتصفين (`midsegment`)، والمستقيم الموازي (`parallelCut`)، ومنصف الزاوية (`bisectorFrom`)،
 * وامتداد الزاوية الخارجة (`exteriorAt`)، بالإضافة إلى أي إنشاءات وقطع وزوايا إضافية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 170 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { solveGeometryConstructions } from "./structured-geometry-constructions-solver";
import { resolveSideDefaultUnit } from "./structured-geometry-segment-splitter-helper";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import type {
  GeometrySceneAngleSpec,
  GeometrySceneConstructionNode,
  GeometrySceneSegmentSpec,
} from "./structured-geometry-scene-spec-types";

export const MODULE_ID_STRUCTURED_TRIANGLE_EXTENSIONS_HELPER =
  "structured_triangle_extensions_helper" as const;

const nextFreeLabel = (used: Set<string>, candidates: readonly string[]): string => {
  for (const c of candidates) {
    if (!used.has(c)) {
      used.add(c);
      return c;
    }
  }
  const fallback = `P${used.size + 1}`;
  used.add(fallback);
  return fallback;
};

function parseParallelCutRatioFromSides(
  vA: string,
  vB: string,
  vC: string,
  c1: string,
  c2: string,
  sides?: Readonly<Record<string, number | string>>
): number {
  if (!sides) return 0.48;
  const numOf = (a: string, b: string): number | undefined => {
    const raw = sides[`${a}${b}`] ?? sides[`${b}${a}`];
    if (raw === undefined) return undefined;
    const clean = toWesternNumeralsSSOT(String(raw)).replace(/(سم²|سم|م|مم|كم)/g, "").trim();
    return /^\d+(?:\.\d+)?$/.test(clean) ? Number(clean) : undefined;
  };
  const clampR = (r: number) => Math.max(0.25, Math.min(0.78, Number(r.toFixed(3))));
  const topL = numOf(vA, c1);
  const botL = numOf(c1, vB);
  const fullL = numOf(vA, vB);
  if (topL && botL && topL + botL > 0) return clampR(topL / (topL + botL));
  if (topL && fullL && fullL > topL) return clampR(topL / fullL);
  const topR = numOf(vA, c2);
  const botR = numOf(c2, vC);
  const fullR = numOf(vA, vC);
  if (topR && botR && topR + botR > 0) return clampR(topR / (topR + botR));
  if (topR && fullR && fullR > topR) return clampR(topR / fullR);
  const cutLen = numOf(c1, c2);
  const baseLen = numOf(vB, vC);
  if (cutLen && baseLen && baseLen > cutLen) return clampR(cutLen / baseLen);
  return 0.48;
}

export function applyTriangleCompositeExtensions(params: {
  readonly figureId: string;
  readonly triVerts: readonly [string, string, string];
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
  readonly angles: CanonicalAngleNode[];
  readonly sides?: Readonly<Record<string, number | string>>;
  readonly altitudeFrom?: string;
  readonly midsegment?: readonly [string, string];
  readonly parallelCut?: readonly [string, string];
  readonly bisectorFrom?: string;
  readonly exteriorAt?: string;
  readonly exteriorRayTip?: string;
  readonly constructions?: readonly GeometrySceneConstructionNode[];
  readonly extraSegments?: readonly GeometrySceneSegmentSpec[];
  readonly extraAngles?: readonly GeometrySceneAngleSpec[];
}): void {
  const { figureId, triVerts: [vA, vB, vC], vertices, segments, angles } = params;
  const used = new Set(vertices.map((v) => v.id));
  const extraConstructions: GeometrySceneConstructionNode[] = [];
  const basePoints: Record<string, readonly [number, number]> = {};
  for (const v of vertices) basePoints[v.id] = [v.position.x, v.position.y];

  const oppositePair = (v: string): readonly [string, string] | null =>
    v === vA ? [vB, vC] : v === vB ? [vA, vC] : v === vC ? [vA, vB] : null;

  if (params.altitudeFrom) {
    const opp = oppositePair(params.altitudeFrom);
    if (opp) {
      const foot = nextFreeLabel(used, ["H", "D", "E", "N"]);
      extraConstructions.push({ op: "foot_perpendicular", id: foot, from: params.altitudeFrom, lineA: opp[0], lineB: opp[1] });
      segments.push({ id: `${figureId}_alt`, fromVertexId: params.altitudeFrom, toVertexId: foot, strokeStyle: "dashed" });
      angles.push({ id: `${figureId}_alt_rt`, vertexId: foot, arm1VertexId: opp[1], arm2VertexId: params.altitudeFrom, isRightAngle: true, degrees: 90 });
    }
  }

  if (params.midsegment) {
    const [m1, m2] = params.midsegment;
    extraConstructions.push(
      { op: "midpoint", id: m1, from: vA, to: vB },
      { op: "midpoint", id: m2, from: vA, to: vC }
    );
    used.add(m1);
    used.add(m2);
    segments.push({ id: `${figureId}_midseg`, fromVertexId: m1, toVertexId: m2, parallelArrows: 1 });
  }

  if (params.parallelCut) {
    const [c1, c2] = params.parallelCut;
    const cutRatio = parseParallelCutRatioFromSides(vA, vB, vC, c1, c2, params.sides);
    extraConstructions.push(
      { op: "point_on_segment", id: c1, from: vA, to: vB, ratio: cutRatio },
      { op: "point_on_segment", id: c2, from: vA, to: vC, ratio: cutRatio }
    );
    used.add(c1);
    used.add(c2);
    segments.push({ id: `${figureId}_parcut`, fromVertexId: c1, toVertexId: c2, parallelArrows: 1 });
  }

  if (params.bisectorFrom) {
    const opp = oppositePair(params.bisectorFrom);
    if (opp) {
      const hit = nextFreeLabel(used, ["E", "D", "K", "F"]);
      extraConstructions.push({
        op: "bisector_point",
        id: hit,
        vertex: params.bisectorFrom,
        arm1: opp[0],
        arm2: opp[1],
        toOppositeSegment: true,
      });
      segments.push({ id: `${figureId}_bis`, fromVertexId: params.bisectorFrom, toVertexId: hit, strokeStyle: "dashed" });
      angles.push(
        { id: `${figureId}_bis_a1`, vertexId: params.bisectorFrom, arm1VertexId: opp[0], arm2VertexId: hit, arcCount: 1 },
        { id: `${figureId}_bis_a2`, vertexId: params.bisectorFrom, arm1VertexId: hit, arm2VertexId: opp[1], arcCount: 1 }
      );
    }
  }

  if (params.exteriorAt) {
    const opp = oppositePair(params.exteriorAt);
    if (opp) {
      const preferred = params.exteriorRayTip?.trim();
      const ext = preferred && !used.has(preferred) ? preferred : nextFreeLabel(used, ["D", "X", "E", "K"]);
      used.add(ext);
      const fromArm = params.exteriorAt === vB ? vA : opp[0];
      extraConstructions.push({ op: "extend_ray", id: ext, from: fromArm, through: params.exteriorAt, distance: 3.2 });
      segments.push({ id: `${figureId}_ext`, fromVertexId: params.exteriorAt, toVertexId: ext, isRay: true, arrowAtEnd: true });
    }
  }

  const allConstructions = [...extraConstructions, ...(params.constructions ?? [])];
  if (allConstructions.length > 0) {
    const solved = solveGeometryConstructions(basePoints, allConstructions);
    for (const [id, position] of solved.pointsMap.entries()) {
      if (!(id in basePoints)) {
        vertices.push({ id, label: id, position });
      }
    }
  }

  appendExtraSceneSegmentsAndAngles({
    figureId,
    segments,
    angles,
    extraSegments: params.extraSegments,
    extraAngles: params.extraAngles,
  });
}

export function mapSceneSegmentsToIR(
  figureId: string,
  prefix: string,
  rawSegments?: readonly GeometrySceneSegmentSpec[],
  contextPromptArabic?: string
): CanonicalSegmentNode[] {
  return (rawSegments ?? []).map((s, idx) => {
    const valStr = s.label !== undefined ? String(s.label).trim() : "";
    const unit = valStr
      ? resolveSideDefaultUnit({ value: valStr, explicitUnit: s.unit, contextPromptArabic })
      : undefined;
    return {
      id: `${figureId}_${prefix}${idx}`,
      fromVertexId: s.from,
      toVertexId: s.to,
      tickMarks: s.ticks,
      parallelArrows: s.parallel,
      strokeStyle: s.dotted ? "dotted" : s.dashed ? "dashed" : "solid",
      isRay: s.ray,
      isLine: s.line,
      arrowAtEnd: s.ray || s.line,
      arrowAtStart: s.line,
      lengthLabel: s.label !== undefined
        ? { value: valStr, ...(unit ? { unit } : {}), labelKind: valStr === "؟" ? "unknown" : "given" }
        : undefined,
    };
  });
}

export function mapSceneAnglesToIR(
  figureId: string,
  prefix: string,
  rawAngles?: readonly GeometrySceneAngleSpec[]
): CanonicalAngleNode[] {
  return (rawAngles ?? []).map((a, idx) => ({
    id: `${figureId}_${prefix}${idx}`,
    vertexId: a.vertex,
    arm1VertexId: a.arm1,
    arm2VertexId: a.arm2,
    degrees: a.right ? 90 : a.degrees,
    degreesLabel: a.label,
    isRightAngle: a.right,
    isReflex: a.reflex,
    arcCount: a.arcCount,
    markSymbol: a.mark,
    labelKind: a.label === "؟" ? "unknown" : "given",
  }));
}

export function applySolvedConstructionsToVertices(params: {
  readonly vertices: CanonicalVertexNode[];
  readonly constructions?: readonly GeometrySceneConstructionNode[];
}): void {
  const { vertices, constructions } = params;
  if (!constructions || constructions.length === 0) return;
  const basePoints: Record<string, readonly [number, number]> = {};
  for (const v of vertices) basePoints[v.id] = [v.position.x, v.position.y];
  const solved = solveGeometryConstructions(basePoints, constructions);
  for (const [id, position] of solved.pointsMap.entries()) {
    if (!(id in basePoints)) {
      vertices.push({ id, label: id, position });
    }
  }
}

export function appendExtraSceneSegmentsAndAngles(params: {
  readonly figureId: string;
  readonly segments: CanonicalSegmentNode[];
  readonly angles: CanonicalAngleNode[];
  readonly extraSegments?: readonly GeometrySceneSegmentSpec[];
  readonly extraAngles?: readonly GeometrySceneAngleSpec[];
}): void {
  const { figureId, segments, angles, extraSegments, extraAngles } = params;
  segments.push(...mapSceneSegmentsToIR(figureId, "exs", extraSegments));
  angles.push(...mapSceneAnglesToIR(figureId, "exa", extraAngles));
}

export type PointMapOnly = Readonly<Record<string, Point2DCoordinate>>;
