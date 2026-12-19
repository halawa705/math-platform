/**
 * @file structured-geometry-scene-coordinate-free-seeder.ts
 * @description مولّد الإحداثيات الحتمي التلقائي للمشاهد الهندسية المركّبة (`geometry_scene`) بدون طلب إحداثيات من NotebookLM:
 * يبني نقاط الأساس من `base` (مثلث، مربع، مستطيل، متوازي أضلاع، معين، شبه منحرف، مضلع منتظم، دائرة)
 * أو يستنتجها من `polygons` والمضلعات الملتصقة والمتقابلة بالرأس قبل تشغيل `constructions`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import type {
  GeometrySceneAngleSpec,
  GeometrySceneCircleSpec,
  GeometrySceneConstructionNode,
  GeometrySceneFigureSpec,
} from "./structured-geometry-scene-spec-types";
import { parseLabelsMapToSidesAnglesMeta, inferQuadSubtypeFromContext } from "./structured-geometry-aliases-normalizer";
import { parseTriNumLen, solveCanonicalTriangleCoordinates } from "./structured-triangle-coordinates-solver";
import { solveQuadrilateralCoordinates } from "./structured-quadrilateral-details-helper";
import { intersectTwoCirclesOutward } from "../geometry-engine/euclidean-flatten-primitives-kernel";

export const MODULE_ID_STRUCTURED_GEOMETRY_SCENE_COORDINATE_FREE_SEEDER =
  "structured_geometry_scene_coordinate_free_seeder" as const;

type PtTuple = readonly [number, number];
const r3 = (n: number): number => Number(n.toFixed(3));

export interface SeededCoordinateFreeSceneResult {
  readonly points: Record<string, PtTuple>;
  readonly polygons: readonly (readonly string[])[];
  readonly circles: readonly GeometrySceneCircleSpec[];
  readonly extraAngles: readonly GeometrySceneAngleSpec[];
}

function mergeSidesAndAnglesFromSpec(
  spec: GeometrySceneFigureSpec,
  baseSides?: Readonly<Record<string, number | string>>,
  baseAngles?: Readonly<Record<string, number | string>>
): { sides: Record<string, number | string>; angles: Record<string, number | string>; rightVerts: Set<string> } {
  const meta = parseLabelsMapToSidesAnglesMeta(spec.labels);
  const sides: Record<string, number | string> = { ...meta.sides, ...(baseSides ?? {}) };
  for (const s of spec.segments ?? []) {
    if (s.label !== undefined) {
      const k = `${s.from}${s.to}`;
      if (!(k in sides) && !(`${s.to}${s.from}` in sides)) sides[k] = s.label;
    }
  }
  const angles: Record<string, number | string> = { ...meta.angles, ...(baseAngles ?? {}) };
  const rightVerts = new Set<string>(spec.rightAngles ?? []);
  for (const a of spec.angles ?? []) {
    if (a.right) rightVerts.add(a.vertex);
    else if (a.degrees && !(a.vertex in angles)) angles[a.vertex] = a.degrees;
    else if (a.label && !(a.vertex in angles)) angles[a.vertex] = a.label;
  }
  return { sides, angles, rightVerts };
}

function collectConstructedIds(constructions?: readonly GeometrySceneConstructionNode[]): Set<string> {
  const out = new Set<string>();
  for (const c of constructions ?? []) {
    if ("id" in c && c.id) out.add(c.id);
    if ("ids" in c && Array.isArray(c.ids)) c.ids.forEach((id) => out.add(id));
  }
  return out;
}

function seedTrianglePolygon(
  verts: readonly [string, string, string],
  spec: GeometrySceneFigureSpec,
  pts: Record<string, PtTuple>,
  extraAngles: GeometrySceneAngleSpec[],
  rightAtHint?: string,
  baseSides?: Readonly<Record<string, number | string>>,
  baseAngles?: Readonly<Record<string, number | string>>,
  equalSides?: readonly string[],
  contextPromptArabic?: string
): void {
  const { sides, angles, rightVerts } = mergeSidesAndAnglesFromSpec(spec, baseSides, baseAngles);
  const rightAt = rightAtHint ?? verts.find((v) => rightVerts.has(v));
  const [pA, pB, pC] = solveCanonicalTriangleCoordinates({
    template: "triangle",
    vertices: verts,
    rightAt,
    sides,
    angles,
    equalSides,
    equalSegmentGroups: spec.equalSegmentGroups,
    contextHintAr: contextPromptArabic,
  });
  pts[verts[0]] = [pA.x, pA.y];
  pts[verts[1]] = [pB.x, pB.y];
  pts[verts[2]] = [pC.x, pC.y];
  const hasRightAtInSpec =
    (spec.angles ?? []).some((a) => a.vertex === rightAt && a.right) ||
    (spec.rightAngles ?? []).some((r) => r === rightAt || (r.length === 3 && r[1] === rightAt));
  if (rightAt && !hasRightAtInSpec) {
    const others = verts.filter((v) => v !== rightAt);
    extraAngles.push({ vertex: rightAt, arm1: others[0], arm2: others[1], right: true });
  }
}

function seedQuadPolygon(
  verts: readonly [string, string, string, string],
  subtype: "rectangle" | "square" | "parallelogram" | "rhombus" | "trapezoid" | "general",
  spec: GeometrySceneFigureSpec,
  pts: Record<string, PtTuple>,
  baseSides?: Readonly<Record<string, number | string>>,
  baseAngles?: Readonly<Record<string, number | string>>
): void {
  const { sides, angles } = mergeSidesAndAnglesFromSpec(spec, baseSides, baseAngles);
  const edgeLen = (a: string, b: string) => parseTriNumLen(sides[`${a}${b}`] ?? sides[`${b}${a}`]);
  const [vA, vB, vC, vD] = verts;
  const sAB = edgeLen(vA, vB), sBC = edgeLen(vB, vC), sCD = edgeLen(vC, vD), sDA = edgeLen(vD, vA);
  const w = sAB ?? sCD ?? 5;
  const h = subtype === "square" ? w : (sBC ?? sDA ?? 3.6);
  const [pA, pB, pC, pD] = solveQuadrilateralCoordinates({
    subtype,
    w,
    h,
    sAB,
    sBC,
    sCD,
    sDA,
    aADeg: parseTriNumLen(angles[vA]),
    aBDeg: parseTriNumLen(angles[vB]),
    aCDeg: parseTriNumLen(angles[vC]),
    aDDeg: parseTriNumLen(angles[vD]),
  });
  pts[vA] = [pA.x, pA.y];
  pts[vB] = [pB.x, pB.y];
  pts[vC] = [pC.x, pC.y];
  pts[vD] = [pD.x, pD.y];
}

function attachSharedEdgePolygon(
  poly: readonly string[],
  pts: Record<string, PtTuple>,
  spec: GeometrySceneFigureSpec,
  rightVerts: Set<string>
): boolean {
  const placedIdx = poly.map((v, i) => (pts[v] ? i : -1)).filter((i) => i >= 0);
  if (placedIdx.length < 2) return false;

  const unplaced = poly.filter((v) => !pts[v]);
  if (unplaced.length === 0) return true;

  // إيجاد الضلع المشترك (u -> v) في المضلع
  let uIdx = -1, vIdx = -1;
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    if (pts[poly[i]] && pts[poly[j]]) { uIdx = i; vIdx = j; break; }
  }
  if (uIdx === -1) return false;

  const pu = pts[poly[uIdx]], pv = pts[poly[vIdx]];
  const vals = Object.values(pts);
  const cx = vals.reduce((s, p) => s + p[0], 0) / vals.length;
  const cy = vals.reduce((s, p) => s + p[1], 0) / vals.length;
  const dx = pv[0] - pu[0], dy = pv[1] - pu[1];
  const edgeLen = Math.hypot(dx, dy) || 3;
  const mx = (pu[0] + pv[0]) / 2, my = (pu[1] + pv[1]) / 2;
  let nx = -dy / edgeLen, ny = dx / edgeLen;
  if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; }

  if (poly.length === 3 && unplaced.length === 1) {
    const wId = unplaced[0];
    const uId = poly[uIdx], vId = poly[vIdx];
    const { sides } = mergeSidesAndAnglesFromSpec(spec);
    const getS = (a: string, b: string) => parseTriNumLen(sides[`${a}${b}`] ?? sides[`${b}${a}`]);
    const lenUW = getS(uId, wId);
    const lenVW = getS(vId, wId);
    if (lenUW && lenVW && lenUW > 0 && lenVW > 0) {
      const hit = intersectTwoCirclesOutward(
        { x: pu[0], y: pu[1] },
        { x: pv[0], y: pv[1] },
        lenUW,
        lenVW,
        { x: cx, y: cy }
      );
      if (hit) {
        pts[wId] = [hit.x, hit.y];
        return true;
      }
    }
    const wIsRight = rightVerts.has(wId) || (spec.angles ?? []).some((a) => a.vertex === wId && a.right);
    if (wIsRight) {
      pts[wId] = [r3(mx + nx * (edgeLen * 0.5)), r3(my + ny * (edgeLen * 0.5))];
    } else if (rightVerts.has(uId) && (spec.angles ?? []).some((a) => a.vertex === uId && a.right && (a.arm1 === wId || a.arm2 === wId))) {
      pts[wId] = [r3(pu[0] + nx * edgeLen * 0.85), r3(pu[1] + ny * edgeLen * 0.85)];
    } else if (rightVerts.has(vId) && (spec.angles ?? []).some((a) => a.vertex === vId && a.right && (a.arm1 === wId || a.arm2 === wId))) {
      pts[wId] = [r3(pv[0] + nx * edgeLen * 0.85), r3(pv[1] + ny * edgeLen * 0.85)];
    } else {
      const h = edgeLen * 0.866;
      pts[wId] = [r3(mx + nx * h), r3(my + ny * h)];
    }
    return true;
  }

  if (poly.length === 4 && unplaced.length === 2) {
    const nextFromV = poly[(vIdx + 1) % 4];
    const prevFromU = poly[(uIdx + 3) % 4];
    const depth = edgeLen * 0.85;
    if (!pts[nextFromV]) pts[nextFromV] = [r3(pv[0] + nx * depth), r3(pv[1] + ny * depth)];
    if (!pts[prevFromU]) pts[prevFromU] = [r3(pu[0] + nx * depth), r3(pu[1] + ny * depth)];
    return Boolean(pts[nextFromV] && pts[prevFromU]);
  }
  return false;
}

function attachSharedVertexPolygon(
  poly: readonly string[],
  pts: Record<string, PtTuple>,
  spec: GeometrySceneFigureSpec,
  contextPromptArabic?: string
): boolean {
  const shared = poly.filter((v) => Boolean(pts[v]));
  if (shared.length !== 1) return false;
  const uId = shared[0], pu = pts[uId];
  const unplaced = poly.filter((v) => !pts[v]);
  if (unplaced.length < 2) return false;

  const others = Object.entries(pts).filter(([k]) => k !== uId);
  if (others.length < 2) return false;
  let [id1, p1] = others[0];
  let [id2, p2] = others[1];
  let [u1, u2] = [unplaced[0], unplaced[1]];

  const { sides } = mergeSidesAndAnglesFromSpec(spec);
  const getS = (a: string, b: string) => parseTriNumLen(sides[`${a}${b}`] ?? sides[`${b}${a}`]);

  // Match collinear opposite pairs from prompt intersection clause (e.g. "AC ∩ BD = {E}")
  if (contextPromptArabic) {
    const clean = contextPromptArabic
      .replace(/\\overline\s*\{([^}]+)\}/g, "$1")
      .replace(/\\\(|\\\)|\$|\{|\}/g, " ");
    const interM = clean.match(/([A-Z]{2})\s*(?:∩|\\cap)\s*([A-Z]{2})\s*=\s*([A-Z])/i);
    if (interM && interM[3].toUpperCase() === uId.toUpperCase()) {
      const pairA = interM[1].toUpperCase();
      const pairB = interM[2].toUpperCase();
      const oppOf = (x: string): string | null => {
        const up = x.toUpperCase();
        if (pairA.includes(up)) return pairA[0] === up ? pairA[1] : pairA[0];
        if (pairB.includes(up)) return pairB[0] === up ? pairB[1] : pairB[0];
        return null;
      };
      const o1 = oppOf(id1);
      const o2 = oppOf(id2);
      if (o1 && o2 && unplaced.includes(o1) && unplaced.includes(o2)) {
        u1 = o1;
        u2 = o2;
      }
    }
  }

  // Compute exact similarity ratio from parallel opposite sides (e.g. CD/AB = 4/6) or ray lengths
  const oppSrc = getS(id1, id2);
  const oppImg = getS(u1, u2);
  const r1Src = getS(uId, id1);
  const r1Img = getS(uId, u1);
  const r2Src = getS(uId, id2);
  const r2Img = getS(uId, u2);
  let k = 0.9;
  if (oppSrc && oppImg && oppSrc > 0 && oppImg > 0) {
    k = Math.max(0.35, Math.min(2.6, oppImg / oppSrc));
  } else if (r1Src && r1Img && r1Src > 0 && r1Img > 0) {
    k = Math.max(0.35, Math.min(2.6, r1Img / r1Src));
  } else if (r2Src && r2Img && r2Src > 0 && r2Img > 0) {
    k = Math.max(0.35, Math.min(2.6, r2Img / r2Src));
  }

  // If composite diagonal length BD = 7 is given (e.g. MCQ #25) and AB, AE are known, rescale first triangle accurately
  const diag1 = getS(id1, u1);
  const diag2 = getS(id2, u2);
  const refAE = r1Src ?? (diag1 ? diag1 / (1 + k) : undefined);
  const refBE = r2Src ?? (diag2 ? diag2 / (1 + k) : undefined);
  if (oppSrc && oppSrc > 0 && (refAE || refBE)) {
    const aLen = refAE ?? Math.max(oppSrc * 0.7, refBE ?? oppSrc);
    const bLen = refBE ?? Math.max(oppSrc * 0.7, refAE ?? oppSrc);
    const baseOk = aLen + bLen > oppSrc && Math.abs(aLen - bLen) < oppSrc;
    if (baseOk) {
      const cosE = (aLen * aLen + bLen * bLen - oppSrc * oppSrc) / (2 * aLen * bLen);
      const angE = Math.acos(Math.max(-0.98, Math.min(0.98, cosE)));
      const a0 = Math.PI + Math.PI / 6;
      p1 = [r3(pu[0] + aLen * Math.cos(a0)), r3(pu[1] + aLen * Math.sin(a0))];
      p2 = [r3(pu[0] + bLen * Math.cos(a0 + angE)), r3(pu[1] + bLen * Math.sin(a0 + angE))];
      pts[id1] = p1;
      pts[id2] = p2;
    }
  }

  pts[u1] = [r3(pu[0] + (pu[0] - p1[0]) * k), r3(pu[1] + (pu[1] - p1[1]) * k)];
  pts[u2] = [r3(pu[0] + (pu[0] - p2[0]) * k), r3(pu[1] + (pu[1] - p2[1]) * k)];
  return true;
}

export function seedCoordinateFreeGeometryScene(
  spec: GeometrySceneFigureSpec,
  contextPromptArabic?: string
): SeededCoordinateFreeSceneResult {
  const existing = spec.points ?? {};
  const basePolys = [...(spec.polygons ?? [])];
  const baseCircles = [...(spec.circles ?? [])];
  const extraAngles: GeometrySceneAngleSpec[] = [];

  if (Object.keys(existing).length >= 2) {
    return { points: { ...existing }, polygons: basePolys, circles: baseCircles, extraAngles };
  }

  const pts: Record<string, PtTuple> = { ...existing };
  const constructed = collectConstructedIds(spec.constructions);

  if (spec.base) {
    const b = spec.base;
    if (b.shape === "triangle") {
      const verts: readonly [string, string, string] =
        b.vertices ?? (basePolys.find((p) => p.length === 3) as [string, string, string] | undefined) ?? ["A", "B", "C"];
      seedTrianglePolygon(verts, spec, pts, extraAngles, b.rightAt, b.sides, b.angles, b.equalSides, contextPromptArabic);
      if (!basePolys.some((p) => p.length === 3 && verts.every((v) => p.includes(v)))) basePolys.unshift([...verts]);
    } else if (b.shape === "polygon_regular") {
      const n = Math.max(3, Math.min(12, b.sidesCount || 6));
      const defaults = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
      const verts = Array.from({ length: n }, (_, i) => b.vertices?.[i] ?? defaults[i]);
      verts.forEach((v, i) => {
        const ang = Math.PI / 2 - (2 * Math.PI * i) / n;
        pts[v] = [r3(4 * Math.cos(ang)), r3(4 * Math.sin(ang))];
      });
      if (!basePolys.some((p) => p.length === n)) basePolys.unshift(verts);
    } else if (b.shape === "circle") {
      const ctr = b.center?.trim() || "M";
      const r = b.radius && b.radius > 0 ? b.radius : 4;
      pts[ctr] = [0, 0];
      if (!baseCircles.some((c) => c.center === ctr)) baseCircles.push({ center: ctr, radius: r });
      const defDegs = [135, 45, -45, -135, 90, 0, 180, -90];
      (b.pointsOnCircle ?? []).forEach((item, idx) => {
        const lbl = typeof item === "string" ? item.trim() : item.label.trim();
        const deg = typeof item === "object" && typeof item.angleDeg === "number" ? item.angleDeg : defDegs[idx % defDegs.length];
        if (lbl && !pts[lbl]) pts[lbl] = [r3(r * Math.cos((deg * Math.PI) / 180)), r3(r * Math.sin((deg * Math.PI) / 180))];
      });
      for (const c of spec.constructions ?? []) {
        if (c.op === "tangent_points" && !pts[c.from] && !constructed.has(c.from)) {
          pts[c.from] = [r3(r * 2.1), 0];
        }
      }
    } else {
      const subtype = b.shape === "quadrilateral" ? "general" : b.shape;
      const verts: readonly [string, string, string, string] =
        b.vertices ?? (basePolys.find((p) => p.length === 4) as [string, string, string, string] | undefined) ?? ["A", "B", "C", "D"];
      seedQuadPolygon(verts, subtype, spec, pts, b.sides, b.angles);
      if (!basePolys.some((p) => p.length === 4 && verts.every((v) => p.includes(v)))) basePolys.unshift([...verts]);
    }
  } else if (basePolys.length > 0) {
    const { rightVerts } = mergeSidesAndAnglesFromSpec(spec);
    const primary = basePolys.find((p) => p.length >= 4 && !p.some((v) => constructed.has(v)))
      ?? basePolys.find((p) => !p.some((v) => constructed.has(v)))
      ?? basePolys[0];
    if (primary.length === 3) {
      seedTrianglePolygon(primary as [string, string, string], spec, pts, extraAngles, undefined, undefined, undefined, undefined, contextPromptArabic);
    } else if (primary.length === 4) {
      const subtype = inferQuadSubtypeFromContext({
        rawSubtype: undefined,
        rightAngles: Array.from(rightVerts),
        parallelGroups: spec.parallelGroups ?? [],
        equalGroups: spec.equalSegmentGroups ?? [],
        contextPromptArabic,
      });
      seedQuadPolygon(primary as [string, string, string, string], subtype, spec, pts);
    } else if (primary.length >= 5) {
      primary.forEach((v, i) => {
        const ang = Math.PI / 2 - (2 * Math.PI * i) / primary.length;
        pts[v] = [r3(4 * Math.cos(ang)), r3(4 * Math.sin(ang))];
      });
    }
  }

  // إكمال المضلعات الملحقة أو المتقابلة بالرأس (مع مراعاة النقاط التي ستُنشأ لاحقاً عبر constructions)
  if (basePolys.length > 0) {
    const { rightVerts } = mergeSidesAndAnglesFromSpec(spec);
    for (let pass = 0; pass < basePolys.length; pass++) {
      for (const poly of basePolys) {
        const unplacedNonConstructed = poly.filter((v) => !pts[v] && !constructed.has(v));
        if (unplacedNonConstructed.length === 0) continue;
        if (!attachSharedEdgePolygon(poly, pts, spec, rightVerts)) {
          attachSharedVertexPolygon(poly, pts, spec, contextPromptArabic);
        }
      }
    }
  }

  return { points: pts, polygons: basePolys, circles: baseCircles, extraAngles };
}
