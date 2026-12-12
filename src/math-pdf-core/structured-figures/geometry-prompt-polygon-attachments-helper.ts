/**
 * @file geometry-prompt-polygon-attachments-helper.ts
 * @description مساعد ذري لمعالجة المنتصفات المتعددة (ضلعين أو أربعة أضلاع) والأشكال الملاصقة/الممتدة
 * على المضلعات المنتظمة (سداسي/خماسي + امتداد ضلع أو متوازي أضلاع أو معيّن) عند غيابها من البطاقة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { geomPairKey } from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_GEOMETRY_PROMPT_POLYGON_ATTACHMENTS_HELPER =
  "geometry_prompt_polygon_attachments_helper" as const;

export interface ConstructionMutatorContext {
  readonly figureId: string;
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
  readonly angles: CanonicalAngleNode[];
  readonly polygons?: readonly (readonly string[])[];
  readonly posMap: Map<string, Point2DCoordinate>;
  readonly labelToId: Map<string, string>;
  readonly wantedCollinear: Set<string>;
  readonly addVertex: (id: string, pos: Point2DCoordinate, hideDot?: boolean) => void;
  readonly addSeg: (a: string, b: string, opts?: Partial<CanonicalSegmentNode>) => void;
}

const r3 = (n: number): number => Number(n.toFixed(3));
const midPt = (a: Point2DCoordinate, b: Point2DCoordinate): Point2DCoordinate => ({
  x: r3((a.x + b.x) / 2),
  y: r3((a.y + b.y) / 2),
});

function polyCentroid(poly: readonly string[], posMap: ReadonlyMap<string, Point2DCoordinate>): Point2DCoordinate {
  const pts = poly.map((id) => posMap.get(id)).filter((p): p is Point2DCoordinate => Boolean(p));
  if (pts.length === 0) return { x: 0, y: 0 };
  return {
    x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
    y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
  };
}

function resolveQuadInteriorMidpoints(ctx: ConstructionMutatorContext, cleanGivens: string): void {
  const { posMap, labelToId, wantedCollinear, addVertex, addSeg } = ctx;

  // 1. منتصفان لقطعتين: F, E منتصفا AD, BC على الترتيب
  const dualRe = /\b([A-Z])\s*[،,و]\s*([A-Z])\s+منتصفا\s+(?:كل\s+من\s+)?([A-Z]{2})\s*[،,و]\s*([A-Z]{2})\b/g;
  for (const m of cleanGivens.matchAll(dualRe)) {
    const pairs: Array<[string, string]> = [[m[1], m[3]], [m[2], m[4]]];
    for (const [midLbl, edge] of pairs) {
      const a = labelToId.get(edge[0]), b = labelToId.get(edge[1]);
      if (!a || !b || labelToId.has(midLbl)) continue;
      addVertex(midLbl, midPt(posMap.get(a)!, posMap.get(b)!));
      wantedCollinear.add(geomPairKey(a, midLbl));
      wantedCollinear.add(geomPairKey(midLbl, b));
    }
  }

  // 2. أربع منتصفات أضلاع مضلع رباعي أو ثلاث منتصفات مثلث: T, S, L, K منتصفات أضلاع الشكل الرباعي ABCD
  const multiRe =
    /\b([A-Z](?:\s*[،,و]\s*[A-Z]){2,3})\s+منتصفات\s+(?:أضلاع\s+)?(?:(?:الشكل\s+الرباعي|المضلع|المثلث|△)\s+)?([A-Z]{3,4})\b/g;
  for (const m of cleanGivens.matchAll(multiRe)) {
    const midLabels = m[1].split(/\s*[،,و]\s*/).map((s) => s.trim()).filter(Boolean);
    const polyLabels = m[2].split("");
    if (midLabels.length !== polyLabels.length) continue;
    const edgeVerts = polyLabels.map((lbl) => labelToId.get(lbl));
    if (edgeVerts.some((id) => !id)) continue;
    const ids = edgeVerts as string[];
    const addedIds: string[] = [];
    for (let i = 0; i < ids.length; i++) {
      const a = ids[i];
      const b = ids[(i + 1) % ids.length];
      const midLbl = midLabels[i];
      if (!labelToId.has(midLbl)) {
        addVertex(midLbl, midPt(posMap.get(a)!, posMap.get(b)!));
      }
      const midId = labelToId.get(midLbl)!;
      addedIds.push(midId);
      wantedCollinear.add(geomPairKey(a, midId));
      wantedCollinear.add(geomPairKey(midId, b));
    }
    for (let i = 0; i < addedIds.length; i++) {
      addSeg(addedIds[i], addedIds[(i + 1) % addedIds.length], { strokeStyle: "solid" });
    }
  }
}

function attachExternalParallelogramOrRhombus(
  ctx: ConstructionMutatorContext,
  basePoly: readonly string[],
  otherVerts: string[],
  isRhombus: boolean
): void {
  const { posMap, labelToId, addVertex, addSeg } = ctx;
  const known = otherVerts.filter((v) => labelToId.has(v));
  const missing = otherVerts.filter((v) => !labelToId.has(v));
  if (known.length !== 2 || missing.length !== 2) return;

  // نجد ترتيب الرأسين المشتركين في المضلع المرفق
  const idxK0 = otherVerts.indexOf(known[0]);
  const idxK1 = otherVerts.indexOf(known[1]);
  const pA = posMap.get(labelToId.get(known[0])!)!;
  const pB = posMap.get(labelToId.get(known[1])!)!;
  const center = polyCentroid(basePoly, posMap);
  const dx = pB.x - pA.x, dy = pB.y - pA.y;
  const edgeLen = Math.hypot(dx, dy) || 1;
  let nx = -dy / edgeLen, ny = dx / edgeLen;
  const midX = (pA.x + pB.x) / 2, midY = (pA.y + pB.y) / 2;
  if (nx * (midX - center.x) + ny * (midY - center.y) < 0) { nx = -nx; ny = -ny; }

  const skewRatio = isRhombus ? 0.4 : 0.36;
  const depth = isRhombus ? edgeLen * Math.sqrt(1 - skewRatio * skewRatio) : edgeLen * 0.92;
  const skew = edgeLen * skewRatio;
  const ux = dx / edgeLen, uy = dy / edgeLen;
  const offX = nx * depth + ux * skew;
  const offY = ny * depth + uy * skew;

  // في المعين/متوازي الأضلاع A-B-C-D، إذا كان الضلع المشترك K0-K1 متجاوراً نربط كل رأس غائب بالمقابل الصحيح
  const pOut0 = { x: r3(pB.x + offX), y: r3(pB.y + offY) };
  const pOut1 = { x: r3(pA.x + offX), y: r3(pA.y + offY) };
  const isAdjacentForward = (idxK0 + 1) % 4 === idxK1;
  const firstMiss = isAdjacentForward ? otherVerts[(idxK1 + 1) % 4] : otherVerts[(idxK0 + 1) % 4];
  const secondMiss = otherVerts.find((v) => !labelToId.has(v) && v !== firstMiss)!;

  addVertex(firstMiss, isAdjacentForward ? pOut0 : pOut1);
  addVertex(secondMiss, isAdjacentForward ? pOut1 : pOut0);
  for (let i = 0; i < otherVerts.length; i++) {
    const u = labelToId.get(otherVerts[i]);
    const v = labelToId.get(otherVerts[(i + 1) % otherVerts.length]);
    if (u && v) {
      addSeg(u, v, { strokeStyle: "solid", ...(isRhombus ? { tickMarks: 1 } : {}) });
    }
  }
}

export function applyMultiMidpointsAndPolygonAttachments(
  ctx: ConstructionMutatorContext,
  cleanGivens: string
): void {
  resolveQuadInteriorMidpoints(ctx, cleanGivens);

  const basePoly = ctx.polygons?.[0];
  if (!basePoly || basePoly.length < 5) return;
  const { figureId, posMap, labelToId, angles, addVertex, addSeg } = ctx;

  // 1. متوازي أضلاع أو معيّن ملتصق بمضلع منتظم: BCMH متوازي أضلاع / GDEF معين
  for (const m of cleanGivens.matchAll(/\b([A-Z]{4})\s+(متوازي\s+أضلاع|معين)(?=\s|[،.,()]|$)/g)) {
    const quadVerts = m[1].split("");
    attachExternalParallelogramOrRhombus(ctx, basePoly, quadVerts, m[2] === "معين");
  }

  // 2. امتداد ضلع من مضلع منتظم + رباعي خارجي مثل: C ∈ HD، m(∠H)=110°، m(∠GBC)=135°
  const extRayM = cleanGivens.match(/\b([A-Z])\s*∈\s*([A-Z]{2})\b/);
  if (extRayM && basePoly.length >= 5) {
    const midV = extRayM[1], segName = extRayM[2];
    if (basePoly.includes(midV)) {
      const partnerEnd = segName.split("").find((c) => c !== midV && labelToId.has(c));
      const extEnd = segName.split("").find((c) => c !== midV && !labelToId.has(c));
      if (partnerEnd && extEnd && labelToId.has(midV) && labelToId.has(partnerEnd)) {
        const pFrom = posMap.get(labelToId.get(partnerEnd)!)!;
        const pMid = posMap.get(labelToId.get(midV)!)!;
        const dx = pMid.x - pFrom.x, dy = pMid.y - pFrom.y;
        const len = Math.hypot(dx, dy) || 1;
        const pExt = { x: r3(pMid.x + (dx / len) * len * 0.9), y: r3(pMid.y + (dy / len) * len * 0.9) };
        addVertex(extEnd, pExt);
        addSeg(labelToId.get(midV)!, extEnd, { strokeStyle: "solid" });

        // البحث عن رأس رابع مفقود في زاوية مثل m(∠GBC) = 135°
        const gAngleM = cleanGivens.match(/\bm\s*\(\s*∠\s*([A-Z]{3})\s*\)\s*=\s*(\d+(?:\.\d+)?)\s*°?/);
        const hAngleM = cleanGivens.match(new RegExp(`m\\s*\\(\\s*∠\\s*${extEnd}\\s*\\)\\s*=\\s*(\\d+(?:\\.\\d+)?)`));
        if (gAngleM && gAngleM[1].includes(midV)) {
          const tri = gAngleM[1];
          const gLbl = tri.split("").find((c) => !labelToId.has(c));
          const pivotLbl = tri[1];
          if (gLbl && labelToId.has(pivotLbl)) {
            const pPivot = posMap.get(labelToId.get(pivotLbl)!)!;
            const center = polyCentroid(basePoly, posMap);
            const vx = pMid.x - pPivot.x, vy = pMid.y - pPivot.y;
            const vLen = Math.hypot(vx, vy) || 1;
            const deg = Number(gAngleM[2]);
            const rad = ((Number.isFinite(deg) && deg > 20 && deg < 170 ? deg : 135) * Math.PI) / 180;
            const c1 = { x: (vx * Math.cos(rad) - vy * Math.sin(rad)) / vLen, y: (vx * Math.sin(rad) + vy * Math.cos(rad)) / vLen };
            const c2 = { x: (vx * Math.cos(-rad) - vy * Math.sin(-rad)) / vLen, y: (vx * Math.sin(-rad) + vy * Math.cos(-rad)) / vLen };
            const d1 = c1.x * (pExt.x - center.x) + c1.y * (pExt.y - center.y);
            const d2 = c2.x * (pExt.x - center.x) + c2.y * (pExt.y - center.y);
            const dir = d1 >= d2 ? c1 : c2;
            const gPos = { x: r3(pPivot.x + dir.x * len * 1.15), y: r3(pPivot.y + dir.y * len * 1.15) };
            addVertex(gLbl, gPos);
            addSeg(labelToId.get(pivotLbl)!, gLbl, { strokeStyle: "solid" });
            addSeg(gLbl, extEnd, { strokeStyle: "solid" });
            angles.push({
              id: `${figureId}_att_g_${pivotLbl}`,
              vertexId: labelToId.get(pivotLbl)!,
              arm1VertexId: gLbl,
              arm2VertexId: labelToId.get(midV)!,
              degreesLabel: `${gAngleM[2]}°`,
              labelKind: "given",
            });
            if (hAngleM) {
              angles.push({
                id: `${figureId}_att_h_${extEnd}`,
                vertexId: extEnd,
                arm1VertexId: labelToId.get(midV)!,
                arm2VertexId: gLbl,
                degreesLabel: `${hAngleM[1]}°`,
                labelKind: "given",
              });
            }
          }
        }
      }
    }
  }
}
