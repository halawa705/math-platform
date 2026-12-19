/**
 * @file geometry-prompt-constructions-auto-enricher.ts
 * @description مُثري حتمي ذكي للإنشاءات الهندسية الناقصة انطلاقاً من «المعطيات» فقط (مع استبعاد المطلوب إثباته):
 * يعالج المنتصفات المفردة والمتعددة، النقاط على الأضلاع بنسبها، امتداد الأشعة، الأعمدة مع رسم القاعدة،
 * المنصّفات والتوازي والتقاطعات، والقطع المطلوبة والأطوال الناقصة على الرسم بدقة هندسية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 245 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { geomPairKey, splitCollinearSegmentsByWantedEdges } from "./structured-geometry-segment-splitter-helper";
import { parseNumericLabel } from "../geometry-engine/verification/figure-vector-measure-helpers";
import {
  applyMultiMidpointsAndPolygonAttachments,
  type ConstructionMutatorContext,
} from "./geometry-prompt-polygon-attachments-helper";
import {
  applyRayParallelIntersectionAndBisectorConstructions,
  cleanPromptPreservingRayTags,
  extractGeometryAskedClause,
  extractGeometryGivensClause,
} from "./geometry-prompt-givens-and-rays-helper";

export const MODULE_ID_GEOMETRY_PROMPT_CONSTRUCTIONS_AUTO_ENRICHER =
  "geometry_prompt_constructions_auto_enricher" as const;

const r3 = (n: number): number => Number(n.toFixed(3));

export function enrichMissingConstructionsFromPrompt(
  figure: CanonicalGeometryFigureIR,
  contextPromptArabic?: string
): CanonicalGeometryFigureIR {
  if (!contextPromptArabic || figure.rawSvgMarkup || figure.vertices.length < 3) {
    return figure;
  }
  if (figure.vertices.some((v) => v.id.startsWith("L_") || v.id.startsWith("R_"))) {
    return figure;
  }

  const rawGivens = extractGeometryGivensClause(contextPromptArabic);
  const rawAsked = extractGeometryAskedClause(contextPromptArabic);
  const cleanWithRays = cleanPromptPreservingRayTags(rawGivens);
  const cleanGivens = cleanWithRays.replace(/RAY\(([A-Z]{2})\)/g, "$1");
  const cleanAsked = cleanPromptPreservingRayTags(rawAsked).replace(/RAY\(([A-Z]{2})\)/g, "$1");

  const vertices: CanonicalVertexNode[] = figure.vertices.map((v) => ({ ...v }));
  const segments: CanonicalSegmentNode[] = figure.segments.map((s) => ({ ...s }));
  const angles: CanonicalAngleNode[] = figure.angles.map((a) => ({ ...a }));
  const posMap = new Map<string, Point2DCoordinate>(vertices.map((v) => [v.id, v.position]));
  const labelToId = new Map<string, string>();
  for (const v of vertices) {
    const lbl = (v.label || "").trim().toUpperCase();
    if (lbl && !labelToId.has(lbl)) labelToId.set(lbl, v.id);
  }

  const wantedCollinear = new Set<string>();
  const addVertex = (id: string, pos: Point2DCoordinate, hideDot = false) => {
    if (labelToId.has(id) || posMap.has(id)) return;
    for (const existing of posMap.values()) {
      if (Math.hypot(existing.x - pos.x, existing.y - pos.y) < 0.12) return;
    }
    labelToId.set(id, id);
    posMap.set(id, pos);
    vertices.push({ id, label: id, position: pos, ...(hideDot ? { hideVertexDot: true } : {}) });
  };
  const hasSeg = (a: string, b: string) =>
    segments.some((s) => geomPairKey(s.fromVertexId, s.toVertexId) === geomPairKey(a, b));
  const addSeg = (a: string, b: string, opts: Partial<CanonicalSegmentNode> = {}) => {
    if (!a || !b || a === b || !posMap.has(a) || !posMap.has(b) || hasSeg(a, b)) return;
    segments.push({ id: `${figure.figureId}_cseg_${a}${b}_${segments.length}`, fromVertexId: a, toVertexId: b, ...opts });
  };

  const ctx: ConstructionMutatorContext = {
    figureId: figure.figureId,
    vertices,
    segments,
    angles,
    polygons: figure.polygons,
    posMap,
    labelToId,
    wantedCollinear,
    addVertex,
    addSeg,
  };

  // 1. المنتصفات المتعددة والمضلعات المرفقة
  applyMultiMidpointsAndPolygonAttachments(ctx, cleanGivens);

  // 2. النقاط المنتصفة المفردة: O منتصف AD / D منتصف AM (مع ضمان رسم الضلع المضيف حتى لا تطفو النقطة)
  for (const m of cleanGivens.matchAll(/\b([A-Z])\s+منتصف\s+(?:كل\s+من\s+)?([A-Z]{2})(?:\s*و\s*([A-Z]{2}))?/g)) {
    const mid = m[1];
    for (const segName of [m[2], m[3]].filter(Boolean) as string[]) {
      const a = labelToId.get(segName[0]), b = labelToId.get(segName[1]);
      if (!a || !b) continue;
      addSeg(a, b);
      if (!labelToId.has(mid)) {
        const pa = posMap.get(a)!, pb = posMap.get(b)!;
        addVertex(mid, { x: r3((pa.x + pb.x) / 2), y: r3((pa.y + pb.y) / 2) });
      }
      wantedCollinear.add(geomPairKey(a, mid));
      wantedCollinear.add(geomPairKey(mid, b));
    }
  }

  // 3. نقطة داخل ضلع (فقط ∈ قطعة وليست RAY): E ∈ BC، N ∈ BM بحيث BN = 2 NM
  for (const m of cleanWithRays.matchAll(/\b([A-Z])\s*∈\s*([A-Z]{2})\b/g)) {
    const ptLbl = m[1], edge = m[2];
    const a = labelToId.get(edge[0]), b = labelToId.get(edge[1]);
    if (!a || !b || labelToId.has(ptLbl)) continue;
    const pa = posMap.get(a)!, pb = posMap.get(b)!;
    let ratio = 0.42;
    let fromEnd = a;
    let labelTargetEdge: { val: string } | null = null;

    // نسبة مثل BN = 2 NM أو تساوي قطعتين مثل EA = EB (حيث E ∈ AD)
    const ratioM = cleanGivens.match(new RegExp(`\\b(${a}${ptLbl}|${ptLbl}${a})\\s*=\\s*(\\d+(?:\\.\\d+)?)\\s*(${ptLbl}${b}|${b}${ptLbl})\\b`));
    const lenMatch = cleanGivens.match(new RegExp(`\\b(${ptLbl}[${a}${b}]|[${a}${b}]${ptLbl})\\s*=\\s*(\\d+(?:\\.\\d+)?)`));
    const eqOtherM = cleanGivens.match(new RegExp(`\\b(${ptLbl}[${a}${b}]|[${a}${b}]${ptLbl})\\s*=\\s*(${ptLbl}[A-Z]|[A-Z]${ptLbl})\\b`));
    if (ratioM) {
      const k = Number(ratioM[2]);
      if (k > 0) ratio = Math.max(0.15, Math.min(0.85, k / (k + 1)));
    } else if (lenMatch) {
      const eName = lenMatch[1], numVal = Number(lenMatch[2]);
      const anchor = eName[0] === ptLbl ? eName[1] : eName[0];
      const hostSeg = segments.find((s) => geomPairKey(s.fromVertexId, s.toVertexId) === geomPairKey(a, b));
      let hostLen = parseNumericLabel(hostSeg?.lengthLabel?.value);
      if (!hostLen) {
        const opp = segments.find((s) => s.lengthLabel?.value && Math.abs((posMap.get(s.toVertexId)!.x - posMap.get(s.fromVertexId)!.x) * (pb.y - pa.y) - (posMap.get(s.toVertexId)!.y - posMap.get(s.fromVertexId)!.y) * (pb.x - pa.x)) < 0.05);
        hostLen = parseNumericLabel(opp?.lengthLabel?.value);
      }
      if (hostLen && hostLen > numVal && numVal > 0) {
        ratio = Math.max(0.18, Math.min(0.82, numVal / hostLen));
        fromEnd = anchor;
        labelTargetEdge = { val: lenMatch[2] };
      }
    } else if (eqOtherM) {
      const anchorLbl = eqOtherM[1][0] === ptLbl ? eqOtherM[1][1] : eqOtherM[1][0];
      const otherLbl = eqOtherM[2][0] === ptLbl ? eqOtherM[2][1] : eqOtherM[2][0];
      const anchorId = labelToId.get(anchorLbl);
      const otherId = labelToId.get(otherLbl);
      if (anchorId && otherId && otherId !== a && otherId !== b) {
        const pAnc = posMap.get(anchorId)!, pOth = posMap.get(otherId)!;
        const pEnd = posMap.get(anchorId === a ? b : a)!;
        const ux = pEnd.x - pAnc.x, uy = pEnd.y - pAnc.y;
        const wx = pOth.x - pAnc.x, wy = pOth.y - pAnc.y;
        const denom = 2 * (ux * wx + uy * wy);
        if (Math.abs(denom) > 1e-4) {
          const tEq = (wx * wx + wy * wy) / denom;
          if (tEq > 0.14 && tEq < 0.86) { ratio = tEq; fromEnd = anchorId; }
        }
      }
    } else {
      const trigM = cleanGivens.match(new RegExp(`∠\\s*([A-Z])${a}${ptLbl}\\s*\\)\\s*=\\s*(30|45|60)`));
      if (trigM) ratio = trigM[2] === "30" ? 0.577 : trigM[2] === "45" ? 0.82 : 0.72;
    }

    const pStart = posMap.get(fromEnd)!, pOther = posMap.get(fromEnd === a ? b : a)!;
    addSeg(a, b);
    addVertex(ptLbl, { x: r3(pStart.x + (pOther.x - pStart.x) * ratio), y: r3(pStart.y + (pOther.y - pStart.y) * ratio) });
    wantedCollinear.add(geomPairKey(a, ptLbl));
    wantedCollinear.add(geomPairKey(ptLbl, b));
    if (labelTargetEdge) {
      splitCollinearSegmentsByWantedEdges({ figureId: figure.figureId, prefix: "cs", segments, posMap, wantedEdges: wantedCollinear });
      const idx = segments.findIndex((s) => geomPairKey(s.fromVertexId, s.toVertexId) === geomPairKey(fromEnd, ptLbl));
      if (idx !== -1 && !segments[idx].lengthLabel) {
        segments[idx] = { ...segments[idx], lengthLabel: { value: labelTargetEdge.val, unit: "سم", labelKind: "given" } };
      }
    }
  }

  // 4. الأشعة، التوازي، التقاطعات ومنصفات الزوايا (من المعطيات فقط)
  applyRayParallelIntersectionAndBisectorConstructions(ctx, cleanWithRays);

  // 5. مسقط عمود من رأس على ضلع مقابل من المعطيات فقط (مثل DF ⊥ AE أو ME ⊥ DC) مع رسم القاعدة أولاً
  for (const m of cleanGivens.matchAll(/\b([A-Z]{2})\s*⊥\s*([A-Z]{2})\b/g)) {
    const [, perp, base] = m;
    const b1 = labelToId.get(base[0]), b2 = labelToId.get(base[1]);
    if (!b1 || !b2) continue;
    addSeg(b1, b2);
    const p0 = labelToId.get(perp[0]), p1 = labelToId.get(perp[1]);
    if (p0 && p1) { addSeg(p0, p1); continue; }
    const missingEnd = !p0 && p1 ? perp[0] : !p1 && p0 ? perp[1] : null;
    if (!missingEnd) continue;
    const apexId = labelToId.get(missingEnd === perp[0] ? perp[1] : perp[0])!;
    const pApex = posMap.get(apexId)!, pa = posMap.get(b1)!, pb = posMap.get(b2)!;
    const dx = pb.x - pa.x, dy = pb.y - pa.y, lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-4) continue;
    const t = ((pApex.x - pa.x) * dx + (pApex.y - pa.y) * dy) / lenSq;
    if (t > 0.04 && t < 0.96) {
      addVertex(missingEnd, { x: r3(pa.x + t * dx), y: r3(pa.y + t * dy) });
      wantedCollinear.add(geomPairKey(b1, missingEnd));
      wantedCollinear.add(geomPairKey(missingEnd, b2));
      addSeg(apexId, missingEnd);
      angles.push({
        id: `${figure.figureId}_cperp_${missingEnd}`,
        vertexId: missingEnd,
        arm1VertexId: apexId,
        arm2VertexId: t > 0.5 ? b1 : b2,
        isRightAngle: true,
        degrees: 90,
      });
    }
  }

  if (wantedCollinear.size > 0) {
    splitCollinearSegmentsByWantedEdges({ figureId: figure.figureId, prefix: "csplit", segments, posMap, wantedEdges: wantedCollinear });
  }

  // 6. توصيل المثلثات والقطع الصريحة في المعطيات أو السؤال المطلوب (مثل أوجد طول ED / طول القلم EF / △BOE)
  for (const m of `${cleanGivens} ${cleanAsked}`.matchAll(/△\s*([A-Z]{3})\b/g)) {
    const [x, y, z] = [labelToId.get(m[1][0]), labelToId.get(m[1][1]), labelToId.get(m[1][2])];
    if (x && y && z) { addSeg(x, y); addSeg(y, z); addSeg(z, x); }
  }
  for (const m of cleanGivens.matchAll(/\b([A-Z]{2})\s*(?:[=≅⊥]|\/\/|يوازي)\s*([A-Z]{2})\b/g)) {
    for (const pair of [m[1], m[2]]) {
      const u = labelToId.get(pair[0]), v = labelToId.get(pair[1]);
      if (u && v) addSeg(u, v);
    }
  }
  for (const m of cleanAsked.matchAll(/(?:طول(?:\s+(?:القلم|القطعة|الضلع))?|مسافة|قطر)\s+([A-Z]{2})\b/g)) {
    const u = labelToId.get(m[1][0]), v = labelToId.get(m[1][1]);
    if (u && v) addSeg(u, v);
  }

  // 7. إضافة الأطوال المعطاة المفقودة على القطع القائمة (بحارس المقياس والترتيب لمنع أي انحراف تخطيطي)
  const segDrawLen = (s: CanonicalSegmentNode): number => {
    const p1 = posMap.get(s.fromVertexId), p2 = posMap.get(s.toVertexId);
    return p1 && p2 ? Math.hypot(p2.x - p1.x, p2.y - p1.y) : 0;
  };
  const existingScaled = segments
    .map((s) => ({ num: parseNumericLabel(s.lengthLabel?.value), drawn: segDrawLen(s) }))
    .filter((x): x is { num: number; drawn: number } => x.num !== null && x.num > 0 && x.drawn > 1e-3);
  const fitsExistingScaleAndOrder = (numVal: number, drawnTarget: number): boolean => {
    if (drawnTarget <= 1e-3) return false;
    if (existingScaled.length === 0) return true;
    const ratios = existingScaled.map((e) => e.num / e.drawn).sort((a, b) => a - b);
    const medRatio = ratios[Math.floor(ratios.length / 2)];
    if (Math.abs((numVal / drawnTarget) / medRatio - 1) > 0.14) return false;
    return existingScaled.every((e) =>
      (numVal <= e.num + 1e-3 || drawnTarget > e.drawn * 1.02) &&
      (numVal >= e.num - 1e-3 || drawnTarget < e.drawn * 0.98)
    );
  };
  for (const m of cleanGivens.matchAll(/\b([A-Z]{2})\s*=\s*(\d+(?:\.\d+)?)\s*(سم|مم|م|وحدة|قدماً?)?/g)) {
    const before = m.index && m.index > 0 ? cleanGivens.slice(Math.max(0, m.index - 6), m.index) : "";
    const afterIdx = (m.index ?? 0) + m[0].length;
    const after = cleanGivens.slice(afterIdx, afterIdx + 6);
    if (/[+\-−:/]/.test(before) || /^\s*[:/]/.test(after)) continue;
    const numVal = Number(m[2]);
    if (!Number.isFinite(numVal) || numVal <= 0) continue;
    const u = labelToId.get(m[1][0]), v = labelToId.get(m[1][1]);
    if (!u || !v) continue;
    const pk = geomPairKey(u, v);
    const idx = segments.findIndex((s) => geomPairKey(s.fromVertexId, s.toVertexId) === pk);
    if (idx !== -1 && !segments[idx].lengthLabel) {
      const drawn = segDrawLen(segments[idx]);
      if (fitsExistingScaleAndOrder(numVal, drawn)) {
        segments[idx] = {
          ...segments[idx],
          lengthLabel: { value: m[2], ...(m[3] ? { unit: m[3] } : { unit: "سم" }), labelKind: "given" },
        };
        existingScaled.push({ num: numVal, drawn });
      }
    }
  }

  return { ...figure, vertices, segments, angles };
}
