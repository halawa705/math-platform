/**
 * @file structured-circle-inscribed-and-chords-helper.ts
 * @description مساعد ذري للمضلع/الرباعي الدائري (`inscribedPolygon`)، الزاوية الخارجة عن الرباعي الدائري،
 * العمود من المركز على الوتر بدقة فيثاغورس (مع منع تراكب الوترين وحفظ قوس البُعد الكلي)، وتقاطع الأوتار داخل الدائرة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import type { CircleFigureSpec } from "./structured-extended-geometry-spec-types";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";
import { intersectTwoSegmentsFlatten } from "../geometry-engine/euclidean-flatten-primitives-kernel";

export const MODULE_ID_STRUCTURED_CIRCLE_INSCRIBED_AND_CHORDS_HELPER =
  "structured_circle_inscribed_and_chords_helper" as const;

const r3 = (n: number): number => Number(n.toFixed(3));
const rad = (deg: number): number => (deg * Math.PI) / 180;

export function parsePureCircleNum(raw: string | number | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/(سم²|سم|م|مم|كم|°|درجة)/g, "").trim();
  return /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : undefined;
}

export function solveInscribedPolygonRimAngles(
  polyVerts: readonly string[],
  givenAngles?: Readonly<Record<string, string | number>>
): number[] {
  const n = polyVerts.length;
  if (n === 4) {
    const numAt = (idx: number) => parsePureCircleNum(givenAngles?.[polyVerts[idx]]);
    const a0 = numAt(0) ?? (numAt(2) !== undefined ? 180 - numAt(2)! : undefined);
    const a1 = numAt(1) ?? (numAt(3) !== undefined ? 180 - numAt(3)! : undefined);

    if (a0 !== undefined && a0 >= 32 && a0 <= 148) {
      const halfBack = 180 - a0;
      const v0 = 135;
      const v1 = v0 - halfBack;
      const v3 = v0 + halfBack;
      const oppMid = v0 - 180;
      const v2 = oppMid + Math.min(24, Math.max(-24, (a0 - 90) * 0.4));
      return [v0, v1, v2, v3];
    }
    if (a1 !== undefined && a1 >= 32 && a1 <= 148) {
      const halfBack = 180 - a1;
      const v1 = 45;
      const v2 = v1 - halfBack;
      const v0 = v1 + halfBack;
      const v3 = v1 - 180;
      return [v0, v1, v2, v3];
    }
    return [132, 42, -38, -142];
  }

  if (n === 3) {
    for (let i = 0; i < 3; i++) {
      const deg = parsePureCircleNum(givenAngles?.[polyVerts[i]]);
      if (deg !== undefined && deg >= 25 && deg <= 135) {
        const apex = 90;
        const halfBack = 180 - deg;
        const out = [0, 0, 0];
        out[i] = apex;
        out[(i + 1) % 3] = apex - halfBack;
        out[(i + 2) % 3] = apex + halfBack;
        return out;
      }
    }
    return [92, -145, -35];
  }

  return Array.from({ length: n }, (_, i) => 90 - (i * 360) / n);
}

export function applyInscribedPolygonAndExteriorRay(params: {
  readonly spec: CircleFigureSpec;
  readonly figureId: string;
  readonly r: number;
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
  readonly angles: CanonicalAngleNode[];
  readonly posMap: Map<string, { x: number; y: number }>;
  readonly addRimPoint: (label: string, angleDeg: number) => { x: number; y: number };
}): readonly string[] | undefined {
  const { spec, figureId, r, vertices, segments, angles, posMap, addRimPoint } = params;
  const ins = spec.inscribedPolygon;
  if (!ins || ins.vertices.length < 3) return undefined;

  const polyVerts = ins.vertices;
  const rimAngles = solveInscribedPolygonRimAngles(polyVerts, ins.angles);
  polyVerts.forEach((v, idx) => addRimPoint(v, rimAngles[idx]));

  for (let i = 0; i < polyVerts.length; i++) {
    const a = polyVerts[i];
    const b = polyVerts[(i + 1) % polyVerts.length];
    const rawSide = ins.sides?.[`${a}${b}`] ?? ins.sides?.[`${b}${a}`];
    segments.push({
      id: `${figureId}_poly_${a}${b}`,
      fromVertexId: a,
      toVertexId: b,
      lengthLabel: rawSide !== undefined ? parseEdgeLengthLabel(rawSide) : undefined,
    });
  }

  if (ins.diagonals && polyVerts.length === 4) {
    segments.push(
      { id: `${figureId}_diag1`, fromVertexId: polyVerts[0], toVertexId: polyVerts[2] },
      { id: `${figureId}_diag2`, fromVertexId: polyVerts[1], toVertexId: polyVerts[3] }
    );
  }

  for (const [k, rawAng] of Object.entries(ins.angles ?? {})) {
    const key = k.trim();
    const vIdx = polyVerts.indexOf(key);
    if (vIdx >= 0) {
      const prev = polyVerts[(vIdx - 1 + polyVerts.length) % polyVerts.length];
      const next = polyVerts[(vIdx + 1) % polyVerts.length];
      const lbl = String(rawAng).trim();
      const num = parsePureCircleNum(lbl);
      const isRight = num === 90 && !lbl.includes("؟") && !lbl.includes("?");
      angles.push({
        id: `${figureId}_poly_ang_${key}`,
        vertexId: key,
        arm1VertexId: prev,
        arm2VertexId: next,
        degrees: num,
        degreesLabel: isRight ? undefined : lbl,
        isRightAngle: isRight,
        labelKind: lbl.includes("؟") || lbl.includes("?") ? "unknown" : "given",
      });
    }
  }

  if (ins.exteriorRay) {
    const pFrom = posMap.get(ins.exteriorRay.from);
    const pThru = posMap.get(ins.exteriorRay.through);
    if (pFrom && pThru) {
      const dx = pThru.x - pFrom.x;
      const dy = pThru.y - pFrom.y;
      const len = Math.hypot(dx, dy) || 1;
      const tipId = (ins.exteriorRay.tip ?? "E").trim() || "E";
      const tipPos = { x: r3(pThru.x + (dx / len) * (r * 0.65)), y: r3(pThru.y + (dy / len) * (r * 0.65)) };
      if (!posMap.has(tipId)) {
        vertices.push({ id: tipId, label: tipId, position: tipPos, hideVertexDot: true });
        posMap.set(tipId, tipPos);
      }
      segments.push({ id: `${figureId}_extray_${tipId}`, fromVertexId: ins.exteriorRay.through, toVertexId: tipId, isRay: true, arrowAtEnd: true });
      const thruIdx = polyVerts.indexOf(ins.exteriorRay.through);
      if (thruIdx >= 0 && ins.exteriorRay.angleLabel) {
        const adj = polyVerts[(thruIdx + 1) % polyVerts.length] === ins.exteriorRay.from
          ? polyVerts[(thruIdx - 1 + polyVerts.length) % polyVerts.length]
          : polyVerts[(thruIdx + 1) % polyVerts.length];
        const lbl = ins.exteriorRay.angleLabel.trim();
        angles.push({
          id: `${figureId}_extang_${tipId}`,
          vertexId: ins.exteriorRay.through,
          arm1VertexId: tipId,
          arm2VertexId: adj,
          degreesLabel: lbl,
          labelKind: lbl.includes("؟") || lbl.includes("?") ? "unknown" : "given",
        });
      }
    }
  }

  return [...polyVerts];
}

export function applyCirclePerpToChordsExact(params: {
  readonly spec: CircleFigureSpec;
  readonly figureId: string;
  readonly centerId: string;
  readonly r: number;
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
  readonly angles: CanonicalAngleNode[];
  readonly posMap: Map<string, { x: number; y: number }>;
  readonly addRimPoint: (label: string, angleDeg: number) => { x: number; y: number };
}): void {
  const { spec, figureId, centerId, r, vertices, segments, angles, posMap, addRimPoint } = params;
  const perps = spec.perpToChords ?? [];
  if (perps.length === 0) return;

  const baseDirs = [-90, 90, 180, 0];
  const rNum = parsePureCircleNum(spec.radius);

  perps.forEach((perp, idx) => {
    const [a, b] = perp.chord;
    const chordEntry = (spec.chords ?? []).find(
      ([ca, cb]) => (ca === a && cb === b) || (ca === b && cb === a)
    );
    const chordNum = parsePureCircleNum(chordEntry?.[2]);
    const perpNum = parsePureCircleNum(perp.lengthLabel);
    let halfAngDeg = 52;
    if (rNum && perpNum && perpNum < rNum) {
      halfAngDeg = (Math.acos(perpNum / rNum) * 180) / Math.PI;
    } else if (rNum && chordNum && chordNum / 2 < rNum) {
      halfAngDeg = (Math.asin((chordNum / 2) / rNum) * 180) / Math.PI;
    }
    halfAngDeg = Math.max(24, Math.min(72, halfAngDeg));

    const dir = baseDirs[idx % baseDirs.length];
    const pA = posMap.get(a) ?? addRimPoint(a, dir - halfAngDeg);
    const pB = posMap.get(b) ?? addRimPoint(b, dir + halfAngDeg);
    const footId = (perp.foot ?? (idx === 0 ? "D" : `D${idx + 1}`)).trim() || "D";
    const mid = { x: r3((pA.x + pB.x) / 2), y: r3((pA.y + pB.y) / 2) };
    if (!posMap.has(footId)) {
      vertices.push({ id: footId, label: footId, position: mid });
      posMap.set(footId, mid);
    }

    const existingIdx = segments.findIndex(
      (s) => (s.fromVertexId === a && s.toVertexId === b) || (s.fromVertexId === b && s.toVertexId === a)
    );
    let preservedLabel: CanonicalSegmentNode["lengthLabel"] | undefined;
    if (existingIdx >= 0) {
      preservedLabel = segments[existingIdx].lengthLabel;
      segments.splice(existingIdx, 1);
    }

    const tick = perp.equalHalfTicks === false ? undefined : (1 as const);
    segments.push(
      { id: `${figureId}_ch_h1_${a}${footId}`, fromVertexId: a, toVertexId: footId, tickMarks: tick },
      { id: `${figureId}_ch_h2_${footId}${b}`, fromVertexId: footId, toVertexId: b, tickMarks: tick },
      {
        id: `${figureId}_perp_${centerId}${footId}`,
        fromVertexId: centerId,
        toVertexId: footId,
        lengthLabel: perp.lengthLabel !== undefined ? parseEdgeLengthLabel(perp.lengthLabel) : undefined,
      }
    );
    // حفظ طول الوتر الكلي (مثل AB = 8 سم) كقوس بُعد مركب بدلاً من حذفه عند التنصيف
    if (preservedLabel) {
      segments.push({ id: `${figureId}_ch_full_${a}${b}`, fromVertexId: a, toVertexId: b, lengthLabel: preservedLabel });
    }
    angles.push({
      id: `${figureId}_perp_rt_${footId}`,
      vertexId: footId,
      arm1VertexId: centerId,
      arm2VertexId: b,
      degrees: 90,
      isRightAngle: true,
    });
  });

  // تأكد من عدم ضياع حساب راديان إذا احتجناه لاحقاً
  void rad;
}

export function detectAndSplitIntersectingChords(params: {
  readonly spec: CircleFigureSpec;
  readonly figureId: string;
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
  readonly posMap: Map<string, Point2DCoordinate>;
  readonly contextPromptArabic?: string;
}): void {
  const { spec, figureId, vertices, segments, posMap, contextPromptArabic } = params;
  const chords = spec.chords ?? [];
  if (chords.length < 2) return;

  const promptMatch = contextPromptArabic?.match(/(?:∩|\\cap)\s*(?:\\overline\{)?[A-Z]{2}(?:\})?\s*=\s*\\?\{?\s*([A-Z])\s*\\?\}?|يتقاطعان?\s+في\s+(?:النقطة\s+)?([A-Z])/i);
  const interId = (spec.chordIntersectionLabel ?? promptMatch?.[1] ?? promptMatch?.[2] ?? "").trim();
  if (!interId || posMap.has(interId)) return;

  for (let i = 0; i < chords.length; i++) {
    for (let j = i + 1; j < chords.length; j++) {
      const [a, b] = chords[i];
      const [c, d] = chords[j];
      if (new Set([a, b, c, d]).size < 4) continue;
      const pa = posMap.get(a), pb = posMap.get(b), pc = posMap.get(c), pd = posMap.get(d);
      if (!pa || !pb || !pc || !pd) continue;
      const hit = intersectTwoSegmentsFlatten(pa, pb, pc, pd);
      if (hit) {
        vertices.push({ id: interId, label: interId, position: hit });
        posMap.set(interId, hit);
        const rm = (u: string, v: string) => {
          const idx = segments.findIndex((s) => (s.fromVertexId === u && s.toVertexId === v) || (s.fromVertexId === v && s.toVertexId === u));
          if (idx >= 0) segments.splice(idx, 1);
        };
        rm(a, b);
        rm(c, d);
        segments.push(
          { id: `${figureId}_ic1_${a}${interId}`, fromVertexId: a, toVertexId: interId },
          { id: `${figureId}_ic2_${interId}${b}`, fromVertexId: interId, toVertexId: b },
          { id: `${figureId}_ic3_${c}${interId}`, fromVertexId: c, toVertexId: interId },
          { id: `${figureId}_ic4_${interId}${d}`, fromVertexId: interId, toVertexId: d }
        );
        return;
      }
    }
  }
}
