/**
 * @file euclidean-flatten-primitives-kernel.ts
 * @description النواة الإقليدية الموحدة للمنصة فوق `@flatten-js/core` و `polylabel`:
 * توفر تقاطع الدائرتين بالاتجاه الخارجي (SSS)، تقاطع المستقيمات اللانهائية،
 * المركز البصري الأوسع داخل أي مضلع (`polylabel`)، فحص وقوع قطعة على حدود مضلع، وفحص التقاطع الذاتي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import { Circle, Line, Point, Segment } from "@flatten-js/core";
import polylabel from "polylabel";
import type { Point2DCoordinate } from "../ssot/geometry-archetype-ssot";

export const MODULE_ID_EUCLIDEAN_FLATTEN_PRIMITIVES_KERNEL =
  "euclidean_flatten_primitives_kernel" as const;

const r3 = (n: number): number => Number(n.toFixed(3));

export interface VisualCenterResult {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/**
 * يحسب تقاطع دائرتين بدقة `@flatten-js/core` ويختار النقطة الواقعة على الجهة الخارجية
 * من القطعة (p1 -> p2)، أي في الجهة المقابلة لنقطة المرجع الداخلية.
 */
export function intersectTwoCirclesOutward(
  p1: Point2DCoordinate,
  p2: Point2DCoordinate,
  r1: number,
  r2: number,
  referenceInsidePt: Point2DCoordinate
): Point2DCoordinate | null {
  if (!Number.isFinite(r1) || !Number.isFinite(r2) || r1 <= 0 || r2 <= 0) return null;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-4 || r1 + r2 <= d + 1e-5 || Math.abs(r1 - r2) >= d - 1e-5) {
    return null;
  }

  const c1 = new Circle(new Point(p1.x, p1.y), r1);
  const c2 = new Circle(new Point(p2.x, p2.y), r2);
  const hits = c1.intersect(c2);
  if (hits.length === 0) return null;
  if (hits.length === 1) return { x: r3(hits[0].x), y: r3(hits[0].y) };

  const sideOf = (px: number, py: number): number =>
    dx * (py - p1.y) - dy * (px - p1.x);
  const refSide = sideOf(referenceInsidePt.x, referenceInsidePt.y);

  const chosen =
    hits.find((h) => sideOf(h.x, h.y) * refSide < 0) ??
    hits.reduce((best, cur) =>
      Math.hypot(cur.x - referenceInsidePt.x, cur.y - referenceInsidePt.y) >
      Math.hypot(best.x - referenceInsidePt.x, best.y - referenceInsidePt.y)
        ? cur
        : best
    );

  return { x: r3(chosen.x), y: r3(chosen.y) };
}

/**
 * يحسب نقطة تقاطع مستقيمين لانهائيين باستخدام `@flatten-js/core` `Line.intersect`.
 */
export function intersectTwoInfiniteLinesFlatten(
  a1: Point2DCoordinate,
  a2: Point2DCoordinate,
  b1: Point2DCoordinate,
  b2: Point2DCoordinate
): Point2DCoordinate | null {
  if (Math.hypot(a2.x - a1.x, a2.y - a1.y) < 1e-6) return null;
  if (Math.hypot(b2.x - b1.x, b2.y - b1.y) < 1e-6) return null;
  const det = (a2.x - a1.x) * (b2.y - b1.y) - (a2.y - a1.y) * (b2.x - b1.x);
  if (Math.abs(det) < 1e-6) return null;

  const l1 = new Line(new Point(a1.x, a1.y), new Point(a2.x, a2.y));
  const l2 = new Line(new Point(b1.x, b1.y), new Point(b2.x, b2.y));
  const hits = l1.intersect(l2);
  if (hits.length === 0) return null;
  const h = hits[0];
  if (!Number.isFinite(h.x) || !Number.isFinite(h.y)) return null;
  return { x: r3(h.x), y: r3(h.y) };
}

/**
 * يجد المركز البصري الأوسع (Pole of Inaccessibility) داخل أي مضلع حتى المقعر باستخدام `polylabel`.
 */
export function computePolygonVisualCenterPolylabel(
  pts: readonly Point2DCoordinate[],
  precision?: number
): VisualCenterResult | null {
  if (pts.length < 3) return null;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
  const effPrecision = precision ?? Math.max(0.05, span * 0.015);

  const ring: Array<[number, number]> = pts.map((p) => [p.x, p.y]);
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) > 1e-6) {
    ring.push([first[0], first[1]]);
  }

  try {
    const res = polylabel([ring], effPrecision);
    if (Number.isFinite(res[0]) && Number.isFinite(res[1])) {
      return {
        x: r3(res[0]),
        y: r3(res[1]),
        radius: Number.isFinite(res.distance) ? Math.max(0, res.distance) : 0,
      };
    }
  } catch {
    // Fallback below on degenerate polygons
  }

  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  return { x: r3(cx), y: r3(cy), radius: 0 };
}

/**
 * يتحقق مما إذا كانت القطعة (pA-pB) تقع كاملةً على أحد الأضلاع الخارجية لأي مضلع
 * (حتى إن تم تقسيم الضلع بنقطة أو أكثر مثل AD و DB و AE و EC).
 */
export function isSegmentOnAnyPolygonBoundary(
  pA: Point2DCoordinate,
  pB: Point2DCoordinate,
  polygonsPts: readonly (readonly Point2DCoordinate[])[],
  tolerancePx?: number
): boolean {
  const segLen = Math.hypot(pB.x - pA.x, pB.y - pA.y);
  if (segLen < 1e-4) return false;
  const ptA = new Point(pA.x, pA.y);
  const ptB = new Point(pB.x, pB.y);

  for (const poly of polygonsPts) {
    if (poly.length < 3) continue;
    for (let i = 0; i < poly.length; i++) {
      const e1 = poly[i];
      const e2 = poly[(i + 1) % poly.length];
      const edgeLen = Math.hypot(e2.x - e1.x, e2.y - e1.y);
      if (edgeLen < 1e-4) continue;

      const edge = new Segment(new Point(e1.x, e1.y), new Point(e2.x, e2.y));
      const tol = tolerancePx ?? Math.max(0.05, edgeLen * 0.025);
      const distA = edge.distanceTo(ptA)[0];
      const distB = edge.distanceTo(ptB)[0];
      if (distA <= tol && distB <= tol) {
        return true;
      }
      if (edge.contains(ptA) && edge.contains(ptB)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * يتحقق من وجود تقاطع ذاتي بين أي ضلعين غير متجاورين في مضلع باستخدام `@flatten-js/core`.
 */
export function hasSelfIntersectingSegmentsFlatten(
  polyPts: readonly Point2DCoordinate[]
): boolean {
  const n = polyPts.length;
  if (n < 4) return false;
  const segs: Segment[] = [];
  for (let i = 0; i < n; i++) {
    const a = polyPts[i];
    const b = polyPts[(i + 1) % n];
    segs.push(new Segment(new Point(a.x, a.y), new Point(b.x, b.y)));
  }

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const areAdjacent = j === i + 1 || (i === 0 && j === n - 1);
      if (areAdjacent) continue;
      if (segs[i].intersect(segs[j]).length > 0) {
        return true;
      }
    }
  }
  return false;
}

/**
 * يحسب نقاط تقاطع مستقيم لانهائي (يمر بـ lineA و lineB) مع دائرة باستخدام `@flatten-js/core`،
 * مرتبة تصاعدياً حسب البعد عن النقطة lineA (مثال: القريب ثم البعيد في القاطع من نقطة خارجية).
 */
export function intersectLineWithCircleFlatten(
  lineA: Point2DCoordinate,
  lineB: Point2DCoordinate,
  center: Point2DCoordinate,
  radius: number
): readonly Point2DCoordinate[] {
  if (!Number.isFinite(radius) || radius <= 0) return [];
  if (Math.hypot(lineB.x - lineA.x, lineB.y - lineA.y) < 1e-6) return [];

  const line = new Line(new Point(lineA.x, lineA.y), new Point(lineB.x, lineB.y));
  const circle = new Circle(new Point(center.x, center.y), radius);
  const hits = line.intersect(circle);
  if (hits.length === 0) return [];

  return hits
    .map((h) => ({ x: r3(h.x), y: r3(h.y) }))
    .sort(
      (p1, p2) =>
        Math.hypot(p1.x - lineA.x, p1.y - lineA.y) -
        Math.hypot(p2.x - lineA.x, p2.y - lineA.y)
    );
}

/**
 * يحسب نقطتي التماس الحقيقيتين من نقطة خارجية إلى دائرة عبر دائرة طاليس (`Circle.intersect`)
 * بحيث تكون زاوية نصف القطر مع المماس 90.0° بدقة مطلقة.
 */
export function computeCircleTangentsFromExternalPointFlatten(
  extPt: Point2DCoordinate,
  center: Point2DCoordinate,
  radius: number
): readonly [Point2DCoordinate, Point2DCoordinate] | null {
  if (!Number.isFinite(radius) || radius <= 0) return null;
  const dist = Math.hypot(extPt.x - center.x, extPt.y - center.y);
  if (dist <= radius + 1e-3) return null;

  const mid = new Point((extPt.x + center.x) / 2, (extPt.y + center.y) / 2);
  const thales = new Circle(mid, dist / 2);
  const target = new Circle(new Point(center.x, center.y), radius);
  const hits = target.intersect(thales);
  if (hits.length < 2) return null;

  const baseAng = Math.atan2(extPt.y - center.y, extPt.x - center.x);
  const relAng = (p: Point): number => {
    let diff = Math.atan2(p.y - center.y, p.x - center.x) - baseAng;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  };
  const sorted = [...hits].sort((a, b) => relAng(b) - relAng(a));
  return [
    { x: r3(sorted[0].x), y: r3(sorted[0].y) },
    { x: r3(sorted[1].x), y: r3(sorted[1].y) },
  ];
}

/**
 * يحسب نقطة التقاطع الداخلية الفعلية لقطعتين مستقيمتين (يتجاهل التلامس عند الأطراف المشتركة).
 */
export function intersectTwoSegmentsFlatten(
  a1: Point2DCoordinate,
  a2: Point2DCoordinate,
  b1: Point2DCoordinate,
  b2: Point2DCoordinate
): Point2DCoordinate | null {
  const s1 = new Segment(new Point(a1.x, a1.y), new Point(a2.x, a2.y));
  const s2 = new Segment(new Point(b1.x, b1.y), new Point(b2.x, b2.y));
  const hits = s1.intersect(s2);
  if (hits.length === 0) return null;

  const h = hits[0];
  const eps = 1e-3;
  const nearEnd = [a1, a2, b1, b2].some((p) => Math.hypot(p.x - h.x, p.y - h.y) < eps);
  if (nearEnd) return null;
  return { x: r3(h.x), y: r3(h.y) };
}

