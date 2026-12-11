/**
 * @file structured-geometry-dangling-points-recovery.ts
 * @description مستعيد حتمي للنقاط المرجعية الناقصة في `geometry_scene` (مثل نقطة امتداد شعاع `D-F-E`
 * عندما تُذكر في `segments` أو `angles` دون تعريف إحداثياتها في `points`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 120 سطراً).
 */

import type { Point2DCoordinate } from "../ssot/geometry-archetype-ssot";
import { solveGeometryConstructions } from "./structured-geometry-constructions-solver";
import type { GeometrySceneConstructionNode } from "./structured-geometry-scene-spec-types";

export const MODULE_ID_STRUCTURED_GEOMETRY_DANGLING_POINTS_RECOVERY =
  "structured_geometry_dangling_points_recovery" as const;

const r3 = (n: number): number => Number(n.toFixed(3));

export function recoverDanglingScenePoints(
  record: Record<string, unknown>
): Record<string, unknown> {
  const rawPts =
    record.points && typeof record.points === "object" && !Array.isArray(record.points)
      ? (record.points as Record<string, readonly [number, number]>)
      : {};
  const constructions = Array.isArray(record.constructions)
    ? (record.constructions as readonly GeometrySceneConstructionNode[])
    : undefined;
  const solved = solveGeometryConstructions(rawPts, constructions);
  const known = new Map<string, Point2DCoordinate>(solved.pointsMap);
  if (known.size < 3) return record;

  const segs = Array.isArray(record.segments)
    ? (record.segments as ReadonlyArray<{ readonly from?: string; readonly to?: string }>)
    : [];
  const angs = Array.isArray(record.angles)
    ? (record.angles as ReadonlyArray<{ readonly vertex?: string; readonly arm1?: string; readonly arm2?: string }>)
    : [];
  const polys = Array.isArray(record.polygons)
    ? (record.polygons as ReadonlyArray<readonly string[]>)
    : [];

  const referenced = new Set<string>();
  for (const s of segs) {
    if (typeof s.from === "string" && s.from.trim()) referenced.add(s.from.trim());
    if (typeof s.to === "string" && s.to.trim()) referenced.add(s.to.trim());
  }
  for (const a of angs) {
    if (typeof a.vertex === "string" && a.vertex.trim()) referenced.add(a.vertex.trim());
    if (typeof a.arm1 === "string" && a.arm1.trim()) referenced.add(a.arm1.trim());
    if (typeof a.arm2 === "string" && a.arm2.trim()) referenced.add(a.arm2.trim());
  }
  for (const p of polys) {
    if (Array.isArray(p)) {
      for (const v of p) if (typeof v === "string" && v.trim()) referenced.add(v.trim());
    }
  }

  const missing = Array.from(referenced).filter((id) => !known.has(id));
  if (missing.length === 0 || missing.length > 3) return record;

  const centroid = Array.from(known.values()).reduce(
    (acc, p) => ({ x: acc.x + p.x / known.size, y: acc.y + p.y / known.size }),
    { x: 0, y: 0 }
  );

  const nextPoints: Record<string, [number, number]> = {};
  for (const [k, v] of Object.entries(rawPts)) {
    if (Array.isArray(v) && v.length === 2) nextPoints[k] = [v[0], v[1]];
  }

  for (const mId of missing) {
    const neighborIds = segs
      .filter((s) => s.from === mId || s.to === mId)
      .map((s) => (s.from === mId ? s.to : s.from))
      .filter((n): n is string => Boolean(n && known.has(n)));

    let placed: Point2DCoordinate | null = null;
    if (neighborIds.length === 1) {
      const midId = neighborIds[0];
      const pMid = known.get(midId)!;
      const anchorId = segs
        .filter((s) => (s.from === midId || s.to === midId) && s.from !== mId && s.to !== mId)
        .map((s) => (s.from === midId ? s.to : s.from))
        .find((n): n is string => Boolean(n && known.has(n)));
      if (anchorId) {
        const pAnchor = known.get(anchorId)!;
        placed = { x: r3(pMid.x + 0.65 * (pMid.x - pAnchor.x)), y: r3(pMid.y + 0.65 * (pMid.y - pAnchor.y)) };
      }
    }

    if (placed) {
      known.set(mId, placed);
      nextPoints[mId] = [placed.x, placed.y];
    }
  }

  return { ...record, points: nextPoints };
}
