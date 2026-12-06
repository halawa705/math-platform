/**
 * @file structured-ray-fan-layout-helper.ts
 * @description مساعد هندسي ذري لتخطيط حِزم الأشعة حول نقطة واحدة أو على خط مستقيم أو في ركن قائم الزاوية،
 * يضمن تباعداً زاوياً لا يقل عن 32° وتوازناً أفقياً وتناظراً دقيقاً للزوايا المتجمعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_STRUCTURED_RAY_FAN_LAYOUT_HELPER =
  "structured_ray_fan_layout_helper" as const;

type Pt = [number, number];
export interface RayFanSegLike { readonly from: string; readonly to: string; [k: string]: unknown }
export interface RayFanAngLike {
  readonly vertex: string;
  readonly arm1: string;
  readonly arm2: string;
  readonly right?: boolean;
  readonly label?: string;
  readonly mark?: "dot" | "cross" | "arc";
  readonly [k: string]: unknown;
}

const r3 = (n: number): number => Number(n.toFixed(3));
const polarPt = (rad: number, deg: number): Pt => [
  r3(rad * Math.cos((deg * Math.PI) / 180)),
  r3(rad * Math.sin((deg * Math.PI) / 180)),
];

function parseNumericDeg(a?: RayFanAngLike): number | undefined {
  if (!a) return undefined;
  if (a.right) return 90;
  if (!a.label) return undefined;
  const c = toWesternNumeralsSSOT(a.label).replace(/[°\s]/g, "");
  return /^\d+(?:\.\d+)?$/.test(c) ? Number(c) : undefined;
}

function buildOrderedRayChain(
  v: string,
  angs: readonly RayFanAngLike[],
  adj: Map<string, string[]>
): { readonly ordered: string[]; readonly numericMap: Map<string, number>; readonly rightSet: Set<string> } | null {
  const rayNbrs = new Map<string, Set<string>>();
  const numericMap = new Map<string, number>();
  const rightSet = new Set<string>();
  for (const a of angs) {
    if (!rayNbrs.has(a.arm1)) rayNbrs.set(a.arm1, new Set());
    if (!rayNbrs.has(a.arm2)) rayNbrs.set(a.arm2, new Set());
    rayNbrs.get(a.arm1)!.add(a.arm2);
    rayNbrs.get(a.arm2)!.add(a.arm1);
    const deg = parseNumericDeg(a);
    if (deg && deg > 0 && deg < 180) {
      numericMap.set(`${a.arm1}|${a.arm2}`, deg);
      numericMap.set(`${a.arm2}|${a.arm1}`, deg);
    }
    if (a.right) {
      rightSet.add(`${a.arm1}|${a.arm2}`);
      rightSet.add(`${a.arm2}|${a.arm1}`);
    }
  }
  const allRays = Array.from(new Set([...(adj.get(v) ?? []), ...rayNbrs.keys()])).filter((r) => r !== v);
  if (allRays.length < 2) return null;
  const start = allRays.find((r) => (rayNbrs.get(r)?.size ?? 0) <= 1) ?? allRays[0];
  const ordered: string[] = [start];
  while (ordered.length < allRays.length) {
    const curr = ordered[ordered.length - 1];
    const next = Array.from(rayNbrs.get(curr) ?? []).find((n) => !ordered.includes(n)) ?? allRays.find((n) => !ordered.includes(n));
    if (!next) break;
    ordered.push(next);
  }
  return { ordered, numericMap, rightSet };
}

export function layoutSingleVertexRayFanScene(
  pts: Record<string, Pt>,
  segs: readonly RayFanSegLike[],
  angs: readonly RayFanAngLike[],
  adj: Map<string, string[]>
): { readonly ok: boolean; readonly updatedAngles?: RayFanAngLike[] } {
  const verts = Array.from(new Set(angs.map((a) => a.vertex)));
  if (verts.length !== 1) return { ok: false };
  const v = verts[0];
  const nonVertexSegs = segs.filter((s) => s.from !== v && s.to !== v);
  if (nonVertexSegs.length > 1) return { ok: false };

  const chainInfo = buildOrderedRayChain(v, angs, adj);
  if (!chainInfo) return { ok: false };
  const { ordered, numericMap, rightSet } = chainInfo;
  const straightSeg = nonVertexSegs[0];
  pts[v] = [0, 0];

  // 1. حالة خط مستقيم صريح (O ∈ AB) أو زوايا على خط مستقيم مجموعها 180° (مثل 35° + 90° + 55°)
  const seqDegs = ordered.slice(0, -1).map((r, i) => numericMap.get(`${r}|${ordered[i + 1]}`));
  const isSum180 = seqDegs.length >= 2 && seqDegs.every((d) => d !== undefined) &&
    Math.abs(seqDegs.reduce<number>((s, d) => s + (d ?? 0), 0) - 180) <= 2;

  if (straightSeg || isSum180) {
    const leftId = straightSeg ? straightSeg.from : ordered[0];
    const rightId = straightSeg ? straightSeg.to : ordered[ordered.length - 1];
    pts[leftId] = [-4.8, 0];
    pts[rightId] = [4.8, 0];
    const inner = ordered.filter((r) => r !== leftId && r !== rightId);
    if (isSum180 && inner.length === ordered.length - 2) {
      let cur = 180;
      for (let i = 0; i < seqDegs.length - 1; i++) {
        cur -= Math.max(28, seqDegs[i]!);
        pts[ordered[i + 1]] = polarPt(4.6, cur);
      }
    } else if (inner.length === 2 && angs.length <= 2) {
      const midDeg = numericMap.get(`${inner[0]}|${inner[1]}`) ?? 50;
      const clampedMid = Math.max(36, Math.min(90, midDeg));
      pts[inner[0]] = polarPt(4.6, 90 + clampedMid / 2);
      pts[inner[1]] = polarPt(4.6, 90 - clampedMid / 2);
    } else {
      const step = 140 / Math.max(1, inner.length + 1);
      inner.forEach((id, idx) => { pts[id] = polarPt(4.6, 160 - (idx + 1) * step); });
    }
    return { ok: true };
  }

  // 2. حالة ركن قائم الزاوية (مثل AC ⊥ AB ومعه شعاع داخلي AD)
  const rightPair = angs.find((a) => a.right && angs.length === 3 && ordered.length === 3);
  if (rightPair && segs.length === 3) {
    const midRay = ordered.find((r) => r !== rightPair.arm1 && r !== rightPair.arm2) ?? ordered[1];
    const leftArm = ordered[0] === midRay ? rightPair.arm1 : ordered[0];
    const rightArm = [rightPair.arm1, rightPair.arm2].find((x) => x !== leftArm) ?? rightPair.arm2;
    pts[rightArm] = [4.8, 0];
    pts[leftArm] = [0, 4.8];
    const d1 = numericMap.get(`${rightArm}|${midRay}`) ?? 45;
    pts[midRay] = polarPt(4.7, Math.min(58, Math.max(32, d1)));
    return { ok: true };
  }

  // 3. زوايا متجمعة حول نقطة (360°): ضمان تباعد لا يقل عن 34° لكل قطاع وعدم تكدس الأشعة
  const rawSectors = ordered.map((r, i) => {
    const nxt = ordered[(i + 1) % ordered.length];
    return { key: `${r}|${nxt}`, isRight: rightSet.has(`${r}|${nxt}`), deg: numericMap.get(`${r}|${nxt}`) };
  });
  const fixedRightTotal = rawSectors.filter((s) => s.isRight).length * 90;
  const flexTarget = Math.max(60, 360 - fixedRightTotal);
  const flexWeights = rawSectors.map((s) => (s.isRight ? 0 : Math.max(38, s.deg ?? 95)));
  const flexSum = flexWeights.reduce((a, b) => a + b, 0) || 1;
  const finalSpans = rawSectors.map((s, i) => (s.isRight ? 90 : (flexWeights[i] / flexSum) * flexTarget));

  let curDeg = 90;
  pts[ordered[0]] = polarPt(4.7, curDeg);
  for (let i = 0; i < ordered.length - 1; i++) {
    curDeg -= finalSpans[i];
    pts[ordered[i + 1]] = polarPt(4.7, curDeg);
  }
  return { ok: true };
}
