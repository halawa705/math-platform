/**
 * @file structured-geometry-scene-coordinate-refiner.ts
 * @description المحلّل والمُصحّح الهندسي الحتمي لإحداثيات `geometry_scene`:
 * يضبط الأطوال المتناسبة، التساوي، التوازي، الزوايا، والاستقامة عبر استرخاء تكراري مضبوط بحارس التحقق.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 225 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";
import { acceptableAngleRangeDegrees } from "../geometry-engine/verification/verify-angle-degrees-rule";
import {
  measureAngleDegrees,
  measureDistance,
  median,
  parseNumericLabel,
} from "../geometry-engine/verification/figure-vector-measure-helpers";
import { hasFigurePolygonSelfIntersection } from "../geometry-engine/verification/polygon-winding-and-self-intersection-guard";
import {
  buildSceneStiffnessMap,
  computeSceneBoxDiag,
  detectCollinearConstraints,
  isOrthogonalQuad,
  isSyntheticSceneId,
  preservesOrthogonalQuadsAndProportions,
  separateCrowdedMidpointBridges,
  solveAnalyticalTwoParallelVertex,
  type SceneAngleTarget,
  type SceneCollinearConstraint,
  type SceneLengthTarget,
} from "./structured-geometry-scene-prepasses-helper";

export const MODULE_ID_STRUCTURED_GEOMETRY_SCENE_COORDINATE_REFINER =
  "structured_geometry_scene_coordinate_refiner" as const;

function rotateAround(p: Point2DCoordinate, c: Point2DCoordinate, rad: number): Point2DCoordinate {
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
}

function nudgeSegmentPair(
  pos: Map<string, Point2DCoordinate>,
  idA: string,
  idB: string,
  diff: number,
  stiff: ReadonlyMap<string, number>
): void {
  const pa = pos.get(idA), pb = pos.get(idB);
  if (!pa || !pb) return;
  const dx = pb.x - pa.x, dy = pb.y - pa.y;
  const d = Math.hypot(dx, dy) || 1e-4;
  const invA = 1 / (stiff.get(idA) ?? 1);
  const invB = 1 / (stiff.get(idB) ?? 1);
  const sum = invA + invB || 1;
  const ux = dx / d, uy = dy / d;
  pos.set(idA, { x: pa.x - ux * diff * (invA / sum), y: pa.y - uy * diff * (invA / sum) });
  pos.set(idB, { x: pb.x + ux * diff * (invB / sum), y: pb.y + uy * diff * (invB / sum) });
}

function runRelaxationPasses(params: {
  readonly pos: Map<string, Point2DCoordinate>;
  readonly angleTargets: readonly SceneAngleTarget[];
  readonly lengthTargets: readonly SceneLengthTarget[];
  readonly tickGroups: ReadonlyMap<1 | 2 | 3, CanonicalSegmentNode[]>;
  readonly parallelGroups: ReadonlyMap<1 | 2, CanonicalSegmentNode[]>;
  readonly collinear: readonly SceneCollinearConstraint[];
  readonly stiff: ReadonlyMap<string, number>;
  readonly iterations: number;
  readonly softRangeOnly: boolean;
}): void {
  const { pos, angleTargets, lengthTargets, tickGroups, parallelGroups, collinear, stiff, iterations, softRangeOnly } = params;

  for (let iter = 0; iter < iterations; iter++) {
    const alpha = (softRangeOnly ? 0.38 : 0.45) - (softRangeOnly ? 0.33 : 0.39) * (iter / Math.max(1, iterations - 1));

    const curScale =
      softRangeOnly && lengthTargets.length >= 2
        ? median(lengthTargets.map((lt) => measureDistance(pos.get(lt.from)!, pos.get(lt.to)!) / (lt.numericValue || 1)))
        : undefined;

    for (const lt of lengthTargets) {
      const pa = pos.get(lt.from), pb = pos.get(lt.to);
      if (!pa || !pb) continue;
      const d = measureDistance(pa, pb) || 1e-4;
      let wanted = curScale && lt.numericValue ? lt.numericValue * curScale : lt.targetLen;
      if (softRangeOnly && Math.abs(d / wanted - 1) <= 0.115) continue;
      if (softRangeOnly) wanted = d < wanted ? wanted * 0.885 : wanted * 1.115;
      nudgeSegmentPair(pos, lt.from, lt.to, (wanted - d) * alpha, stiff);
    }

    if (softRangeOnly && lengthTargets.length >= 2) {
      for (const x of lengthTargets) {
        for (const y of lengthTargets) {
          if (!x.numericValue || !y.numericValue || x.numericValue / y.numericValue < 1.25) continue;
          const dx = measureDistance(pos.get(x.from)!, pos.get(x.to)!);
          const dy = measureDistance(pos.get(y.from)!, pos.get(y.to)!);
          if (dx <= dy * 1.04) {
            nudgeSegmentPair(pos, x.from, x.to, (dy * 1.06 - dx) * alpha * 0.5, stiff);
            nudgeSegmentPair(pos, y.from, y.to, (dx * 0.94 - dy) * alpha * 0.5, stiff);
          }
        }
      }
    }

    for (const grp of tickGroups.values()) {
      if (grp.length < 2) continue;
      const meanLen = grp.reduce((acc, s) => acc + measureDistance(pos.get(s.fromVertexId)!, pos.get(s.toVertexId)!), 0) / grp.length;
      for (const s of grp) {
        const d = measureDistance(pos.get(s.fromVertexId)!, pos.get(s.toVertexId)!);
        if (Math.abs(d - meanLen) > 1e-3) nudgeSegmentPair(pos, s.fromVertexId, s.toVertexId, (meanLen - d) * alpha * 0.7, stiff);
      }
    }

    for (const grp of parallelGroups.values()) {
      if (grp.length < 2) continue;
      const sorted = [...grp].sort((a, b) => (stiff.get(b.fromVertexId) ?? 1) + (stiff.get(b.toVertexId) ?? 1) - ((stiff.get(a.fromVertexId) ?? 1) + (stiff.get(a.toVertexId) ?? 1)));
      const rA = pos.get(sorted[0].fromVertexId)!, rB = pos.get(sorted[0].toVertexId)!;
      const rLen = measureDistance(rA, rB) || 1;
      const rx = (rB.x - rA.x) / rLen, ry = (rB.y - rA.y) / rLen;
      for (let i = 1; i < sorted.length; i++) {
        const s = sorted[i], pa = pos.get(s.fromVertexId), pb = pos.get(s.toVertexId);
        if (!pa || !pb) continue;
        const len = measureDistance(pa, pb) || 1;
        const sign = (pb.x - pa.x) * rx + (pb.y - pa.y) * ry >= 0 ? 1 : -1;
        const tx = pa.x + sign * rx * len, ty = pa.y + sign * ry * len;
        pos.set(s.toVertexId, { x: pb.x + (tx - pb.x) * alpha * 0.65, y: pb.y + (ty - pb.y) * alpha * 0.65 });
      }
    }

    for (const ang of angleTargets) {
      const pv = pos.get(ang.vertex), p1 = pos.get(ang.arm1), p2 = pos.get(ang.arm2);
      if (!pv || !p1 || !p2) continue;
      const v1x = p1.x - pv.x, v1y = p1.y - pv.y, v2x = p2.x - pv.x, v2y = p2.y - pv.y;
      const signedDeg = (Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y) * 180) / Math.PI;
      const curAbs = Math.abs(signedDeg);
      let targetDeg = ang.expected;
      if (softRangeOnly) {
        const range = acceptableAngleRangeDegrees(ang.expected);
        if (curAbs >= range.min + 0.35 && curAbs <= range.max - 0.35) continue;
        targetDeg = curAbs < range.min ? range.min + 0.6 : range.max - 0.6;
      }
      const gain = Math.abs(ang.expected - 90) < 0.5 ? Math.min(0.85, alpha * 1.2) : alpha;
      const err = Math.max(-10, Math.min(10, targetDeg - curAbs));
      if (Math.abs(err) < 0.04) continue;
      const inv1 = 1 / (stiff.get(ang.arm1) ?? 1), inv2 = 1 / (stiff.get(ang.arm2) ?? 1);
      const sumInv = inv1 + inv2 || 1;
      const stepRad = (((signedDeg >= 0 ? 1 : -1) * err * gain) * Math.PI) / 180;
      pos.set(ang.arm1, rotateAround(p1, pv, -stepRad * (inv1 / sumInv)));
      pos.set(ang.arm2, rotateAround(p2, pv, stepRad * (inv2 / sumInv)));
    }

    for (const col of collinear) {
      const pu = pos.get(col.endA), pv = pos.get(col.endB), pm = pos.get(col.midId);
      if (!pu || !pv || !pm) continue;
      if (col.isMidpoint) {
        pos.set(col.midId, { x: (pu.x + pv.x) / 2, y: (pu.y + pv.y) / 2 });
      } else {
        const dx = pv.x - pu.x, dy = pv.y - pu.y, lenSq = dx * dx + dy * dy || 1;
        const tCur = Math.max(0.06, Math.min(0.94, ((pm.x - pu.x) * dx + (pm.y - pu.y) * dy) / lenSq));
        pos.set(col.midId, { x: pu.x + tCur * dx, y: pu.y + tCur * dy });
      }
    }
  }
}

export function refineGeometrySceneCoordinates(params: {
  readonly vertices: CanonicalVertexNode[];
  readonly segments: readonly CanonicalSegmentNode[];
  readonly angles: readonly CanonicalAngleNode[];
  readonly polygons?: readonly (readonly string[])[];
}): void {
  const { vertices, segments, angles, polygons } = params;
  if (vertices.length < 3) return;
  const origPos = new Map<string, Point2DCoordinate>(vertices.map((v) => [v.id, { ...v.position }]));
  const workPos = new Map<string, Point2DCoordinate>(vertices.map((v) => [v.id, { ...v.position }]));

  const makeIR = (posMap: ReadonlyMap<string, Point2DCoordinate>): CanonicalGeometryFigureIR => ({
    figureId: "refine_check",
    familyId: "triangle_family",
    branchId: "triangle_base_general",
    titleArabic: "",
    notationLanguage: "english",
    vertices: vertices.map((v) => ({ ...v, position: posMap.get(v.id) ?? v.position })),
    segments: [...segments],
    angles: [...angles],
    polygons,
  });

  const origErrCount = verifyGeometryFigure(makeIR(origPos)).issues.filter((i) => i.severity === "error").length;
  const collinear = detectCollinearConstraints(vertices, segments, origPos);
  const crowdMoved = separateCrowdedMidpointBridges(workPos, segments, collinear, computeSceneBoxDiag(origPos, vertices));
  if (origErrCount === 0 && !crowdMoved) return;

  const angleTargets: SceneAngleTarget[] = [];
  for (const a of angles) {
    const exp = a.isRightAngle ? 90 : a.degrees;
    if (typeof exp === "number" && !a.isReflex && exp > 2 && exp < 178 && !isSyntheticSceneId(a.arm1VertexId) && !isSyntheticSceneId(a.arm2VertexId)) {
      angleTargets.push({ vertex: a.vertexId, arm1: a.arm1VertexId, arm2: a.arm2VertexId, expected: exp });
    }
  }
  for (const poly of polygons ?? []) {
    if (poly.length === 4 && poly.every((id, i) => Math.abs(measureAngleDegrees(origPos.get(id)!, origPos.get(poly[(i + 3) % 4])!, origPos.get(poly[(i + 1) % 4])!) - 90) < 2)) {
      for (let i = 0; i < 4; i++) {
        if (!angleTargets.some((t) => t.vertex === poly[i])) angleTargets.push({ vertex: poly[i], arm1: poly[(i + 3) % 4], arm2: poly[(i + 1) % 4], expected: 90 });
      }
    }
  }

  const numRows = segments.map((s) => {
    const val = parseNumericLabel(s.lengthLabel?.value);
    const pa = workPos.get(s.fromVertexId), pb = workPos.get(s.toVertexId);
    const d = pa && pb ? measureDistance(pa, pb) : 0;
    return val !== null && val > 0 && d > 0 ? { from: s.fromVertexId, to: s.toVertexId, value: val, ratio: d / val } : null;
  }).filter((r): r is NonNullable<typeof r> => r !== null);
  const scale0 = numRows.length >= 2 ? median(numRows.map((r) => r.ratio)) : 1;
  const lengthTargets: SceneLengthTarget[] = numRows.length >= 2 ? numRows.map((r) => ({ from: r.from, to: r.to, numericValue: r.value, targetLen: r.value * scale0 })) : [];

  // استنتاج طول الضلع المفقود في أي مثلث قائم بفيثاغورس (مثال: وتر 13 وضلع 5 => الضلع المجاور 12) لتثبيت الزاوية 90° دون انحراف
  const hasLenTarget = (a: string, b: string) =>
    lengthTargets.find((t) => (t.from === a && t.to === b) || (t.from === b && t.to === a));
  for (const ang of angleTargets) {
    if (Math.abs(ang.expected - 90) >= 0.5) continue;
    const hyp = hasLenTarget(ang.arm1, ang.arm2);
    const leg1 = hasLenTarget(ang.vertex, ang.arm1);
    const leg2 = hasLenTarget(ang.vertex, ang.arm2);
    if (hyp && leg1 && !leg2 && hyp.targetLen > leg1.targetLen) {
      lengthTargets.push({ from: ang.vertex, to: ang.arm2, targetLen: Math.sqrt(hyp.targetLen ** 2 - leg1.targetLen ** 2) });
    } else if (hyp && leg2 && !leg1 && hyp.targetLen > leg2.targetLen) {
      lengthTargets.push({ from: ang.vertex, to: ang.arm1, targetLen: Math.sqrt(hyp.targetLen ** 2 - leg2.targetLen ** 2) });
    }
  }

  const tickGroups = new Map<1 | 2 | 3, CanonicalSegmentNode[]>();
  const parallelGroups = new Map<1 | 2, CanonicalSegmentNode[]>();
  for (const s of segments) {
    if (s.tickMarks) tickGroups.set(s.tickMarks, [...(tickGroups.get(s.tickMarks) ?? []), s]);
    if (s.parallelArrows) parallelGroups.set(s.parallelArrows, [...(parallelGroups.get(s.parallelArrows) ?? []), s]);
  }

  const stiff = buildSceneStiffnessMap(vertices, segments, polygons, collinear);
  for (const poly of polygons ?? []) {
    if (isOrthogonalQuad(poly, origPos)) {
      for (const id of poly) stiff.set(id, (stiff.get(id) ?? 1) + 20);
    }
  }
  for (const a of angleTargets) {
    if (Math.abs(a.expected - 90) < 0.5) stiff.set(a.vertex, (stiff.get(a.vertex) ?? 1) + 1.5);
  }
  solveAnalyticalTwoParallelVertex(workPos, segments, parallelGroups);
  const countErrs = (pMap: ReadonlyMap<string, Point2DCoordinate>): number =>
    verifyGeometryFigure(makeIR(pMap)).issues.filter((i) => i.severity === "error").length;

  runRelaxationPasses({ pos: workPos, angleTargets, lengthTargets, tickGroups, parallelGroups, collinear, stiff, iterations: 280, softRangeOnly: false });
  let bestPos = new Map(Array.from(workPos.entries()).map(([k, v]) => [k, { ...v }]));
  let bestErr = countErrs(bestPos);

  if (bestErr > 0) {
    runRelaxationPasses({ pos: workPos, angleTargets, lengthTargets, tickGroups, parallelGroups, collinear, stiff, iterations: 220, softRangeOnly: true });
    const softErr = countErrs(workPos);
    if (softErr <= bestErr) {
      bestErr = softErr;
      bestPos = new Map(Array.from(workPos.entries()).map(([k, v]) => [k, { ...v }]));
    } else {
      workPos.clear();
      bestPos.forEach((v, k) => workPos.set(k, v));
    }
  }

  for (const v of vertices) {
    if (!v.id.startsWith("__ext_")) continue;
    const baseId = v.id.slice(6);
    const poly = (polygons ?? []).find((p) => p.includes(baseId));
    if (!poly) continue;
    const prev = poly[(poly.indexOf(baseId) - 1 + poly.length) % poly.length];
    const pPrev = workPos.get(prev), pCur = workPos.get(baseId);
    if (!pPrev || !pCur) continue;
    const len = measureDistance(pPrev, pCur) || 1;
    workPos.set(v.id, { x: pCur.x + ((pCur.x - pPrev.x) / len) * 2.3, y: pCur.y + ((pCur.y - pPrev.y) / len) * 2.3 });
  }

  const candIR = makeIR(workPos);
  if (hasFigurePolygonSelfIntersection(candIR)) return;
  const origDiag = computeSceneBoxDiag(origPos, vertices);
  const candDiag = computeSceneBoxDiag(workPos, vertices);
  if (!preservesOrthogonalQuadsAndProportions({ polygons, origPos, candPos: workPos, origDiag, candDiag })) return;
  const realVerts = vertices.filter((v) => !v.hideVertexDot);
  for (let i = 0; i < realVerts.length; i++) {
    for (let j = i + 1; j < realVerts.length; j++) {
      if (measureDistance(workPos.get(realVerts[i].id)!, workPos.get(realVerts[j].id)!) / candDiag < 0.02) return;
    }
  }
  const candErrCount = verifyGeometryFigure(candIR).issues.filter((i) => i.severity === "error").length;
  if (candErrCount < origErrCount || (crowdMoved && candErrCount <= origErrCount)) {
    for (let i = 0; i < vertices.length; i++) {
      const p = workPos.get(vertices[i].id);
      if (p) vertices[i] = { ...vertices[i], position: { x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)) } };
    }
  }
}
