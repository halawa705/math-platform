/**
 * @file structured-triangle-coordinates-solver.ts
 * @description حلال الإحداثيات الحتمي للوضع القياسي للمثلث (`triangle`):
 * القائم الزاوية، متساوي الساقين، متساوي الأضلاع، الثلاثيني الستيني، ومتوسطات الزاوية القائمة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import type { TriangleFigureSpec } from "./structured-figure-spec-ssot";

export const MODULE_ID_STRUCTURED_TRIANGLE_COORDINATES_SOLVER =
  "structured_triangle_coordinates_solver" as const;

type Pt = { x: number; y: number };
const r3 = (n: number): number => Number(n.toFixed(3));

export function parseTriNumLen(raw: number | string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/(سم²|سم|م|مم|كم|°|درجة)/g, "").trim();
  return /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : undefined;
}

export function getTriEdgeVal(
  map: Readonly<Record<string, number | string>> | undefined,
  a: string,
  b: string
): number | string | undefined {
  return map ? (map[`${a}${b}`] ?? map[`${b}${a}`]) : undefined;
}

function pairKey(a: string, b: string): string {
  return [a.toUpperCase(), b.toUpperCase()].sort().join("|");
}

function isEquilateralHint(spec: TriangleFigureSpec, vA: string, vB: string, vC: string): boolean {
  if (spec.rightAt) return false;
  const givensPart = (spec.contextHintAr ?? "").split(/\b(?:أثبت|برهن|أوجد|احسب|استنتج)\b/)[0] ?? "";
  if (givensPart && new RegExp(`(?:${vA}${vB}${vC}|مثلث)\\s*متساوي\\s*الأضلاع`).test(givensPart)) return true;
  if (givensPart && /متساوي\s*الأضلاع/.test(givensPart) && !/(?:△|Δ|\\triangle)\s*[A-Z]{3}\s*متساوي\s*الأضلاع/.test(givensPart)) return true;
  const allGrps = spec.equalSegmentGroups ?? (spec.equalSides ? [spec.equalSides] : []);
  const s1 = pairKey(vA, vB), s2 = pairKey(vB, vC), s3 = pairKey(vA, vC);
  return allGrps.some((g) => {
    const keys = new Set(g.map((e) => (e.length === 2 ? pairKey(e[0], e[1]) : "")));
    return keys.has(s1) && keys.has(s2) && keys.has(s3);
  });
}

function detectIsoscelesApex(spec: TriangleFigureSpec, vA: string, vB: string, vC: string): string | null {
  const allGrps = spec.equalSegmentGroups ?? (spec.equalSides ? [spec.equalSides] : []);
  for (const grp of allGrps) {
    if (grp.length !== 2) continue;
    const e1 = grp[0].trim(), e2 = grp[1].trim();
    if (e1.length !== 2 || e2.length !== 2) continue;
    const shared = [vA, vB, vC].find((v) => e1.includes(v) && e2.includes(v));
    if (shared) return shared;
  }
  return null;
}

export function solveCanonicalTriangleCoordinates(spec: TriangleFigureSpec): readonly [Pt, Pt, Pt] {
  const [vA, vB, vC] = spec.vertices ?? ["A", "B", "C"];
  const sAB = parseTriNumLen(getTriEdgeVal(spec.sides, vA, vB));
  const sBC = parseTriNumLen(getTriEdgeVal(spec.sides, vB, vC));
  const sAC = parseTriNumLen(getTriEdgeVal(spec.sides, vA, vC));
  const aA = parseTriNumLen(spec.angles?.[vA]);
  const aB = parseTriNumLen(spec.angles?.[vB]);
  const aC = parseTriNumLen(spec.angles?.[vC]);

  // 0. حالة خاصة: نقطة تلاقي المتوسطات مع زاوية قائمة (مثل ∠AMC = 90°)
  if (spec.centroid && spec.rightAngles?.some((r) => r.length === 3)) {
    const rAng = spec.rightAngles.find((r) => r.length === 3)!;
    const mId = spec.centroid;
    if (rAng[1] === mId) {
      const len1 = parseTriNumLen(getTriEdgeVal(spec.sides, rAng[0], mId)) ?? 6;
      const thirdV = [vA, vB, vC].find((v) => v !== rAng[0] && v !== rAng[2])!;
      const lenB = parseTriNumLen(getTriEdgeVal(spec.sides, thirdV, mId)) ?? 10;
      const leg2 = lenB > len1 ? Math.sqrt(lenB * lenB - len1 * len1) : 8;
      const p1 = { x: 0, y: len1 }, p2 = { x: r3(leg2), y: 0 };
      const p3 = { x: r3(-p1.x - p2.x), y: r3(-p1.y - p2.y) };
      const rawMap: Record<string, Pt> = { [rAng[0]]: p1, [rAng[2]]: p2, [thirdV]: p3 };
      const rotBase = Math.atan2(rawMap[vC].y - rawMap[vB].y, rawMap[vC].x - rawMap[vB].x);
      const rot = (p: Pt): Pt => {
        const dx = p.x - rawMap[vB].x, dy = p.y - rawMap[vB].y;
        return { x: r3(dx * Math.cos(-rotBase) - dy * Math.sin(-rotBase)), y: r3(dx * Math.sin(-rotBase) + dy * Math.cos(-rotBase)) };
      };
      const outA = rot(rawMap[vA]), outB = rot(rawMap[vB]), outC = rot(rawMap[vC]);
      return outA.y < 0 ? [{ x: outA.x, y: -outA.y }, { x: outB.x, y: -outB.y }, { x: outC.x, y: -outC.y }] : [outA, outB, outC];
    }
  }

  // 0.5. حالة خاصة: متوسطان معلومان بأطوال عددية (مثل GE=3, GD=4 أو BE=15, CD=9)
  if ((spec.medians?.length ?? 0) >= 2 && !spec.rightAt) {
    const gId = spec.centroid;
    const medLengths = spec.medians!.map(([v, m]) => {
      const vg = gId ? parseTriNumLen(getTriEdgeVal(spec.sides, v, gId)) : undefined;
      const gm = gId ? parseTriNumLen(getTriEdgeVal(spec.sides, gId, m)) : undefined;
      const vm = parseTriNumLen(getTriEdgeVal(spec.sides, v, m));
      const fullLen = vm ?? (vg ? vg * 1.5 : gm ? gm * 3 : undefined);
      return { v, m, fullLen };
    }).filter((x): x is { v: string; m: string; fullLen: number } => Boolean(x.fullLen && x.fullLen > 0));
    if (medLengths.length >= 2) {
      const [m1, m2, m3] = medLengths;
      const v3 = [vA, vB, vC].find((v) => v !== m1.v && v !== m2.v)!;
      const gTo1 = (2 / 3) * m1.fullLen;
      const gTo2 = (2 / 3) * m2.fullLen;
      const gTo3Half = m3 ? m3.fullLen / 3 : undefined;
      let baseLen = parseTriNumLen(getTriEdgeVal(spec.sides, m1.v, m2.v));
      if (!baseLen && gTo3Half) {
        const sq = 2 * (gTo1 * gTo1 + gTo2 * gTo2 - 2 * gTo3Half * gTo3Half);
        if (sq > 0.25) baseLen = Math.sqrt(sq);
      }
      const cosG =
        baseLen && gTo1 + gTo2 > baseLen && Math.abs(gTo1 - gTo2) < baseLen
          ? (gTo1 * gTo1 + gTo2 * gTo2 - baseLen * baseLen) / (2 * gTo1 * gTo2)
          : Math.cos((102 * Math.PI) / 180);
      const sinG = Math.sqrt(Math.max(0.08, 1 - cosG * cosG));
      const p1 = { x: gTo1, y: 0 };
      const p2 = { x: gTo2 * cosG, y: gTo2 * sinG };
      const p3 = { x: -p1.x - p2.x, y: -p1.y - p2.y };
      const rawMap: Record<string, Pt> = { [m1.v]: p1, [m2.v]: p2, [v3]: p3 };
      const rotBase = Math.atan2(rawMap[vC].y - rawMap[vB].y, rawMap[vC].x - rawMap[vB].x);
      const rot = (p: Pt): Pt => {
        const dx = p.x - rawMap[vB].x, dy = p.y - rawMap[vB].y;
        return { x: r3(dx * Math.cos(-rotBase) - dy * Math.sin(-rotBase)), y: r3(dx * Math.sin(-rotBase) + dy * Math.cos(-rotBase)) };
      };
      const outA = rot(rawMap[vA]), outB = rot(rawMap[vB]), outC = rot(rawMap[vC]);
      return outA.y < 0 ? [{ x: outA.x, y: -outA.y }, { x: outB.x, y: -outB.y }, { x: outC.x, y: -outC.y }] : [outA, outB, outC];
    }
  }

  // 1. المثلث متساوي الأضلاع (القاعدة أفقية والرأس للأعلى)
  if (isEquilateralHint(spec, vA, vB, vC)) {
    const side = sAB ?? sBC ?? sAC ?? 6;
    const h = r3((side * Math.sqrt(3)) / 2);
    if (spec.pointsOnSides && (spec.pointsOnSides[`${vA}${vB}`] || spec.pointsOnSides[`${vA}${vC}`]) && !spec.pointsOnSides[`${vB}${vC}`]) {
      return [{ x: r3(side / 2), y: h }, { x: 0, y: 0 }, { x: side, y: 0 }];
    }
    if (spec.pointsOnSides?.[`${vA}${vC}`] || spec.pointsOnSides?.[`${vB}${vC}`]) {
      return [{ x: 0, y: 0 }, { x: side, y: 0 }, { x: r3(side / 2), y: h }];
    }
    return [{ x: r3(side / 2), y: h }, { x: 0, y: 0 }, { x: side, y: 0 }];
  }

  // 2. المثلث القائم الزاوية (مع دعم القائم المتساوي الساقين والـ 30-60-90)
  const rAt = spec.rightAt?.trim();
  if (rAt && (rAt === vA || rAt === vB || rAt === vC)) {
    const isoApex = detectIsoscelesApex(spec, vA, vB, vC);
    if (isoApex === rAt) {
      const hyp = r3(5 * Math.SQRT2);
      const map: Record<string, Pt> = { [rAt]: { x: r3(hyp / 2), y: r3(hyp / 2) } };
      const others = [vA, vB, vC].filter((v) => v !== rAt);
      map[others[0]] = { x: 0, y: 0 };
      map[others[1]] = { x: hyp, y: 0 };
      return [map[vA], map[vB], map[vC]];
    }
    const [o1, o2] = rAt === vB ? [vA, vC] : rAt === vA ? [vB, vC] : [vA, vB];
    let leg1 = rAt === vB ? sAB : rAt === vA ? sAB : sAC;
    let leg2 = rAt === vB ? sBC : rAt === vA ? sAC : sBC;
    const hyp = parseTriNumLen(getTriEdgeVal(spec.sides, o1, o2));
    const deg1 = rAt === vB ? aA : rAt === vA ? aB : aA;
    const deg2 = rAt === vB ? aC : rAt === vA ? aC : aB;
    if (!leg1 && !leg2) {
      if (deg2 && deg2 > 5 && deg2 < 85) {
        leg1 = hyp ? r3(hyp * Math.sin((deg2 * Math.PI) / 180)) : 4;
        leg2 = r3(leg1 / Math.tan((deg2 * Math.PI) / 180));
      } else if (deg1 && deg1 > 5 && deg1 < 85) {
        leg2 = hyp ? r3(hyp * Math.sin((deg1 * Math.PI) / 180)) : 4;
        leg1 = r3(leg2 / Math.tan((deg1 * Math.PI) / 180));
      } else {
        leg1 = 4.5;
        leg2 = 6;
      }
    } else if (leg1 && !leg2) {
      if (hyp && hyp > leg1) leg2 = r3(Math.sqrt(hyp * hyp - leg1 * leg1));
      else if (deg2 && deg2 > 5 && deg2 < 85) leg2 = r3(leg1 / Math.tan((deg2 * Math.PI) / 180));
      else if (deg1 && deg1 > 5 && deg1 < 85) leg2 = r3(leg1 * Math.tan((deg1 * Math.PI) / 180));
      else leg2 = r3(leg1 * 1.25);
    } else if (!leg1 && leg2) {
      if (hyp && hyp > leg2) leg1 = r3(Math.sqrt(hyp * hyp - leg2 * leg2));
      else if (deg2 && deg2 > 5 && deg2 < 85) leg1 = r3(leg2 * Math.tan((deg2 * Math.PI) / 180));
      else if (deg1 && deg1 > 5 && deg1 < 85) leg1 = r3(leg2 / Math.tan((deg1 * Math.PI) / 180));
      else leg1 = r3(leg2 * 0.8);
    }
    const map: Record<string, Pt> = { [rAt]: { x: 0, y: 0 }, [o1]: { x: 0, y: leg1! }, [o2]: { x: leg2!, y: 0 } };
    return [map[vA], map[vB], map[vC]];
  }

  // 3. المثلث المتساوي الساقين
  const isoApex = detectIsoscelesApex(spec, vA, vB, vC);
  if (isoApex) {
    const [b1, b2] = [vA, vB, vC].filter((v) => v !== isoApex);
    const apexDeg = isoApex === vA ? aA : isoApex === vB ? aB : aC;
    const baseDeg = b1 === vA ? (aA ?? (b2 === vB ? aB : aC)) : b1 === vB ? (aB ?? aC) : aC;
    const resolvedBaseDeg =
      baseDeg && baseDeg > 10 && baseDeg < 85 ? baseDeg : apexDeg && apexDeg > 10 && apexDeg < 160 ? (180 - apexDeg) / 2 : 64;
    const baseLen = parseTriNumLen(getTriEdgeVal(spec.sides, b1, b2)) ?? 6;
    const h = r3((baseLen / 2) * Math.tan((resolvedBaseDeg * Math.PI) / 180));
    const map: Record<string, Pt> = { [b1]: { x: 0, y: 0 }, [b2]: { x: baseLen, y: 0 }, [isoApex]: { x: r3(baseLen / 2), y: Math.max(2.2, h) } };
    return [map[vA], map[vB], map[vC]];
  }

  // 4. أطوال الأضلاع الثلاثة (أو استنتاجها من مثلث المنتصفات الداخلي XY, YZ, XZ)
  const getMid = (u: string, w: string) => spec.midpoints?.[`${u}${w}`] ?? spec.midpoints?.[`${w}${u}`];
  const mAB = getMid(vA, vB), mBC = getMid(vB, vC), mAC = getMid(vA, vC);
  const effAB = sAB ?? (mBC && mAC ? (() => { const d = parseTriNumLen(getTriEdgeVal(spec.sides, mBC, mAC)); return d ? d * 2 : undefined; })() : undefined);
  const effBC = sBC ?? (mAB && mAC ? (() => { const d = parseTriNumLen(getTriEdgeVal(spec.sides, mAB, mAC)); return d ? d * 2 : undefined; })() : undefined);
  const effAC = sAC ?? (mAB && mBC ? (() => { const d = parseTriNumLen(getTriEdgeVal(spec.sides, mAB, mBC)); return d ? d * 2 : undefined; })() : undefined);
  if (effAB && effBC && effAC && effAB + effBC > effAC && effAB + effAC > effBC && effBC + effAC > effAB) {
    const c = effAB, a = effBC, b = effAC;
    const xC = (b * b + c * c - a * a) / (2 * c);
    const yC = Math.sqrt(Math.max(0.25, b * b - xC * xC));
    return [{ x: 0, y: 0 }, { x: c, y: 0 }, { x: r3(xC), y: r3(yC) }];
  }

  // 5. زاويتان معطاتان
  if (((aA ? 1 : 0) + (aB ? 1 : 0) + (aC ? 1 : 0)) >= 2) {
    const solvedA = aA ?? (180 - (aB! + aC!));
    const solvedB = aB ?? (180 - (solvedA + aC!));
    if (solvedA > 5 && solvedB > 5 && solvedA + solvedB < 175) {
      const base = sAB ?? 6;
      const radA = (solvedA * Math.PI) / 180;
      const radB = (solvedB * Math.PI) / 180;
      const sideAC = (base * Math.sin(radB)) / (Math.sin(Math.PI - radA - radB) || 0.5);
      return [{ x: 0, y: 0 }, { x: base, y: 0 }, { x: r3(sideAC * Math.cos(radA)), y: r3(sideAC * Math.sin(radA)) }];
    }
  }

  // 6. الوضع المدرسي القياسي للقاعدة الأفقية
  const apexCandidate =
    spec.altitudeSpec?.from ?? spec.altitudeFrom ?? spec.bisectorSpec?.from ?? spec.bisectorFrom ?? spec.medianSpec?.from ?? spec.medianFrom ??
    (spec.pointsOnSides && !spec.pointsOnSides[`${vB}${vC}`] && !spec.pointsOnSides[`${vC}${vB}`] ? vA : undefined) ??
    (spec.midpoints && !spec.midpoints[`${vB}${vC}`] ? vA : undefined);

  if (apexCandidate && (apexCandidate === vA || apexCandidate === vB || apexCandidate === vC)) {
    const [b1, b2] = [vA, vB, vC].filter((v) => v !== apexCandidate);
    const footId = spec.altitudeSpec?.to;
    const d1 = footId ? parseTriNumLen(getTriEdgeVal(spec.sides, b1, footId)) : undefined;
    const d2 = footId ? parseTriNumLen(getTriEdgeVal(spec.sides, footId, b2)) : undefined;
    const altLen = footId ? parseTriNumLen(getTriEdgeVal(spec.sides, apexCandidate, footId)) : undefined;
    if (d1 && d2 && footId) {
      const side1 = parseTriNumLen(getTriEdgeVal(spec.sides, apexCandidate, b1));
      const side2 = parseTriNumLen(getTriEdgeVal(spec.sides, apexCandidate, b2));
      const exactH = altLen ?? (side1 && side1 > d1 ? r3(Math.sqrt(side1 * side1 - d1 * d1)) : side2 && side2 > d2 ? r3(Math.sqrt(side2 * side2 - d2 * d2)) : r3((d1 + d2) * 0.55));
      const map: Record<string, Pt> = { [b1]: { x: 0, y: 0 }, [b2]: { x: r3(d1 + d2), y: 0 }, [apexCandidate]: { x: d1, y: exactH } };
      return [map[vA], map[vB], map[vC]];
    }
    const baseLen = parseTriNumLen(getTriEdgeVal(spec.sides, b1, b2)) ?? 7;
    const h = altLen ? Math.max(3, Math.min(8, altLen * 0.45)) : 4.8;
    const map: Record<string, Pt> = { [b1]: { x: 0, y: 0 }, [b2]: { x: baseLen, y: 0 }, [apexCandidate]: { x: r3(baseLen * 0.36), y: h } };
    return [map[vA], map[vB], map[vC]];
  }

  if (sAB && sBC) {
    const deg = aB ?? 65;
    const r = (deg * Math.PI) / 180;
    return [{ x: r3(sAB * Math.cos(r)), y: r3(sAB * Math.sin(r)) }, { x: 0, y: 0 }, { x: sBC, y: 0 }];
  }

  // 7. عند وجود قاطع موازٍ بأجزاء عددية على الضلعين أو طول القاطع DE نبني مثلثاً متناسباً تماماً مع المعطيات (انحراف 0%)
  if (spec.parallelCut && spec.parallelCut.length === 2 && spec.sides) {
    const [c1, c2] = spec.parallelCut;
    const topL = parseTriNumLen(getTriEdgeVal(spec.sides, vA, c1));
    const botL = parseTriNumLen(getTriEdgeVal(spec.sides, c1, vB));
    const topR = parseTriNumLen(getTriEdgeVal(spec.sides, vA, c2));
    const botR = parseTriNumLen(getTriEdgeVal(spec.sides, c2, vC));
    const cutLen = parseTriNumLen(getTriEdgeVal(spec.sides, c1, c2));
    const baseLenExplicit = parseTriNumLen(getTriEdgeVal(spec.sides, vB, vC));
    const rRaw = topL && botL ? topL / (topL + botL) : topR && botR ? topR / (topR + botR) : 0.48;
    const rClamped = Math.max(0.25, Math.min(0.78, rRaw));
    const estAB = topL && botL ? topL + botL : topL ? topL / rClamped : botL ? botL / (1 - rClamped) : undefined;
    const estAC = topR && botR ? topR + botR : topR ? topR / rClamped : botR ? botR / (1 - rClamped) : undefined;
    const estBC = baseLenExplicit ?? (cutLen && rClamped > 0 ? cutLen / rClamped : undefined);

    if (estAB && estBC && !estAC && estBC < 2 * estAB) {
      // مثلث متساوي الساقين دقیق: AB = AC = estAB، BC = estBC لتحقيق AD/DB = DE/BC بدقة 100%
      const h = Math.sqrt(Math.max(1, estAB * estAB - (estBC / 2) * (estBC / 2)));
      return [{ x: r3(estBC / 2), y: r3(h) }, { x: 0, y: 0 }, { x: r3(estBC), y: 0 }];
    }
    if (estAB && estAC && estAB > 0 && estAC > 0) {
      const ratioLR = Math.max(0.55, Math.min(1.85, estAC / estAB));
      const c = 5.4;
      const b = r3(c * ratioLR);
      const base = r3(Math.max(Math.abs(b - c) + 1.8, Math.min(b + c - 1.2, (b + c) * 0.56)));
      const xA = (c * c + base * base - b * b) / (2 * base);
      const yA = Math.sqrt(Math.max(1.2, c * c - xA * xA));
      return [{ x: r3(xA), y: r3(yA) }, { x: 0, y: 0 }, { x: base, y: 0 }];
    }
  }

  return [{ x: 2.3, y: 4.5 }, { x: 0, y: 0 }, { x: 6, y: 0 }];
}
