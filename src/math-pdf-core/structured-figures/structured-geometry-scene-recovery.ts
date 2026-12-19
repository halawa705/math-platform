/**
 * @file structured-geometry-scene-recovery.ts
 * @description محرك استعادة وإنقاذ طوبولوجيا المشاهد الهندسية (`geometry_scene`) التي حُذفت إحداثياتها أثناء النسخ:
 * يعيد بناء الإحداثيات الحتمية للتقاطع وحزمة الأشعة حول نقطة والربط المتوازي والمتعرج والمضلع المغلق والمثلثين المتقابلين بالرأس.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import { solveConstraintDrivenGeometryScene } from "./structured-geometry-constraint-layout-solver";
import { layoutSingleVertexRayFanScene } from "./structured-ray-fan-layout-helper";

export const MODULE_ID_STRUCTURED_GEOMETRY_SCENE_RECOVERY =
  "structured_geometry_scene_recovery" as const;

type Pt = [number, number];
interface SegLike { readonly from: string; readonly to: string; [k: string]: unknown }
interface AngLike { readonly vertex: string; readonly arm1: string; readonly arm2: string; readonly right?: boolean; readonly label?: string; readonly [k: string]: unknown }

const r3 = (n: number): number => Number(n.toFixed(3));
const polarPt = (rad: number, deg: number): Pt => [r3(rad * Math.cos((deg * Math.PI) / 180)), r3(rad * Math.sin((deg * Math.PI) / 180))];

function parseNumDeg(a?: AngLike): number | undefined {
  if (!a) return undefined;
  if (a.right) return 90;
  if (!a.label) return undefined;
  const c = toWesternNumeralsSSOT(a.label).replace(/[°\s]/g, "");
  return /^\d+(?:\.\d+)?$/.test(c) ? Number(c) : undefined;
}

function buildAdj(segments: readonly SegLike[]): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  const add = (u: string, v: string) => {
    const arr = adj.get(u) ?? [];
    if (!arr.includes(v)) arr.push(v);
    adj.set(u, arr);
  };
  for (const s of segments) { add(s.from, s.to); add(s.to, s.from); }
  return adj;
}

function recoverIntersectingLines(pts: Record<string, Pt>, segs: readonly SegLike[], angs: readonly AngLike[]): boolean {
  const verts = Array.from(new Set(angs.map((a) => a.vertex)));
  if (verts.length !== 1) return false;
  const m = verts[0];
  const crossing = segs.filter((s) => s.from !== m && s.to !== m);
  if (crossing.length !== 2) return false;
  const [s1, s2] = crossing;
  const mTouch = segs.filter((s) => s.from === m || s.to === m);
  if (mTouch.length > 1) return false;
  pts[m] = [0, 0]; pts[s1.from] = [-4, 0]; pts[s1.to] = [4, 0];
  pts[s2.from] = [-2.4, -3.2]; pts[s2.to] = [2.4, 3.2];
  const extraRay = mTouch[0];
  if (extraRay) pts[extraRay.from === m ? extraRay.to : extraRay.from] = [-2.6, 2.8];
  return true;
}

function recoverSingleVertexRayFan(pts: Record<string, Pt>, segs: readonly SegLike[], angs: readonly AngLike[], adj: Map<string, string[]>): boolean {
  return layoutSingleVertexRayFanScene(pts, segs, angs, adj).ok;
}

function recoverSimpleCycleOrQuadTriangle(pts: Record<string, Pt>, segs: readonly SegLike[], angs: readonly AngLike[], adj: Map<string, string[]>): boolean {
  const nodes = Array.from(adj.keys());
  if (nodes.length < 4) return false;
  if (nodes.every((n) => (adj.get(n)?.length ?? 0) === 2)) {
    const cycle: string[] = [nodes[0]];
    while (cycle.length < nodes.length) {
      const next = (adj.get(cycle[cycle.length - 1]) ?? []).find((n) => !cycle.includes(n));
      if (!next) return false;
      cycle.push(next);
    }
    cycle.forEach((id, i) => {
      const deg = 90 - (360 * i) / cycle.length;
      const rad = i % 2 === 0 ? 4.0 : 3.6;
      pts[id] = polarPt(rad, deg);
    });
    // ضبط أي زاوية قائمة صريحة على رأس في المضلع عبر نصف دائرة طاليس لضمان 90° بالضبط
    for (const a of angs) {
      if (!a.right) continue;
      const i = cycle.indexOf(a.vertex);
      if (i === -1) continue;
      const prev = pts[cycle[(i - 1 + cycle.length) % cycle.length]];
      const next = pts[cycle[(i + 1) % cycle.length]];
      const cur = pts[a.vertex];
      if (!prev || !next || !cur) continue;
      const mx = (prev[0] + next[0]) / 2, my = (prev[1] + next[1]) / 2;
      const rHalf = Math.hypot(next[0] - prev[0], next[1] - prev[1]) / 2;
      let nx = -(next[1] - prev[1]) / (2 * rHalf || 1), ny = (next[0] - prev[0]) / (2 * rHalf || 1);
      if (nx * (cur[0] - mx) + ny * (cur[1] - my) < 0) { nx = -nx; ny = -ny; }
      pts[a.vertex] = [r3(mx + nx * rHalf), r3(my + ny * rHalf)];
    }
    return true;
  }
  const deg2 = nodes.filter((n) => (adj.get(n)?.length ?? 0) === 2);
  if (nodes.length === 5 && segs.length >= 6 && deg2.length >= 1) {
    const isValidApex = (n: string) => {
      const nb = adj.get(n) ?? [];
      return nb.length === 2 && (adj.get(nb[0])?.length ?? 0) >= 3 && (adj.get(nb[1])?.length ?? 0) >= 3;
    };
    const angVerts = new Set(angs.map((a) => a.vertex));
    const apex = deg2.find((n) => angVerts.has(n) && isValidApex(n)) ?? deg2.find(isValidApex);
    if (apex) {
      const [l, r] = adj.get(apex)!;
      const rem = nodes.filter((n) => n !== apex && n !== l && n !== r);
      const rNbr = rem.find((x) => (adj.get(r) ?? []).includes(x) && !(adj.get(l) ?? []).includes(x))
        ?? rem.find((x) => (adj.get(r) ?? []).includes(x)) ?? rem[0];
      const lNbr = rem.find((x) => x !== rNbr) ?? rem[1];
      if (lNbr && rNbr) {
        pts[l] = [0, 0]; pts[lNbr] = [4, 0]; pts[rNbr] = [4, 4]; pts[r] = [0, 4]; pts[apex] = [-3.4, 2];
        return true;
      }
    }
  }
  return false;
}

function recoverParallelMOrBowtie(pts: Record<string, Pt>, segs: readonly SegLike[], angs: readonly AngLike[], adj: Map<string, string[]>): boolean {
  const nodes = Array.from(adj.keys());
  // M-shape (3 parallel rays: A-B, E-M, C-F with A-E, E-C)
  if (nodes.length === 6 && segs.length === 5) {
    const mid = nodes.find((n) => (adj.get(n)?.length ?? 0) === 3);
    if (mid) {
      const midNbrs = adj.get(mid)!;
      const leaf = midNbrs.find((x) => (adj.get(x)?.length ?? 0) === 1);
      const branches = midNbrs.filter((x) => x !== leaf);
      if (leaf && branches.length === 2) {
        const b1 = branches[0], b2 = branches[1];
        const t1 = (adj.get(b1) ?? []).find((x) => x !== mid);
        const t2 = (adj.get(b2) ?? []).find((x) => x !== mid);
        if (t1 && t2) {
          pts[b1] = [-3, 3]; pts[t1] = [2.8, 3]; pts[mid] = [-1, 0]; pts[leaf] = [2.8, 0]; pts[b2] = [-3, -3]; pts[t2] = [2.8, -3];
          return true;
        }
      }
    }
  }
  if (nodes.length === 4 && segs.length === 4) {
    const allAngIds = Array.from(new Set(angs.flatMap((a) => [a.vertex, a.arm1, a.arm2])));
    const center = allAngIds.find((v) => !nodes.includes(v));
    const pairSegs = segs.filter((s) => adj.get(s.from)?.length === 2 && adj.get(s.to)?.length === 2);
    if (center && pairSegs.length === 4) {
      pts[center] = [0, 0];
      const leftSide = segs.find((s) => angs.some((a) => a.vertex === s.from && a.arm2 === s.to)) ?? segs[0];
      const bId = leftSide.from, cId = leftSide.to;
      const dId = (adj.get(bId) ?? []).find((x) => x !== cId) ?? nodes.find((n) => n !== bId && n !== cId)!;
      const eId = nodes.find((n) => n !== bId && n !== cId && n !== dId) ?? dId;
      pts[bId] = [-3.6, 2.2]; pts[cId] = [-3.6, -2.2]; pts[dId] = [3.6, -2.2]; pts[eId] = [3.6, 2.2];
      return true;
    }
  }
  return false;
}

function recoverOpenChainOrBranch(pts: Record<string, Pt>, adj: Map<string, string[]>): boolean {
  const nodes = Array.from(adj.keys());
  if (nodes.length < 3 || nodes.length > 7) return false;
  const leaves = nodes.filter((n) => (adj.get(n)?.length ?? 0) === 1);
  if (leaves.length < 2) return false;
  const chain: string[] = [leaves[0]];
  const visited = new Set<string>(chain);
  while (true) {
    const next = (adj.get(chain[chain.length - 1]) ?? []).find((n) => !visited.has(n));
    if (!next) break;
    visited.add(next); chain.push(next);
  }
  if (chain.length < 3) return false;
  chain.forEach((id, i) => { pts[id] = [r3((i % 2 === 0 ? -2.8 : 2.6) + (i === 0 ? -0.6 : 0)), r3(3.2 - i * 1.9)]; });
  let extraIdx = 0;
  for (const id of nodes) {
    if (pts[id]) continue;
    const parent = adj.get(id)?.find((p) => Boolean(pts[p]));
    const base = parent ? pts[parent] : [0, 0];
    pts[id] = [r3(base[0] + (base[0] >= 0 ? 2.5 : -2.5)), r3(base[1] + 1.4 - extraIdx * 1.2)];
    extraIdx++;
  }
  return nodes.every((n) => Boolean(pts[n]));
}

function enforceLeafRightAngles(pts: Record<string, Pt>, angs: readonly AngLike[], adj: Map<string, string[]>): void {
  for (const a of angs) {
    if (!a.right) continue;
    const v = pts[a.vertex];
    if (!v) continue;
    const leaf = (adj.get(a.arm2)?.length ?? 0) === 1 ? a.arm2 : (adj.get(a.arm1)?.length ?? 0) === 1 ? a.arm1 : null;
    const refId = leaf === a.arm2 ? a.arm1 : a.arm2;
    const refPt = pts[refId];
    const leafPt = leaf ? pts[leaf] : undefined;
    if (!leaf || !refPt || !leafPt) continue;
    const dx = refPt[0] - v[0], dy = refPt[1] - v[1];
    const ldx = leafPt[0] - v[0], ldy = leafPt[1] - v[1];
    const rLen = Math.hypot(dx, dy) || 1;
    const lLen = Math.hypot(ldx, ldy) || 1;
    if (Math.abs((dx * ldx + dy * ldy) / (rLen * lLen)) < 0.03) continue;
    const crossSign = dx * ldy - dy * ldx >= 0 ? 1 : -1;
    const scale = 3.2 / rLen;
    pts[leaf] = [r3(v[0] - crossSign * dy * scale), r3(v[1] + crossSign * dx * scale)];
  }
}

function recoverTwoComponentParallelOrApex(pts: Record<string, Pt>, segs: readonly SegLike[], angs: readonly AngLike[], adj: Map<string, string[]>): boolean {
  // خط مستقيم تمر به نقطة مثل DE يوازي BC في المثلث ABC (#27) أو HB مع AE/AC/CD (#22) أو DE/CB/FX (#28)
  const nodes = Array.from(adj.keys());
  const apexLike = angs.find((a) => !adj.get(a.vertex)?.includes(a.arm1) || !adj.get(a.vertex)?.includes(a.arm2));
  if (apexLike) {
    const v = apexLike.vertex;
    const armSeg = segs.find((s) => (s.from === apexLike.arm1 || s.to === apexLike.arm1) && s.from !== v && s.to !== v);
    if (armSeg && adj.has(v)) {
      pts[armSeg.from] = [-3.5, 2.8]; pts[armSeg.to] = [3.5, 2.8]; pts[v] = [-0.5, 2.8];
      (adj.get(v) ?? []).filter((n) => !pts[n]).forEach((n, idx) => { pts[n] = [idx === 0 ? -2.2 : 2.2, 0]; });
      let step = 0;
      for (const n of nodes) {
        if (!pts[n]) {
          const parent = (adj.get(n) ?? []).find((p) => Boolean(pts[p]));
          const base = parent ? pts[parent] : [0, -2.5];
          pts[n] = [r3(base[0] + (step % 2 === 0 ? 2.5 : -2.5)), r3(base[1] - 2.2)];
          step++;
        }
      }
      return nodes.every((n) => Boolean(pts[n]));
    }
  }
  return false;
}

export function tryRecoverStrippedGeometryScene(
  specRecord: Record<string, unknown>,
  missingPoints: readonly string[],
  contextPromptArabic?: string
): { readonly recovered: boolean; readonly record: Record<string, unknown> } {
  const rawSegs = Array.isArray(specRecord.segments) ? (specRecord.segments as SegLike[]) : [];
  const rawPolys = Array.isArray(specRecord.polygons) ? (specRecord.polygons as readonly (readonly string[])[]) : [];
  if (rawPolys.length >= 2 && missingPoints.length === 0) {
    return { recovered: false, record: specRecord };
  }
  const segs: SegLike[] = rawSegs.length > 0
    ? rawSegs
    : rawPolys.flatMap((poly) =>
        poly.length >= 3 ? poly.map((v, i) => ({ from: v, to: poly[(i + 1) % poly.length] })) : []
      );
  const angs = Array.isArray(specRecord.angles) ? (specRecord.angles as AngLike[]) : [];
  if (segs.length === 0) {
    return { recovered: false, record: specRecord };
  }

  const constructed = new Set<string>();
  for (const c of Array.isArray(specRecord.constructions) ? (specRecord.constructions as Record<string, unknown>[]) : []) {
    if (typeof c?.id === "string" && c.id) constructed.add(c.id);
    if (Array.isArray(c?.ids)) c.ids.forEach((x) => { if (typeof x === "string" && x) constructed.add(x); });
  }
  const activeSegs = constructed.size > 0
    ? segs.filter((s) => !constructed.has(s.from) && !constructed.has(s.to))
    : segs;
  const effectiveSegs = activeSegs.length > 0 ? activeSegs : segs;
  const activeAngs = constructed.size > 0
    ? angs.filter((a) => !constructed.has(a.vertex) && !constructed.has(a.arm1) && !constructed.has(a.arm2))
    : angs;

  const constraintSolved = solveConstraintDrivenGeometryScene({
    promptArabic: contextPromptArabic,
    segments: effectiveSegs,
    angles: activeAngs,
  });
  const needed = new Set<string>(
    [...effectiveSegs.flatMap((s) => [s.from, s.to]), ...activeAngs.flatMap((a) => [a.vertex, a.arm1, a.arm2])].filter(
      (k) => !constructed.has(k)
    )
  );
  if (constraintSolved.solved && constraintSolved.points && Array.from(needed).every((k) => Boolean(constraintSolved.points![k]))) {
    return {
      recovered: true,
      record: {
        ...specRecord,
        points: constraintSolved.points,
        ...(constraintSolved.segments && rawSegs.length > 0 ? { segments: constraintSolved.segments } : {}),
        ...(constraintSolved.angles && constructed.size === 0 ? { angles: constraintSolved.angles } : {}),
      },
    };
  }

  if (missingPoints.length === 0) {
    return { recovered: false, record: specRecord };
  }

  const pts: Record<string, Pt> = {};
  const adj = buildAdj(effectiveSegs);
  const strategies = [
    () => recoverIntersectingLines(pts, effectiveSegs, activeAngs),
    () => recoverSingleVertexRayFan(pts, effectiveSegs, activeAngs, adj),
    () => recoverParallelMOrBowtie(pts, effectiveSegs, activeAngs, adj),
    () => recoverSimpleCycleOrQuadTriangle(pts, effectiveSegs, activeAngs, adj),
    () => recoverTwoComponentParallelOrApex(pts, effectiveSegs, activeAngs, adj),
    () => recoverOpenChainOrBranch(pts, adj),
  ];
  let ok = false;
  for (const run of strategies) {
    for (const k of Object.keys(pts)) delete pts[k];
    if (run() && Array.from(needed).every((k) => Boolean(pts[k]))) { ok = true; break; }
  }
  if (!ok) return { recovered: false, record: specRecord };
  if (activeAngs.some((a) => a.right && ((adj.get(a.arm1)?.length ?? 0) === 1 || (adj.get(a.arm2)?.length ?? 0) === 1))) {
    enforceLeafRightAngles(pts, activeAngs, adj);
  }
  return { recovered: true, record: { ...specRecord, points: pts } };
}
