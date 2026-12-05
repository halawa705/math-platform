/**
 * @file structured-triangle-constructions-builder.ts
 * @description باني الإنشاءات الهندسية التفصيلية على قالب المثلث (`triangle`):
 * المتوسطات، نقطة التلاقي، المنتصفات، تقسيم الأضلاع، التعامد، التوازي، الزوايا الخارجة، وشارة المحيط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 270 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalInteriorBadgeNode,
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import type { TriangleFigureSpec } from "./structured-figure-spec-ssot";
import { solveGeometryConstructions } from "./structured-geometry-constructions-solver";
import { mapSceneSegmentsToIR } from "./structured-triangle-extensions-helper";
import { getTriEdgeVal, parseTriNumLen } from "./structured-triangle-coordinates-solver";
import {
  annotateSegmentsTicksParallelAndLabels,
  geomPairKey,
  splitCollinearSegmentsByWantedEdges,
} from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_STRUCTURED_TRIANGLE_CONSTRUCTIONS_BUILDER =
  "structured_triangle_constructions_builder" as const;

type Pt = { x: number; y: number };
const r3 = (n: number): number => Number(n.toFixed(3));
const dist = (a: Pt, b: Pt): number => Math.hypot(b.x - a.x, b.y - a.y);
const pairKey = geomPairKey;

export function applyRichTriangleConstructions(params: {
  readonly spec: TriangleFigureSpec;
  readonly figureId: string;
  readonly triVerts: readonly [string, string, string];
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
  readonly angles: CanonicalAngleNode[];
  readonly interiorBadges: CanonicalInteriorBadgeNode[];
}): void {
  const { spec, figureId, triVerts: [vA, vB, vC], vertices, segments, angles, interiorBadges } = params;
  const posMap = new Map<string, Point2DCoordinate>(vertices.map((v) => [v.id, v.position]));
  const addVert = (id: string, pos: Pt, hideDot = false) => {
    if (posMap.has(id)) return;
    const clean = { x: r3(pos.x), y: r3(pos.y) };
    vertices.push({ id, label: hideDot ? "" : id, position: clean, ...(hideDot ? { hideVertexDot: true } : {}) });
    posMap.set(id, clean);
  };
  const setVertPos = (id: string, pos: Pt) => {
    const clean = { x: r3(pos.x), y: r3(pos.y) };
    posMap.set(id, clean);
    const idx = vertices.findIndex((v) => v.id === id);
    if (idx !== -1) vertices[idx] = { ...vertices[idx], position: clean };
  };
  const hasSeg = (a: string, b: string) => segments.some((s) => pairKey(s.fromVertexId, s.toVertexId) === pairKey(a, b));
  const addSeg = (a: string, b: string, opts: Partial<CanonicalSegmentNode> = {}) => {
    if (!a || !b || a === b || !posMap.has(a) || !posMap.has(b) || hasSeg(a, b)) return;
    segments.push({ id: `${figureId}_c_${a}${b}_${segments.length}`, fromVertexId: a, toVertexId: b, ...opts });
  };

  // 1. المنتصفات المتكررة
  if (spec.midpoints) {
    const entries = Object.entries(spec.midpoints);
    for (let pass = 0; pass < 3; pass++) {
      for (const [edge, ptId] of entries) {
        if (edge.length !== 2 || posMap.has(ptId)) continue;
        const p1 = posMap.get(edge[0]), p2 = posMap.get(edge[1]);
        if (p1 && p2) addVert(ptId, { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 });
      }
    }
  }

  // 2. المتوسطات ونقطة التلاقي
  const oppOf = (v: string): readonly [string, string] | null =>
    v === vA ? [vB, vC] : v === vB ? [vA, vC] : v === vC ? [vA, vB] : null;
  const medianPairs: Array<readonly [string, string]> = [];
  if (spec.medianSpec) medianPairs.push([spec.medianSpec.from, spec.medianSpec.to]);
  for (const m of spec.medians ?? []) medianPairs.push(m);
  for (const [fromV, toMid] of medianPairs) {
    const opp = oppOf(fromV);
    if (opp && !posMap.has(toMid)) {
      const p1 = posMap.get(opp[0])!, p2 = posMap.get(opp[1])!;
      addVert(toMid, { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 });
    }
    addSeg(fromV, toMid);
  }

  if (spec.centroid) {
    const p1 = posMap.get(vA)!, p2 = posMap.get(vB)!, p3 = posMap.get(vC)!;
    addVert(spec.centroid, { x: (p1.x + p2.x + p3.x) / 3, y: (p1.y + p2.y + p3.y) / 3 });
  }

  if (spec.centroid && spec.contextHintAr) {
    const mm = spec.contextHintAr.match(/([A-Z])\s*[,،و]\s*([A-Z])\s+منتصفا\s+(?:\\overline\{)?([A-Z]{2})(?:\})?\s*[,،و]\s*(?:\\overline\{)?([A-Z]{2})/i);
    if (mm) {
      for (const [pt, edge] of [[mm[1], mm[3]], [mm[2], mm[4]]] as const) {
        const a = posMap.get(edge[0]), b = posMap.get(edge[1]);
        if (a && b && !posMap.has(pt)) addVert(pt, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
  }

  // 3. الارتفاع والمنصف
  if (spec.altitudeSpec) {
    const opp = oppOf(spec.altitudeSpec.from);
    if (opp) {
      const foot = spec.altitudeSpec.to || "D";
      if (!posMap.has(foot)) {
        const basePts: Record<string, readonly [number, number]> = {};
        for (const [k, p] of posMap.entries()) basePts[k] = [p.x, p.y];
        const solved = solveGeometryConstructions(basePts, [{ op: "foot_perpendicular", id: foot, from: spec.altitudeSpec.from, lineA: opp[0], lineB: opp[1] }]);
        const fPos = solved.pointsMap.get(foot);
        if (fPos) addVert(foot, fPos);
      }
      addSeg(spec.altitudeSpec.from, foot, { strokeStyle: "dashed" });
      angles.push({ id: `${figureId}_alt_rt_${foot}`, vertexId: foot, arm1VertexId: opp[1], arm2VertexId: spec.altitudeSpec.from, isRightAngle: true, degrees: 90 });
    }
  }

  if (spec.bisectorSpec) {
    const opp = oppOf(spec.bisectorSpec.from);
    if (opp) {
      const hit = spec.bisectorSpec.to || "D";
      if (!posMap.has(hit)) {
        const basePts: Record<string, readonly [number, number]> = {};
        for (const [k, p] of posMap.entries()) basePts[k] = [p.x, p.y];
        const solved = solveGeometryConstructions(basePts, [{ op: "bisector_point", id: hit, vertex: spec.bisectorSpec.from, arm1: opp[0], arm2: opp[1], toOppositeSegment: true }]);
        const hPos = solved.pointsMap.get(hit);
        if (hPos) addVert(hit, hPos);
      }
      addSeg(spec.bisectorSpec.from, hit);
      angles.push(
        { id: `${figureId}_bis_a1`, vertexId: spec.bisectorSpec.from, arm1VertexId: opp[0], arm2VertexId: hit, arcCount: 1 },
        { id: `${figureId}_bis_a2`, vertexId: spec.bisectorSpec.from, arm1VertexId: hit, arm2VertexId: opp[1], arcCount: 1 }
      );
    }
  }

  // 4. نقاط تقسيم الأضلاع + تنقيح التعامد والتوازي
  const sidePointParent = new Map<string, readonly [string, string]>();
  for (const [edge, pts] of Object.entries(spec.pointsOnSides ?? {})) {
    if (edge.length !== 2) continue;
    const p1 = posMap.get(edge[0]), p2 = posMap.get(edge[1]);
    if (!p1 || !p2) continue;
    pts.forEach((ptId, i) => {
      sidePointParent.set(ptId, [edge[0], edge[1]]);
      if (!posMap.has(ptId)) {
        const gLen = parseTriNumLen(getTriEdgeVal(spec.sides, edge[0], ptId));
        const bLen = parseTriNumLen(getTriEdgeVal(spec.sides, edge[0], edge[1]));
        const rawT = gLen && bLen && gLen < bLen ? Math.max(0.18, Math.min(0.82, gLen / bLen)) : (i + 1) / (pts.length + 1);
        addVert(ptId, { x: p1.x + (p2.x - p1.x) * rawT, y: p1.y + (p2.y - p1.y) * rawT });
      }
    });
  }

  const extraSegPairs = (spec.extraSegments ?? []).map((s) => [s.from, s.to] as const);
  for (const rId of spec.rightAngles ?? []) {
    const parent = sidePointParent.get(rId);
    if (!parent) continue;
    const partner = extraSegPairs.find(([a, b]) => a === rId || b === rId);
    const otherPt = partner ? (partner[0] === rId ? partner[1] : partner[0]) : undefined;
    if (otherPt && posMap.has(otherPt)) {
      const otherParent = sidePointParent.get(otherPt);
      if (otherParent) {
        const sharedV = parent.find((v) => otherParent.includes(v)) ?? otherParent[0];
        const farV = otherParent.find((v) => v !== sharedV) ?? otherParent[1];
        const o1 = posMap.get(sharedV)!, o2 = posMap.get(farV)!;
        setVertPos(otherPt, { x: o1.x + (o2.x - o1.x) * (2 / 3), y: o1.y + (o2.y - o1.y) * (2 / 3) });
      }
      const pOther = posMap.get(otherPt)!, pA = posMap.get(parent[0])!, pB = posMap.get(parent[1])!;
      const dx = pB.x - pA.x, dy = pB.y - pA.y, d2 = dx * dx + dy * dy || 1;
      const t = Math.max(0.12, Math.min(0.88, ((pOther.x - pA.x) * dx + (pOther.y - pA.y) * dy) / d2));
      setVertPos(rId, { x: pA.x + t * dx, y: pA.y + t * dy });
      angles.push({ id: `${figureId}_prt_${rId}`, vertexId: rId, arm1VertexId: parent[1], arm2VertexId: otherPt, isRightAngle: true, degrees: 90 });
    }
  }

  for (const [u, v] of spec.parallelGroups ?? []) {
    const refTriEdge = spec.parallelGroups?.find(([a, b]) => hasSeg(a, b) && (a !== u || b !== v));
    if (!refTriEdge || !posMap.has(refTriEdge[0]) || !posMap.has(refTriEdge[1])) continue;
    const dirA = posMap.get(refTriEdge[0])!, dirB = posMap.get(refTriEdge[1])!;
    const movePt = sidePointParent.has(u) && !sidePointParent.has(v) ? u : sidePointParent.has(v) && !sidePointParent.has(u) ? v : null;
    const anchorPt = movePt === u ? v : u;
    if (!movePt || !posMap.has(anchorPt)) continue;
    const [e1, e2] = sidePointParent.get(movePt)!;
    const p1 = posMap.get(e1)!, p2 = posMap.get(e2)!, pAnch = posMap.get(anchorPt)!;
    const dx1 = dirB.x - dirA.x, dy1 = dirB.y - dirA.y, dx2 = p2.x - p1.x, dy2 = p2.y - p1.y;
    const det = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(det) > 1e-4) {
      const s = ((pAnch.x - p1.x) * dy1 - (pAnch.y - p1.y) * dx1) / (-det);
      if (s > 0.08 && s < 0.92) setVertPos(movePt, { x: p1.x + s * dx2, y: p1.y + s * dy2 });
    }
  }

  // 5. المثلث الداخلي والنقطة الداخلية والقطع الإضافية
  if (spec.innerTriangle?.length === 3) {
    const [i1, i2, i3] = spec.innerTriangle;
    addSeg(i1, i2); addSeg(i2, i3); addSeg(i3, i1);
  }
  if (spec.innerPoint && !posMap.has(spec.innerPoint)) {
    const pA = posMap.get(vA)!, pB = posMap.get(vB)!, pC = posMap.get(vC)!;
    const a = dist(pB, pC), b = dist(pA, pC), c = dist(pA, pB), sum = a + b + c || 1;
    addVert(spec.innerPoint, { x: (a * pA.x + b * pB.x + c * pC.x) / sum, y: (a * pA.y + b * pB.y + c * pC.y) / sum });
  }
  for (const s of mapSceneSegmentsToIR(figureId, "exs", spec.extraSegments)) addSeg(s.fromVertexId, s.toVertexId, s);
  for (const [u, v] of spec.parallelGroups ?? []) addSeg(u, v, { parallelArrows: 1 });

  // 6. تقسيم القطع والأضلاع المتسامتة لإظهار التسميات والشرطات بدقة
  const singleAskedSegMatch = spec.asked && !/[،+,]/.test(spec.asked) ? spec.asked.match(/\b([A-Za-z]{2})\s*=\s*؟/) : null;
  const wantedEdges = new Set<string>(Object.keys(spec.sides ?? {}).map((k) => pairKey(k[0], k[1])));
  if (singleAskedSegMatch?.[1]) wantedEdges.add(pairKey(singleAskedSegMatch[1][0], singleAskedSegMatch[1][1]));
  for (const grp of spec.equalSegmentGroups ?? []) {
    for (const e of grp) if (e.length === 2) wantedEdges.add(pairKey(e[0], e[1]));
  }
  splitCollinearSegmentsByWantedEdges({ figureId, prefix: "sp", segments, posMap, wantedEdges });
  annotateSegmentsTicksParallelAndLabels({
    segments,
    sides: spec.sides,
    equalSegmentGroups: spec.equalSegmentGroups,
    parallelGroups: spec.parallelGroups,
    asked: spec.asked,
  });

  // 7. الزوايا القائمة الثلاثية والزوايا الخارجة وشارة المحيط
  for (const rKey of spec.rightAngles ?? []) {
    if (rKey.length === 3 && posMap.has(rKey[0]) && posMap.has(rKey[1]) && posMap.has(rKey[2])) {
      if (!angles.some((a) => a.vertexId === rKey[1] && a.isRightAngle)) {
        angles.push({ id: `${figureId}_rt3_${rKey}`, vertexId: rKey[1], arm1VertexId: rKey[0], arm2VertexId: rKey[2], isRightAngle: true, degrees: 90 });
      }
    }
  }
  const triOrder = [vA, vB, vC];
  for (const [vId, lbl] of Object.entries(spec.exteriorAngles ?? {})) {
    const idx = triOrder.indexOf(vId);
    if (idx === -1) continue;
    const prev = triOrder[(idx + 2) % 3], next = triOrder[(idx + 1) % 3];
    const pPrev = posMap.get(prev)!, pCur = posMap.get(vId)!;
    const len = dist(pPrev, pCur) || 1;
    const tipId = `__ext_${vId}`;
    addVert(tipId, { x: pCur.x + ((pCur.x - pPrev.x) / len) * 2.5, y: pCur.y + ((pCur.y - pPrev.y) / len) * 2.5 }, true);
    addSeg(vId, tipId, { isRay: true, arrowAtEnd: true });
    angles.push({ id: `${figureId}_extang_${vId}`, vertexId: vId, arm1VertexId: tipId, arm2VertexId: next, degreesLabel: lbl, labelKind: lbl.includes("؟") ? "unknown" : "given" });
  }
  if (spec.perimeterLabel) {
    const pA = posMap.get(vA)!, pB = posMap.get(vB)!, pC = posMap.get(vC)!;
    interiorBadges.push({ id: `${figureId}_perim`, text: spec.perimeterLabel, position: { x: (pA.x + pB.x + pC.x) / 3, y: (pA.y + pB.y + pC.y) / 3 }, badgeType: "perimeter", labelKind: "given" });
  }
}
