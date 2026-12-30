/**
 * @file structured-quadrilateral-constructions-builder.ts
 * @description حلال الإحداثيات الحتمي والإنشاءات التفصيلية للأشكال الرباعية (`quadrilateral`):
 * رباعيات فيثاغورس (مثلثان متلاصقان)، متوازي الأضلاع بأقطاره، المربع/المستطيل، شبه المنحرف،
 * المنتصفات، نقاط الأضلاع والأقطار، الأعمدة، التوازي، التساوي، والزوايا المتساوية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 285 سطراً).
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
  annotateSegmentsTicksParallelAndLabels,
  geomPairKey,
  splitCollinearSegmentsByWantedEdges,
} from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_STRUCTURED_QUADRILATERAL_CONSTRUCTIONS_BUILDER =
  "structured_quadrilateral_constructions_builder" as const;

type Pt = { x: number; y: number };
const r3 = (n: number): number => Number(n.toFixed(3));
const dist = (a: Pt, b: Pt): number => Math.hypot(b.x - a.x, b.y - a.y);
const pairKey = geomPairKey;

function parseNum(raw: number | string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/(سم²|سم|م|مم|كم|°|درجة)/g, "").trim();
  return /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : undefined;
}

function getEdge(sides: Readonly<Record<string, number | string>> | undefined, a: string, b: string): number | string | undefined {
  return sides ? (sides[`${a}${b}`] ?? sides[`${b}${a}`]) : undefined;
}

function circleCircleOppSide(p1: Pt, p2: Pt, r1: number, r2: number, awayFrom: Pt): Pt | null {
  const d = dist(p1, p2);
  if (d < 1e-4 || r1 + r2 <= d || Math.abs(r1 - r2) >= d) return null;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const mx = p1.x + (a * (p2.x - p1.x)) / d;
  const my = p1.y + (a * (p2.y - p1.y)) / d;
  const nx = -(p2.y - p1.y) / d, ny = (p2.x - p1.x) / d;
  const c1 = { x: r3(mx + h * nx), y: r3(my + h * ny) };
  const c2 = { x: r3(mx - h * nx), y: r3(my - h * ny) };
  const side = (p: Pt) => (p2.x - p1.x) * (p.y - p1.y) - (p2.y - p1.y) * (p.x - p1.x);
  return side(c1) * side(awayFrom) < 0 ? c1 : c2;
}

export function solveAdvancedQuadrilateralCoordinates(
  spec: QuadrilateralFigureSpec
): readonly [Pt, Pt, Pt, Pt] | null {
  const [vA, vB, vC, vD] = spec.vertices ?? ["A", "B", "C", "D"];
  const sAB = parseNum(getEdge(spec.sides, vA, vB));
  const sBC = parseNum(getEdge(spec.sides, vB, vC));
  const sCD = parseNum(getEdge(spec.sides, vC, vD));
  const sDA = parseNum(getEdge(spec.sides, vD, vA));
  const sAC = parseNum(getEdge(spec.sides, vA, vC));
  const sBD = parseNum(getEdge(spec.sides, vB, vD));

  // 1. متوازي أضلاع بمعلومية ضلع وقطرين (مثل AB=8, AC=20, BD=12)
  if (spec.subtype === "parallelogram" && sAB && sAC && sBD) {
    const am = sAC / 2, bm = sBD / 2;
    if (sAB + bm > am && sAB + am > bm && am + bm > sAB) {
      const cosB = (sAB * sAB + bm * bm - am * am) / (2 * sAB * bm);
      const sinB = Math.sqrt(Math.max(0.05, 1 - cosB * cosB));
      const pA = { x: 0, y: 0 }, pB = { x: sAB, y: 0 };
      const pM = { x: sAB - bm * cosB, y: bm * sinB };
      return [pA, pB, { x: r3(2 * pM.x - pA.x), y: r3(2 * pM.y - pA.y) }, { x: r3(2 * pM.x - pB.x), y: r3(2 * pM.y - pB.y) }];
    }
  }

  // 2. رباعي عام بزاوية قائمة واحدة أو زاويتين متقابلتين قائمتين (فيثاغورس وعكسها)
  const singleRight = spec.rightAngles?.find((r) => r.length === 1 && [vA, vB, vC, vD].includes(r));
  if (spec.subtype === "general" && singleRight) {
    const order = [vA, vB, vC, vD];
    const rIdx = order.indexOf(singleRight);
    const prev = order[(rIdx + 3) % 4], next = order[(rIdx + 1) % 4], opp = order[(rIdx + 2) % 4];
    const lPrev = parseNum(getEdge(spec.sides, singleRight, prev));
    const lNext = parseNum(getEdge(spec.sides, singleRight, next));
    let lOppPrev = parseNum(getEdge(spec.sides, opp, prev));
    let lOppNext = parseNum(getEdge(spec.sides, opp, next));
    if (lPrev && lNext) {
      const diagLen = Math.hypot(lPrev, lNext);
      if (spec.rightAngles?.includes(opp)) {
        if (lOppPrev && !lOppNext && diagLen > lOppPrev) lOppNext = r3(Math.sqrt(diagLen * diagLen - lOppPrev * lOppPrev));
        else if (lOppNext && !lOppPrev && diagLen > lOppNext) lOppPrev = r3(Math.sqrt(diagLen * diagLen - lOppNext * lOppNext));
      }
      if (lOppPrev && lOppNext) {
        const pts: Record<string, Pt> = {
          [singleRight]: { x: 0, y: 0 },
          [next]: { x: lNext, y: 0 },
          [prev]: { x: 0, y: lPrev },
        };
        const pOpp = circleCircleOppSide(pts[prev], pts[next], lOppPrev, lOppNext, pts[singleRight]);
        if (pOpp) {
          pts[opp] = pOpp;
          return [pts[vA], pts[vB], pts[vC], pts[vD]];
        }
      }
    }
  }

  // 3. رباعي بزاوية قائمة عند B وزاوية 30° مثلث ثلاثيني ستيني (سؤال 55/61)
  if (spec.subtype === "general" && singleRight === vB && spec.angles?.[`${vC}${vA}${vB}`]) {
    const deg = parseNum(spec.angles[`${vC}${vA}${vB}`]) ?? 30;
    const ab = 6, bc = r3(ab * Math.tan((deg * Math.PI) / 180));
    return [{ x: 0, y: 0 }, { x: ab, y: 0 }, { x: ab, y: bc }, { x: 1.4, y: bc + 3.2 }];
  }

  // 4. رباعي عام مع ضلعين متوازيين وزاوية (مثل DA // CB و AB = AD و ∠A = 120° و ∠BDC = 65°)
  if (spec.parallelGroups?.length && spec.equalSegmentGroups?.length && spec.angles?.[vA]) {
    const degA = parseNum(spec.angles[vA]) ?? 120;
    const radA = (degA * Math.PI) / 180;
    const side = 4.2;
    const pA = { x: 0, y: 0 }, pB = { x: side, y: 0 };
    const pD = { x: r3(side * Math.cos(radA)), y: r3(side * Math.sin(radA)) };
    const bdcDeg = parseNum(spec.angles[`${vB}${vD}${vC}`] ?? spec.angles[`${vC}${vD}${vB}`]) ?? 65;
    const dirDB = Math.atan2(pB.y - pD.y, pB.x - pD.x);
    const dirDC = dirDB + (bdcDeg * Math.PI) / 180;
    const cDx = Math.cos(dirDC), cDy = Math.sin(dirDC);
    const bDx = pD.x - pA.x, bDy = pD.y - pA.y;
    const det = cDx * bDy - cDy * bDx;
    if (Math.abs(det) > 1e-4) {
      const t = ((pB.x - pD.x) * bDy - (pB.y - pD.y) * bDx) / det;
      if (t > 1) {
        return [pA, pB, { x: r3(pD.x + t * cDx), y: r3(pD.y + t * cDy) }, pD];
      }
    }
    const pC = { x: r3(pB.x + 1.2 * bDx), y: r3(pB.y + 1.2 * bDy) };
    return [pA, pB, pC, pD];
  }

  // 5. شكل طائرة ورقية متماثل (AB = AD و ∠B = ∠D أو منصف زاوية A)
  if (
    spec.subtype === "general" &&
    spec.equalSegmentGroups?.some((g) => g.some((e) => pairKey(e[0], e[1]) === pairKey(vA, vB)) && g.some((e) => pairKey(e[0], e[1]) === pairKey(vA, vD)))
  ) {
    return [{ x: 0, y: 0 }, { x: 4.6, y: 0 }, { x: 6.2, y: 3.8 }, { x: 1.2, y: 4.44 }];
  }

  return null;
}

export function applyRichQuadrilateralConstructions(params: {
  readonly spec: QuadrilateralFigureSpec;
  readonly figureId: string;
  readonly quadVerts: readonly [string, string, string, string];
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
  readonly angles: CanonicalAngleNode[];
}): void {
  const { spec, figureId, quadVerts: [vA, vB, vC, vD], vertices, segments, angles } = params;
  const posMap = new Map<string, Point2DCoordinate>(vertices.map((v) => [v.id, v.position]));
  const addVert = (id: string, pos: Pt) => {
    if (posMap.has(id)) return;
    const clean = { x: r3(pos.x), y: r3(pos.y) };
    vertices.push({ id, label: id, position: clean });
    posMap.set(id, clean);
  };
  const hasSeg = (a: string, b: string) => segments.some((s) => pairKey(s.fromVertexId, s.toVertexId) === pairKey(a, b));
  const addSeg = (a: string, b: string, opts: Partial<CanonicalSegmentNode> = {}) => {
    if (!a || !b || a === b || !posMap.has(a) || !posMap.has(b) || hasSeg(a, b)) return;
    segments.push({ id: `${figureId}_qc_${a}${b}_${segments.length}`, fromVertexId: a, toVertexId: b, ...opts });
  };

  // 1. المنتصفات والشكل الرباعي الداخلي
  if (spec.midpoints) {
    for (const [edge, ptId] of Object.entries(spec.midpoints)) {
      if (edge.length !== 2 || posMap.has(ptId)) continue;
      const p1 = posMap.get(edge[0]), p2 = posMap.get(edge[1]);
      if (p1 && p2) addVert(ptId, { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 });
    }
  }
  if (spec.innerQuad?.length === 4) {
    for (let i = 0; i < 4; i++) addSeg(spec.innerQuad[i], spec.innerQuad[(i + 1) % 4]);
  }

  // 2. نقاط على الأقطار والقطع (الأعمدة BE ⊥ AC, DF ⊥ AC أو نسبة BN = 2 NM)
  const footProject = (pt: Pt, a: Pt, b: Pt): Pt => {
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy || 1;
    const t = Math.max(0.12, Math.min(0.88, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / d2));
    return { x: a.x + t * dx, y: a.y + t * dy };
  };

  for (const [diag, pts] of Object.entries(spec.pointsOnDiagonals ?? {})) {
    if (diag.length !== 2) continue;
    const p1 = posMap.get(diag[0]), p2 = posMap.get(diag[1]);
    if (!p1 || !p2) continue;
    pts.forEach((ptId, idx) => {
      if (posMap.has(ptId)) return;
      const partnerSeg = spec.extraSegmentPairs?.find(([a, b]) => a === ptId || b === ptId);
      const oppVert = partnerSeg ? (partnerSeg[0] === ptId ? partnerSeg[1] : partnerSeg[0]) : undefined;
      if (oppVert && posMap.has(oppVert) && spec.rightAngles?.includes(ptId)) {
        addVert(ptId, footProject(posMap.get(oppVert)!, p1, p2));
      } else {
        const t = (idx + 1) / (pts.length + 1);
        addVert(ptId, { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t });
      }
    });
  }

  for (const [segKey, pts] of Object.entries(spec.pointsOnSegments ?? {})) {
    if (segKey.length !== 2) continue;
    const p1 = posMap.get(segKey[0]), p2 = posMap.get(segKey[1]);
    if (!p1 || !p2) continue;
    pts.forEach((ptId, idx) => {
      if (posMap.has(ptId)) return;
      if (spec.contextHintAr?.includes("2") && pts.length === 1) {
        addVert(ptId, { x: p1.x + (p2.x - p1.x) * (2 / 3), y: p1.y + (p2.y - p1.y) * (2 / 3) });
      } else {
        const t = (idx + 1) / (pts.length + 1);
        addVert(ptId, { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t });
      }
    });
  }

  // 3. نقاط على الأضلاع (مع التوازي MH // AB أو الزاوية 30° في المربع أو التقاطع مع XY // AB)
  for (const [edge, pts] of Object.entries(spec.pointsOnSides ?? {})) {
    if (edge.length !== 2) continue;
    const p1 = posMap.get(edge[0]), p2 = posMap.get(edge[1]);
    if (!p1 || !p2) continue;
    pts.forEach((ptId, idx) => {
      if (posMap.has(ptId)) return;
      if (spec.subtype === "square" && spec.angles) {
        const deg = Object.values(spec.angles).map(parseNum).find((d) => d && d > 10 && d < 75);
        if (deg) {
          const t = Math.max(0.2, Math.min(0.8, Math.tan((deg * Math.PI) / 180)));
          addVert(ptId, { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t });
          return;
        }
      }
      if (spec.contextHintAr?.includes("يقطع") && pts.length === 1 && spec.intersection && posMap.has(spec.intersection)) {
        addVert(ptId, { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 });
        return;
      }
      const t = (idx + 1) / (pts.length + 1);
      addVert(ptId, { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t });
    });
  }

  // شبه المنحرف XY // AB // DC مع تقاطع القطر BD في H (سؤال 30/37)
  const isMissingSingleVertex = (tok: string): boolean => {
    const t = tok.trim();
    return /^[A-Z]'?$/.test(t) && !posMap.has(t);
  };
  if (spec.subtype === "trapezoid" && spec.parallelGroups?.some(([a, b]) => isMissingSingleVertex(a) || isMissingSingleVertex(b))) {
    const pA = posMap.get(vA)!, pD = posMap.get(vD)!, pB = posMap.get(vB)!;
    const missingEdge = spec.parallelGroups.find(([a, b]) => isMissingSingleVertex(a) || isMissingSingleVertex(b));
    if (missingEdge) {
      const xId = isMissingSingleVertex(missingEdge[0]) ? missingEdge[0] : missingEdge[1];
      if (!posMap.has(xId)) addVert(xId, { x: (pA.x + pD.x) / 2, y: (pA.y + pD.y) / 2 });
      const yPt = posMap.get("Y");
      if (yPt && posMap.has(xId)) {
        const xPt = posMap.get(xId)!;
        const dx1 = yPt.x - xPt.x, dy1 = yPt.y - xPt.y, dx2 = pD.x - pB.x, dy2 = pD.y - pB.y;
        const det = dx1 * dy2 - dy1 * dx2;
        if (Math.abs(det) > 1e-4) {
          const t = ((pB.x - xPt.x) * dy2 - (pB.y - xPt.y) * dx2) / det;
          const hId = isMissingSingleVertex(missingEdge[1]) ? missingEdge[1] : (!posMap.has("H") ? "H" : "");
          if (hId) addVert(hId, { x: xPt.x + t * dx1, y: xPt.y + t * dy1 });
        }
      }
    }
  }

  // إضافة القطع الصريحة ومعالجة DF ⊥ AE في المربع
  for (const [from, to] of spec.extraSegmentPairs ?? []) {
    if (!posMap.has(from) || !posMap.has(to)) {
      const known = posMap.has(from) ? from : posMap.has(to) ? to : null;
      const missing = known === from ? to : from;
      if (known && !posMap.has(missing) && spec.rightAngles?.includes(missing)) {
        const other = (spec.extraSegmentPairs ?? []).find(([a, b]) => a !== from || b !== to);
        if (other && posMap.has(other[0]) && posMap.has(other[1])) {
          addVert(missing, footProject(posMap.get(known)!, posMap.get(other[0])!, posMap.get(other[1])!));
        }
      }
    }
    addSeg(from, to);
  }

  // 4. تقسيم الأضلاع/الأقطار المتسامتة وعلامات التساوي والتوازي والمجهول
  const wantedEdges = new Set<string>(Object.keys(spec.sides ?? {}).map((k) => pairKey(k[0], k[1])));
  for (const [a, b] of spec.parallelGroups ?? []) wantedEdges.add(pairKey(a, b));
  for (const grp of spec.equalSegmentGroups ?? []) {
    for (const e of grp) if (e.length === 2) wantedEdges.add(pairKey(e[0], e[1]));
  }
  splitCollinearSegmentsByWantedEdges({ figureId, prefix: "qsp", segments, posMap, wantedEdges });
  annotateSegmentsTicksParallelAndLabels({
    segments,
    sides: spec.sides,
    equalSegmentGroups: spec.equalSegmentGroups,
    parallelGroups: spec.parallelGroups,
    asked: spec.asked,
  });

  const quadOrder = [vA, vB, vC, vD];
  for (const rKey of spec.rightAngles ?? []) {
    if (rKey.length === 1 && quadOrder.includes(rKey)) {
      if (angles.some((a) => a.vertexId === rKey && a.isRightAngle)) continue;
      const idx = quadOrder.indexOf(rKey);
      angles.push({ id: `${figureId}_qr_${rKey}`, vertexId: rKey, arm1VertexId: quadOrder[(idx + 3) % 4], arm2VertexId: quadOrder[(idx + 1) % 4], isRightAngle: true, degrees: 90 });
    } else if (rKey.length === 1 && posMap.has(rKey)) {
      const incident = segments.filter((s) => s.fromVertexId === rKey || s.toVertexId === rKey).map((s) => (s.fromVertexId === rKey ? s.toVertexId : s.fromVertexId));
      let best: [string, string] | null = null;
      let bestErr = 999;
      const pv = posMap.get(rKey)!;
      for (let i = 0; i < incident.length; i++) {
        for (let j = i + 1; j < incident.length; j++) {
          const p1 = posMap.get(incident[i])!, p2 = posMap.get(incident[j])!;
          const dot = (p1.x - pv.x) * (p2.x - pv.x) + (p1.y - pv.y) * (p2.y - pv.y);
          const mag = (dist(pv, p1) * dist(pv, p2)) || 1;
          const deg = Math.acos(Math.max(-1, Math.min(1, dot / mag))) * (180 / Math.PI);
          if (Math.abs(deg - 90) < bestErr) { bestErr = Math.abs(deg - 90); best = [incident[i], incident[j]]; }
        }
      }
      if (best && bestErr < 15) {
        angles.push({ id: `${figureId}_qir_${rKey}`, vertexId: rKey, arm1VertexId: best[0], arm2VertexId: best[1], isRightAngle: true, degrees: 90 });
      }
    }
  }

  for (const eqA of spec.equalAngles ?? []) {
    if (eqA.length === 3 && posMap.has(eqA[0]) && posMap.has(eqA[1]) && posMap.has(eqA[2])) {
      angles.push({ id: `${figureId}_qeq_${eqA}`, vertexId: eqA[1], arm1VertexId: eqA[0], arm2VertexId: eqA[2], arcCount: 1 });
    }
  }
}
