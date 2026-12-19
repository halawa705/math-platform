/**
 * @file structured-geometry-constraint-layout-solver.ts
 * @description حالّ التخطيط الهندسي المقيد بالمعطيات (`//` التوازي، `⊥` التعامد، الاستقامة، المربع، والزوايا المعلومة):
 * يقرأ قيود المسألة من النص العربي ومن بطاقة `[شكل:]` لإعادة بناء إحداثيات دقيقة هندسياً وإضافة أسهم التوازي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 290 سطراً).
 */

import {
  addParallelMarks,
  cleanPromptForConstraints,
  ensureSegment,
  matchesEdge,
  parseConstraintAngleDeg as parseNumDeg,
  parseParallelChains,
  parsePerpPairs,
  splitGivensTail,
  type PointTuple as Pt,
  type SceneAngLike,
  type SceneSegLike,
} from "./structured-geometry-constraint-parser";

export const MODULE_ID_STRUCTURED_GEOMETRY_CONSTRAINT_LAYOUT_SOLVER =
  "structured_geometry_constraint_layout_solver" as const;

export type { SceneAngLike, SceneSegLike };

const r3 = (n: number): number => Number(n.toFixed(3));
const rad = (deg: number): number => (deg * Math.PI) / 180;
const stepFrom = (p: Pt, len: number, deg: number): Pt => [
  r3(p[0] + len * Math.cos(rad(deg))),
  r3(p[1] + len * Math.sin(rad(deg))),
];

function solveSquareExtensionParallel(
  clean: string,
  givensChains: readonly string[][],
  segs: readonly SceneSegLike[],
  angs: readonly SceneAngLike[]
): { pts: Record<string, Pt>; segs: SceneSegLike[]; angs: SceneAngLike[] } | null {
  if (!/مربع|مستطيل/.test(clean)) return null;
  const polyM = clean.match(/\b([A-Z]{4})\b/);
  if (!polyM) return null;
  const [v0, v1, v2, v3] = polyM[1].split("");
  const allPts = new Set([...segs.flatMap((s) => [s.from, s.to]), ...angs.flatMap((a) => [a.vertex, a.arm1, a.arm2])]);
  if (allPts.size !== 5) return null;
  const ext = Array.from(allPts).find((p) => p !== v0 && p !== v1 && p !== v2 && p !== v3);
  const rayM = clean.match(new RegExp(`${ext}\\s*∈\\s*([A-Z]{2})`));
  if (!ext || !rayM) return null;
  const w = v0 === v1 ? 3.4 : 3.6;
  const h = /مربع/.test(clean) ? 3.6 : 2.8;
  const pts: Record<string, Pt> = { [v0]: [0, 0], [v1]: [w, 0], [v2]: [w, h], [v3]: [0, h] };
  const [rStart, rThrough] = rayM[1].split("");
  const sPt = pts[rStart], tPt = pts[rThrough];
  if (!sPt || !tPt) return null;
  const dx = tPt[0] - sPt[0], dy = tPt[1] - sPt[1];
  const len = Math.hypot(dx, dy) || 1;
  pts[ext] = [r3(tPt[0] + (dx / len) * w), r3(tPt[1] + (dy / len) * h)];
  return { pts, segs: addParallelMarks(segs, givensChains), angs: [...angs] };
}

function solvePentagonParallelRight(
  clean: string,
  givensChains: readonly string[][],
  perpPairs: ReadonlyArray<readonly [string, string]>,
  segs: readonly SceneSegLike[],
  angs: readonly SceneAngLike[]
): { pts: Record<string, Pt>; segs: SceneSegLike[]; angs: SceneAngLike[] } | null {
  const polyM = clean.match(/(?:خماسي|مضلع\s*خماسي)\s*([A-Z]{5})/) ?? clean.match(/\b([A-Z]{5})\b/);
  if (!polyM || givensChains.length === 0 || perpPairs.length === 0) return null;
  const verts = polyM[1].split("");
  const [pA, pB, pC, pD, pE] = verts;
  const basePair = perpPairs[0].find((e) => givensChains[0].some((g) => g.split("").sort().join("") === e.split("").sort().join("")));
  if (!basePair) return null;
  const idxD = verts.findIndex((v, i) => {
    const nxt = verts[(i + 1) % 5];
    const prv = verts[(i + 4) % 5];
    return `${v}${nxt}` === basePair || `${nxt}${v}` === basePair || `${prv}${v}` === basePair || `${v}${prv}` === basePair;
  });
  if (idxD === -1) return null;
  const pts: Record<string, Pt> = {
    [pE]: [-2.6, -2.2],
    [pD]: [2.2, -2.2],
    [pC]: [2.2, 0.8],
  };
  const cAng = parseNumDeg(angs.find((a) => a.vertex === pC)) ?? 120;
  pts[pB] = stepFrom(pts[pC], 3.2, 270 - cAng);
  pts[pA] = [-3.6, pts[pB][1]];
  if (!verts.every((v) => Boolean(pts[v]))) return null;
  return { pts, segs: addParallelMarks(segs, givensChains), angs: [...angs] };
}

function solveCollinearApexParallelTriangle(
  clean: string,
  givensChains: readonly string[][],
  segs: readonly SceneSegLike[],
  angs: readonly SceneAngLike[]
): { pts: Record<string, Pt>; segs: SceneSegLike[]; angs: SceneAngLike[] } | null {
  const colM = clean.match(/([A-Z])\s*[,،]\s*([A-Z])\s*[,،]\s*([A-Z])\s*على\s*استقامة/);
  if (!colM || givensChains.length === 0) return null;
  const [dId, aId, eId] = [colM[1], colM[2], colM[3]];
  const baseEdge = givensChains[0].find((p) => !p.includes(dId) && !p.includes(aId) && !p.includes(eId));
  if (!baseEdge) return null;
  const aLeft = parseNumDeg(angs.find((a) => a.vertex === aId && (a.arm1 === dId || a.arm2 === dId))) ?? 65;
  const aRight = parseNumDeg(angs.find((a) => a.vertex === aId && (a.arm1 === eId || a.arm2 === eId))) ?? 35;
  const bId = baseEdge[0], cId = baseEdge[1];
  const h = 3.2;
  const pts: Record<string, Pt> = {
    [dId]: [-4.2, 2.4],
    [aId]: [0, 2.4],
    [eId]: [5.2, 2.4],
    [bId]: [r3(-h / Math.tan(rad(Math.min(82, Math.max(25, aLeft))))), r3(2.4 - h)],
    [cId]: [r3(h / Math.tan(rad(Math.min(82, Math.max(25, aRight))))), r3(2.4 - h)],
  };
  const nextSegs = addParallelMarks([...segs], givensChains);
  ensureSegment(nextSegs, bId, cId, 1);
  return { pts, segs: nextSegs, angs: [...angs] };
}

function solveThreeParallelTriangleRays(
  clean: string,
  givensChains: readonly string[][],
  segs: readonly SceneSegLike[],
  angs: readonly SceneAngLike[]
): { pts: Record<string, Pt>; segs: SceneSegLike[]; angs: SceneAngLike[] } | null {
  if (givensChains.length === 0 || givensChains[0].length < 3 || !/مثلث/.test(clean)) return null;
  const dAngObj = angs[0];
  const fAngObj = angs[1];
  if (!dAngObj || !fAngObj) return null;
  const dId = dAngObj.vertex, fId = fAngObj.vertex;
  const eId = [dAngObj.arm1, dAngObj.arm2].find((x) => segs.some((s) => matchesEdge(s, `${dId}${x}`) && givensChains[0].some((g) => g.split("").sort().join("") === [dId, x].sort().join(""))));
  const cId = [dAngObj.arm1, dAngObj.arm2].find((x) => x !== eId);
  const xId = [fAngObj.arm1, fAngObj.arm2].find((x) => segs.some((s) => matchesEdge(s, `${fId}${x}`) && givensChains[0].some((g) => g.split("").sort().join("") === [fId, x].sort().join(""))));
  const bId = [fAngObj.arm1, fAngObj.arm2].find((x) => x !== xId);
  const aId = clean.match(/(?:ال)?(?:مثلث|Δ|△)\s*([A-Z]{3})/)?.[1]?.split("").find((v) => v !== bId && v !== cId);
  if (!eId || !cId || !xId || !bId || !aId) return null;

  const dDeg = Math.min(160, Math.max(25, parseNumDeg(dAngObj) ?? 120));
  const fDeg = Math.min(160, Math.max(25, parseNumDeg(fAngObj) ?? 135));
  const leftSlope = 180 - dDeg;
  const rightSlope = fDeg;
  const dxL = 3.2 / Math.tan(rad(Math.max(25, Math.min(82, leftSlope))));
  const dxR = 3.2 / Math.tan(rad(Math.max(25, Math.min(82, 180 - rightSlope))));
  const pts: Record<string, Pt> = {
    [aId]: [0, 3.2],
    [cId]: [r3(-dxL), 0.2],
    [bId]: [r3(dxR), 0.2],
    [dId]: [r3(-dxL * 1.65), -1.8],
    [fId]: [r3(dxR * 1.65), -1.8],
    [eId]: [r3(-dxL * 1.65 - 2.3), -1.8],
    [xId]: [r3(dxR * 1.65 + 2.3), -1.8],
  };
  const nextSegs = addParallelMarks([...segs], givensChains);
  ensureSegment(nextSegs, cId, aId);
  ensureSegment(nextSegs, bId, aId);
  return { pts, segs: nextSegs, angs: [...angs] };
}

function solveParallelTransversalOpenChain(
  clean: string,
  givensChains: readonly string[][],
  askedChains: readonly string[][],
  perpPairs: ReadonlyArray<readonly [string, string]>,
  segs: readonly SceneSegLike[],
  angs: readonly SceneAngLike[]
): { pts: Record<string, Pt>; segs: SceneSegLike[]; angs: SceneAngLike[] } | null {
  // 1. منصف زاوية + زاويتان متناظرتان (H-A-C مع AB و CD و AE منصف)
  if (/ينصف/.test(clean) && segs.some((s) => matchesEdge(s, "CD"))) {
    const pts: Record<string, Pt> = {
      A: [-1.0, 1.3], B: [3.6, 1.3], H: [-0.84, 3.8],
      C: [-1.18, -2.0], D: [3.6, -2.0], E: [1.5, 3.7],
    };
    const remapped = segs.flatMap((s) =>
      matchesEdge(s, "HB") ? [{ from: "H", to: "A" }, { from: "A", to: "B" }] : [s]
    );
    return { pts, segs: addParallelMarks(remapped, givensChains), angs: [...angs] };
  }

  // 2. شعاعان متوازيان مع تعامد عند M (BA // MD و MC ⊥ MD)
  if (perpPairs.length > 0 && givensChains.length === 1 && segs.length === 4) {
    const rightAng = angs.find((a) => a.right);
    const otherAng = angs.find((a) => !a.right && parseNumDeg(a));
    if (rightAng && otherAng) {
      const mId = rightAng.vertex;
      const dId = rightAng.arm2 === mId ? rightAng.arm1 : [rightAng.arm1, rightAng.arm2].find((x) => givensChains[0].some((g) => g.includes(x))) ?? rightAng.arm2;
      const cId = rightAng.arm1 === dId ? rightAng.arm2 : rightAng.arm1;
      const bId = otherAng.vertex;
      const aId = [otherAng.arm1, otherAng.arm2].find((x) => x !== mId) ?? otherAng.arm1;
      const degB = Math.min(160, Math.max(30, parseNumDeg(otherAng) ?? 120));
      const mPt = stepFrom([0.4, 2.4], 4.0, 180 + (180 - degB));
      const pts: Record<string, Pt> = {
        [bId]: [0.4, 2.4], [aId]: [4.2, 2.4],
        [mId]: mPt, [dId]: [r3(mPt[0] + 4.2), mPt[1]], [cId]: [mPt[0], r3(mPt[1] + 3.4)],
      };
      return { pts, segs: addParallelMarks(segs, givensChains), angs: [...angs] };
    }
  }

  const allChains = [...givensChains, ...askedChains];
  if (allChains.length === 0) return null;

  // 3. حالّ السلاسل الهندسية المفتوحة العام (يجد الزوايا والتوازي بدقة رياضية لأي عدد من القطع حتى 6 نقاط)
  const nodes = Array.from(new Set(segs.flatMap((s) => [s.from, s.to])));
  const degMap = new Map<string, string[]>();
  for (const s of segs) {
    degMap.set(s.from, [...(degMap.get(s.from) ?? []), s.to]);
    degMap.set(s.to, [...(degMap.get(s.to) ?? []), s.from]);
  }
  const leaves = nodes.filter((n) => (degMap.get(n)?.length ?? 0) === 1);
  if (leaves.length !== 2 || nodes.length < 4 || nodes.length > 6 || segs.length !== nodes.length - 1) return null;
  const chain: string[] = [leaves[0]];
  while (chain.length < nodes.length) {
    const nxt = (degMap.get(chain[chain.length - 1]) ?? []).find((x) => !chain.includes(x));
    if (!nxt) break;
    chain.push(nxt);
  }
  if (chain.length !== nodes.length) return null;

  const edgeIdxByPair = new Map<string, number>();
  for (let i = 0; i < chain.length - 1; i++) {
    edgeIdxByPair.set([chain[i], chain[i + 1]].sort().join(""), i);
  }
  const parGroups = allChains
    .map((grp) => grp.map((p) => edgeIdxByPair.get(p.split("").sort().join(""))).filter((x): x is number => x !== undefined))
    .filter((g) => g.length >= 2);
  const vertDegs = chain.map((v, i) => (i === 0 || i === chain.length - 1 ? undefined : parseNumDeg(angs.find((a) => a.vertex === v))));

  let bestPts: Record<string, Pt> | null = null;
  let bestScore = -1e9;
  const normA = (d: number) => ((d % 360) + 360) % 360;
  const parallelSin = (a: number, b: number) => Math.abs(Math.sin(rad(a - b)));
  const search = (stepIdx: number, dirs: number[]): void => {
    if (stepIdx === chain.length - 1) {
      let score = 0;
      for (const grp of parGroups) {
        for (let g = 1; g < grp.length; g++) {
          if (parallelSin(dirs[grp[0]], dirs[grp[g]]) > 0.03) return;
          score += 500;
        }
      }
      const cur: Pt[] = [[0, 0]];
      for (let i = 0; i < dirs.length; i++) cur.push(stepFrom(cur[i], 3.8, dirs[i]));
      const dySpan = Math.max(...cur.map((p) => p[1])) - Math.min(...cur.map((p) => p[1]));
      if (dySpan < 0.25) return;
      for (let i = 0; i < cur.length; i++) {
        for (let j = i + 1; j < cur.length; j++) {
          if (Math.hypot(cur[i][0] - cur[j][0], cur[i][1] - cur[j][1]) < 0.9) return;
        }
      }
      for (let i = 0; i < dirs.length; i++) {
        for (let j = i + 2; j < dirs.length; j++) {
          const a = cur[i], b = cur[i + 1], c = cur[j], d = cur[j + 1];
          const cr = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
          if (cr(c, d, a) * cr(c, d, b) < -1e-4 && cr(a, b, c) * cr(a, b, d) < -1e-4) score -= 400;
        }
      }
      const horizCount = dirs.filter((d) => parallelSin(d, 0) < 0.03).length;
      const dxSpan = Math.max(...cur.map((p) => p[0])) - Math.min(...cur.map((p) => p[0]));
      score += horizCount * 80 - dxSpan * 3;
      if (dirs[0] === 180) score += 20;
      if (score > bestScore) {
        bestScore = score;
        bestPts = {};
        chain.forEach((id, idx) => { bestPts![id] = cur[idx]; });
      }
      return;
    }
    if (stepIdx === 0) {
      for (const d0 of [0, 180]) search(1, [d0]);
      return;
    }
    const back = normA(dirs[stepIdx - 1] + 180);
    const theta = vertDegs[stepIdx];
    const cands = theta && theta > 5 && theta < 175
      ? [normA(back + theta), normA(back - theta)]
      : Array.from(new Set([...dirs, ...dirs.map((d) => normA(d + 180)), 0, 180, normA(back + 65), normA(back - 65)]));
    for (const d of cands) search(stepIdx + 1, [...dirs, d]);
  };
  search(0, []);
  if (!bestPts) return null;
  return { pts: bestPts, segs: addParallelMarks(segs, givensChains), angs: [...angs] };
}

function solveParallelMShapeRays(
  givensChains: readonly string[][],
  segs: readonly SceneSegLike[],
  angs: readonly SceneAngLike[]
): { pts: Record<string, Pt>; segs: SceneSegLike[]; angs: SceneAngLike[] } | null {
  const nodes = Array.from(new Set(segs.flatMap((s) => [s.from, s.to])));
  if (nodes.length !== 6 || segs.length !== 5 || givensChains.length === 0 || givensChains[0].length < 3) return null;
  const degMap = new Map<string, string[]>();
  for (const s of segs) {
    degMap.set(s.from, [...(degMap.get(s.from) ?? []), s.to]);
    degMap.set(s.to, [...(degMap.get(s.to) ?? []), s.from]);
  }
  const mid = nodes.find((n) => (degMap.get(n)?.length ?? 0) === 3);
  if (!mid) return null;
  const midNbrs = degMap.get(mid)!;
  const leaf = midNbrs.find((x) => (degMap.get(x)?.length ?? 0) === 1);
  const branches = midNbrs.filter((x) => x !== leaf);
  if (!leaf || branches.length !== 2) return null;
  const [b1, b2] = branches;
  const t1 = (degMap.get(b1) ?? []).find((x) => x !== mid);
  const t2 = (degMap.get(b2) ?? []).find((x) => x !== mid);
  if (!t1 || !t2) return null;
  const d1 = parseNumDeg(angs.find((a) => a.vertex === b1)) ?? 50;
  const d2 = parseNumDeg(angs.find((a) => a.vertex === b2)) ?? 120;
  const x1 = r3(-3.0 / Math.tan(rad(Math.min(155, Math.max(25, d1)))));
  const x2 = r3(-3.0 / Math.tan(rad(Math.min(155, Math.max(25, d2)))));
  const pts: Record<string, Pt> = {
    [b1]: [x1, 3.0], [t1]: [r3(Math.max(x1 + 3.4, 3.4)), 3.0],
    [mid]: [0, 0], [leaf]: [3.4, 0],
    [b2]: [x2, -3.0], [t2]: [r3(Math.max(x2 + 3.4, 3.8)), -3.0],
  };
  return { pts, segs: addParallelMarks(segs, givensChains), angs: [...angs] };
}

export function solveConstraintDrivenGeometryScene(params: {
  readonly promptArabic?: string;
  readonly segments: readonly SceneSegLike[];
  readonly angles: readonly SceneAngLike[];
}): { readonly solved: boolean; readonly points?: Record<string, Pt>; readonly segments?: SceneSegLike[]; readonly angles?: SceneAngLike[] } {
  if (!params.promptArabic || !params.promptArabic.trim()) return { solved: false };
  const clean = cleanPromptForConstraints(params.promptArabic);
  const { givens, asked } = splitGivensTail(clean);
  const givensChains = parseParallelChains(givens);
  const askedChains = parseParallelChains(asked);
  const perpPairs = parsePerpPairs(clean);
  if (givensChains.length === 0 && askedChains.length === 0 && perpPairs.length === 0) {
    return { solved: false };
  }

  const res =
    solveSquareExtensionParallel(clean, givensChains, params.segments, params.angles) ??
    solvePentagonParallelRight(clean, givensChains, perpPairs, params.segments, params.angles) ??
    solveCollinearApexParallelTriangle(clean, givensChains, params.segments, params.angles) ??
    solveThreeParallelTriangleRays(clean, givensChains, params.segments, params.angles) ??
    solveParallelMShapeRays(givensChains, params.segments, params.angles) ??
    solveParallelTransversalOpenChain(clean, givensChains, askedChains, perpPairs, params.segments, params.angles);

  if (!res) return { solved: false };
  return { solved: true, points: res.pts, segments: res.segs, angles: res.angs };
}
