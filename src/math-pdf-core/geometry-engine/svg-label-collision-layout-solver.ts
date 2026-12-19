/**
 * @file svg-label-collision-layout-solver.ts
 * @description محرك منع التداخل ثنائي الأبعاد لتسميات الأشكال الهندسية (SVG Label Collision Solver):
 * - يختار اتجاه الإزاحة الخارجي الصحيح بعيداً عن الأضلاع الداخلية والعلامات وأقواس الزوايا.
 * - يحوّل الأطوال المركبة المتداخلة إلى أقواس أبعاد خارجية (Dimension Brackets) واضحة.
 * - ينقل شارات المحيط/المساحة للخارج تلقائياً إذا ضاق المضلع، ويوسّع viewBox دون أي قص.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 280 سطراً).
 */

export const MODULE_ID_SVG_LABEL_COLLISION_LAYOUT_SOLVER =
  "svg_label_collision_layout_solver" as const;

export interface ScreenBox { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number }
export interface PlacedPointLike { readonly sx: number; readonly sy: number }
export interface ScreenSegmentObstacle {
  readonly fromId: string; readonly toId: string;
  readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number;
  readonly hasMidDecor?: boolean; readonly isCompositeSpan?: boolean; readonly isInteriorSpan?: boolean;
}
export const createCenteredBox = (cx: number, cy: number, w: number, h: number): ScreenBox => ({
  minX: cx - w / 2, minY: cy - h / 2, maxX: cx + w / 2, maxY: cy + h / 2,
});

export function boxOverlapArea(a: ScreenBox, b: ScreenBox, pad = 2): number {
  const ox = Math.min(a.maxX + pad, b.maxX + pad) - Math.max(a.minX - pad, b.minX - pad);
  const oy = Math.min(a.maxY + pad, b.maxY + pad) - Math.max(a.minY - pad, b.minY - pad);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1; const dy = y2 - y1; const l2 = dx * dx + dy * dy;
  if (l2 < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function segmentIntersectsBox(seg: ScreenSegmentObstacle, box: ScreenBox, clearance = 2.5): boolean {
  const bMinX = box.minX - clearance; const bMaxX = box.maxX + clearance;
  const bMinY = box.minY - clearance; const bMaxY = box.maxY + clearance;
  if (Math.max(seg.x1, seg.x2) < bMinX || Math.min(seg.x1, seg.x2) > bMaxX || Math.max(seg.y1, seg.y2) < bMinY || Math.min(seg.y1, seg.y2) > bMaxY) return false;
  const cx = (box.minX + box.maxX) / 2; const cy = (box.minY + box.maxY) / 2;
  const hw = (box.maxX - box.minX) / 2 + clearance; const hh = (box.maxY - box.minY) / 2 + clearance;
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    if (Math.abs(seg.x1 + (seg.x2 - seg.x1) * t - cx) <= hw && Math.abs(seg.y1 + (seg.y2 - seg.y1) * t - cy) <= hh) return true;
  }
  return false;
}

function isCollinearWithTargetSeg(s: ScreenSegmentObstacle, target?: ScreenSegmentObstacle): boolean {
  if (!target) return false;
  if (s === target) return true;
  if (Math.hypot(target.x2 - target.x1, target.y2 - target.y1) < 1e-3) return false;
  return pointToSegmentDist(s.x1, s.y1, target.x1, target.y1, target.x2, target.y2) <= 2.5 && pointToSegmentDist(s.x2, s.y2, target.x1, target.y1, target.x2, target.y2) <= 2.5;
}

function scoreCandidateBox(
  box: ScreenBox,
  occupiedBoxes: readonly ScreenBox[],
  segments: readonly ScreenSegmentObstacle[],
  preferBounds?: { width: number; height: number },
  ignoreCollinearTarget?: ScreenSegmentObstacle
): number {
  let cost = 0;
  for (const ob of occupiedBoxes) {
    const area = boxOverlapArea(box, ob, 1.5);
    if (area > 0) cost += 800 + area * 12;
  }
  for (const seg of segments) {
    if (seg.isCompositeSpan) continue;
    if (isCollinearWithTargetSeg(seg, ignoreCollinearTarget)) continue;
    if (segmentIntersectsBox(seg, box, 2)) cost += 350;
  }
  if (preferBounds) {
    if (box.minX < 2 || box.maxX > preferBounds.width - 2) cost += 25;
    if (box.minY < 2 || box.maxY > preferBounds.height - 2) cost += 25;
  }
  return cost;
}

export function isCompositeCollinearSpan(
  fromId: string,
  toId: string,
  p1: PlacedPointLike,
  p2: PlacedPointLike,
  allVertices: Iterable<{ id: string; screen: PlacedPointLike }>
): boolean {
  const dx = p2.sx - p1.sx;
  const dy = p2.sy - p1.sy;
  const len = Math.hypot(dx, dy);
  if (len < 12) return false;
  for (const v of allVertices) {
    if (v.id === fromId || v.id === toId) continue;
    const t = ((v.screen.sx - p1.sx) * dx + (v.screen.sy - p1.sy) * dy) / (len * len);
    if (t <= 0.08 || t >= 0.92) continue;
    const perp = pointToSegmentDist(v.screen.sx, v.screen.sy, p1.sx, p1.sy, p2.sx, p2.sy);
    if (perp <= 3.5) return true;
  }
  return false;
}

export function solveVertexLabelPlacement(params: {
  sx: number; sy: number; label: string; centerSx: number; centerSy: number; isRayTip: boolean;
  occupiedBoxes: ScreenBox[]; segments: readonly ScreenSegmentObstacle[]; bounds: { width: number; height: number };
  fontSize?: number; isCoordinatePlane?: boolean;
}): { lx: number; ly: number; box: ScreenBox } {
  const { sx, sy, label, centerSx, centerSy, isRayTip, occupiedBoxes, segments, bounds, fontSize = 10, isCoordinatePlane = false } = params;
  const incidentSegs = segments.filter(
    (s) => Math.hypot(s.x1 - sx, s.y1 - sy) < 2.5 || Math.hypot(s.x2 - sx, s.y2 - sy) < 2.5
  );
  const hasUpwardRayFromBottomVertex =
    !isCoordinatePlane &&
    incidentSegs.length >= 2 &&
    incidentSegs.some((s) => {
      const otherY = Math.hypot(s.x1 - sx, s.y1 - sy) < 2.5 ? s.y2 : s.y1;
      return otherY < sy - 10;
    }) &&
    sy > centerSy + 4;
  const baseAngle = hasUpwardRayFromBottomVertex ? Math.PI / 2 : Math.atan2(sy - centerSy, sx - centerSx);
  const charW = isCoordinatePlane ? fontSize * 0.56 : 6.4;
  const textW = Math.max(11, label.length * charW + (isCoordinatePlane ? 5 : 0));
  const textH = isCoordinatePlane ? fontSize + 4 : 11.5;
  const radii = isCoordinatePlane
    ? [13, 17, 22, 27]
    : isRayTip
      ? [12.5, 16]
      : [11.5, 14.5, 17.5];
  const angleOffsets = isCoordinatePlane
    ? [0, 0.38, -0.38, 0.78, -0.78, 1.2, -1.2, 1.65, -1.65, 2.2, -2.2, Math.PI]
    : [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, Math.PI / 2, -Math.PI / 2, Math.PI];

  let best = { lx: sx + Math.cos(baseAngle) * radii[0], ly: sy + Math.sin(baseAngle) * radii[0] + 3.2, cost: Infinity, box: createCenteredBox(sx, sy, textW, textH) };
  for (const r of radii) {
    for (let ai = 0; ai < angleOffsets.length; ai++) {
      const a = baseAngle + angleOffsets[ai];
      const cx = sx + Math.cos(a) * r;
      const cy = sy + Math.sin(a) * r;
      const box = createCenteredBox(cx, cy, textW, textH);
      const interiorFlipPenalty = hasUpwardRayFromBottomVertex && cy < sy - 2 ? 180 : 0;
      const incidentPenalty = incidentSegs.some((s) => pointToSegmentDist(cx, cy, s.x1, s.y1, s.x2, s.y2) < (isCoordinatePlane ? 7.5 : 6.0)) ? 125 : 0;
      const cost = scoreCandidateBox(box, occupiedBoxes, segments, bounds) + (r - radii[0]) * 4 + ai * 1.5 + interiorFlipPenalty + incidentPenalty;
      if (cost < best.cost) {
        best = { lx: cx, ly: cy + 3.2, cost, box };
        if (cost === 0) { occupiedBoxes.push(box); return { lx: best.lx, ly: best.ly, box }; }
      }
    }
  }
  occupiedBoxes.push(best.box);
  return { lx: best.lx, ly: best.ly, box: best.box };
}

export function solveSegmentPillOrBracketPlacement(params: {
  seg: ScreenSegmentObstacle; textStr: string; centerSx: number; centerSy: number;
  occupiedBoxes: ScreenBox[]; allSegments: readonly ScreenSegmentObstacle[]; bounds: { width: number; height: number };
}): {
  mode: "pill" | "bracket"; lx: number; ly: number; pillW: number; box: ScreenBox;
  bracket?: { x1: number; y1: number; x2: number; y2: number; nx: number; ny: number; offset: number };
} {
  const { seg, textStr, centerSx, centerSy, occupiedBoxes, allSegments, bounds } = params;
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  const midX = (seg.x1 + seg.x2) / 2;
  const midY = (seg.y1 + seg.y2) / 2;
  if ((midX - centerSx) * nx + (midY - centerSy) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }

  const pillW = Math.max(textStr.length * 5.3 + 7, 18);
  const pillH = 11.5;

  if (seg.isCompositeSpan && !seg.isInteriorSpan) {
    const offsets = [26, 32, 38, 44, 50, -26, -32, -38];
    const ts = [0.5, 0.42, 0.58];
    let best = { lx: midX + nx * 28, ly: midY + ny * 28 + 2.8, offset: 28, cost: Infinity, box: createCenteredBox(midX, midY, pillW, pillH) };
    for (const off of offsets) {
      const rx1 = seg.x1 + nx * off, ry1 = seg.y1 + ny * off;
      const rx2 = seg.x2 + nx * off, ry2 = seg.y2 + ny * off;
      const railHitsBox = occupiedBoxes.some((ob) => {
        const cxOb = (ob.minX + ob.maxX) / 2, cyOb = (ob.minY + ob.maxY) / 2;
        return pointToSegmentDist(cxOb, cyOb, rx1, ry1, rx2, ry2) < 9.5;
      });
      const railPenalty = railHitsBox ? 650 : 0;
      for (const t of ts) {
        const bx = seg.x1 + dx * t + nx * off;
        const by = seg.y1 + dy * t + ny * off;
        const box = createCenteredBox(bx, by, pillW, pillH);
        const signPenalty = off < 0 ? 45 : 0;
        const cost = scoreCandidateBox(box, occupiedBoxes, allSegments, bounds) + railPenalty + Math.abs(off) * 0.65 + signPenalty + Math.abs(t - 0.5) * 260;
        if (cost < best.cost) {
          best = { lx: bx, ly: by + 2.8, offset: off, cost, box };
        }
      }
    }
    occupiedBoxes.push(best.box);
    const sgn = best.offset >= 0 ? 1 : -1;
    return {
      mode: "bracket",
      lx: best.lx,
      ly: best.ly,
      pillW,
      box: best.box,
      bracket: { x1: seg.x1, y1: seg.y1, x2: seg.x2, y2: seg.y2, nx: nx * sgn, ny: ny * sgn, offset: Math.abs(best.offset) },
    };
  }

  const isSplitMidAvoid = Boolean(seg.hasMidDecor || seg.isCompositeSpan);
  const tList = isSplitMidAvoid ? [0.28, 0.72, 0.34, 0.66, 0.22, 0.78, 0.5] : [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74];
  const normalHalfExtent = (Math.abs(nx) * pillW + Math.abs(ny) * pillH) / 2;
  const baseDist = Math.max(12, Math.ceil(normalHalfExtent + 5));
  const distList = seg.isInteriorSpan
    ? [0, 6, -6, 10, -10]
    : [baseDist, baseDist + 5, baseDist + 10, baseDist + 16, baseDist + 22, -baseDist, -(baseDist + 5)];
  const initialDist = seg.isInteriorSpan ? 0 : baseDist;
  let best = { lx: midX + nx * initialDist, ly: midY + ny * initialDist + 2.8, cost: Infinity, box: createCenteredBox(midX + nx * initialDist, midY + ny * initialDist, pillW, pillH) };
  const ignoreOwn = seg.isInteriorSpan ? seg : undefined;

  for (let di = 0; di < distList.length; di++) {
    const dist = distList[di];
    for (let ti = 0; ti < tList.length; ti++) {
      const t = tList[ti];
      const cx = seg.x1 + dx * t + nx * dist;
      const cy = seg.y1 + dy * t + ny * dist;
      const box = createCenteredBox(cx, cy, pillW, pillH);
      const prefPenalty = (dist < 0 ? (seg.isInteriorSpan ? 8 : 115) : 0) + di * (seg.isInteriorSpan ? 22 : 6) + ti * 3;
      const cost = scoreCandidateBox(box, occupiedBoxes, allSegments, bounds, ignoreOwn) + prefPenalty;
      if (cost < best.cost) {
        best = { lx: cx, ly: cy + 2.8, cost, box };
      }
    }
  }
  occupiedBoxes.push(best.box);
  return { mode: "pill", lx: best.lx, ly: best.ly, pillW, box: best.box };
}

export function solveInteriorBadgePlacement(params: {
  targetCx: number; targetCy: number; badgeW: number; badgeH: number;
  geomBounds: ScreenBox; occupiedBoxes: ScreenBox[]; allSegments: readonly ScreenSegmentObstacle[];
}): { cx: number; cy: number; box: ScreenBox } {
  const { targetCx, targetCy, badgeW, badgeH, geomBounds, occupiedBoxes, allSegments } = params;
  const centerBox = createCenteredBox(targetCx, targetCy, badgeW, badgeH);
  const centerBlockedByText = occupiedBoxes.some((ob) => boxOverlapArea(centerBox, ob, 1) > 0);
  const centerCrossedByLine = allSegments.some((s) => pointToSegmentDist(targetCx, targetCy, s.x1, s.y1, s.x2, s.y2) < 4.5);
  if (!centerBlockedByText && !centerCrossedByLine) {
    occupiedBoxes.push(centerBox);
    return { cx: targetCx, cy: targetCy, box: centerBox };
  }
  const midX = (geomBounds.minX + geomBounds.maxX) / 2;
  const maxObsY = occupiedBoxes.reduce((m, b) => (b.minY > geomBounds.maxY - 6 ? Math.max(m, b.maxY) : m), geomBounds.maxY);
  const minObsY = occupiedBoxes.reduce((m, b) => (b.maxY < geomBounds.minY + 6 ? Math.min(m, b.minY) : m), geomBounds.minY);
  const candidates = [
    { cx: geomBounds.maxX - badgeW / 2 + 4, cy: geomBounds.minY + badgeH / 2 + 2 },
    { cx: geomBounds.minX + badgeW / 2 - 4, cy: geomBounds.minY + badgeH / 2 + 2 },
    { cx: midX, cy: maxObsY + badgeH / 2 + 4 },
    { cx: midX, cy: minObsY - badgeH / 2 - 4 },
  ];
  let best = { cx: midX, cy: maxObsY + badgeH / 2 + 4, cost: Infinity, box: centerBox };
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const box = createCenteredBox(c.cx, c.cy, badgeW, badgeH);
    const cost = scoreCandidateBox(box, occupiedBoxes, allSegments) + i * 4;
    if (cost < best.cost) best = { cx: c.cx, cy: c.cy, cost, box };
  }
  occupiedBoxes.push(best.box);
  return { cx: best.cx, cy: best.cy, box: best.box };
}

export function computeExpandedSvgViewBox(params: {
  baseWidth: number; baseHeight: number; points: Iterable<PlacedPointLike>; boxes: readonly ScreenBox[];
}): { minX: number; minY: number; width: number; height: number } {
  let minX = 0;
  let minY = 0;
  let maxX = params.baseWidth;
  let maxY = params.baseHeight;
  for (const p of params.points) {
    if (p.sx < 2) minX = Math.min(minX, p.sx - 6);
    if (p.sx > params.baseWidth - 2) maxX = Math.max(maxX, p.sx + 6);
    if (p.sy < 2) minY = Math.min(minY, p.sy - 6);
    if (p.sy > params.baseHeight - 2) maxY = Math.max(maxY, p.sy + 6);
  }
  for (const b of params.boxes) {
    if (b.minX < 2) minX = Math.min(minX, b.minX - 4);
    if (b.maxX > params.baseWidth - 2) maxX = Math.max(maxX, b.maxX + 4);
    if (b.minY < 2) minY = Math.min(minY, b.minY - 4);
    if (b.maxY > params.baseHeight - 2) maxY = Math.max(maxY, b.maxY + 4);
  }
  const maxAllowedH = params.baseHeight * 1.35;
  const rawH = maxY - minY;
  if (rawH > maxAllowedH) {
    const excess = rawH - maxAllowedH;
    const topOver = Math.max(0, -minY);
    const botOver = Math.max(0, maxY - params.baseHeight);
    const totalOver = topOver + botOver || 1;
    minY += excess * (topOver / totalOver);
    maxY -= excess * (botOver / totalOver);
  }
  return {
    minX: Number(minX.toFixed(1)),
    minY: Number(minY.toFixed(1)),
    width: Number((maxX - minX).toFixed(1)),
    height: Number((maxY - minY).toFixed(1)),
  };
}
