/**
 * @file geometry-prompt-markings-auto-enricher.ts
 * @description مُثري حتمي ذكي للعلامات الهندسية المفقودة انطلاقاً من «المعطيات» فقط (مع استبعاد المطلوب إثباته):
 * يضيف شرطات التساوي، أسهم التوازي، أقواس التنصيف، مربعات الزوايا القائمة، وقياسات الزوايا الحادة/المنفرجة المفقودة
 * مع حارس تطابق هندسي يمنع أي تعارض مع بوابة التحقق.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 245 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import { acceptableAngleRangeDegrees } from "../geometry-engine/verification/verify-angle-degrees-rule";
import { geomPairKey, splitCollinearSegmentsByWantedEdges } from "./structured-geometry-segment-splitter-helper";
import { cleanPromptPreservingRayTags, extractGeometryGivensClause } from "./geometry-prompt-givens-and-rays-helper";

export const MODULE_ID_GEOMETRY_PROMPT_MARKINGS_AUTO_ENRICHER =
  "geometry_prompt_markings_auto_enricher" as const;

const dist = (a: Point2DCoordinate, b: Point2DCoordinate): number => Math.hypot(b.x - a.x, b.y - a.y);

function segDrawnLen(s: CanonicalSegmentNode, posMap: ReadonlyMap<string, Point2DCoordinate>): number {
  const pa = posMap.get(s.fromVertexId), pb = posMap.get(s.toVertexId);
  return pa && pb ? dist(pa, pb) : 0;
}

function angleDeg(v: Point2DCoordinate, a1: Point2DCoordinate, a2: Point2DCoordinate): number {
  const u1x = a1.x - v.x, u1y = a1.y - v.y, u2x = a2.x - v.x, u2y = a2.y - v.y;
  const l1 = Math.hypot(u1x, u1y), l2 = Math.hypot(u2x, u2y);
  if (l1 < 1e-4 || l2 < 1e-4) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, (u1x * u2x + u1y * u2y) / (l1 * l2)))) * 180) / Math.PI;
}

function areSegmentsParallel(
  s1: CanonicalSegmentNode,
  s2: CanonicalSegmentNode,
  posMap: ReadonlyMap<string, Point2DCoordinate>
): boolean {
  const a1 = posMap.get(s1.fromVertexId), b1 = posMap.get(s1.toVertexId);
  const a2 = posMap.get(s2.fromVertexId), b2 = posMap.get(s2.toVertexId);
  if (!a1 || !b1 || !a2 || !b2) return false;
  const dx1 = b1.x - a1.x, dy1 = b1.y - a1.y, dx2 = b2.x - a2.x, dy2 = b2.y - a2.y;
  const l1 = Math.hypot(dx1, dy1), l2 = Math.hypot(dx2, dy2);
  return l1 >= 1e-4 && l2 >= 1e-4 && Math.abs(dx1 * dy2 - dy1 * dx2) / (l1 * l2) <= 0.018;
}

function resolveArmsForVertex(
  vId: string,
  segments: readonly CanonicalSegmentNode[],
  polygons: readonly (readonly string[])[] | undefined,
  posMap: ReadonlyMap<string, Point2DCoordinate>
): readonly [string, string] | null {
  for (const poly of polygons ?? []) {
    const idx = poly.indexOf(vId);
    if (idx !== -1 && poly.length >= 3) {
      return [poly[(idx - 1 + poly.length) % poly.length], poly[(idx + 1) % poly.length]];
    }
  }
  const nbs = Array.from(new Set(segments.filter((s) => s.fromVertexId === vId || s.toVertexId === vId).map((s) => (s.fromVertexId === vId ? s.toVertexId : s.fromVertexId)))).filter((id) => posMap.has(id));
  return nbs.length >= 2 ? [nbs[0], nbs[1]] : null;
}

export function enrichGeometryFigureMarkingsFromPrompt(
  figure: CanonicalGeometryFigureIR,
  contextPromptArabic?: string,
  options?: { readonly skipCollinearSplit?: boolean }
): CanonicalGeometryFigureIR {
  if (!contextPromptArabic || figure.rawSvgMarkup || figure.vertices.length < 3) return figure;

  const givensRaw = extractGeometryGivensClause(contextPromptArabic);
  const clean = cleanPromptPreservingRayTags(givensRaw).replace(/RAY\(([A-Z]{2})\)/g, "$1");
  const posMap = new Map<string, Point2DCoordinate>(figure.vertices.map((v) => [v.id, v.position]));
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

  // 1. المنتصفات المفردة والمزدوجة والمتعددة
  for (const m of clean.matchAll(/\b([A-Z])\s+منتصف\s+(?:كل\s+من\s+)?([A-Z]{2})(?:\s*و\s*([A-Z]{2}))?/g)) {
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
  for (const m of clean.matchAll(/\b([A-Z])\s*[،,و]\s*([A-Z])\s+منتصفا\s+(?:كل\s+من\s+)?([A-Z]{2})\s*[،,و]\s*([A-Z]{2})/g)) {
    for (const [mid, segName] of [[m[1], m[3]], [m[2], m[4]]] as const) {
      const a = segName[0], b = segName[1];
      if (a && b && mid !== a && mid !== b) {
        wantedMidEdges.add(geomPairKey(a, mid));
        wantedMidEdges.add(geomPairKey(mid, b));
        equalGroups.push([`${a}${mid}`, `${mid}${b}`]);
      }
    }
  }
  if (wantedMidEdges.size > 0 && !options?.skipCollinearSplit) {
    splitCollinearSegmentsByWantedEdges({ figureId: figure.figureId, prefix: "emid", segments, posMap, wantedEdges: wantedMidEdges });
  }

  const findSegsByEdgeName = (edge: string): number[] => {
    if (edge.length !== 2) return [];
    const target = geomPairKey(edge[0], edge[1]);
    return segments.reduce<number[]>((acc, s, idx) => {
      const l1 = idToLabel.get(s.fromVertexId), l2 = idToLabel.get(s.toVertexId);
      if (l1 && l2 && geomPairKey(l1, l2) === target) acc.push(idx);
      return acc;
    }, []);
  };

  // 2. التساوي بين القطع والمثلث المتساوي الأضلاع
  for (const m of clean.matchAll(/△\s*([A-Z]{3})\s*متساوي\s*الأضلاع/g)) {
    const [a, b, c] = m[1].split("");
    if (a && b && c) equalGroups.push([`${a}${b}`, `${b}${c}`, `${a}${c}`]);
  }
  for (const m of clean.replace(/[()،,;]/g, " ").matchAll(/\b([A-Z]{2}(?:\s*[=≅]\s*[A-Z]{2})+)\b/g)) {
    const parts = m[1].split(/\s*[=≅]\s*/).map((p) => p.trim()).filter((p) => /^[A-Z]{2}$/.test(p));
    if (parts.length >= 2) equalGroups.push(parts);
  }
  let nextTick = Math.max(1, segments.reduce((mx, s) => Math.max(mx, s.tickMarks ?? 0), 0) + 1);
  for (const grp of equalGroups) {
    if (nextTick > 3) break;
    const matched = Array.from(new Set(grp.flatMap((e) => findSegsByEdgeName(e))));
    if (matched.length < 2 || matched.some((i) => segments[i].tickMarks)) continue;
    const lens = matched.map((i) => segDrawnLen(segments[i], posMap)).filter((l) => l > 0);
    if (lens.length === matched.length && Math.min(...lens) > 0 && Math.max(...lens) / Math.min(...lens) <= 1.03) {
      const tick = nextTick as 1 | 2 | 3;
      matched.forEach((i) => { segments[i] = { ...segments[i], tickMarks: tick }; });
      nextTick++;
    }
  }

  // 3. التوازي الصريح (مع نشر السهم الموجود لأحد الضلعين تلقائياً للضلع المقابل عند نقصانه)
  let nextArrow = Math.max(1, segments.reduce((mx, s) => Math.max(mx, s.parallelArrows ?? 0), 0) + 1);
  for (const m of clean.matchAll(/\b([A-Z]{2})\s*(?:\/\/|يوازي)\s*([A-Z]{2})\b/g)) {
    const idx1 = findSegsByEdgeName(m[1])[0], idx2 = findSegsByEdgeName(m[2])[0];
    if (idx1 === undefined || idx2 === undefined || idx1 === idx2) continue;
    const arr1 = segments[idx1].parallelArrows;
    const arr2 = segments[idx2].parallelArrows;
    if (arr1 && arr2) continue;
    if (!areSegmentsParallel(segments[idx1], segments[idx2], posMap)) continue;
    const existingArr = arr1 ?? arr2;
    if (existingArr) {
      if (!arr1) segments[idx1] = { ...segments[idx1], parallelArrows: existingArr };
      if (!arr2) segments[idx2] = { ...segments[idx2], parallelArrows: existingArr };
      continue;
    }
    if (nextArrow > 2) break;
    const arr = nextArrow as 1 | 2;
    segments[idx1] = { ...segments[idx1], parallelArrows: arr };
    segments[idx2] = { ...segments[idx2], parallelArrows: arr };
    nextArrow++;
  }

  // 4. منصفات الزوايا
  for (const m of clean.matchAll(/\b([A-Z]{2})\s+ينصف\s+∠?\s*([A-Z]{1,3})\b/g)) {
    const ray = m[1], ang = m[2];
    const vLbl = ang.length === 3 ? ang[1] : ang[0];
    const otherLbl = ray[0] === vLbl ? ray[1] : ray[1] === vLbl ? ray[0] : "";
    const vId = labelToIds.get(vLbl)?.[0], oId = otherLbl ? labelToIds.get(otherLbl)?.[0] : undefined;
    if (!vId || !oId) continue;
    const pair = ang.length === 3 ? [labelToIds.get(ang[0])?.[0], labelToIds.get(ang[2])?.[0]] as const : resolveArmsForVertex(vId, segments, figure.polygons, posMap);
    if (!pair?.[0] || !pair[1] || angles.some((a) => a.vertexId === vId && a.arcCount)) continue;
    const nextArc = Math.min(2, angles.reduce((mx, a) => Math.max(mx, a.arcCount ?? 0), 0) + 1) as 1 | 2;
    angles.push(
      { id: `${figure.figureId}_ebis_1_${vId}`, vertexId: vId, arm1VertexId: pair[0], arm2VertexId: oId, arcCount: nextArc },
      { id: `${figure.figureId}_ebis_2_${vId}`, vertexId: vId, arm1VertexId: oId, arm2VertexId: pair[1], arcCount: nextArc }
    );
  }

  // 5. الزوايا القائمة الناقصة من المعطيات (AD ⊥ BC عند D أو m(∠AMC) = 90°) فقط عندما الزاوية قائمة فعلاً
  const tryAddRightAngle = (vId: string, a1Id: string, a2Id: string) => {
    if (angles.some((a) => a.vertexId === vId && a.isRightAngle)) return;
    const pv = posMap.get(vId), p1 = posMap.get(a1Id), p2 = posMap.get(a2Id);
    if (!pv || !p1 || !p2) return;
    if (Math.abs(angleDeg(pv, p1, p2) - 90) <= 1.5) {
      angles.push({ id: `${figure.figureId}_ert_${vId}_${angles.length}`, vertexId: vId, arm1VertexId: a1Id, arm2VertexId: a2Id, isRightAngle: true, degrees: 90 });
    }
  };
  for (const m of clean.matchAll(/\b([A-Z]{2})\s*⊥\s*([A-Z]{2})\b/g)) {
    const p1 = labelToIds.get(m[1][0])?.[0], p2 = labelToIds.get(m[1][1])?.[0];
    const b1 = labelToIds.get(m[2][0])?.[0], b2 = labelToIds.get(m[2][1])?.[0];
    if (!p1 || !p2 || !b1 || !b2) continue;
    if (p2 === b1 || p2 === b2) tryAddRightAngle(p2, p1, p2 === b1 ? b2 : b1);
    else if (p1 === b1 || p1 === b2) tryAddRightAngle(p1, p2, p1 === b1 ? b2 : b1);
    else { tryAddRightAngle(p2, p1, b2); tryAddRightAngle(p1, p2, b2); }
  }
  for (const m of clean.matchAll(/\bm\s*\(\s*∠\s*([A-Z]{1,3})\s*\)(?:\s*=\s*m\s*\(\s*∠\s*([A-Z]{1,3})\s*\))*\s*=\s*90\s*°?/g)) {
    for (const k of [m[1], m[2]].filter(Boolean) as string[]) {
      if (k.length === 3) {
        const a1 = labelToIds.get(k[0])?.[0], v = labelToIds.get(k[1])?.[0], a2 = labelToIds.get(k[2])?.[0];
        if (v && a1 && a2) tryAddRightAngle(v, a1, a2);
      } else if (k.length === 1) {
        const v = labelToIds.get(k)?.[0];
        const pair = v ? resolveArmsForVertex(v, segments, figure.polygons, posMap) : null;
        if (v && pair) tryAddRightAngle(v, pair[0], pair[1]);
      }
    }
  }

  // 6. قياسات الزوايا المعطاة المفقودة (مثل m(∠N)=100°، m(∠EBD)=48°، m(∠BAE)=30°)
  for (const m of clean.matchAll(/\bm\s*\(\s*∠\s*([A-Z]{1,3})\s*\)\s*=\s*(\d+(?:\.\d+)?)\s*°?/g)) {
    const k = m[1], degVal = Number(m[2]);
    if (!Number.isFinite(degVal) || Math.abs(degVal - 90) < 0.5 || degVal <= 5 || degVal >= 175) continue;
    let vId: string | undefined, a1Id: string | undefined, a2Id: string | undefined;
    if (k.length === 3) {
      a1Id = labelToIds.get(k[0])?.[0]; vId = labelToIds.get(k[1])?.[0]; a2Id = labelToIds.get(k[2])?.[0];
    } else if (k.length === 1) {
      vId = labelToIds.get(k)?.[0];
      const pair = vId ? resolveArmsForVertex(vId, segments, figure.polygons, posMap) : null;
      if (pair) { [a1Id, a2Id] = pair; }
    }
    if (!vId || !a1Id || !a2Id) continue;
    const armKey = geomPairKey(a1Id, a2Id);
    if (angles.some((a) => a.vertexId === vId && geomPairKey(a.arm1VertexId, a.arm2VertexId) === armKey)) continue;
    if (k.length === 1 && angles.some((a) => a.vertexId === vId)) continue;
    const pv = posMap.get(vId), p1 = posMap.get(a1Id), p2 = posMap.get(a2Id);
    if (!pv || !p1 || !p2) continue;
    const drawn = angleDeg(pv, p1, p2);
    const range = acceptableAngleRangeDegrees(degVal);
    const inExactRange = drawn >= range.min && drawn <= range.max;
    const sameCategory = (degVal < 90 && drawn < 88) || (degVal > 90 && drawn > 92);
    if (sameCategory) {
      angles.push({
        id: `${figure.figureId}_eang_${k}`,
        vertexId: vId,
        arm1VertexId: a1Id,
        arm2VertexId: a2Id,
        ...(inExactRange ? { degrees: degVal } : {}),
        degreesLabel: `${m[2]}°`,
        labelKind: "given",
      });
    }
  }

  return { ...figure, segments, angles };
}
