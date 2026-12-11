/**
 * @file geometry-prompt-constructions-auto-enricher.ts
 * @description مُثري حتمي ذكي للإنشاءات الهندسية الناقصة في أشكال `quadrilateral` و `triangle` و `geometry_scene`:
 * إذا أرسل النموذج شكلاً أساسياً ناقصاً (مثل مستطيل ABCD فارغ في سؤال 34 أو مثلث بدون ضلع EC في سؤال 32)
 * يقرأ المنتصفات، النقاط على الأضلاع، الأعمدة، والمثلثات/القطع المذكورة في النص ويرسمها بدقة هندسية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import { geomPairKey, splitCollinearSegmentsByWantedEdges } from "./structured-geometry-segment-splitter-helper";
import { parseNumericLabel } from "../geometry-engine/verification/figure-vector-measure-helpers";

export const MODULE_ID_GEOMETRY_PROMPT_CONSTRUCTIONS_AUTO_ENRICHER =
  "geometry_prompt_constructions_auto_enricher" as const;

const r3 = (n: number): number => Number(n.toFixed(3));

function cleanPromptForConstructions(raw: string): string {
  return toWesternNumeralsSSOT(raw)
    .replace(/\\overline\s*\{([A-Za-z]+)\}/g, "$1")
    .replace(/\\overrightarrow\s*\{([A-Za-z]+)\}/g, "$1")
    .replace(/\\overleftrightarrow\s*\{([A-Za-z]+)\}/g, "$1")
    .replace(/\\(?:triangle|Delta)\s*/g, "△")
    .replace(/\\angle\s*/g, "∠")
    .replace(/\\perp\s*/g, " ⊥ ")
    .replace(/\\in\s*/g, " ∈ ")
    .replace(/\\cong\s*/g, " ≅ ")
    .replace(/[\\${}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function enrichMissingConstructionsFromPrompt(
  figure: CanonicalGeometryFigureIR,
  contextPromptArabic?: string
): CanonicalGeometryFigureIR {
  if (!contextPromptArabic || figure.rawSvgMarkup || figure.vertices.length < 3) {
    return figure;
  }
  const clean = cleanPromptForConstructions(contextPromptArabic);
  const vertices: CanonicalVertexNode[] = figure.vertices.map((v) => ({ ...v }));
  const segments: CanonicalSegmentNode[] = figure.segments.map((s) => ({ ...s }));
  const angles: CanonicalAngleNode[] = figure.angles.map((a) => ({ ...a }));
  const posMap = new Map<string, Point2DCoordinate>(vertices.map((v) => [v.id, v.position]));
  const labelToId = new Map<string, string>();
  for (const v of vertices) {
    const lbl = (v.label || "").trim().toUpperCase();
    if (lbl && !labelToId.has(lbl)) labelToId.set(lbl, v.id);
  }
  if (figure.vertices.some((v) => v.id.startsWith("L_") || v.id.startsWith("R_"))) {
    return figure;
  }

  const wantedCollinear = new Set<string>();
  const addVertex = (id: string, pos: Point2DCoordinate) => {
    if (labelToId.has(id) || posMap.has(id)) return;
    labelToId.set(id, id);
    posMap.set(id, pos);
    vertices.push({ id, label: id, position: pos });
  };
  const hasSeg = (a: string, b: string) =>
    segments.some((s) => geomPairKey(s.fromVertexId, s.toVertexId) === geomPairKey(a, b));
  const addSeg = (a: string, b: string, opts: Partial<CanonicalSegmentNode> = {}) => {
    if (!a || !b || a === b || !posMap.has(a) || !posMap.has(b) || hasSeg(a, b)) return;
    segments.push({ id: `${figure.figureId}_cseg_${a}${b}_${segments.length}`, fromVertexId: a, toVertexId: b, ...opts });
  };

  // 1. النقاط المنتصفة: O منتصف AD
  for (const m of clean.matchAll(/\b([A-Z])\s+منتصف\s+(?:كل\s+من\s+)?([A-Z]{2})(?:\s*و\s*([A-Z]{2}))?/g)) {
    const mid = m[1];
    for (const segName of [m[2], m[3]].filter(Boolean) as string[]) {
      const a = labelToId.get(segName[0]), b = labelToId.get(segName[1]);
      if (!a || !b || labelToId.has(mid)) continue;
      const pa = posMap.get(a)!, pb = posMap.get(b)!;
      addVertex(mid, { x: r3((pa.x + pb.x) / 2), y: r3((pa.y + pb.y) / 2) });
      wantedCollinear.add(geomPairKey(a, mid));
      wantedCollinear.add(geomPairKey(mid, b));
    }
  }

  // 2. نقطة على ضلع: E ∈ CD (مع طول مثل DE = 9 سم)
  for (const m of clean.matchAll(/\b([A-Z])\s*∈\s*([A-Z]{2})\b/g)) {
    const ptLbl = m[1], edge = m[2];
    const a = labelToId.get(edge[0]), b = labelToId.get(edge[1]);
    if (!a || !b || labelToId.has(ptLbl)) continue;
    const pa = posMap.get(a)!, pb = posMap.get(b)!;
    let ratio = 0.42;
    let fromEnd = a;
    let labelTargetEdge: { seg: string; val: string } | null = null;
    const lenMatch = clean.match(new RegExp(`\\b(${ptLbl}[${a}${b}]|[${a}${b}]${ptLbl})\\s*=\\s*(\\d+(?:\\.\\d+)?)`));
    if (lenMatch) {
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
        labelTargetEdge = { seg: eName, val: lenMatch[2] };
      }
    }
    const pStart = posMap.get(fromEnd)!, pOther = posMap.get(fromEnd === a ? b : a)!;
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

  // 3. مسقط عمود من رأس على ضلع مقابل: BD ⊥ AC
  for (const m of clean.matchAll(/\b([A-Z]{2})\s*⊥\s*([A-Z]{2})\b/g)) {
    const [, perp, base] = m;
    const b1 = labelToId.get(base[0]), b2 = labelToId.get(base[1]);
    if (!b1 || !b2) continue;
    const missingEnd = !labelToId.has(perp[0]) && labelToId.has(perp[1]) ? perp[0] : !labelToId.has(perp[1]) && labelToId.has(perp[0]) ? perp[1] : null;
    if (!missingEnd) continue;
    const apexId = labelToId.get(missingEnd === perp[0] ? perp[1] : perp[0])!;
    const pApex = posMap.get(apexId)!, pa = posMap.get(b1)!, pb = posMap.get(b2)!;
    const dx = pb.x - pa.x, dy = pb.y - pa.y, lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-4) continue;
    const t = ((pApex.x - pa.x) * dx + (pApex.y - pa.y) * dy) / lenSq;
    if (t > 0.08 && t < 0.92) {
      addVertex(missingEnd, { x: r3(pa.x + t * dx), y: r3(pa.y + t * dy) });
      wantedCollinear.add(geomPairKey(b1, missingEnd));
      wantedCollinear.add(geomPairKey(missingEnd, b2));
      addSeg(apexId, missingEnd);
      angles.push({ id: `${figure.figureId}_cperp_${missingEnd}`, vertexId: missingEnd, arm1VertexId: apexId, arm2VertexId: b1, isRightAngle: true, degrees: 90 });
    }
  }

  if (wantedCollinear.size > 0) {
    splitCollinearSegmentsByWantedEdges({ figureId: figure.figureId, prefix: "csplit", segments, posMap, wantedEdges: wantedCollinear });
  }

  // 4. المثلثات الداخلية المذكورة (مثل △BOE) والقطع المذكورة في مساواة صريحة (مثل AC = EC)
  for (const m of clean.matchAll(/△\s*([A-Z]{3})\b/g)) {
    const [x, y, z] = [labelToId.get(m[1][0]), labelToId.get(m[1][1]), labelToId.get(m[1][2])];
    if (x && y && z) { addSeg(x, y); addSeg(y, z); addSeg(z, x); }
  }
  for (const m of clean.matchAll(/\b([A-Z]{2})\s*[=≅]\s*([A-Z]{2})\b/g)) {
    for (const pair of [m[1], m[2]]) {
      const u = labelToId.get(pair[0]), v = labelToId.get(pair[1]);
      if (u && v) addSeg(u, v);
    }
  }

  return { ...figure, vertices, segments, angles };
}
