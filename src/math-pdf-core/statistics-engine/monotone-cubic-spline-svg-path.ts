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

export function buildMonotoneCubicSplineSvgPath(pts: readonly SplinePoint2D[]): string {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (n === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }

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

  let path = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let k = 0; k < n - 1; k += 1) {
    const c1x = pts[k].x + h[k] / 3;
    const c1y = pts[k].y + (m[k] * h[k]) / 3;
    const c2x = pts[k + 1].x - h[k] / 3;
    const c2y = pts[k + 1].y - (m[k + 1] * h[k]) / 3;
    path += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${pts[k + 1].x.toFixed(1)} ${pts[k + 1].y.toFixed(1)}`;
  }
  return path;
}
