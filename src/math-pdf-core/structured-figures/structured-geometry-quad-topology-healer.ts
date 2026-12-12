/**
 * @file structured-geometry-quad-topology-healer.ts
 * @description مساعد طوبولوجي ذري للأشكال الرباعية والمثلثات المتناظرة:
 * يعالج تدوير الزوايا القائمة المساعدة حول المربع/المستطيل (بما فيه تطابق زوايا المربع #25)،
 * محاذاة الأضلاع المتوازية داخل الرباعي، وتماثل المثلثين المشتركين في ضلع (#22).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import type { CanonicalAngleNode, CanonicalSegmentNode, Point2DCoordinate } from "../ssot/geometry-archetype-ssot";
import { measureAngleDegrees, measureDistance } from "../geometry-engine/verification/figure-vector-measure-helpers";
import { isOrthogonalQuad } from "./structured-geometry-scene-prepasses-helper";

export const MODULE_ID_STRUCTURED_GEOMETRY_QUAD_TOPOLOGY_HEALER =
  "structured_geometry_quad_topology_healer" as const;

const r3 = (n: number): number => Number(n.toFixed(3));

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

export function solveAuxiliaryRightAnglesAroundQuads(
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
    const fx = pf.x - pv.x, fy = pf.y - pv.y, fLen = Math.hypot(fx, fy) || 1;
    const freeLen = measureDistance(pv, pFree) || fLen;
    let nx = -fy / fLen, ny = fx / fLen;
    if (nx * (pFree.x - pv.x) + ny * (pFree.y - pv.y) < 0) { nx = -nx; ny = -ny; }
    pos.set(freeId, { x: r3(pv.x + nx * freeLen), y: r3(pv.y + ny * freeLen) });
  }
}

export function alignParallelQuadEdges(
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

export function healSymmetricTwinTriangles(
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
      const pId = tris[i].find((x) => !shared.includes(x)), qId = tris[j].find((x) => !shared.includes(x));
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
