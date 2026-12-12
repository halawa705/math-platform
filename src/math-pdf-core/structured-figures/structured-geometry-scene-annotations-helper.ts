/**
 * @file structured-geometry-scene-annotations-helper.ts
 * @description مساعد إثراء المشهد الهندسي المركب (`geometry_scene`):
 * يضيف أضلاع المضلعات الناقصة، يقسم القطع المتسامتة للشرطات، يرسم مربعات فيثاغورس الخارجية،
 * ويطبق الزوايا القائمة والداخلة والخارجة والتوازي والتساوي وجميع التسميات والمجهول.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 265 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalInteriorBadgeNode,
  CanonicalSegmentNode,
  CanonicalShadedRegionNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import { parseLabelsMapToSidesAnglesMeta } from "./structured-geometry-aliases-normalizer";
import type { GeometrySceneFigureSpec } from "./structured-geometry-scene-spec-types";
import {
  annotateSegmentsTicksParallelAndLabels,
  geomPairKey,
  splitCollinearSegmentsByWantedEdges,
} from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_STRUCTURED_GEOMETRY_SCENE_ANNOTATIONS_HELPER =
  "structured_geometry_scene_annotations_helper" as const;

const r3 = (n: number): number => Number(n.toFixed(3));
const dist = (a: Point2DCoordinate, b: Point2DCoordinate): number => Math.hypot(b.x - a.x, b.y - a.y);

function resolveVertexPairNeighbors(
  vId: string,
  segments: readonly CanonicalSegmentNode[],
  polygons: readonly (readonly string[])[] | undefined,
  posMap: ReadonlyMap<string, Point2DCoordinate>
): readonly [string, string] | null {
  for (const poly of polygons ?? []) {
    const idx = poly.indexOf(vId);
    if (idx !== -1 && poly.length >= 3) {
      return [poly[(idx - 1 + poly.length) % poly.length], poly[(idx + 1) % poly.length]];
    }
  }
  const pv = posMap.get(vId);
  if (!pv) return null;
  const neighbors = Array.from(
    new Set(segments.filter((s) => s.fromVertexId === vId || s.toVertexId === vId).map((s) => (s.fromVertexId === vId ? s.toVertexId : s.fromVertexId)))
  ).filter((n) => posMap.has(n));
  if (neighbors.length < 2) return null;
  neighbors.sort((a, b) => {
    const pa = posMap.get(a)!, pb = posMap.get(b)!;
    return Math.atan2(pa.y - pv.y, pa.x - pv.x) - Math.atan2(pb.y - pv.y, pb.x - pv.x);
  });
  // اختر أول جارين غير متطابقين على خط واحد (أقرب زاوية داخلية معقولة)
  for (let i = 0; i < neighbors.length; i++) {
    const a = neighbors[i], b = neighbors[(i + 1) % neighbors.length];
    const pa = posMap.get(a)!, pb = posMap.get(b)!;
    const dot = (pa.x - pv.x) * (pb.x - pv.x) + (pa.y - pv.y) * (pb.y - pv.y);
    const cos = dot / ((dist(pv, pa) * dist(pv, pb)) || 1);
    if (cos > -0.985) return [a, b];
  }
  return [neighbors[0], neighbors[1]];
}

function resolveRightAnglePairAtVertex(
  vId: string,
  segments: readonly CanonicalSegmentNode[],
  posMap: ReadonlyMap<string, Point2DCoordinate>
): readonly [string, string] | null {
  const pv = posMap.get(vId);
  if (!pv) return null;
  const neighbors = Array.from(
    new Set(segments.filter((s) => s.fromVertexId === vId || s.toVertexId === vId).map((s) => (s.fromVertexId === vId ? s.toVertexId : s.fromVertexId)))
  ).filter((n) => posMap.has(n));
  let best: [string, string] | null = null;
  let bestErr = 999;
  for (let i = 0; i < neighbors.length; i++) {
    for (let j = i + 1; j < neighbors.length; j++) {
      const p1 = posMap.get(neighbors[i])!, p2 = posMap.get(neighbors[j])!;
      const cos = ((p1.x - pv.x) * (p2.x - pv.x) + (p1.y - pv.y) * (p2.y - pv.y)) / ((dist(pv, p1) * dist(pv, p2)) || 1);
      const deg = Math.acos(Math.max(-1, Math.min(1, cos))) * (180 / Math.PI);
      const err = Math.abs(deg - 90);
      if (err < bestErr) { bestErr = err; best = [neighbors[i], neighbors[j]]; }
    }
  }
  return bestErr <= 35 ? best : null;
}

export function ensurePolygonEdgesAndSplitCollinear(params: {
  readonly spec: GeometrySceneFigureSpec;
  readonly figureId: string;
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
}): void {
  const { spec, figureId, vertices, segments } = params;
  const posMap = new Map<string, Point2DCoordinate>(vertices.map((v) => [v.id, v.position]));
  const hasSeg = (a: string, b: string) =>
    segments.some((s) => geomPairKey(s.fromVertexId, s.toVertexId) === geomPairKey(a, b));
  for (const poly of spec.polygons ?? []) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if (a && b && a !== b && posMap.has(a) && posMap.has(b) && !hasSeg(a, b)) {
        segments.push({ id: `${figureId}_pe_${a}${b}_${segments.length}`, fromVertexId: a, toVertexId: b, strokeStyle: "solid" });
      }
    }
  }
  const parsedLabels = parseLabelsMapToSidesAnglesMeta(spec.labels);
  const wantedEdges = new Set<string>(Object.keys(parsedLabels.sides).map((k) => geomPairKey(k[0], k[1])));
  for (const grp of spec.equalSegmentGroups ?? []) {
    for (const e of grp) if (e.length === 2) wantedEdges.add(geomPairKey(e[0], e[1]));
  }
  splitCollinearSegmentsByWantedEdges({ figureId, prefix: "sc", segments, posMap, wantedEdges });
  annotateSegmentsTicksParallelAndLabels({
    segments,
    sides: parsedLabels.sides,
    equalSegmentGroups: spec.equalSegmentGroups,
    asked: spec.asked,
  });
}

export function applyGeometrySceneRichAnnotations(params: {
  readonly spec: GeometrySceneFigureSpec;
  readonly figureId: string;
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
  readonly angles: CanonicalAngleNode[];
  readonly shadedRegions: CanonicalShadedRegionNode[];
  readonly interiorBadges: CanonicalInteriorBadgeNode[];
  readonly skipCollinearSplit?: boolean;
}): void {
  const { spec, figureId, vertices, segments, angles, shadedRegions, interiorBadges, skipCollinearSplit } = params;
  const posMap = new Map<string, Point2DCoordinate>(vertices.map((v) => [v.id, v.position]));
  const hasSeg = (a: string, b: string) => segments.some((s) => geomPairKey(s.fromVertexId, s.toVertexId) === geomPairKey(a, b));
  const addSeg = (a: string, b: string, opts: Partial<CanonicalSegmentNode> = {}) => {
    if (!a || !b || a === b || !posMap.has(a) || !posMap.has(b) || hasSeg(a, b)) return;
    segments.push({ id: `${figureId}_sa_${a}${b}_${segments.length}`, fromVertexId: a, toVertexId: b, ...opts });
  };

  // 1. ضمان رسم جميع أضلاع المضلعات حتى عند وجود segments إضافية
  for (const poly of spec.polygons ?? []) {
    for (let i = 0; i < poly.length; i++) {
      addSeg(poly[i], poly[(i + 1) % poly.length], { strokeStyle: "solid" });
    }
  }

  // 2. تحليل labels إلى أضلاع وزوايا ومربعات فيثاغورس
  const parsedLabels = parseLabelsMapToSidesAnglesMeta(spec.labels);
  const wantedEdges = new Set<string>(Object.keys(parsedLabels.sides).map((k) => geomPairKey(k[0], k[1])));
  for (const grp of spec.equalSegmentGroups ?? []) {
    for (const e of grp) if (e.length === 2) wantedEdges.add(geomPairKey(e[0], e[1]));
  }
  if (!skipCollinearSplit) {
    splitCollinearSegmentsByWantedEdges({ figureId, prefix: "sc", segments, posMap, wantedEdges });
  }

  // تصنيف مجموعات التوازي (إذا كانت 4 عناصر غير متوازية مع بعضها نفصلها إلى زوجين)
  const parGroups = spec.parallelGroups ?? [];
  const parallelPairMap = new Map<string, 1 | 2>();
  if (parGroups.length === 4) {
    parGroups.slice(0, 2).forEach(([a, b]) => parallelPairMap.set(geomPairKey(a, b), 1));
    parGroups.slice(2, 4).forEach(([a, b]) => parallelPairMap.set(geomPairKey(a, b), 2));
  } else {
    parGroups.forEach(([a, b]) => parallelPairMap.set(geomPairKey(a, b), 1));
  }

  annotateSegmentsTicksParallelAndLabels({
    segments,
    sides: parsedLabels.sides,
    equalSegmentGroups: spec.equalSegmentGroups,
    asked: spec.asked,
  });
  for (let i = 0; i < segments.length; i++) {
    const lvl = parallelPairMap.get(geomPairKey(segments[i].fromVertexId, segments[i].toVertexId));
    if (lvl && !segments[i].parallelArrows) segments[i] = { ...segments[i], parallelArrows: lvl };
  }

  // 3. مربعات فيثاغورس على أضلاع المثلث (مثل مربع_1 على AB)
  if (parsedLabels.squareLabels.length > 0 && vertices.length >= 3) {
    const triVertIds = vertices.slice(0, 3).map((v) => v.id);
    parsedLabels.squareLabels.forEach((sq, idx) => {
      if (sq.edge.length !== 2 || !posMap.has(sq.edge[0]) || !posMap.has(sq.edge[1])) return;
      const p1 = posMap.get(sq.edge[0])!, p2 = posMap.get(sq.edge[1])!;
      const otherV = triVertIds.find((id) => id !== sq.edge[0] && id !== sq.edge[1]);
      const pOther = otherV ? posMap.get(otherV) : undefined;
      const dx = p2.x - p1.x, dy = p2.y - p1.y;
      let nx = -dy, ny = dx;
      if (pOther && nx * (pOther.x - p1.x) + ny * (pOther.y - p1.y) > 0) { nx = -nx; ny = -ny; }
      const q1Id = `__sq_${idx}_a`, q2Id = `__sq_${idx}_b`;
      const q1 = { x: r3(p1.x + nx), y: r3(p1.y + ny) };
      const q2 = { x: r3(p2.x + nx), y: r3(p2.y + ny) };
      vertices.push({ id: q1Id, label: "", position: q1, hideVertexDot: true }, { id: q2Id, label: "", position: q2, hideVertexDot: true });
      posMap.set(q1Id, q1); posMap.set(q2Id, q2);
      addSeg(sq.edge[0], q1Id); addSeg(q1Id, q2Id); addSeg(q2Id, sq.edge[1]);
      shadedRegions.push({ id: `${figureId}_sqsh_${idx}`, vertexIds: [sq.edge[0], sq.edge[1], q2Id, q1Id], patternStyle: "solid_tint" });
      interiorBadges.push({
        id: `${figureId}_sqb_${idx}`,
        text: sq.label,
        position: { x: (p1.x + p2.x + q1.x + q2.x) / 4, y: (p1.y + p2.y + q1.y + q2.y) / 4 },
        badgeType: "area",
        labelKind: sq.label.includes("؟") ? "unknown" : "given",
      });
    });
  }

  // 4. الزوايا القائمة
  for (const rKey of spec.rightAngles ?? []) {
    if (rKey.length === 3 && posMap.has(rKey[0]) && posMap.has(rKey[1]) && posMap.has(rKey[2])) {
      angles.push({ id: `${figureId}_srt_${rKey}`, vertexId: rKey[1], arm1VertexId: rKey[0], arm2VertexId: rKey[2], isRightAngle: true, degrees: 90 });
    } else if (rKey.length === 1 && posMap.has(rKey)) {
      const pair = resolveRightAnglePairAtVertex(rKey, segments, posMap);
      if (pair) angles.push({ id: `${figureId}_srt_${rKey}`, vertexId: rKey, arm1VertexId: pair[0], arm2VertexId: pair[1], isRightAngle: true, degrees: 90 });
    }
  }

  // 5. زوايا labels وزوايا interior_angles
  const allAngleEntries: Array<[string, string]> = [
    ...Object.entries(parsedLabels.angles),
    ...Object.entries(spec.interiorAngles ?? {}),
  ];
  for (const [k, rawLbl] of allAngleEntries) {
    const lbl = rawLbl.trim();
    const cleanNum = toWesternNumeralsSSOT(lbl).replace(/[°\s]/g, "");
    const deg = /^\d+(?:\.\d+)?$/.test(cleanNum) ? Number(cleanNum) : undefined;
    const isUnknown = lbl.includes("؟") || lbl.includes("?");
    if (k.length === 3 && posMap.has(k[0]) && posMap.has(k[1]) && posMap.has(k[2])) {
      angles.push({ id: `${figureId}_sang_${k}`, vertexId: k[1], arm1VertexId: k[0], arm2VertexId: k[2], degrees: deg, degreesLabel: lbl, labelKind: isUnknown ? "unknown" : "given" });
    } else if (k.length === 1 && posMap.has(k)) {
      const pair = resolveVertexPairNeighbors(k, segments, spec.polygons, posMap);
      if (pair) angles.push({ id: `${figureId}_sang_${k}`, vertexId: k, arm1VertexId: pair[0], arm2VertexId: pair[1], degrees: deg, degreesLabel: lbl, labelKind: isUnknown ? "unknown" : "given" });
    }
  }

  // 6. الزوايا الخارجة على المضلعات
  for (const [vId, rawLbl] of Object.entries(spec.exteriorAngles ?? {})) {
    const poly = (spec.polygons ?? []).find((p) => p.includes(vId));
    if (!poly || poly.length < 3) continue;
    const idx = poly.indexOf(vId);
    const prev = poly[(idx - 1 + poly.length) % poly.length];
    const next = poly[(idx + 1) % poly.length];
    const pPrev = posMap.get(prev), pCur = posMap.get(vId);
    if (!pPrev || !pCur) continue;
    const len = dist(pPrev, pCur) || 1;
    const tipId = `__ext_${vId}`;
    if (!posMap.has(tipId)) {
      const tipPos = { x: r3(pCur.x + ((pCur.x - pPrev.x) / len) * 2.3), y: r3(pCur.y + ((pCur.y - pPrev.y) / len) * 2.3) };
      vertices.push({ id: tipId, label: "", position: tipPos, hideVertexDot: true });
      posMap.set(tipId, tipPos);
    }
    addSeg(vId, tipId, { isRay: true, arrowAtEnd: true });
    angles.push({ id: `${figureId}_sext_${vId}`, vertexId: vId, arm1VertexId: tipId, arm2VertexId: next, degreesLabel: rawLbl, labelKind: rawLbl.includes("؟") ? "unknown" : "given" });
  }

  // 7. الزاوية المطلوبة من asked (مثل m(∠G) = ؟ أو m(∠FAG) = ؟)
  if (spec.asked) {
    const angAskM = spec.asked.match(/∠([A-Za-z]{1,3})\)?\s*=\s*؟/);
    if (angAskM?.[1]) {
      const ak = angAskM[1];
      if (ak.length === 3 && posMap.has(ak[0]) && posMap.has(ak[1]) && posMap.has(ak[2]) && !angles.some((a) => a.vertexId === ak[1])) {
        angles.push({ id: `${figureId}_ask_a3`, vertexId: ak[1], arm1VertexId: ak[0], arm2VertexId: ak[2], degreesLabel: "؟", labelKind: "unknown" });
      } else if (ak.length === 1 && posMap.has(ak) && !angles.some((a) => a.vertexId === ak)) {
        const pair = resolveVertexPairNeighbors(ak, segments, spec.polygons, posMap);
        if (pair) angles.push({ id: `${figureId}_ask_a1`, vertexId: ak, arm1VertexId: pair[0], arm2VertexId: pair[1], degreesLabel: "؟", labelKind: "unknown" });
      }
    }
  }
}
