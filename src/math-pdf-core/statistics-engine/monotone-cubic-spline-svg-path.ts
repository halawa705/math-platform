/**
 * @file monotone-cubic-spline-svg-path.ts
 * @description محرك رسم المنحنى التكعيبي الرتيب الأملس (`Fritsch-Carlson Monotone Cubic Spline`):
 * يربط جميع نقاط المنحنى التكراري المتجمع والمنحنى التكراري بمنحنى واحد متصل وأملس
 * دون أي تسطيح متقطع عند النقاط ودون تجاوز رتيب للقيم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

export const MODULE_ID_MONOTONE_CUBIC_SPLINE_SVG_PATH =
  "monotone_cubic_spline_svg_path" as const;

export interface SplinePoint2D {
  readonly x: number;
  readonly y: number;
}

interface CubicBezierSegment {
  readonly p0: SplinePoint2D;
  readonly c1: SplinePoint2D;
  readonly c2: SplinePoint2D;
  readonly p1: SplinePoint2D;
}

function computeMonotoneCubicSegments(pts: readonly SplinePoint2D[]): CubicBezierSegment[] {
  const n = pts.length;
  if (n < 2) return [];

  const h: number[] = [];
  const d: number[] = [];
  for (let k = 0; k < n - 1; k += 1) {
    const dx = pts[k + 1].x - pts[k].x;
    const dy = pts[k + 1].y - pts[k].y;
    h.push(dx);
    d.push(dx !== 0 ? dy / dx : 0);
  }

  const m: number[] = new Array<number>(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];

  for (let k = 1; k <= n - 2; k += 1) {
    if (d[k - 1] * d[k] <= 0) {
      m[k] = 0;
    } else {
      const w1 = 2 * h[k] + h[k - 1];
      const w2 = h[k] + 2 * h[k - 1];
      m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]);
    }
  }

  for (let k = 0; k < n - 1; k += 1) {
    if (Math.abs(d[k]) < 1e-9) {
      m[k] = 0;
      m[k + 1] = 0;
    } else {
      const a = m[k] / d[k];
      const b = m[k + 1] / d[k];
      const s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        m[k] = tau * a * d[k];
        m[k + 1] = tau * b * d[k];
      }
    }
  }

  const segments: CubicBezierSegment[] = [];
  for (let k = 0; k < n - 1; k += 1) {
    segments.push({
      p0: pts[k],
      c1: { x: pts[k].x + h[k] / 3, y: pts[k].y + (m[k] * h[k]) / 3 },
      c2: { x: pts[k + 1].x - h[k] / 3, y: pts[k + 1].y - (m[k + 1] * h[k]) / 3 },
      p1: pts[k + 1],
    });
  }
  return segments;
}

function evalCubicCoord(p0: number, c1: number, c2: number, p1: number, u: number): number {
  const v = 1 - u;
  return v * v * v * p0 + 3 * v * v * u * c1 + 3 * v * u * u * c2 + u * u * u * p1;
}

export function solveMonotoneCubicSplineXForY(
  pts: readonly SplinePoint2D[],
  targetY: number
): number | null {
  const n = pts.length;
  if (n < 2) return null;
  if (n === 2) {
    const dy = pts[1].y - pts[0].y;
    if (Math.abs(dy) < 1e-9) return null;
    const t = (targetY - pts[0].y) / dy;
    if (t < -1e-6 || t > 1 + 1e-6) return null;
    return pts[0].x + Math.min(1, Math.max(0, t)) * (pts[1].x - pts[0].x);
  }

  for (const seg of computeMonotoneCubicSegments(pts)) {
    const spansTarget =
      (seg.p0.y >= targetY && seg.p1.y <= targetY) ||
      (seg.p0.y <= targetY && seg.p1.y >= targetY);
    if (!spansTarget || Math.abs(seg.p0.y - seg.p1.y) < 1e-9) continue;

    let lo = 0;
    let hi = 1;
    const isDecreasingY = seg.p1.y < seg.p0.y;
    for (let iter = 0; iter < 28; iter += 1) {
      const mid = (lo + hi) / 2;
      const yMid = evalCubicCoord(seg.p0.y, seg.c1.y, seg.c2.y, seg.p1.y, mid);
      if (isDecreasingY) {
        if (yMid > targetY) lo = mid;
        else hi = mid;
      } else {
        if (yMid < targetY) lo = mid;
        else hi = mid;
      }
    }
    const u = (lo + hi) / 2;
    return evalCubicCoord(seg.p0.x, seg.c1.x, seg.c2.x, seg.p1.x, u);
  }
  return null;
}

export function buildMonotoneCubicSplineSvgPath(pts: readonly SplinePoint2D[]): string {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (n === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }

  let path = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (const seg of computeMonotoneCubicSegments(pts)) {
    path += ` C ${seg.c1.x.toFixed(1)} ${seg.c1.y.toFixed(1)}, ${seg.c2.x.toFixed(1)} ${seg.c2.y.toFixed(1)}, ${seg.p1.x.toFixed(1)} ${seg.p1.y.toFixed(1)}`;
  }
  return path;
}
