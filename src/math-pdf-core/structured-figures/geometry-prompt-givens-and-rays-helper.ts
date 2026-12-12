/**
 * @file geometry-prompt-givens-and-rays-helper.ts
 * @description مساعد ذري لفصل المعطيات عن المطلوب إثباته، ومعالجة الأشعة الممتدة، التقاطعات،
 * التوازي المرسوم من نقطة، ومنصفات زوايا المثلث بالكامل عبر الخوارزميات الهندسية الحتمية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import type { Point2DCoordinate } from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import type { ConstructionMutatorContext } from "./geometry-prompt-polygon-attachments-helper";
import { geomPairKey } from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_GEOMETRY_PROMPT_GIVENS_AND_RAYS_HELPER =
  "geometry_prompt_givens_and_rays_helper" as const;

const r3 = (n: number): number => Number(n.toFixed(3));
const dist = (a: Point2DCoordinate, b: Point2DCoordinate): number => Math.hypot(b.x - a.x, b.y - a.y);

function isPointOnSegmentInterior(
  pt: Point2DCoordinate,
  a: Point2DCoordinate,
  b: Point2DCoordinate
): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  if (l2 < 1e-4) return false;
  const t = ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / l2;
  const perp = Math.abs((pt.x - a.x) * dy - (pt.y - a.y) * dx) / Math.sqrt(l2);
  return t > 0.01 && t < 0.99 && perp <= Math.sqrt(l2) * 0.025;
}

const ASKED_SPLIT_RE =
  /(?:^|[،.,\s])(أثبت\s+أن|برهن\s+(?:على\s+)?أن|بيّن\s+(?:بالبرهان\s+)?أن|بيّن\s+نوع|أوجد(?:\s+مع\s+البرهان|\s+بالبرهان)?|احسب|فأوجد|فما\s+(?:قيمة|قياس|طول|مساحة|محيط|نوع|النسبة)|ما\s+(?:قيمة|قياس|طول|مساحة|محيط|نوع)|كم\s+|قدّر|استنتج)/;

export function extractGeometryGivensClause(rawPrompt: string): string {
  const m = rawPrompt.match(ASKED_SPLIT_RE);
  if (!m || m.index === undefined || m.index < 10) return rawPrompt;
  const head = rawPrompt.slice(0, m.index).trim();
  const tail = rawPrompt.slice(m.index);
  const extraGivens = Array.from(tail.matchAll(/\(\s*(?:حيث|بحيث|علماً\s+بأن)\s+[^)]+\)/g))
    .map((x) => x[0])
    .join(" ");
  return extraGivens ? `${head} ${extraGivens}` : head;
}

export function extractGeometryAskedClause(rawPrompt: string): string {
  const m = rawPrompt.match(ASKED_SPLIT_RE);
  if (!m || m.index === undefined || m.index < 10) return "";
  return rawPrompt
    .slice(m.index)
    .replace(/\(\s*(?:حيث|بحيث|علماً\s+بأن)\s+[^)]+\)/g, " ")
    .trim();
}

export function cleanPromptPreservingRayTags(raw: string): string {
  return toWesternNumeralsSSOT(raw)
    .replace(/\\overrightarrow\s*\{([A-Za-z]+)\}/g, " RAY($1) ")
    .replace(/\\overline\s*\{([A-Za-z]+)\}/g, "$1")
    .replace(/\\overleftrightarrow\s*\{([A-Za-z]+)\}/g, "$1")
    .replace(/\\(?:triangle|Delta)\s*/g, "△")
    .replace(/\\angle\s*/g, "∠")
    .replace(/\\perp\s*/g, " ⊥ ")
    .replace(/\\parallel\s*/g, " // ")
    .replace(/\\in\s*/g, " ∈ ")
    .replace(/\\cap\s*/g, " ∩ ")
    .replace(/\\cong\s*/g, " ≅ ")
    .replace(/\\circ|\^\\circ/g, "°")
    .replace(/[\\${}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function intersectInfLines(
  a1: Point2DCoordinate,
  a2: Point2DCoordinate,
  b1: Point2DCoordinate,
  b2: Point2DCoordinate
): { readonly pt: Point2DCoordinate; readonly t: number; readonly u: number } | null {
  const dx1 = a2.x - a1.x, dy1 = a2.y - a1.y;
  const dx2 = b2.x - b1.x, dy2 = b2.y - b1.y;
  const det = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(det) < 1e-4) return null;
  const t = ((b1.x - a1.x) * dy2 - (b1.y - a1.y) * dx2) / det;
  const u = ((b1.x - a1.x) * dy1 - (b1.y - a1.y) * dx1) / det;
  return { pt: { x: r3(a1.x + t * dx1), y: r3(a1.y + t * dy1) }, t, u };
}

function markCollinearIfInside(
  wanted: Set<string>,
  pId: string,
  e1: string,
  e2: string,
  tVal: number
): void {
  if (tVal > 0.03 && tVal < 0.97) {
    wanted.add(geomPairKey(e1, pId));
    wanted.add(geomPairKey(pId, e2));
  }
}

export function applyRayParallelIntersectionAndBisectorConstructions(
  ctx: ConstructionMutatorContext,
  cleanWithRays: string
): void {
  const { segments, polygons, posMap, labelToId, wantedCollinear, addVertex, addSeg } = ctx;
  const flatGivens = cleanWithRays.replace(/RAY\(([A-Z]{2})\)/g, "$1");

  // 1. امتداد الشعاع: H ∈ RAY(BA) أو D ∈ RAY(BA)
  for (const m of cleanWithRays.matchAll(/\b([A-Z])\s*∈\s*RAY\(([A-Z]{2})\)/g)) {
    const ptLbl = m[1], rayName = m[2];
    const startId = labelToId.get(rayName[0]), thruId = labelToId.get(rayName[1]);
    if (!startId || !thruId) continue;
    const pStart = posMap.get(startId)!, pThru = posMap.get(thruId)!;
    const baseLen = dist(pStart, pThru);
    if (baseLen < 1e-3) continue;
    if (!labelToId.has(ptLbl)) {
      const hasEqualToBase = new RegExp(`\\b(${rayName}|${rayName[1]}${rayName[0]})\\s*=\\s*(${thruId}${ptLbl}|${ptLbl}${thruId})\\b|\\b(${thruId}${ptLbl}|${ptLbl}${thruId})\\s*=\\s*(${rayName}|${rayName[1]}${rayName[0]})\\b`).test(flatGivens);
      const extLen = hasEqualToBase ? baseLen : baseLen * 0.68;
      const ux = (pThru.x - pStart.x) / baseLen, uy = (pThru.y - pStart.y) / baseLen;
      addVertex(ptLbl, { x: r3(pThru.x + ux * extLen), y: r3(pThru.y + uy * extLen) });
    }
    addSeg(thruId, labelToId.get(ptLbl)!, { strokeStyle: "solid" });
    wantedCollinear.add(geomPairKey(startId, thruId));
    wantedCollinear.add(geomPairKey(thruId, labelToId.get(ptLbl)!));
  }

  // 2. المعطيات المتوازية: MH // AB ويقطع BC في H / EF // BD / AE // BC
  for (const clause of flatGivens.split(/[،.\n]/)) {
    for (const pm of clause.matchAll(/\b([A-Z]{2}(?:\s*(?:\/\/|يوازي)\s*[A-Z]{2})+)\b/g)) {
      const chain = pm[1].split(/\s*(?:\/\/|يوازي)\s*/).map((s) => s.trim()).filter((s) => /^[A-Z]{2}$/.test(s));
      for (let ci = 0; ci < chain.length - 1; ci++) {
        for (const [varE, refE] of [[chain[ci], chain[ci + 1]], [chain[ci + 1], chain[ci]]] as const) {
          const r1 = labelToId.get(refE[0]), r2 = labelToId.get(refE[1]);
          if (!r1 || !r2) continue;
          const a = labelToId.get(varE[0]), b = labelToId.get(varE[1]);
          if (a && b) { addSeg(a, b); continue; }
          const anchor = a ?? b;
          const missLbl = a ? varE[1] : b ? varE[0] : "";
          if (!anchor || !missLbl || labelToId.has(missLbl)) continue;
          const pAnc = posMap.get(anchor)!, pR1 = posMap.get(r1)!, pR2 = posMap.get(r2)!;
          const pEnd = { x: pAnc.x + (pR2.x - pR1.x), y: pAnc.y + (pR2.y - pR1.y) };

          // هل يوجد نص "يقطع XY في missLbl"؟
          const cutM = clause.match(new RegExp(`يقطع\\s+([A-Z]{2})\\s+في\\s+${missLbl}\\b`));
          let placed = false;
            if (cutM) {
            const c1 = labelToId.get(cutM[1][0]), c2 = labelToId.get(cutM[1][1]);
            if (c1 && c2) {
              const hit = intersectInfLines(pAnc, pEnd, posMap.get(c1)!, posMap.get(c2)!);
              if (hit && hit.u > 0.02 && hit.u < 0.98 && dist(pAnc, hit.pt) > 0.25) {
                addVertex(missLbl, hit.pt);
                addSeg(anchor, missLbl);
                markCollinearIfInside(wantedCollinear, missLbl, c1, c2, hit.u);
                placed = true;
              }
            }
          }
          if (!placed) {
            // تقاطع مع أقرب ضلع موجود يقطعه الشعاع داخلياً (مع استثناء الضلع الحامل للنقطة نفسها منعاً لانطباقها عليه)
            let bestHit: { pt: Point2DCoordinate; e1: string; e2: string; u: number; d: number } | null = null;
            for (const s of segments) {
              if (s.fromVertexId === anchor || s.toVertexId === anchor) continue;
              const p1 = posMap.get(s.fromVertexId), p2 = posMap.get(s.toVertexId);
              if (!p1 || !p2 || isPointOnSegmentInterior(pAnc, p1, p2)) continue;
              const hit = intersectInfLines(pAnc, pEnd, p1, p2);
              if (hit && hit.u > 0.05 && hit.u < 0.95 && dist(pAnc, hit.pt) > 0.25) {
                const d = dist(pAnc, hit.pt);
                if (!bestHit || d < bestHit.d) bestHit = { pt: hit.pt, e1: s.fromVertexId, e2: s.toVertexId, u: hit.u, d };
              }
            }
            if (bestHit) {
              addVertex(missLbl, bestHit.pt);
              addSeg(anchor, missLbl);
              markCollinearIfInside(wantedCollinear, missLbl, bestHit.e1, bestHit.e2, bestHit.u);
              placed = true;
            }
          }
          if (!placed) {
            // شعاع خارجي مفتوح مثل AE // BC
            const dRef = dist(pR1, pR2) || 1;
            addVertex(missLbl, { x: r3(pAnc.x + ((pR2.x - pR1.x) / dRef) * dRef * 0.62), y: r3(pAnc.y + ((pR2.y - pR1.y) / dRef) * dRef * 0.62) });
            addSeg(anchor, missLbl, { isRay: true, arrowAtEnd: true });
          }
        }
      }
    }
  }

  // 3. تقاطع مستقيمين أو قطعتين في نقطة: BF ∩ AC = {G} / تقاطع HC مع AD في Y / رسم CN فقطع AB في E
  const interMatches = [
    ...flatGivens.matchAll(/\b([A-Z]{2})\s*∩\s*([A-Z]{2})\s*=\s*\{?\s*([A-Z])\s*\}?/g),
    ...flatGivens.matchAll(/تقاطع\s+([A-Z]{2})\s+(?:مع|و)\s+([A-Z]{2})\s+في\s+([A-Z])\b/g),
    ...flatGivens.matchAll(/(?:رسم|وصل|مُدّ)\s+([A-Z]{2})\s+(?:فقطع|فلاقى|ليقطع)\s+([A-Z]{2})\s+في\s+([A-Z])\b/g),
  ];
  const hasSegPair = (u: string, v: string) =>
    segments.some((s) => geomPairKey(s.fromVertexId, s.toVertexId) === geomPairKey(u, v));
  for (const m of interMatches) {
    const [, s1, s2, pLbl] = m;
    const a1 = labelToId.get(s1[0]), a2 = labelToId.get(s1[1]);
    const b1 = labelToId.get(s2[0]), b2 = labelToId.get(s2[1]);
    if (!a1 || !a2 || !b1 || !b2) continue;
    const hit = intersectInfLines(posMap.get(a1)!, posMap.get(a2)!, posMap.get(b1)!, posMap.get(b2)!);
    if (hit && !labelToId.has(pLbl)) {
      addVertex(pLbl, hit.pt);
      markCollinearIfInside(wantedCollinear, pLbl, a1, a2, hit.t);
      markCollinearIfInside(wantedCollinear, pLbl, b1, b2, hit.u);
    }
    const pId = labelToId.get(pLbl);
    if (!pId || !(hasSegPair(a1, pId) && hasSegPair(pId, a2))) addSeg(a1, a2);
    if (!pId || !(hasSegPair(b1, pId) && hasSegPair(pId, b2))) addSeg(b1, b2);
  }

  // 4. منصفات زوايا المثلث (BD, CD ينصفان ∠ABC, ∠ACB أو BX ينصف ∠B و CY ينصف ∠C)
  const bisList: Array<{ seg: string; vId: string; tipLbl: string; a1: string; a2: string; u: Point2DCoordinate }> = [];
  for (const m of flatGivens.matchAll(/\b([A-Z]{2})\s+ينصف\s+∠?\s*([A-Z]{1,3})\b/g)) {
    const seg = m[1], ang = m[2];
    const vLbl = ang.length === 3 ? ang[1] : ang[0];
    const vId = labelToId.get(vLbl);
    if (!vId) continue;
    let a1 = ang.length === 3 ? labelToId.get(ang[0]) : undefined;
    let a2 = ang.length === 3 ? labelToId.get(ang[2]) : undefined;
    if (!a1 || !a2) {
      const poly = polygons?.find((p) => p.includes(vId));
      if (poly && poly.length >= 3) {
        const idx = poly.indexOf(vId);
        a1 = poly[(idx - 1 + poly.length) % poly.length];
        a2 = poly[(idx + 1) % poly.length];
      }
    }
    if (!a1 || !a2) continue;
    const tipLbl = seg[0] === vLbl ? seg[1] : seg[1] === vLbl ? seg[0] : "";
    if (!tipLbl) continue;
    const pv = posMap.get(vId)!, p1 = posMap.get(a1)!, p2 = posMap.get(a2)!;
    const l1 = dist(pv, p1) || 1, l2 = dist(pv, p2) || 1;
    const bx = (p1.x - pv.x) / l1 + (p2.x - pv.x) / l2;
    const by = (p1.y - pv.y) / l1 + (p2.y - pv.y) / l2;
    const bl = Math.hypot(bx, by) || 1;
    bisList.push({ seg, vId, tipLbl, a1, a2, u: { x: bx / bl, y: by / bl } });
  }

  for (let i = 0; i < bisList.length; i++) {
    const b1 = bisList[i];
    const partner = bisList.find((b2, j) => j > i && b2.vId !== b1.vId && (b2.tipLbl === b1.tipLbl || flatGivens.includes(`${b1.seg} ∩ ${b2.seg}`)));
    if (partner) {
      const pV1 = posMap.get(b1.vId)!, pV2 = posMap.get(partner.vId)!;
      const inHit = intersectInfLines(pV1, { x: pV1.x + b1.u.x, y: pV1.y + b1.u.y }, pV2, { x: pV2.x + partner.u.x, y: pV2.y + partner.u.y });
      if (inHit) {
        const capM = flatGivens.match(new RegExp(`\\b${b1.seg}\\s*∩\\s*${partner.seg}\\s*=\\s*\\{?\\s*([A-Z])\\s*\\}?`));
        const meetLbl = capM ? capM[1] : b1.tipLbl;
        if (!labelToId.has(meetLbl)) addVertex(meetLbl, inHit.pt);
        const meetId = labelToId.get(meetLbl)!;
        if (capM) {
          for (const bis of [b1, partner]) {
            const pV = posMap.get(bis.vId)!;
            const oppHit = intersectInfLines(pV, { x: pV.x + bis.u.x, y: pV.y + bis.u.y }, posMap.get(bis.a1)!, posMap.get(bis.a2)!);
            if (oppHit && !labelToId.has(bis.tipLbl)) {
              addVertex(bis.tipLbl, oppHit.pt);
              markCollinearIfInside(wantedCollinear, bis.tipLbl, bis.a1, bis.a2, oppHit.u);
              addSeg(bis.vId, labelToId.get(bis.tipLbl)!, { isRay: true, arrowAtEnd: true });
              wantedCollinear.add(geomPairKey(bis.vId, meetId));
              wantedCollinear.add(geomPairKey(meetId, labelToId.get(bis.tipLbl)!));
            } else {
              addSeg(bis.vId, meetId);
            }
          }
        } else {
          addSeg(b1.vId, meetId);
          addSeg(partner.vId, meetId);
        }
      }
      continue;
    }
    if (!labelToId.has(b1.tipLbl)) {
      const pv = posMap.get(b1.vId)!;
      const hit = intersectInfLines(pv, { x: pv.x + b1.u.x, y: pv.y + b1.u.y }, posMap.get(b1.a1)!, posMap.get(b1.a2)!);
      if (hit && hit.u > 0.04 && hit.u < 0.96) {
        addVertex(b1.tipLbl, hit.pt);
        markCollinearIfInside(wantedCollinear, b1.tipLbl, b1.a1, b1.a2, hit.u);
      }
    }
    if (labelToId.has(b1.tipLbl)) addSeg(b1.vId, labelToId.get(b1.tipLbl)!);
  }
}
