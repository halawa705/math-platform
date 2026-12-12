/**
 * @file structured-geometry-scene-topology-healer.ts
 * @description المُداوي الطوبولوجي الدائم للمشاهد الهندسية (`geometry_scene`) قبل الاسترخاء:
 * فك تسطح المثلثات، التصاق نهايات القطع العائمة (مع حماية النقاط المؤكدة)، وضبط امتدادات الأشعة المتسامتة (#16).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 215 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { measureDistance, parseNumericLabel } from "../geometry-engine/verification/figure-vector-measure-helpers";
import {
  alignParallelQuadEdges,
  healSymmetricTwinTriangles,
  solveAuxiliaryRightAnglesAroundQuads,
} from "./structured-geometry-quad-topology-healer";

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
  if (tEdge < 0.04 || tEdge > 0.96) return null;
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

function adjustRayPointForEqualSegments(
  pos: Map<string, Point2DCoordinate>,
  segments: readonly CanonicalSegmentNode[],
  polygons: readonly (readonly string[])[] | undefined,
  prompt?: string,
  protectedVertexIds?: ReadonlySet<string>
): void {
  if (!prompt) return;
  const polyVerts = new Set((polygons ?? []).flat());
  const eqMatches = Array.from(prompt.replace(/\\overline\s*\{([A-Za-z]+)\}/g, "$1").matchAll(/\b([A-Z]{2})\s*=\s*([A-Z]{2})\b/g));
  const polyEdges: Array<[string, string]> = [];
  for (const poly of polygons ?? []) {
    for (let i = 0; i < poly.length; i++) polyEdges.push([poly[i], poly[(i + 1) % poly.length]]);
  }
  for (const m of eqMatches) {
    for (const [varEdge, refEdge] of [[m[1], m[2]], [m[2], m[1]]] as const) {
      const a = varEdge[0], b = varEdge[1], r1 = refEdge[0], r2 = refEdge[1];
      const freeV = !polyVerts.has(b) && !protectedVertexIds?.has(b)
        ? b
        : !polyVerts.has(a) && !protectedVertexIds?.has(a)
          ? a
          : null;
      if (!freeV) continue;
      const anchorV = freeV === b ? a : b;
      const pAnc = pos.get(anchorV), pFree = pos.get(freeV), pR1 = pos.get(r1), pR2 = pos.get(r2);
      if (!pAnc || !pFree || !pR1 || !pR2) continue;
      const targetLen = measureDistance(pR1, pR2), curLen = measureDistance(pAnc, pFree);
      if (targetLen <= 0.1 || curLen <= 0.1 || Math.abs(targetLen / curLen - 1) <= 0.03) continue;
      const ux = (pFree.x - pAnc.x) / curLen, uy = (pFree.y - pAnc.y) / curLen;
      const nextPt = { x: r3(pAnc.x + ux * targetLen), y: r3(pAnc.y + uy * targetLen) };
      const connectedTips = segments.filter((s) => s.fromVertexId === freeV || s.toVertexId === freeV).map((s) => (s.fromVertexId === freeV ? s.toVertexId : s.fromVertexId));
      if (connectedTips.length > 2) continue;
      const collinearFollowups: Array<{ midV: string; tipV: string; tipLen: number; edge: [string, string] | null }> = [];
      for (const midV of connectedTips) {
        const pMid = pos.get(midV);
        if (!pMid) continue;
        for (const s2 of segments) {
          const tipV = s2.fromVertexId === midV ? s2.toVertexId : s2.toVertexId === midV ? s2.fromVertexId : null;
          if (!tipV || tipV === freeV || polyVerts.has(tipV)) continue;
          const pTip = pos.get(tipV);
          if (!pTip) continue;
          const v1x = pMid.x - pFree.x, v1y = pMid.y - pFree.y, v2x = pTip.x - pMid.x, v2y = pTip.y - pMid.y;
          const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
          if (l1 > 1e-3 && l2 > 1e-3 && Math.abs(v1x * v2y - v1y * v2x) / (l1 * l2) < 0.035 && v1x * v2x + v1y * v2y > 0) {
            const hostEdge = polyEdges.find(([ea, eb]) => {
              const pa = pos.get(ea), pb = pos.get(eb);
              return pa && pb && Math.abs((pTip.x - pa.x) * (pb.y - pa.y) - (pTip.y - pa.y) * (pb.x - pa.x)) / (measureDistance(pa, pb) || 1) < 0.08;
            }) ?? null;
            collinearFollowups.push({ midV, tipV, tipLen: l2, edge: hostEdge });
          }
        }
      }
      pos.set(freeV, nextPt);
      for (const f of collinearFollowups) {
        const pMid = pos.get(f.midV)!;
        const inter = f.edge ? intersectSegmentsLine(nextPt, pMid, pos.get(f.edge[0])!, pos.get(f.edge[1])!) : null;
        if (inter) pos.set(f.tipV, inter.hit);
        else {
          const rx = pMid.x - nextPt.x, ry = pMid.y - nextPt.y, rl = Math.hypot(rx, ry) || 1;
          pos.set(f.tipV, { x: r3(pMid.x + (rx / rl) * f.tipLen), y: r3(pMid.y + (ry / rl) * f.tipLen) });
        }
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
  adjustRayPointForEqualSegments(pos, segments, polygons, contextPromptArabic, protectedVertexIds);
  alignParallelQuadEdges(pos, angles, polygons, contextPromptArabic);

  for (let i = 0; i < vertices.length; i++) {
    const p = pos.get(vertices[i].id);
    if (p) vertices[i] = { ...vertices[i], position: p };
  }
}
