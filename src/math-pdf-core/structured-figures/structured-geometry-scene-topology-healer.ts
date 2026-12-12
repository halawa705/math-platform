/**
 * @file structured-geometry-scene-topology-healer.ts
 * @description المُداوي الطوبولوجي الدائم للمشاهد الهندسية (`geometry_scene`) قبل الاسترخاء:
 * 1. فك انهيار المثلثات المتسامتة على خط واحد (مثل △CXD في مقالي 33).
 * 2. التصاق نهايات القطع العائمة/المتجاوزة بأضلاع المثلث أو المضلع (مثل DE في مقالي 69).
 * 3. ضبط الزوايا القائمة المساعدة حول المربع/المستطيل دون تشويهه (مثل ∠FCE=90° في مقالي 47).
 * 4. ضبط طول القطعة المساوية على امتداد شعاع (مثل CF = CD في اختياري 16) وتوازي الأضلاع المساعدة (MD // HG).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 235 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { measureAngleDegrees, measureDistance, parseNumericLabel } from "../geometry-engine/verification/figure-vector-measure-helpers";
import { isOrthogonalQuad } from "./structured-geometry-scene-prepasses-helper";

export const MODULE_ID_STRUCTURED_GEOMETRY_SCENE_TOPOLOGY_HEALER =
  "structured_geometry_scene_topology_healer" as const;

const r3 = (n: number): number => Number(n.toFixed(3));

function intersectSegmentsLine(
  p1: Point2DCoordinate,
  p2: Point2DCoordinate,
  a: Point2DCoordinate,
  b: Point2DCoordinate
): { readonly hit: Point2DCoordinate; readonly tEdge: number } | null {
  const dx1 = p2.x - p1.x, dy1 = p2.y - p1.y;
  const dx2 = b.x - a.x, dy2 = b.y - a.y;
  const det = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(det) < 1e-6) return null;
  const rx = a.x - p1.x, ry = a.y - p1.y;
  const tEdge = (rx * dy1 - ry * dx1) / det;
  if (tEdge < 0.06 || tEdge > 0.94) return null;
  return { hit: { x: r3(a.x + tEdge * dx2), y: r3(a.y + tEdge * dy2) }, tEdge };
}

function unflattenCollinearTriangles(
  pos: Map<string, Point2DCoordinate>,
  segments: readonly CanonicalSegmentNode[],
  polygons: readonly (readonly string[])[] | undefined
): void {
  if (!polygons || polygons.length === 0) return;
  const segLenLabel = (a: string, b: string): number | null => {
    const s = segments.find((x) => (x.fromVertexId === a && x.toVertexId === b) || (x.fromVertexId === b && x.toVertexId === a));
    return parseNumericLabel(s?.lengthLabel?.value);
  };

  for (let pIdx = 0; pIdx < polygons.length; pIdx++) {
    const poly = polygons[pIdx];
    if (poly.length !== 3) continue;
    const [a, b, c] = poly;
    const pa = pos.get(a), pb = pos.get(b), pc = pos.get(c);
    if (!pa || !pb || !pc) continue;
    const area2 = Math.abs((pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x));
    const maxSide = Math.max(measureDistance(pa, pb), measureDistance(pb, pc), measureDistance(pa, pc)) || 1;
    if ((0.5 * area2) / (maxSide * maxSide) >= 0.015) continue;

    const otherVerts = new Set(polygons.filter((_, idx) => idx !== pIdx).flat());
    const apexId = poly.find((id) => !otherVerts.has(id)) ?? a;
    const [uId, vId] = poly.filter((id) => id !== apexId);
    const lU = segLenLabel(apexId, uId), lV = segLenLabel(apexId, vId);
    const pivotId = lU !== null && lV !== null ? (lU <= lV ? uId : vId) : measureDistance(pos.get(apexId)!, pos.get(uId)!) <= measureDistance(pos.get(apexId)!, pos.get(vId)!) ? uId : vId;
    const otherBaseId = pivotId === uId ? vId : uId;
    const pPivot = pos.get(pivotId)!, pOther = pos.get(otherBaseId)!;
    const dx = pOther.x - pPivot.x, dy = pOther.y - pPivot.y;
    const baseLen = Math.hypot(dx, dy) || 1;
    let perpLen = Math.max(baseLen * 1.4, measureDistance(pos.get(apexId)!, pPivot));
    if (lU !== null && lV !== null) {
      const shortL = Math.min(lU, lV), longL = Math.max(lU, lV);
      const pythBase = longL > shortL ? Math.sqrt(longL * longL - shortL * shortL) : 0;
      perpLen = pythBase > 0.2
        ? (shortL / pythBase) * baseLen
        : Math.max(baseLen * 1.1, Math.min(baseLen * 3.5, (shortL / Math.max(1, longL - shortL)) * baseLen * 0.7));
    }

    const refPts = Array.from(otherVerts).map((id) => pos.get(id)).filter((p): p is Point2DCoordinate => Boolean(p));
    const refCentroid = refPts.length > 0
      ? { x: refPts.reduce((s, p) => s + p.x, 0) / refPts.length, y: refPts.reduce((s, p) => s + p.y, 0) / refPts.length }
      : { x: 0, y: 0 };
    let nx = -dy / baseLen, ny = dx / baseLen;
    if (nx * (refCentroid.x - pPivot.x) + ny * (refCentroid.y - pPivot.y) > 0) { nx = -nx; ny = -ny; }
    pos.set(apexId, { x: r3(pPivot.x + nx * perpLen), y: r3(pPivot.y + ny * perpLen) });
  }
}

function isPointAnchoredOnAnySegment(
  vId: string,
  pos: ReadonlyMap<string, Point2DCoordinate>,
  segments: readonly CanonicalSegmentNode[],
  diag: number
): boolean {
  const p = pos.get(vId);
  if (!p) return false;
  for (const s of segments) {
    if (s.fromVertexId === vId || s.toVertexId === vId) continue;
    const a = pos.get(s.fromVertexId), b = pos.get(s.toVertexId);
    if (!a || !b) continue;
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    if (l2 < 1e-4) continue;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
    const perp = Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / Math.sqrt(l2);
    if (t > 0.03 && t < 0.97 && perp <= diag * 0.015) return true;
  }
  return false;
}

function snapFloatingSegmentEndpointsToPolygons(
  pos: Map<string, Point2DCoordinate>,
  segments: readonly CanonicalSegmentNode[],
  polygons: readonly (readonly string[])[] | undefined,
  diag: number,
  protectedVertexIds?: ReadonlySet<string>
): void {
  if (!polygons || polygons.length === 0) return;
  const polyVerts = new Set(polygons.flat());
  const degree = new Map<string, number>();
  for (const s of segments) {
    degree.set(s.fromVertexId, (degree.get(s.fromVertexId) ?? 0) + 1);
    degree.set(s.toVertexId, (degree.get(s.toVertexId) ?? 0) + 1);
  }
  const polyEdges: Array<[string, string]> = [];
  for (const poly of polygons) {
    for (let i = 0; i < poly.length; i++) polyEdges.push([poly[i], poly[(i + 1) % poly.length]]);
  }

  for (const s of segments) {
    if (s.isRay || s.isLine || s.arrowAtStart || s.arrowAtEnd) continue;
    const pFrom = pos.get(s.fromVertexId), pTo = pos.get(s.toVertexId);
    if (!pFrom || !pTo) continue;
    for (const [vId, otherId] of [[s.fromVertexId, s.toVertexId], [s.toVertexId, s.fromVertexId]] as const) {
      if (polyVerts.has(vId) || protectedVertexIds?.has(vId) || (degree.get(vId) ?? 0) !== 1) continue;
      if (isPointAnchoredOnAnySegment(vId, pos, segments, diag)) continue;
      const pV = pos.get(vId)!, pO = pos.get(otherId)!;
      let bestHit: Point2DCoordinate | null = null;
      let bestDist = Infinity;
      for (const [eA, eB] of polyEdges) {
        const pA = pos.get(eA), pB = pos.get(eB);
        if (!pA || !pB) continue;
        const inter = intersectSegmentsLine(pO, pV, pA, pB);
        if (inter) {
          const d = measureDistance(pV, inter.hit);
          if (d > 1e-3 && d < diag * 0.25 && d < bestDist) { bestDist = d; bestHit = inter.hit; }
        }
      }
      if (bestHit) pos.set(vId, bestHit);
    }
  }
}

function tryFixSquareCornerCongruence(
  pos: Map<string, Point2DCoordinate>,
  segments: readonly CanonicalSegmentNode[],
  quad: readonly string[],
  cId: string,
  arm1Id: string,
  arm2Id: string
): boolean {
  const idxC = quad.indexOf(cId);
  const qA = quad[(idxC + 2) % 4], qB = quad[(idxC + 1) % 4], qD = quad[(idxC + 3) % 4];
  const pC = pos.get(cId), pA = pos.get(qA), pB = pos.get(qB), pD = pos.get(qD);
  const p1 = pos.get(arm1Id), p2 = pos.get(arm2Id);
  if (!pC || !pA || !pB || !pD || !p1 || !p2) return false;
  if (Math.abs(measureAngleDegrees(pC, p1, p2) - 90) <= 2.5) return false;
  for (const [fId, eId] of [[arm1Id, arm2Id], [arm2Id, arm1Id]] as const) {
    for (const [adj1, adj2] of [[qB, qD], [qD, qB]] as const) {
      const pF = pos.get(fId)!, pAdj1 = pos.get(adj1)!, pAdj2 = pos.get(adj2)!;
      const e1x = pAdj1.x - pA.x, e1y = pAdj1.y - pA.y, l1 = Math.hypot(e1x, e1y);
      const e2x = pAdj2.x - pA.x, e2y = pAdj2.y - pA.y, l2 = Math.hypot(e2x, e2y);
      if (l1 < 1e-4 || l2 < 1e-4 || Math.abs(l1 / l2 - 1) > 0.08) continue;
      const tEdge = ((pF.x - pA.x) * e1x + (pF.y - pA.y) * e1y) / (l1 * l1);
      const perpEdge = Math.abs((pF.x - pA.x) * e1y - (pF.y - pA.y) * e1x) / l1;
      const connectsE = segments.some((s) => (s.fromVertexId === adj1 && s.toVertexId === eId) || (s.toVertexId === adj1 && s.fromVertexId === eId));
      if (perpEdge > l1 * 0.04 || tEdge <= 0.04 || tEdge >= 0.96 || !connectsE) continue;
      const dAF = measureDistance(pA, pF);
      const pFNew = { x: r3(pA.x + (e2x / l2) * dAF), y: r3(pA.y + (e2y / l2) * dAF) };
      const pENew = { x: r3(pAdj1.x + (e1x / l1) * (l1 - dAF)), y: r3(pAdj1.y + (e1y / l1) * (l1 - dAF)) };
      if (Math.abs(measureAngleDegrees(pC, pFNew, pENew) - 90) <= 1.0) {
        pos.set(fId, pFNew);
        pos.set(eId, pENew);
        return true;
      }
    }
  }
  return false;
}

function solveAuxiliaryRightAnglesAroundQuads(
  pos: Map<string, Point2DCoordinate>,
  segments: readonly CanonicalSegmentNode[],
  angles: readonly CanonicalAngleNode[],
  polygons: readonly (readonly string[])[] | undefined
): void {
  const quads = (polygons ?? []).filter((p) => isOrthogonalQuad(p, pos));
  if (quads.length === 0) return;
  const deg = new Map<string, number>();
  for (const s of segments) {
    deg.set(s.fromVertexId, (deg.get(s.fromVertexId) ?? 0) + 1);
    deg.set(s.toVertexId, (deg.get(s.toVertexId) ?? 0) + 1);
  }
  for (const ang of angles) {
    if (!ang.isRightAngle) continue;
    const hostQuad = quads.find((q) => q.includes(ang.vertexId));
    if (!hostQuad) continue;
    const arm1InQuad = hostQuad.includes(ang.arm1VertexId);
    const arm2InQuad = hostQuad.includes(ang.arm2VertexId);
    if (arm1InQuad && arm2InQuad) continue;
    if (!arm1InQuad && !arm2InQuad && tryFixSquareCornerCongruence(pos, segments, hostQuad, ang.vertexId, ang.arm1VertexId, ang.arm2VertexId)) continue;
    const freeId = !arm1InQuad && (deg.get(ang.arm1VertexId) ?? 0) <= 2 ? ang.arm1VertexId : !arm2InQuad && (deg.get(ang.arm2VertexId) ?? 0) <= 2 ? ang.arm2VertexId : null;
    if (!freeId) continue;
    const fixedId = freeId === ang.arm1VertexId ? ang.arm2VertexId : ang.arm1VertexId;
    const pv = pos.get(ang.vertexId), pf = pos.get(fixedId), pFree = pos.get(freeId);
    if (!pv || !pf || !pFree) continue;
    if (Math.abs(measureAngleDegrees(pv, pf, pFree) - 90) <= 2.5) continue;
    const fx = pf.x - pv.x, fy = pf.y - pv.y;
    const fLen = Math.hypot(fx, fy) || 1;
    const freeLen = measureDistance(pv, pFree) || fLen;
    let nx = -fy / fLen, ny = fx / fLen;
    if (nx * (pFree.x - pv.x) + ny * (pFree.y - pv.y) < 0) { nx = -nx; ny = -ny; }
    pos.set(freeId, { x: r3(pv.x + nx * freeLen), y: r3(pv.y + ny * freeLen) });
  }
}

function adjustRayPointForEqualSegments(
  pos: Map<string, Point2DCoordinate>,
  segments: readonly CanonicalSegmentNode[],
  polygons: readonly (readonly string[])[] | undefined,
  prompt?: string
): void {
  if (!prompt) return;
  const polyVerts = new Set((polygons ?? []).flat());
  const eqMatches = Array.from(prompt.replace(/\\overline\s*\{([A-Za-z]+)\}/g, "$1").matchAll(/\b([A-Z]{2})\s*=\s*([A-Z]{2})\b/g));
  for (const m of eqMatches) {
    const [, e1, e2] = m;
    for (const [varEdge, refEdge] of [[e1, e2], [e2, e1]] as const) {
      const a = varEdge[0], b = varEdge[1], r1 = refEdge[0], r2 = refEdge[1];
      const freeV = !polyVerts.has(b) ? b : !polyVerts.has(a) ? a : null;
      if (!freeV) continue;
      const anchorV = freeV === b ? a : b;
      const pAnc = pos.get(anchorV), pFree = pos.get(freeV), pR1 = pos.get(r1), pR2 = pos.get(r2);
      if (!pAnc || !pFree || !pR1 || !pR2) continue;
      const targetLen = measureDistance(pR1, pR2);
      const curLen = measureDistance(pAnc, pFree);
      if (targetLen <= 0.1 || curLen <= 0.1 || Math.abs(targetLen / curLen - 1) <= 0.03) continue;
      const ux = (pFree.x - pAnc.x) / curLen, uy = (pFree.y - pAnc.y) / curLen;
      const nextPt = { x: r3(pAnc.x + ux * targetLen), y: r3(pAnc.y + uy * targetLen) };
      const connectedTips = segments.filter((s) => (s.fromVertexId === freeV || s.toVertexId === freeV)).map((s) => s.fromVertexId === freeV ? s.toVertexId : s.fromVertexId);
      if (connectedTips.length <= 2) pos.set(freeV, nextPt);
    }
  }
}

function alignParallelQuadEdges(
  pos: Map<string, Point2DCoordinate>,
  angles: readonly CanonicalAngleNode[],
  polygons: readonly (readonly string[])[] | undefined,
  prompt?: string
): void {
  if (!prompt || !polygons) return;
  const clean = prompt.replace(/\\overline\s*\{([A-Za-z]+)\}/g, "$1").replace(/\\parallel/g, "//");
  for (const m of clean.matchAll(/\b([A-Z]{2})\s*(?:\/\/|يوازي)\s*([A-Z]{2})\b/g)) {
    const [, e1, e2] = m;
    const quad = polygons.find((p) => p.length === 4 && [e1[0], e1[1], e2[0], e2[1]].every((v) => p.includes(v)));
    if (!quad) continue;
    const p1a = pos.get(e1[0]), p1b = pos.get(e1[1]), p2a = pos.get(e2[0]), p2b = pos.get(e2[1]);
    if (!p1a || !p1b || !p2a || !p2b) continue;
    const dx1 = p1b.x - p1a.x, dy1 = p1b.y - p1a.y, l1 = Math.hypot(dx1, dy1);
    const dx2 = p2b.x - p2a.x, dy2 = p2b.y - p2a.y, l2 = Math.hypot(dx2, dy2);
    if (l1 < 1e-3 || l2 < 1e-3) continue;
    const cross = Math.abs(dx1 * dy2 - dy1 * dx2) / (l1 * l2);
    if (cross <= 0.02 || cross > 0.35) continue;
    const rightVerts = new Set(angles.filter((a) => a.isRightAngle).map((a) => a.vertexId));
    if (rightVerts.has(e2[0]) && rightVerts.has(e1[0])) {
      const sign = dx1 * dx2 + dy1 * dy2 >= 0 ? 1 : -1;
      pos.set(e2[1], { x: r3(p2a.x + (sign * dx1 * l2) / l1), y: r3(p2a.y + (sign * dy1 * l2) / l1) });
    } else if (rightVerts.has(e2[1]) && rightVerts.has(e1[1])) {
      const sign = dx1 * dx2 + dy1 * dy2 >= 0 ? 1 : -1;
      pos.set(e2[0], { x: r3(p2b.x - (sign * dx1 * l2) / l1), y: r3(p2b.y - (sign * dy1 * l2) / l1) });
    }
  }
}

function healSymmetricTwinTriangles(
  pos: Map<string, Point2DCoordinate>,
  polygons: readonly (readonly string[])[] | undefined,
  prompt?: string
): void {
  if (!prompt || !polygons || polygons.length < 2) return;
  const clean = prompt.replace(/\\overline\s*\{([A-Za-z]+)\}/g, "$1").replace(/\\angle/g, "∠");
  const tris = polygons.filter((p) => p.length === 3);
  for (let i = 0; i < tris.length; i++) {
    for (let j = i + 1; j < tris.length; j++) {
      const shared = tris[i].filter((v) => tris[j].includes(v));
      if (shared.length !== 2) continue;
      const [u, v] = shared;
      const pId = tris[i].find((x) => !shared.includes(x));
      const qId = tris[j].find((x) => !shared.includes(x));
      if (!pId || !qId) continue;
      const eqU = new RegExp(`\\b(${u}${pId}|${pId}${u})\\s*=\\s*(${u}${qId}|${qId}${u})\\b|\\b(${u}${qId}|${qId}${u})\\s*=\\s*(${u}${pId}|${pId}${u})\\b`).test(clean);
      const eqV = new RegExp(`\\b(${v}${pId}|${pId}${v})\\s*=\\s*(${v}${qId}|${qId}${v})\\b|\\b(${v}${qId}|${qId}${v})\\s*=\\s*(${v}${pId}|${pId}${v})\\b`).test(clean);
      if (!eqU || !eqV) continue;
      const pu = pos.get(u), pv = pos.get(v), pp = pos.get(pId), pq = pos.get(qId);
      if (!pu || !pv || !pp || !pq) continue;
      const dx = pv.x - pu.x, dy = pv.y - pu.y, len2 = dx * dx + dy * dy;
      if (len2 < 1e-4) continue;
      let pRef = { ...pp };
      const angM = clean.match(new RegExp(`m\\s*\\(\\s*∠\\s*(${pId}|${qId})\\s*\\)\\s*=\\s*(\\d+)`));
      const targetDeg = angM ? Number(angM[2]) : NaN;
      const tProj = ((pRef.x - pu.x) * dx + (pRef.y - pu.y) * dy) / len2;
      const proj = { x: pu.x + tProj * dx, y: pu.y + tProj * dy };
      if (Number.isFinite(targetDeg) && targetDeg > 92 && measureAngleDegrees(pRef, pu, pv) < 92) {
        pRef = { x: r3(proj.x + (pRef.x - proj.x) * 0.65), y: r3(proj.y + (pRef.y - proj.y) * 0.65) };
        pos.set(pId, pRef);
      }
      const d1 = measureDistance(pu, pRef) / (measureDistance(pu, pq) || 1);
      const d2 = measureDistance(pv, pRef) / (measureDistance(pv, pq) || 1);
      if (Math.abs(d1 - 1) > 0.03 || Math.abs(d2 - 1) > 0.03) {
        pos.set(qId, { x: r3(2 * proj.x - pRef.x), y: r3(2 * proj.y - pRef.y) });
      }
    }
  }
}

export function healGeometrySceneTopology(params: {
  readonly vertices: CanonicalVertexNode[];
  readonly segments: readonly CanonicalSegmentNode[];
  readonly angles: readonly CanonicalAngleNode[];
  readonly polygons?: readonly (readonly string[])[];
  readonly contextPromptArabic?: string;
  readonly protectedVertexIds?: ReadonlySet<string>;
}): void {
  const { vertices, segments, angles, polygons, contextPromptArabic, protectedVertexIds } = params;
  if (vertices.length < 3) return;
  const pos = new Map<string, Point2DCoordinate>(vertices.map((v) => [v.id, { ...v.position }]));
  const xs = vertices.map((v) => v.position.x), ys = vertices.map((v) => v.position.y);
  const diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;

  unflattenCollinearTriangles(pos, segments, polygons);
  healSymmetricTwinTriangles(pos, polygons, contextPromptArabic);
  snapFloatingSegmentEndpointsToPolygons(pos, segments, polygons, diag, protectedVertexIds);
  solveAuxiliaryRightAnglesAroundQuads(pos, segments, angles, polygons);
  adjustRayPointForEqualSegments(pos, segments, polygons, contextPromptArabic);
  alignParallelQuadEdges(pos, angles, polygons, contextPromptArabic);

  for (let i = 0; i < vertices.length; i++) {
    const p = pos.get(vertices[i].id);
    if (p) vertices[i] = { ...vertices[i], position: p };
  }
}
