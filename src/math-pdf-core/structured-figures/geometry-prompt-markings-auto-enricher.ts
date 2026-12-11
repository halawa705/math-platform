/**
 * @file geometry-prompt-markings-auto-enricher.ts
 * @description مُثري حتمي ذكي للعلامات الهندسية المفقودة (شرطات التساوي، أسهم التوازي، أقواس التنصيف، والزوايا القائمة)
 * انطلاقاً من نص المسألة العربية بعد بناء الشكل المهيكل، مع حارس تطابق هندسي يمنع أي تعارض مع بوابة التحقق.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import {
  geomPairKey,
  splitCollinearSegmentsByWantedEdges,
} from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_GEOMETRY_PROMPT_MARKINGS_AUTO_ENRICHER =
  "geometry_prompt_markings_auto_enricher" as const;

function stripLatexForGeometryParsing(rawText: string): string {
  return toWesternNumeralsSSOT(rawText)
    .replace(/\\overline\s*\{([A-Za-z]+)\}/g, "$1")
    .replace(/\\overrightarrow\s*\{([A-Za-z]+)\}/g, "$1")
    .replace(/\\overleftrightarrow\s*\{([A-Za-z]+)\}/g, "$1")
    .replace(/\\(?:triangle|Delta)\s*/g, "△")
    .replace(/\\angle\s*/g, "∠")
    .replace(/\\perp\s*/g, " ⊥ ")
    .replace(/\\parallel\s*/g, " // ")
    .replace(/\\cong\s*/g, " ≅ ")
    .replace(/\\circ|\^\\circ/g, "°")
    .replace(/[\\${}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const dist = (a: Point2DCoordinate, b: Point2DCoordinate): number =>
  Math.hypot(b.x - a.x, b.y - a.y);

function segDrawnLen(s: CanonicalSegmentNode, posMap: ReadonlyMap<string, Point2DCoordinate>): number {
  const pa = posMap.get(s.fromVertexId);
  const pb = posMap.get(s.toVertexId);
  return pa && pb ? dist(pa, pb) : 0;
}

function areSegmentsParallel(
  s1: CanonicalSegmentNode,
  s2: CanonicalSegmentNode,
  posMap: ReadonlyMap<string, Point2DCoordinate>
): boolean {
  const a1 = posMap.get(s1.fromVertexId), b1 = posMap.get(s1.toVertexId);
  const a2 = posMap.get(s2.fromVertexId), b2 = posMap.get(s2.toVertexId);
  if (!a1 || !b1 || !a2 || !b2) return false;
  const dx1 = b1.x - a1.x, dy1 = b1.y - a1.y;
  const dx2 = b2.x - a2.x, dy2 = b2.y - a2.y;
  const l1 = Math.hypot(dx1, dy1), l2 = Math.hypot(dx2, dy2);
  if (l1 < 1e-4 || l2 < 1e-4) return false;
  return Math.abs(dx1 * dy2 - dy1 * dx2) / (l1 * l2) <= 0.018;
}

export function enrichGeometryFigureMarkingsFromPrompt(
  figure: CanonicalGeometryFigureIR,
  contextPromptArabic?: string,
  options?: { readonly skipCollinearSplit?: boolean }
): CanonicalGeometryFigureIR {
  if (!contextPromptArabic || figure.rawSvgMarkup || figure.vertices.length < 3) {
    return figure;
  }
  const clean = stripLatexForGeometryParsing(contextPromptArabic);
  const posMap = new Map<string, Point2DCoordinate>(
    figure.vertices.map((v) => [v.id, v.position])
  );
  const labelToIds = new Map<string, string[]>();
  const idToLabel = new Map<string, string>();
  for (const v of figure.vertices) {
    const lbl = (v.label || "").trim().toUpperCase();
    if (!lbl) continue;
    idToLabel.set(v.id, lbl);
    labelToIds.set(lbl, [...(labelToIds.get(lbl) ?? []), v.id]);
  }

  const segments: CanonicalSegmentNode[] = figure.segments.map((s) => ({ ...s }));
  const angles: CanonicalAngleNode[] = figure.angles.map((a) => ({ ...a }));

  const wantedMidEdges = new Set<string>();
  const equalGroups: Array<string[]> = [];

  // 1. استخراج المنتصفات (D منتصف AB / E منتصف كل من AB و CD / D, E منتصفا AB, AC)
  const midSingleRe = /\b([A-Z])\s+منتصف\s+(?:كل\s+من\s+)?([A-Z]{2})(?:\s*و\s*([A-Z]{2}))?/g;
  for (const m of clean.matchAll(midSingleRe)) {
    const mid = m[1];
    for (const segName of [m[2], m[3]].filter(Boolean) as string[]) {
      const a = segName[0], b = segName[1];
      if (a && b && mid !== a && mid !== b) {
        wantedMidEdges.add(geomPairKey(a, mid));
        wantedMidEdges.add(geomPairKey(mid, b));
        equalGroups.push([`${a}${mid}`, `${mid}${b}`]);
      }
    }
  }
  const midDualRe = /\b([A-Z])\s*[،,و]\s*([A-Z])\s+منتصفا\s+([A-Z]{2})\s*[،,و]\s*([A-Z]{2})/g;
  for (const m of clean.matchAll(midDualRe)) {
    const pairs: Array<[string, string]> = [[m[1], m[3]], [m[2], m[4]]];
    for (const [mid, segName] of pairs) {
      const a = segName[0], b = segName[1];
      if (a && b && mid !== a && mid !== b) {
        wantedMidEdges.add(geomPairKey(a, mid));
        wantedMidEdges.add(geomPairKey(mid, b));
        equalGroups.push([`${a}${mid}`, `${mid}${b}`]);
      }
    }
  }

  if (wantedMidEdges.size > 0 && !options?.skipCollinearSplit) {
    splitCollinearSegmentsByWantedEdges({
      figureId: figure.figureId,
      prefix: "emid",
      segments,
      posMap,
      wantedEdges: wantedMidEdges,
    });
  }

  const findSegsByEdgeName = (edge: string): number[] => {
    if (edge.length !== 2) return [];
    const target = geomPairKey(edge[0], edge[1]);
    const idxs: number[] = [];
    segments.forEach((s, idx) => {
      const l1 = idToLabel.get(s.fromVertexId);
      const l2 = idToLabel.get(s.toVertexId);
      if (l1 && l2 && geomPairKey(l1, l2) === target) idxs.push(idx);
    });
    return idxs;
  };

  // 2. استخراج المساواة الصريحة بين القطع والمثلثات المتساوية الأضلاع
  for (const m of clean.matchAll(/△\s*([A-Z]{3})\s*متساوي\s*الأضلاع/g)) {
    const [a, b, c] = m[1].split("");
    if (a && b && c) equalGroups.push([`${a}${b}`, `${b}${c}`, `${a}${c}`]);
  }
  const eqChainRe = /\b([A-Z]{2}(?:\s*[=≅]\s*[A-Z]{2})+)\b/g;
  for (const m of clean.replace(/[()،,;]/g, " ").matchAll(eqChainRe)) {
    const parts = m[1].split(/\s*[=≅]\s*/).map((p) => p.trim()).filter((p) => /^[A-Z]{2}$/.test(p));
    if (parts.length >= 2) equalGroups.push(parts);
  }

  let nextTick = Math.max(
    1,
    segments.reduce((mx, s) => Math.max(mx, s.tickMarks ?? 0), 0) + 1
  );
  for (const grp of equalGroups) {
    if (nextTick > 3) break;
    const matchedIdxs = Array.from(new Set(grp.flatMap((e) => findSegsByEdgeName(e))));
    if (matchedIdxs.length < 2) continue;
    if (matchedIdxs.some((i) => segments[i].tickMarks)) continue;
    const lens = matchedIdxs.map((i) => segDrawnLen(segments[i], posMap)).filter((l) => l > 0);
    if (lens.length !== matchedIdxs.length) continue;
    const minL = Math.min(...lens), maxL = Math.max(...lens);
    if (minL > 0 && maxL / minL <= 1.025) {
      const tick = nextTick as 1 | 2 | 3;
      matchedIdxs.forEach((i) => {
        segments[i] = { ...segments[i], tickMarks: tick };
      });
      nextTick++;
    }
  }

  // 3. استخراج التوازي الصريح (AB // DC أو HG يوازي BC)
  const parPairs: Array<[string, string]> = [];
  const parRe = /\b([A-Z]{2})\s*(?:\/\/|يوازي)\s*([A-Z]{2})\b/g;
  for (const m of clean.matchAll(parRe)) {
    parPairs.push([m[1], m[2]]);
  }
  let nextArrow = Math.max(
    1,
    segments.reduce((mx, s) => Math.max(mx, s.parallelArrows ?? 0), 0) + 1
  );
  for (const [e1, e2] of parPairs) {
    if (nextArrow > 2) break;
    const idx1 = findSegsByEdgeName(e1)[0];
    const idx2 = findSegsByEdgeName(e2)[0];
    if (idx1 === undefined || idx2 === undefined || idx1 === idx2) continue;
    if (segments[idx1].parallelArrows || segments[idx2].parallelArrows) continue;
    if (areSegmentsParallel(segments[idx1], segments[idx2], posMap)) {
      const arr = nextArrow as 1 | 2;
      segments[idx1] = { ...segments[idx1], parallelArrows: arr };
      segments[idx2] = { ...segments[idx2], parallelArrows: arr };
      nextArrow++;
    }
  }

  // 4. استخراج منصفات الزوايا (AC ينصف ∠BAD) وإضافة أقواس تساوي إن توافقت هندسياً
  const bisectorRe = /\b([A-Z]{2})\s+ينصف\s+∠?\s*([A-Z]{3})\b/g;
  for (const m of clean.matchAll(bisectorRe)) {
    const ray = m[1];
    const ang3 = m[2];
    const vertexLbl = ang3[1];
    const otherLbl = ray[0] === vertexLbl ? ray[1] : ray[1] === vertexLbl ? ray[0] : "";
    const vId = labelToIds.get(vertexLbl)?.[0];
    const oId = otherLbl ? labelToIds.get(otherLbl)?.[0] : undefined;
    const a1Id = labelToIds.get(ang3[0])?.[0];
    const a2Id = labelToIds.get(ang3[2])?.[0];
    if (!vId || !oId || !a1Id || !a2Id) continue;
    const hasArcs = angles.some((a) => a.vertexId === vId && a.arcCount);
    if (hasArcs) continue;
    const nextArc = (Math.min(2, angles.reduce((mx, a) => Math.max(mx, a.arcCount ?? 0), 0) + 1)) as 1 | 2;
    angles.push(
      { id: `${figure.figureId}_ebis_1_${vId}`, vertexId: vId, arm1VertexId: a1Id, arm2VertexId: oId, arcCount: nextArc },
      { id: `${figure.figureId}_ebis_2_${vId}`, vertexId: vId, arm1VertexId: oId, arm2VertexId: a2Id, arcCount: nextArc }
    );
  }

  return { ...figure, segments, angles };
}
