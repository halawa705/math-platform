/**
 * @file structured-quadrilateral-details-helper.ts
 * @description مساعد تفصيل الأشكال الرباعية (`quadrilateral`): يرسم نقطة تقاطع القطرين (`M`)،
 * وأنصاف الأقطار بأطوالها (`AM`, `MD`)، والقطع الداخلية (`DE`, `EC`, `EBFD`)، وزوايا الرؤوس والزوايا الثلاثية (`CAB`, `AED`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 190 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import type { QuadrilateralFigureSpec } from "./structured-figure-spec-ssot";
import {
  applyRichQuadrilateralConstructions,
  solveAdvancedQuadrilateralCoordinates,
} from "./structured-quadrilateral-constructions-builder";
import {
  solveCanonicalTrapezoidCoordinates,
  type TrapezoidParallelBasePair,
} from "./structured-trapezoid-coordinates-solver";

export const MODULE_ID_STRUCTURED_QUADRILATERAL_DETAILS_HELPER =
  "structured_quadrilateral_details_helper" as const;

type Pt2D = { x: number; y: number };

export function solveQuadrilateralCoordinates(params: {
  readonly subtype: QuadrilateralFigureSpec["subtype"];
  readonly w: number;
  readonly h: number;
  readonly sAB?: number;
  readonly sBC?: number;
  readonly sCD?: number;
  readonly sDA?: number;
  readonly aADeg?: number;
  readonly aBDeg?: number;
  readonly aCDeg?: number;
  readonly aDDeg?: number;
  readonly parallelBasePair?: TrapezoidParallelBasePair;
  readonly rightVerts?: ReadonlySet<string>;
  readonly vertices?: readonly [string, string, string, string];
}): readonly [Pt2D, Pt2D, Pt2D, Pt2D] {
  const { subtype, w, h, sAB, sBC, sCD, sDA, aADeg, aBDeg, aCDeg, aDDeg, parallelBasePair, rightVerts, vertices } = params;
  const resolvedParaDeg =
    aADeg && aADeg > 15 && aADeg < 165 ? aADeg
      : aCDeg && aCDeg > 15 && aCDeg < 165 ? aCDeg
        : aBDeg && aBDeg > 15 && aBDeg < 165 ? 180 - aBDeg
          : aDDeg && aDDeg > 15 && aDDeg < 165 ? 180 - aDDeg
            : 70;
  const paraRad = (resolvedParaDeg * Math.PI) / 180;

  if (subtype === "parallelogram") {
    const slant = sBC ?? sDA ?? h;
    const dx = Number((slant * Math.cos(paraRad)).toFixed(3));
    const dy = Number(Math.max(1.8, slant * Math.sin(paraRad)).toFixed(3));
    return [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w + dx, y: dy }, { x: dx, y: dy }];
  }
  if (subtype === "rhombus") {
    const s = sAB ?? 5;
    const dx = Number((s * Math.cos(paraRad)).toFixed(3));
    const dy = Number(Math.max(1.8, s * Math.sin(paraRad)).toFixed(3));
    return [{ x: 0, y: 0 }, { x: s, y: 0 }, { x: s + dx, y: dy }, { x: dx, y: dy }];
  }
  if (subtype === "trapezoid") {
    const inferredRightVerts = rightVerts ?? new Set<string>(
      [
        aADeg === 90 ? (vertices?.[0] ?? "A") : "",
        aBDeg === 90 ? (vertices?.[1] ?? "B") : "",
        aCDeg === 90 ? (vertices?.[2] ?? "C") : "",
        aDDeg === 90 ? (vertices?.[3] ?? "D") : "",
      ].filter(Boolean)
    );
    return solveCanonicalTrapezoidCoordinates({
      parallelBasePair: parallelBasePair ?? "AB_CD",
      w,
      h,
      sAB,
      sBC,
      sCD,
      sDA,
      rightVerts: inferredRightVerts,
      vertices,
    });
  }
  if (subtype === "general") {
    const raw = [aADeg, aBDeg, aCDeg, aDDeg].map((v) =>
      typeof v === "number" && Number.isFinite(v) && v > 15 && v < 165 ? v : undefined
    );
    const degs = [...raw];
    const missing = degs.map((v, i) => (v === undefined ? i : -1)).filter((i) => i >= 0);
    if (missing.length > 0 && missing.length < 4) {
      const rem = 360 - degs.reduce<number>((s, v) => s + (v ?? 0), 0);
      const avg = rem / missing.length;
      if (avg > 20 && avg < 165) {
        const wts = [95, 85, 92, 88];
        const wSum = missing.reduce((s, i) => s + wts[i], 0);
        let used = 0;
        missing.forEach((idx, pos) => {
          const val = pos === missing.length - 1 ? rem - used : Math.min(162, Math.max(25, Math.round((rem * wts[idx]) / wSum)));
          used += val;
          degs[idx] = val;
        });
      }
    }
    const [degA, degB, , degD] = degs;
    if (degA && degB && degD && degA > 15 && degB > 15 && degD > 15 && degA + degB + degD < 345) {
      const radA = (degA * Math.PI) / 180, radB = (degB * Math.PI) / 180;
      const radDC = ((degA + 180 + degD) * Math.PI) / 180;
      const p1 = { x: 5.5, y: 0 };
      const bdx = -Math.cos(radB), bdy = Math.sin(radB), ddx = Math.cos(radDC), ddy = Math.sin(radDC);
      const det = bdx * ddy - bdy * ddx;
      if (Math.abs(det) >= 1e-4) {
        for (const sideDA of [3.8, 3.0, 4.6, 2.4, 5.2]) {
          const p3 = { x: Number((sideDA * Math.cos(radA)).toFixed(3)), y: Number((sideDA * Math.sin(radA)).toFixed(3)) };
          const t = ((p3.x - p1.x) * ddy - (p3.y - p1.y) * ddx) / det;
          const s = ((p3.x - p1.x) * bdy - (p3.y - p1.y) * bdx) / det;
          if (t > 0.8 && s > 0.8 && t <= 18 && s <= 18) {
            return [{ x: 0, y: 0 }, p1, { x: Number((p1.x + t * bdx).toFixed(3)), y: Number((p1.y + t * bdy).toFixed(3)) }, p3];
          }
        }
      }
    }
    return [{ x: 0, y: 0 }, { x: 5.6, y: 0 }, { x: 4.4, y: 3.9 }, { x: 0.7, y: 3.2 }];
  }
  return [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
}

function getEdgeLabelVal(sides: Readonly<Record<string, number | string>> | undefined, a: string, b: string): string | undefined {
  if (!sides) return undefined;
  const raw = sides[`${a}${b}`] ?? sides[`${b}${a}`];
  return raw !== undefined ? String(raw).trim() : undefined;
}

function buildLengthLabel(raw: string | undefined) {
  if (!raw) return undefined;
  const cleanUnitMatch = raw.match(/(سم|م|مم|كم)\s*$/);
  const unit = cleanUnitMatch ? cleanUnitMatch[1] : undefined;
  const value = unit ? raw.replace(/(سم|م|مم|كم)\s*$/, "").trim() : raw;
  return {
    value,
    ...(unit ? { unit } : {}),
    labelKind: value.includes("؟") || value.includes("?") ? ("unknown" as const) : ("given" as const),
  };
}

function intersectDiags(a: Point2DCoordinate, c: Point2DCoordinate, b: Point2DCoordinate, d: Point2DCoordinate): Point2DCoordinate {
  const dx1 = c.x - a.x;
  const dy1 = c.y - a.y;
  const dx2 = d.x - b.x;
  const dy2 = d.y - b.y;
  const det = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(det) < 1e-6) return { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
  const t = ((b.x - a.x) * dy2 - (b.y - a.y) * dx2) / det;
  return { x: Number((a.x + t * dx1).toFixed(3)), y: Number((a.y + t * dy1).toFixed(3)) };
}

export function applyQuadrilateralDetailsAndAngles(params: {
  readonly spec: QuadrilateralFigureSpec;
  readonly figureId: string;
  readonly quadVerts: readonly [string, string, string, string];
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
  readonly angles: CanonicalAngleNode[];
}): void {
  const { spec, figureId, quadVerts: [vA, vB, vC, vD], vertices, segments, angles } = params;
  const posMap = new Map(vertices.map((v) => [v.id, v.position]));

  // 1. نقطة تقاطع القطرين والأقطار الكاملة أو المقسمة إلى أنصاف أقطار
  const mId = spec.intersection?.trim();
  const hasDiagAC = !spec.diagonalPairs || spec.diagonalPairs.some((p) => p === `${vA}${vC}` || p === `${vC}${vA}`);
  const hasDiagBD = !spec.diagonalPairs || spec.diagonalPairs.some((p) => p === `${vB}${vD}` || p === `${vD}${vB}`);
  const hasHalfDiags = Boolean(
    mId &&
      spec.sides &&
      [vA, vB, vC, vD].some((v) => getEdgeLabelVal(spec.sides, v, mId) !== undefined)
  );

  if (mId && (spec.diagonals || hasHalfDiags) && !posMap.has(mId)) {
    const mPos = intersectDiags(posMap.get(vA)!, posMap.get(vC)!, posMap.get(vB)!, posMap.get(vD)!);
    vertices.push({ id: mId, label: mId, position: mPos });
    posMap.set(mId, mPos);
  }

  if (spec.diagonals || hasHalfDiags) {
    if (mId && hasHalfDiags) {
      if (hasDiagAC) {
        segments.push(
          { id: `${figureId}_d1a`, fromVertexId: vA, toVertexId: mId, strokeStyle: "dashed", lengthLabel: buildLengthLabel(getEdgeLabelVal(spec.sides, vA, mId)) },
          { id: `${figureId}_d1b`, fromVertexId: mId, toVertexId: vC, strokeStyle: "dashed", lengthLabel: buildLengthLabel(getEdgeLabelVal(spec.sides, mId, vC)) }
        );
      }
      if (hasDiagBD) {
        segments.push(
          { id: `${figureId}_d2a`, fromVertexId: vB, toVertexId: mId, strokeStyle: "dashed", lengthLabel: buildLengthLabel(getEdgeLabelVal(spec.sides, vB, mId)) },
          { id: `${figureId}_d2b`, fromVertexId: mId, toVertexId: vD, strokeStyle: "dashed", lengthLabel: buildLengthLabel(getEdgeLabelVal(spec.sides, mId, vD)) }
        );
      }
    } else {
      if (hasDiagAC) {
        segments.push({ id: `${figureId}_diag1`, fromVertexId: vA, toVertexId: vC, strokeStyle: "dashed", lengthLabel: buildLengthLabel(getEdgeLabelVal(spec.sides, vA, vC)) });
      }
      if (hasDiagBD) {
        segments.push({ id: `${figureId}_diag2`, fromVertexId: vB, toVertexId: vD, strokeStyle: "dashed", lengthLabel: buildLengthLabel(getEdgeLabelVal(spec.sides, vB, vD)) });
      }
    }
  }

  // 2. القطع الداخلية البديلة (تُستخدم فقط إذا لم تكن قد رُسمت بالإنشاءات الهندسية الدقيقة)
  const hasExplicitConstructions = Boolean(
    spec.midpoints || spec.pointsOnSides || spec.pointsOnDiagonals || spec.pointsOnSegments || spec.innerQuad
  );
  if (!hasExplicitConstructions && spec.extraSegmentPairs && spec.extraSegmentPairs.length > 0) {
    const missingPts = Array.from(new Set(spec.extraSegmentPairs.flat().filter((id) => !posMap.has(id))));
    if (missingPts.length === 1) {
      const pA = posMap.get(vA)!;
      const pB = posMap.get(vB)!;
      const pD = posMap.get(vD)!;
      const hRect = Math.hypot(pD.x - pA.x, pD.y - pA.y) || 4;
      const wRect = Math.hypot(pB.x - pA.x, pB.y - pA.y) || 6;
      const eId = missingPts[0];
      const angEntry = Object.entries(spec.angles ?? {}).find(([k]) => k.length === 3 && k.includes(eId) && k.includes(vD));
      const ang2Entry = Object.entries(spec.angles ?? {}).find(([k]) => k.length === 3 && k.includes(eId) && k.includes(vC));
      const angDeg = angEntry ? Number(toWesternNumeralsSSOT(String(angEntry[1])).replace(/[°\s]/g, "")) : NaN;
      const ang2Deg = ang2Entry ? Number(toWesternNumeralsSSOT(String(ang2Entry[1])).replace(/[°\s]/g, "")) : NaN;
      const rawOff1 = Number.isFinite(angDeg) && angDeg > 15 && angDeg < 85 ? hRect / Math.tan((angDeg * Math.PI) / 180) : NaN;
      const rawOff2 = Number.isFinite(ang2Deg) && ang2Deg > 15 && ang2Deg < 85 ? hRect * Math.tan((ang2Deg * Math.PI) / 180) : NaN;
      if (!getEdgeLabelVal(spec.sides, vA, vB) && !getEdgeLabelVal(spec.sides, vC, vD) && Number.isFinite(rawOff1) && Number.isFinite(rawOff2)) {
        const wExact = Number((rawOff1 + rawOff2).toFixed(3));
        const ux = (pB.x - pA.x) / wRect;
        const uy = (pB.y - pA.y) / wRect;
        const idxB = vertices.findIndex((v) => v.id === vB);
        const idxC = vertices.findIndex((v) => v.id === vC);
        const newB = { x: Number((pA.x + ux * wExact).toFixed(3)), y: Number((pA.y + uy * wExact).toFixed(3)) };
        const newC = { x: Number((pD.x + ux * wExact).toFixed(3)), y: Number((pD.y + uy * wExact).toFixed(3)) };
        if (idxB !== -1) vertices[idxB] = { ...vertices[idxB], position: newB };
        if (idxC !== -1) vertices[idxC] = { ...vertices[idxC], position: newC };
        posMap.set(vB, newB);
        posMap.set(vC, newC);
        const pos = { x: Number((pA.x + ux * rawOff1).toFixed(3)), y: Number((pA.y + uy * rawOff1).toFixed(3)) };
        vertices.push({ id: eId, label: eId, position: pos });
        posMap.set(eId, pos);
      } else {
        const offsetX = Number.isFinite(rawOff1) ? Math.min(wRect * 0.78, Math.max(wRect * 0.22, rawOff1)) : wRect * 0.44;
        const ratio = offsetX / wRect;
        const pos = { x: Number((pA.x + (pB.x - pA.x) * ratio).toFixed(3)), y: Number((pA.y + (pB.y - pA.y) * ratio).toFixed(3)) };
        vertices.push({ id: eId, label: eId, position: pos });
        posMap.set(eId, pos);
      }
    } else if (missingPts.length === 2) {
      const pA = posMap.get(vA)!;
      const pC = posMap.get(vC)!;
      const pE = { x: Number((pA.x + (pC.x - pA.x) * 0.28).toFixed(3)), y: Number((pA.y + (pC.y - pA.y) * 0.28).toFixed(3)) };
      const pF = { x: Number((pA.x + (pC.x - pA.x) * 0.72).toFixed(3)), y: Number((pA.y + (pC.y - pA.y) * 0.72).toFixed(3)) };
      vertices.push({ id: missingPts[0], label: missingPts[0], position: pE }, { id: missingPts[1], label: missingPts[1], position: pF });
      posMap.set(missingPts[0], pE);
      posMap.set(missingPts[1], pF);
    }
    spec.extraSegmentPairs.forEach(([from, to], idx) => {
      if (posMap.has(from) && posMap.has(to)) {
        segments.push({ id: `${figureId}_xseg_${idx}`, fromVertexId: from, toVertexId: to });
      }
    });
  }

  applyRichQuadrilateralConstructions({
    spec,
    figureId,
    quadVerts: [vA, vB, vC, vD],
    vertices,
    segments,
    angles,
  });

  // 3. رسم جميع زوايا الشكل الرباعي (حرف واحد أو ثلاثة حروف)
  const neighborsOf = (v: string): readonly [string, string] | null => {
    const idx = params.quadVerts.indexOf(v);
    if (idx === -1) return null;
    return [params.quadVerts[(idx - 1 + 4) % 4], params.quadVerts[(idx + 1) % 4]];
  };

  for (const [key, rawVal] of Object.entries(spec.angles ?? {})) {
    const k = key.trim();
    const label = String(rawVal).trim();
    if (!label) continue;
    const isUnknown = label.includes("؟") || label.includes("?");
    const cleanNum = toWesternNumeralsSSOT(label).replace(/[°\s]/g, "");
    const deg = /^\d+(?:\.\d+)?$/.test(cleanNum) ? Number(cleanNum) : undefined;

    if (k.length === 1 && posMap.has(k)) {
      const nb = neighborsOf(k);
      if (nb) {
        const isRectA = k === vA && (spec.subtype === "rectangle" || spec.subtype === "square");
        if (isRectA) {
          angles.length = 0; // استبدال مربع الزاوية القائمة الافتراضي عند وجود تسمية صريحة على A
        }
        const isExactRight = deg === 90 && !isUnknown;
        if (isExactRight && angles.some((a) => a.vertexId === k && a.isRightAngle)) continue;
        angles.push({
          id: `${figureId}_qa_${k}`,
          vertexId: k,
          arm1VertexId: nb[0],
          arm2VertexId: nb[1],
          degrees: deg,
          isRightAngle: isExactRight || undefined,
          degreesLabel: isExactRight ? undefined : (label.includes("°") || isUnknown ? label : deg !== undefined ? `${deg}°` : label),
          labelKind: isUnknown ? "unknown" : "given",
        });
      }
    } else if (k.length === 3 && posMap.has(k[0]) && posMap.has(k[1]) && posMap.has(k[2])) {
      const isExactRight = deg === 90 && !isUnknown;
      if (isExactRight && angles.some((a) => a.vertexId === k[1] && a.isRightAngle)) continue;
      angles.push({
        id: `${figureId}_qa_${k}`,
        vertexId: k[1],
        arm1VertexId: k[0],
        arm2VertexId: k[2],
        degrees: deg,
        isRightAngle: isExactRight || undefined,
        degreesLabel: isExactRight ? undefined : (label.includes("°") || isUnknown ? label : deg !== undefined ? `${deg}°` : label),
        labelKind: isUnknown ? "unknown" : "given",
      });
    }
  }
}
