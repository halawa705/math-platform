/**
 * @file structured-geometry-scene-recovery.ts
 * @description محرك استعادة وإنقاذ طوبولوجيا المشاهد الهندسية (`geometry_scene`) التي حُذفت إحداثياتها أثناء النسخ:
 * يعيد بناء الإحداثيات الحتمية للتقاطع وحزمة الأشعة حول نقطة والربط المتوازي والمتعرج والمضلع المغلق والمثلثين المتقابلين بالرأس.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_STRUCTURED_GEOMETRY_SCENE_RECOVERY =
  "structured_geometry_scene_recovery" as const;

type Pt = [number, number];
interface SegLike { readonly from: string; readonly to: string; [k: string]: unknown }
interface AngLike { readonly vertex: string; readonly arm1: string; readonly arm2: string; readonly right?: boolean; readonly label?: string }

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
  pts[m] = [0, 0]; pts[s1.from] = [-4, 0]; pts[s1.to] = [4, 0];
  pts[s2.from] = [-2.4, -3.2]; pts[s2.to] = [2.4, 3.2];
  const extraRay = segs.find((s) => (s.from === m || s.to === m) && ![s1.from, s1.to, s2.from, s2.to].includes(s.from === m ? s.to : s.from));
  if (extraRay) pts[extraRay.from === m ? extraRay.to : extraRay.from] = [-2.6, 2.8];
  return true;
}

function recoverSingleVertexRayFan(pts: Record<string, Pt>, segs: readonly SegLike[], angs: readonly AngLike[], adj: Map<string, string[]>): boolean {
  const verts = Array.from(new Set(angs.map((a) => a.vertex)));
  if (verts.length !== 1) return false;
  const v = verts[0];
  const nonVertexSegs = segs.filter((s) => s.from !== v && s.to !== v);
  if (nonVertexSegs.length > 1) return false;
  const straightLine = nonVertexSegs[0];
  const allSegsFromV = nonVertexSegs.length === 0;
  if (!straightLine && !allSegsFromV) return false;

  pts[v] = [0, 0];
  if (straightLine) {
    pts[straightLine.from] = [-4, 0];
    pts[straightLine.to] = [4, 0];
    const others = Array.from(new Set([...(adj.get(v) ?? []), ...angs.flatMap((a) => [a.arm1, a.arm2])]))
      .filter((id) => id !== v && id !== straightLine.from && id !== straightLine.to);
    const step = others.length > 0 ? 130 / (others.length + 1) : 65;
    others.forEach((id, idx) => { pts[id] = polarPt(3.8, 155 - (idx + 1) * step); });
    return true;
  }

  // ترتيب الأشعة حول نقطة واحدة حسب السلسلة الزاوية
  const rayNeighbors = new Map<string, Set<string>>();
  for (const a of angs) {
    if (!rayNeighbors.has(a.arm1)) rayNeighbors.set(a.arm1, new Set());
    if (!rayNeighbors.has(a.arm2)) rayNeighbors.set(a.arm2, new Set());
    rayNeighbors.get(a.arm1)!.add(a.arm2);
    rayNeighbors.get(a.arm2)!.add(a.arm1);
  }
  const allRays = Array.from(new Set([...(adj.get(v) ?? []), ...rayNeighbors.keys()])).filter((r) => r !== v);
  if (allRays.length < 2) return false;

  const ordered: string[] = [allRays[0]];
  while (ordered.length < allRays.length) {
    const curr = ordered[ordered.length - 1];
    const next = Array.from(rayNeighbors.get(curr) ?? []).find((n) => !ordered.includes(n)) ?? allRays.find((n) => !ordered.includes(n));
    if (!next) break;
    ordered.push(next);
  }
  const numericMap = new Map<string, number>();
  for (const a of angs) {
    const deg = parseNumDeg(a);
    if (deg && deg > 0 && deg < 180) { numericMap.set(`${a.arm1}|${a.arm2}`, deg); numericMap.set(`${a.arm2}|${a.arm1}`, deg); }
  }
  let curDeg = 90;
  pts[ordered[0]] = polarPt(4, curDeg);
  const usedPairs = ordered.map((r, i) => numericMap.get(`${r}|${ordered[(i + 1) % ordered.length]}`));
  const knownSum = usedPairs.reduce<number>((acc, d) => acc + (d ?? 0), 0);
  const unknownCount = usedPairs.filter((d) => d === undefined).length;
  const fallbackSpan = unknownCount > 0 ? Math.max(25, (360 - knownSum) / unknownCount) : 60;
  for (let i = 0; i < ordered.length - 1; i++) {
    curDeg -= usedPairs[i] ?? fallbackSpan;
    pts[ordered[i + 1]] = polarPt(4, curDeg);
  }
  return true;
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
    if (!leaf || !refPt) continue;
      const dx = refPt[0] - v[0], dy = refPt[1] - v[1];
    const scale = 3.2 / (Math.hypot(dx, dy) || 3);
    pts[leaf] = [r3(v[0] - dy * scale), r3(v[1] + dx * scale)];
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
  missingPoints: readonly string[]
): { readonly recovered: boolean; readonly record: Record<string, unknown> } {
  const segs = Array.isArray(specRecord.segments) ? (specRecord.segments as SegLike[]) : [];
  const angs = Array.isArray(specRecord.angles) ? (specRecord.angles as AngLike[]) : [];
  if (missingPoints.length === 0 || segs.length === 0) {
    return { recovered: false, record: specRecord };
  }

  const pts: Record<string, Pt> = {};
  const adj = buildAdj(segs);
  const needed = new Set<string>([...segs.flatMap((s) => [s.from, s.to]), ...angs.flatMap((a) => [a.vertex, a.arm1, a.arm2])]);
  const strategies = [
    () => recoverIntersectingLines(pts, segs, angs),
    () => recoverSingleVertexRayFan(pts, segs, angs, adj),
    () => recoverParallelMOrBowtie(pts, segs, angs, adj),
    () => recoverSimpleCycleOrQuadTriangle(pts, segs, angs, adj),
    () => recoverTwoComponentParallelOrApex(pts, segs, angs, adj),
    () => recoverOpenChainOrBranch(pts, adj),
  ];
  let ok = false;
  for (const run of strategies) {
    for (const k of Object.keys(pts)) delete pts[k];
    if (run() && Array.from(needed).every((k) => Boolean(pts[k]))) { ok = true; break; }
  }
  if (!ok) return { recovered: false, record: specRecord };
  if (angs.some((a) => a.right && ((adj.get(a.arm1)?.length ?? 0) === 1 || (adj.get(a.arm2)?.length ?? 0) === 1))) {
    enforceLeafRightAngles(pts, angs, adj);
  }
  return { recovered: true, record: { ...specRecord, points: pts } };
}
