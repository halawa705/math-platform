/**
 * @file svg-topology-boundary-and-polylabel-helper.ts
 * @description مساعد طوبولوجي للتسميات وأقواس الأبعاد والمركز البصري الداخلي فوق `@flatten-js/core` و `polylabel`:
 * - يكتشف إن كانت أي قطعة (حتى المقسّمة مثل AD/DB/AE/EC/DC) تقع على المحيط الخارجي لأي مضلع.
 * - يحسب أوسع نقطة فارغة داخل أي مضلع لوضع الشارات الداخلية (`polylabel`).
 * - يرسم قوس بُعد هندسي احترافي بعلامتي نهاية عموديتين للأطوال المركبة (مثل AB = 8 سم).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطراً).
 */

import type { Point2DCoordinate } from "../ssot/geometry-archetype-ssot";
import {
  computePolygonVisualCenterPolylabel,
  isSegmentOnAnyPolygonBoundary,
} from "./euclidean-flatten-primitives-kernel";

export const MODULE_ID_SVG_TOPOLOGY_BOUNDARY_AND_POLYLABEL_HELPER =
  "svg_topology_boundary_and_polylabel_helper" as const;

interface ScreenVertexLike {
  readonly position: Point2DCoordinate;
  readonly screen: { readonly sx: number; readonly sy: number };
}

/**
 * يحدد بدقة إن كانت القطعة (aId -> bId) تقع على المحيط الخارجي لأي مضلع في الشكل،
 * سواء كانت ضلعاً مباشراً أو جزءاً مقسّماً من ضلع مضلع (مثل AD, DB, AE, EC, DC).
 */
export function isSegmentOnPolygonOuterBoundary(
  aId: string,
  bId: string,
  polygons: readonly (readonly string[])[] | undefined,
  vertexMap: ReadonlyMap<string, ScreenVertexLike>
): boolean {
  if (!polygons || polygons.length === 0) return false;
  for (const poly of polygons) {
    const idx = poly.indexOf(aId);
    if (idx !== -1) {
      const len = poly.length;
      if (poly[(idx + 1) % len] === bId || poly[(idx - 1 + len) % len] === bId) {
        return true;
      }
    }
  }
  const va = vertexMap.get(aId);
  const vb = vertexMap.get(bId);
  if (!va || !vb) return false;
  const polysPts = polygons
    .map((poly) =>
      poly
        .map((id) => vertexMap.get(id)?.position)
        .filter((p): p is Point2DCoordinate => Boolean(p))
    )
    .filter((pts) => pts.length >= 3);
  if (polysPts.length === 0) return false;
  return isSegmentOnAnyPolygonBoundary(va.position, vb.position, polysPts);
}

/**
 * يجد أفضل نقطة داخلية لوضع شارة المساحة/المحيط عبر `polylabel` (Pole of Inaccessibility).
 */
export function resolveBestInteriorBadgePoint(
  polygons: readonly (readonly string[])[] | undefined,
  vertexMap: ReadonlyMap<string, ScreenVertexLike>,
  fallbackScreen: { readonly sx: number; readonly sy: number },
  toScreen: (x: number, y: number) => { readonly sx: number; readonly sy: number }
): { readonly sx: number; readonly sy: number } {
  if (!polygons || polygons.length === 0) return fallbackScreen;
  let best: { sx: number; sy: number; radius: number } | null = null;
  for (const poly of polygons) {
    const pts = poly
      .map((id) => vertexMap.get(id)?.position)
      .filter((p): p is Point2DCoordinate => Boolean(p));
    if (pts.length < 3) continue;
    const vc = computePolygonVisualCenterPolylabel(pts);
    if (vc && (!best || vc.radius > best.radius)) {
      const sc = toScreen(vc.x, vc.y);
      best = { sx: sc.sx, sy: sc.sy, radius: vc.radius };
    }
  }
  return best && best.radius > 0.25 ? { sx: best.sx, sy: best.sy } : fallbackScreen;
}

/**
 * يرسم قوس بُعد هندسي احترافي للأضلاع المركبة (مثل AB = 8 سم مع منتصف E، أو الشعاع الكلي CA' = 9 سم)
 * بعلامتي طرف صغيرتين عموديتين وخط امتداد متقطع نظيف.
 */
export function buildCleanDimensionBracketSvg(params: {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly nx: number;
  readonly ny: number;
  readonly offset: number;
  readonly strokeColor: string;
}): {
  readonly svgMarkup: string;
  readonly extraPoints: readonly [{ sx: number; sy: number }, { sx: number; sy: number }];
} {
  const { x1, y1, x2, y2, nx, ny, offset, strokeColor } = params;
  const sx1 = x1 + nx * 4;
  const sy1 = y1 + ny * 4;
  const sx2 = x2 + nx * 4;
  const sy2 = y2 + ny * 4;
  const bx1 = x1 + nx * offset;
  const by1 = y1 + ny * offset;
  const bx2 = x2 + nx * offset;
  const by2 = y2 + ny * offset;
  const tOut = 2.6;
  const svgMarkup =
    `<path d="M ${sx1.toFixed(1)} ${sy1.toFixed(1)} L ${(bx1 + nx * tOut).toFixed(1)} ${(by1 + ny * tOut).toFixed(1)} M ${sx2.toFixed(1)} ${sy2.toFixed(1)} L ${(bx2 + nx * tOut).toFixed(1)} ${(by2 + ny * tOut).toFixed(1)}" fill="none" stroke="${strokeColor}" stroke-width="0.9" opacity="0.7" />` +
    `<line x1="${bx1.toFixed(1)}" y1="${by1.toFixed(1)}" x2="${bx2.toFixed(1)}" y2="${by2.toFixed(1)}" stroke="${strokeColor}" stroke-width="1.05" stroke-dasharray="3,2" opacity="0.9" />`;
  return {
    svgMarkup,
    extraPoints: [
      { sx: bx1, sy: by1 },
      { sx: bx2, sy: by2 },
    ],
  };
}
