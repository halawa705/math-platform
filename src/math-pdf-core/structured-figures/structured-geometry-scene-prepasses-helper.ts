/**
 * @file structured-geometry-scene-prepasses-helper.ts
 * @description التحليلات المسبقة لحلّال إحداثيات المشهد الهندسي المركب (`geometry_scene`):
 * استخلاص قيود الاستقامة والصلابة، الحل التحليلي لتوازي زوجين عند رأس، وإبعاد القطع الوسطية المتداخلة (مثل المقالي 29).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطراً).
 */

import type {
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { measureAngleDegrees, measureDistance } from "../geometry-engine/verification/figure-vector-measure-helpers";

export const MODULE_ID_STRUCTURED_GEOMETRY_SCENE_PREPASSES_HELPER =
  "structured_geometry_scene_prepasses_helper" as const;

export interface SceneAngleTarget {
  readonly vertex: string;
  readonly arm1: string;
  readonly arm2: string;
  readonly expected: number;
}

export interface SceneLengthTarget {
  readonly from: string;
  readonly to: string;
  readonly numericValue?: number;
  readonly targetLen: number;
}

export interface SceneCollinearConstraint {
  readonly midId: string;
  readonly endA: string;
  readonly endB: string;
  readonly isMidpoint: boolean;
}

export const isSyntheticSceneId = (id: string): boolean => id.startsWith("__");

export function computeSceneBoxDiag(
  pos: ReadonlyMap<string, Point2DCoordinate>,
  vertices: readonly CanonicalVertexNode[]
): number {
  const pts = vertices.filter((v) => !v.hideVertexDot).map((v) => pos.get(v.id)!).filter(Boolean);
  if (pts.length < 2) return 1;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
}

export function detectCollinearConstraints(
  vertices: readonly CanonicalVertexNode[],
  segments: readonly CanonicalSegmentNode[],
  origPos: ReadonlyMap<string, Point2DCoordinate>
): SceneCollinearConstraint[] {
  const collinear: SceneCollinearConstraint[] = [];
  for (const s of segments) {
    if (isSyntheticSceneId(s.fromVertexId) || isSyntheticSceneId(s.toVertexId)) continue;
    const p1 = origPos.get(s.fromVertexId);
    const p2 = origPos.get(s.toVertexId);
    if (!p1 || !p2) continue;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    for (const v of vertices) {
      if (isSyntheticSceneId(v.id) || v.id === s.fromVertexId || v.id === s.toVertexId) continue;
      const pm = origPos.get(v.id)!;
      const cross =
        Math.abs((pm.x - p1.x) * dy - (pm.y - p1.y) * dx) /
        (len * Math.max(Math.hypot(pm.x - p1.x, pm.y - p1.y), 1e-4));
      const t = ((pm.x - p1.x) * dx + (pm.y - p1.y) * dy) / (len * len);
      if (cross < 0.015 && t > 0.02 && t < 0.98) {
        collinear.push({
          midId: v.id,
          endA: s.fromVertexId,
          endB: s.toVertexId,
          isMidpoint: Math.abs(t - 0.5) < 0.04,
        });
      }
    }
  }
  return collinear;
}

export function buildSceneStiffnessMap(
  vertices: readonly CanonicalVertexNode[],
  segments: readonly CanonicalSegmentNode[],
  polygons: readonly (readonly string[])[] | undefined,
  collinear: readonly SceneCollinearConstraint[]
): Map<string, number> {
  const stiff = new Map<string, number>(vertices.map((v) => [v.id, 1]));
  for (const s of segments) {
    if (isSyntheticSceneId(s.fromVertexId) || isSyntheticSceneId(s.toVertexId)) continue;
    stiff.set(s.fromVertexId, (stiff.get(s.fromVertexId) ?? 1) + 0.5);
    stiff.set(s.toVertexId, (stiff.get(s.toVertexId) ?? 1) + 0.5);
  }
  for (const poly of polygons ?? []) {
    const bonus = poly.length >= 5 ? 6 : poly.length === 4 ? 2.5 : 1;
    for (const id of poly) stiff.set(id, (stiff.get(id) ?? 1) + bonus);
  }
  for (const c of collinear) {
    stiff.set(c.endA, (stiff.get(c.endA) ?? 1) + 1.5);
    stiff.set(c.endB, (stiff.get(c.endB) ?? 1) + 1.5);
  }
  return stiff;
}

function pointToSegmentDistance(p: Point2DCoordinate, a: Point2DCoordinate, b: Point2DCoordinate): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return measureDistance(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function separateCrowdedMidpointBridges(
  pos: Map<string, Point2DCoordinate>,
  segments: readonly CanonicalSegmentNode[],
  collinear: readonly SceneCollinearConstraint[],
  diag: number
): boolean {
  let moved = false;
  const midpoints = collinear.filter((c) => c.isMidpoint);
  if (midpoints.length < 2) return false;
  const byApex = new Map<string, SceneCollinearConstraint[]>();
  for (const m of midpoints) {
    for (const apex of [m.endA, m.endB]) {
      byApex.set(apex, [...(byApex.get(apex) ?? []), m]);
    }
  }
  for (const [apexId, pairs] of byApex.entries()) {
    if (pairs.length !== 2) continue;
    const pApex = pos.get(apexId);
    const dId = pairs[0].endA === apexId ? pairs[0].endB : pairs[0].endA;
    const eId = pairs[1].endA === apexId ? pairs[1].endB : pairs[1].endA;
    const m1Id = pairs[0].midId;
    const m2Id = pairs[1].midId;
    const pD = pos.get(dId), pE = pos.get(eId), pM1 = pos.get(m1Id), pM2 = pos.get(m2Id);
    if (!pApex || !pD || !pE || !pM1 || !pM2) continue;
    const hasBridge = segments.some(
      (s) => (s.fromVertexId === m1Id && s.toVertexId === m2Id) || (s.fromVertexId === m2Id && s.toVertexId === m1Id)
    );
    if (!hasBridge) continue;
    const midDE = { x: (pD.x + pE.x) / 2, y: (pD.y + pE.y) / 2 };
    const dir = { x: pApex.x - midDE.x, y: pApex.y - midDE.y };
    if (Math.hypot(dir.x, dir.y) < 1e-4) continue;
    const excluded = new Set([apexId, dId, eId, m1Id, m2Id]);
    const crowded = segments.some((s) => {
      if (excluded.has(s.fromVertexId) || excluded.has(s.toVertexId)) return false;
      const pa = pos.get(s.fromVertexId), pb = pos.get(s.toVertexId);
      if (!pa || !pb) return false;
      return Math.min(pointToSegmentDistance(pM1, pa, pb), pointToSegmentDistance(pM2, pa, pb)) < diag * 0.14;
    });
    if (!crowded) continue;
    const nextApex = { x: midDE.x + dir.x * 1.65, y: midDE.y + dir.y * 1.65 };
    pos.set(apexId, nextApex);
    pos.set(m1Id, { x: (pD.x + nextApex.x) / 2, y: (pD.y + nextApex.y) / 2 });
    pos.set(m2Id, { x: (pE.x + nextApex.x) / 2, y: (pE.y + nextApex.y) / 2 });
    moved = true;
  }
  return moved;
}

export function solveAnalyticalTwoParallelVertex(
  pos: Map<string, Point2DCoordinate>,
  segments: readonly CanonicalSegmentNode[],
  parallelGroups: ReadonlyMap<1 | 2, CanonicalSegmentNode[]>
): void {
  const g1 = parallelGroups.get(1) ?? [];
  const g2 = parallelGroups.get(2) ?? [];
  if (g1.length < 2 || g2.length < 2) return;
  for (const s1 of g1) {
    for (const s2 of g2) {
      const shared = [s1.fromVertexId, s1.toVertexId].find((id) => id === s2.fromVertexId || id === s2.toVertexId);
      if (!shared || isSyntheticSceneId(shared)) continue;
      const incident = segments.filter((s) => s.fromVertexId === shared || s.toVertexId === shared);
      if (incident.length !== 2) continue;
      const p1Id = s1.fromVertexId === shared ? s1.toVertexId : s1.fromVertexId;
      const p2Id = s2.fromVertexId === shared ? s2.toVertexId : s2.fromVertexId;
      const ref1 = g1.find((s) => s !== s1 && s.fromVertexId !== shared && s.toVertexId !== shared);
      const ref2 = g2.find((s) => s !== s2 && s.fromVertexId !== shared && s.toVertexId !== shared);
      if (!ref1 || !ref2) continue;
      const p1 = pos.get(p1Id), p2 = pos.get(p2Id);
      const r1a = pos.get(ref1.fromVertexId), r1b = pos.get(ref1.toVertexId);
      const r2a = pos.get(ref2.fromVertexId), r2b = pos.get(ref2.toVertexId);
      if (!p1 || !p2 || !r1a || !r1b || !r2a || !r2b) continue;
      const dx1 = r1b.x - r1a.x, dy1 = r1b.y - r1a.y;
      const dx2 = r2b.x - r2a.x, dy2 = r2b.y - r2a.y;
      const det = dx1 * dy2 - dy1 * dx2;
      if (Math.abs(det) < 1e-5) continue;
      const t = ((p2.x - p1.x) * dy2 - (p2.y - p1.y) * dx2) / det;
      const cand = { x: p1.x + t * dx1, y: p1.y + t * dy1 };
      if (measureDistance(cand, p1) > 0.25 && measureDistance(cand, p2) > 0.25) {
        pos.set(shared, cand);
      }
    }
  }
}

export function isOrthogonalQuad(
  poly: readonly string[],
  pos: ReadonlyMap<string, Point2DCoordinate>,
  tolDeg = 2.5,
  tolSideRatio = 0.03
): boolean {
  if (poly.length !== 4) return false;
  const pts = poly.map((id) => pos.get(id));
  if (pts.some((p) => !p)) return false;
  for (let i = 0; i < 4; i++) {
    const deg = measureAngleDegrees(pts[i]!, pts[(i + 3) % 4]!, pts[(i + 1) % 4]!);
    if (Math.abs(deg - 90) > tolDeg) return false;
  }
  const s0 = measureDistance(pts[0]!, pts[1]!);
  const s1 = measureDistance(pts[1]!, pts[2]!);
  const s2 = measureDistance(pts[2]!, pts[3]!);
  const s3 = measureDistance(pts[3]!, pts[0]!);
  if (s0 <= 0 || s1 <= 0 || s2 <= 0 || s3 <= 0) return false;
  return Math.abs(s0 / s2 - 1) <= tolSideRatio && Math.abs(s1 / s3 - 1) <= tolSideRatio;
}

export function preservesOrthogonalQuadsAndProportions(params: {
  readonly polygons: readonly (readonly string[])[] | undefined;
  readonly origPos: ReadonlyMap<string, Point2DCoordinate>;
  readonly candPos: ReadonlyMap<string, Point2DCoordinate>;
  readonly origDiag: number;
  readonly candDiag: number;
}): boolean {
  const { polygons, origPos, candPos } = params;
  for (const poly of polygons ?? []) {
    if (isOrthogonalQuad(poly, origPos, 2.5, 0.03) && !isOrthogonalQuad(poly, candPos, 4, 0.05)) {
      return false;
    }
    for (let i = 0; i < poly.length; i++) {
      const a0 = origPos.get(poly[i]), b0 = origPos.get(poly[(i + 1) % poly.length]);
      const a1 = candPos.get(poly[i]), b1 = candPos.get(poly[(i + 1) % poly.length]);
      if (!a0 || !b0 || !a1 || !b1) continue;
      const d0 = measureDistance(a0, b0);
      const d1 = measureDistance(a1, b1);
      if (d0 > 0.1 && d1 < d0 * 0.45) return false;
    }
  }
  return true;
}
