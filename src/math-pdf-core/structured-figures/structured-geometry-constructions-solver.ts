/**
 * @file structured-geometry-constructions-solver.ts
 * @description حلال الإنشاءات الهندسية الحتمية (`constructions`): يحسب إحداثيات النقاط
 * المشتقة (منتصف، نسبة على ضلع، مسقط عمود، تقاطع مستقيمين، مماسان، منصف، موازي، انعكاس/انتقال/دوران) بدقة رياضية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import type { Point2DCoordinate } from "../ssot/geometry-archetype-ssot";
import type { GeometrySceneConstructionNode } from "./structured-geometry-scene-spec-types";
import { intersectTwoInfiniteLinesFlatten } from "../geometry-engine/euclidean-flatten-primitives-kernel";

export const MODULE_ID_STRUCTURED_GEOMETRY_CONSTRUCTIONS_SOLVER =
  "structured_geometry_constructions_solver" as const;

const round3 = (n: number): number => Number(n.toFixed(3));
const pt = (x: number, y: number): Point2DCoordinate => ({ x: round3(x), y: round3(y) });

function intersectInfiniteLines(
  a1: Point2DCoordinate,
  a2: Point2DCoordinate,
  b1: Point2DCoordinate,
  b2: Point2DCoordinate
): Point2DCoordinate | null {
  return intersectTwoInfiniteLinesFlatten(a1, a2, b1, b2);
}

export function solveGeometryConstructions(
  basePoints: Readonly<Record<string, readonly [number, number]>>,
  constructions?: readonly GeometrySceneConstructionNode[]
): { readonly pointsMap: Map<string, Point2DCoordinate>; readonly errorsAr: readonly string[] } {
  const pointsMap = new Map<string, Point2DCoordinate>();
  const errorsAr: string[] = [];

  for (const [id, coord] of Object.entries(basePoints)) {
    if (Array.isArray(coord) && coord.length === 2 && Number.isFinite(coord[0]) && Number.isFinite(coord[1])) {
      pointsMap.set(id, pt(coord[0], coord[1]));
    }
  }

  const getPt = (id: string, ctx: string): Point2DCoordinate | null => {
    const cleanId = (id ?? "").trim();
    if (!cleanId) {
      errorsAr.push(`نقطة مرجعية ناقصة قبل استخدامها في (${ctx}).`);
      return null;
    }
    const found = pointsMap.get(cleanId);
    if (!found) {
      errorsAr.push(`النقطة «${cleanId}» غير معرّفة قبل استخدامها في (${ctx}).`);
      return null;
    }
    return found;
  };

  for (const node of constructions ?? []) {
    switch (node.op) {
      case "midpoint": {
        const a = getPt(node.from, node.id);
        const b = getPt(node.to, node.id);
        if (a && b) pointsMap.set(node.id, pt((a.x + b.x) / 2, (a.y + b.y) / 2));
        break;
      }
      case "point_on_segment":
      case "ratio_on_segment": {
        const a = getPt(node.from, node.id);
        const b = getPt(node.to, node.id);
        const r = node.ratio ?? 0.5;
        if (a && b) pointsMap.set(node.id, pt(a.x + (b.x - a.x) * r, a.y + (b.y - a.y) * r));
        break;
      }
      case "extend_ray": {
        const a = getPt(node.from, node.id);
        const b = getPt(node.through, node.id);
        if (a && b) {
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          if (len < 1e-6) {
            errorsAr.push(`طول الشعاع لإنشاء «${node.id}» يساوي صفراً.`);
          } else {
            const explicitFactor = node.scale ?? node.ratio;
            const extDist =
              node.distance !== undefined && Number.isFinite(node.distance) && node.distance > 0
                ? node.distance
                : explicitFactor !== undefined && Number.isFinite(explicitFactor) && explicitFactor > 0
                  ? len * explicitFactor
                  : Math.max(2.2, Math.min(6, len * 0.65));
            pointsMap.set(node.id, pt(b.x + ((b.x - a.x) / len) * extDist, b.y + ((b.y - a.y) / len) * extDist));
          }
        }
        break;
      }
      case "foot_perpendicular": {
        const lineAId = node.lineA ?? node.line?.[0] ?? "";
        const lineBId = node.lineB ?? node.line?.[1] ?? "";
        const p = getPt(node.from, node.id);
        const a = getPt(lineAId, node.id);
        const b = getPt(lineBId, node.id);
        if (p && a && b) {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const lenSq = dx * dx + dy * dy;
          if (lenSq < 1e-6) {
            errorsAr.push(`طول المستقيم المرجعي لمسقط العمود «${node.id}» يساوي صفراً.`);
          } else {
            const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
            pointsMap.set(node.id, pt(a.x + t * dx, a.y + t * dy));
          }
        }
        break;
      }
      case "perp_offset": {
        const aId = node.alongA ?? node.line?.[0] ?? "";
        const bId = node.alongB ?? node.line?.[1] ?? "";
        const p = getPt(node.from, node.id);
        const a = aId ? getPt(aId, node.id) : p;
        const b = getPt(bId, node.id);
        if (p && a && b) {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy);
          if (len < 1e-6) {
            errorsAr.push(`طول المستقيم المرجعي لإنشاء «${node.id}» يساوي صفراً.`);
          } else {
            const d = node.distance ?? 3;
            const sgn = node.side ?? 1;
            pointsMap.set(node.id, pt(p.x - sgn * (dy / len) * d, p.y + sgn * (dx / len) * d));
          }
        }
        break;
      }
      case "point_on_circle": {
        const c = getPt(node.center, node.id);
        if (c) {
          const rad = (node.angleDeg * Math.PI) / 180;
          pointsMap.set(node.id, pt(c.x + node.radius * Math.cos(rad), c.y + node.radius * Math.sin(rad)));
        }
        break;
      }
      case "intersect_lines": {
        const a1 = getPt(node.a1, node.id);
        const a2 = getPt(node.a2, node.id);
        const b1 = getPt(node.b1, node.id);
        const b2 = getPt(node.b2, node.id);
        if (a1 && a2 && b1 && b2) {
          const hit = intersectInfiniteLines(a1, a2, b1, b2);
          if (!hit) {
            errorsAr.push("المستقيمان متوازيان ولا يتقاطعان.");
          } else {
            pointsMap.set(node.id, hit);
          }
        }
        break;
      }
      case "parallel_point": {
        const originId = node.origin ?? node.from ?? "";
        const vfId = node.vecFrom ?? node.parallelTo?.[0] ?? node.along?.[0] ?? "";
        const vtId = node.vecTo ?? node.parallelTo?.[1] ?? node.along?.[1] ?? "";
        const o = getPt(originId, node.id);
        const vf = getPt(vfId, node.id);
        const vt = getPt(vtId, node.id);
        if (o && vf && vt) {
          const vx = vt.x - vf.x;
          const vy = vt.y - vf.y;
          const vLen = Math.hypot(vx, vy);
          if (vLen < 1e-6) {
            errorsAr.push(`طول المتجه الموازي لإنشاء «${node.id}» يساوي صفراً.`);
          } else {
            const explicitDist = node.dist ?? node.distance;
            if (node.scale === undefined && explicitDist !== undefined && Number.isFinite(explicitDist)) {
              pointsMap.set(node.id, pt(o.x + (vx / vLen) * explicitDist, o.y + (vy / vLen) * explicitDist));
            } else {
              const s = node.scale ?? 1;
              pointsMap.set(node.id, pt(o.x + s * vx, o.y + s * vy));
            }
          }
        }
        break;
      }
      case "tangent_points": {
        const ext = getPt(node.from, node.ids.join(","));
        const ctr = getPt(node.center, node.ids.join(","));
        if (ext && ctr) {
          const dx = ext.x - ctr.x;
          const dy = ext.y - ctr.y;
          const d = Math.hypot(dx, dy);
          if (d <= node.radius + 1e-4) {
            errorsAr.push("النقطة ليست خارج الدائرة لرسم مماسين.");
          } else {
            const baseAng = Math.atan2(dy, dx);
            const alpha = Math.acos(node.radius / d);
            pointsMap.set(
              node.ids[0],
              pt(ctr.x + node.radius * Math.cos(baseAng + alpha), ctr.y + node.radius * Math.sin(baseAng + alpha))
            );
            pointsMap.set(
              node.ids[1],
              pt(ctr.x + node.radius * Math.cos(baseAng - alpha), ctr.y + node.radius * Math.sin(baseAng - alpha))
            );
          }
        }
        break;
      }
      case "bisector_point": {
        const v = getPt(node.vertex, node.id);
        const p1 = getPt(node.arm1, node.id);
        const p2 = getPt(node.arm2, node.id);
        if (v && p1 && p2) {
          const l1 = Math.hypot(p1.x - v.x, p1.y - v.y);
          const l2 = Math.hypot(p2.x - v.x, p2.y - v.y);
          if (l1 < 1e-6 || l2 < 1e-6) {
            errorsAr.push(`أحد ضلعي زاوية المنصف «${node.id}» طوله صفر.`);
          } else {
            const ux = (p1.x - v.x) / l1 + (p2.x - v.x) / l2;
            const uy = (p1.y - v.y) / l1 + (p2.y - v.y) / l2;
            let dirX = ux;
            let dirY = uy;
            const norm = Math.hypot(dirX, dirY);
            if (norm < 1e-6) {
              dirX = -(p1.y - v.y) / l1;
              dirY = (p1.x - v.x) / l1;
            } else {
              dirX /= norm;
              dirY /= norm;
            }
            if (node.toOppositeSegment) {
              const rayTip = { x: v.x + dirX, y: v.y + dirY };
              const hit = intersectInfiniteLines(v, rayTip, p1, p2);
              if (hit) pointsMap.set(node.id, hit);
              else errorsAr.push(`تعذر تقاطع منصف الزاوية «${node.id}» مع الضلع المقابل.`);
            } else {
              const dist = node.distance ?? 4;
              pointsMap.set(node.id, pt(v.x + dirX * dist, v.y + dirY * dist));
            }
          }
        }
        break;
      }
      case "equilateral_apex": {
        const a = getPt(node.baseA, node.id);
        const b = getPt(node.baseB, node.id);
        if (a && b) {
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const sign = node.flip ? -1 : 1;
          const hFactor = Math.sqrt(3) / 2;
          pointsMap.set(node.id, pt(mx - sign * hFactor * dy, my + sign * hFactor * dx));
        }
        break;
      }
      case "reflect_point": {
        const src = getPt(node.source, node.id);
        const a = getPt(node.axisA, node.id);
        const b = getPt(node.axisB, node.id);
        if (src && a && b) {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const lenSq = dx * dx + dy * dy;
          if (lenSq < 1e-6) {
            errorsAr.push(`محور الانعكاس للنقطة «${node.id}» طوله صفر.`);
          } else {
            const t = ((src.x - a.x) * dx + (src.y - a.y) * dy) / lenSq;
            const fx = a.x + t * dx;
            const fy = a.y + t * dy;
            pointsMap.set(node.id, pt(2 * fx - src.x, 2 * fy - src.y));
          }
        }
        break;
      }
      case "translate_point": {
        const src = getPt(node.source, node.id);
        if (src) pointsMap.set(node.id, pt(src.x + node.dx, src.y + node.dy));
        break;
      }
      case "rotate_point": {
        const src = getPt(node.source, node.id);
        const ctr = getPt(node.center, node.id);
        if (src && ctr) {
          const rad = (node.angleDeg * Math.PI) / 180;
          const dx = src.x - ctr.x;
          const dy = src.y - ctr.y;
          pointsMap.set(
            node.id,
            pt(ctr.x + dx * Math.cos(rad) - dy * Math.sin(rad), ctr.y + dx * Math.sin(rad) + dy * Math.cos(rad))
          );
        }
        break;
      }
    }
  }

  return { pointsMap, errorsAr };
}
