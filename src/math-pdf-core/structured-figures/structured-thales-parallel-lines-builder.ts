/**
 * @file structured-thales-parallel-lines-builder.ts
 * @description الباني الحتمي لنظرية طاليس وتطبيقات التوازي (مستقيمات متوازية متعددة يقطعها قاطع أو قاطعان)
 * بأسلوب الكتب المدرسية المصرية مع شرطات التساوي وأطوال الأجزاء دون أي زاوية وهمية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 150 سطراً).
 */

import type {
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { ParallelTransversalFigureSpec } from "./structured-figure-spec-ssot";
import {
  annotateSegmentsTicksParallelAndLabels,
  geomPairKey,
} from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_STRUCTURED_THALES_PARALLEL_LINES_BUILDER =
  "structured_thales_parallel_lines_builder" as const;

const r3 = (n: number): number => Number(n.toFixed(3));

export function buildStructuredThalesParallelLinesIR(
  spec: ParallelTransversalFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const transEntries = Object.entries(spec.transversals ?? {});
  const maxPts = Math.max(
    spec.parallelLineLabels?.length ?? 0,
    ...transEntries.map(([, pts]) => pts.length),
    3
  );
  const lineCount = Math.max(2, Math.min(6, maxPts));
  const lineLabels = Array.from({ length: lineCount }, (_, i) => spec.parallelLineLabels?.[i] ?? `l${i + 1}`);

  const totalH = Math.max(3.6, (lineCount - 1) * 1.9);
  const yTop = totalH / 2;
  const dy = totalH / (lineCount - 1);
  const ys = Array.from({ length: lineCount }, (_, i) => r3(yTop - i * dy));

  const vertices: CanonicalVertexNode[] = [];
  const segments: CanonicalSegmentNode[] = [];

  // 1. المستقيمات الأفقية المتوازية
  ys.forEach((y, i) => {
    const lId = `__th_l_${i}`;
    const rId = `__th_r_${i}`;
    vertices.push(
      { id: lId, label: "", position: { x: -4.8, y }, hideVertexDot: true },
      { id: rId, label: lineLabels[i], position: { x: 4.8, y }, hideVertexDot: true }
    );
    segments.push({
      id: `${figureId}_th_line_${i}`,
      fromVertexId: lId,
      toVertexId: rId,
      isLine: true,
      arrowAtStart: true,
      arrowAtEnd: true,
      parallelArrows: 1,
    });
  });

  // 2. القواطع ونقاط تقاطعها والقطع الجزئية بين كل مستقيمين متتاليين
  const activeTrans =
    transEntries.length > 0
      ? transEntries.slice(0, 2)
      : ([["t1", Array.from({ length: lineCount }, (_, i) => String.fromCharCode(65 + i))]] as const);

  const usedIds = new Set(vertices.map((v) => v.id));
  activeTrans.forEach(([tKey, pts], tIdx) => {
    const isSingle = activeTrans.length === 1;
    const xStart = isSingle ? -1.4 : tIdx === 0 ? -1.3 : 1.4;
    const xEnd = isSingle ? 1.4 : tIdx === 0 ? -3.1 : 3.2;
    const xAtY = (y: number) => {
      const tNorm = (yTop - y) / (totalH || 1);
      return r3(xStart + (xEnd - xStart) * tNorm);
    };

    const yExtTop = r3(yTop + 0.95);
    const yExtBot = r3(-yTop - 0.95);
    const topTip = `__th_tt_${tIdx}`;
    const botTip = `__th_tb_${tIdx}`;
    const showTLabel = !usedIds.has(tKey) && /^[A-Za-z0-9أ-ي_]{1,4}$/.test(tKey);
    vertices.push(
      { id: topTip, label: showTLabel ? tKey : "", position: { x: xAtY(yExtTop), y: yExtTop }, hideVertexDot: true },
      { id: botTip, label: "", position: { x: xAtY(yExtBot), y: yExtBot }, hideVertexDot: true }
    );

    const ptIds: string[] = [];
    for (let i = 0; i < lineCount; i++) {
      const ptId = pts[i] && !usedIds.has(pts[i]) ? pts[i] : `P_${tIdx}_${i}`;
      usedIds.add(ptId);
      ptIds.push(ptId);
      vertices.push({ id: ptId, label: ptId, position: { x: xAtY(ys[i]), y: ys[i] } });
    }

    // امتدادا القاطع العلوي والسفلي بأسهم
    segments.push(
      { id: `${figureId}_th_tr_top_${tIdx}`, fromVertexId: ptIds[0], toVertexId: topTip, isRay: true, arrowAtEnd: true },
      { id: `${figureId}_th_tr_bot_${tIdx}`, fromVertexId: ptIds[ptIds.length - 1], toVertexId: botTip, isRay: true, arrowAtEnd: true }
    );

    // الأجزاء المستقيمة بين المستقيمات المتوازية
    for (let i = 0; i < ptIds.length - 1; i++) {
      segments.push({
        id: `${figureId}_th_seg_${tIdx}_${i}`,
        fromVertexId: ptIds[i],
        toVertexId: ptIds[i + 1],
      });
    }
  });

  // 3. إسناد شرطات التساوي والتسميات (مثل AB=BC=CD و EF=6 سم و FG=(2x-2) سم)
  const resolvedSides: Record<string, number | string> = { ...(spec.segmentLabels ?? {}) };
  if (activeTrans.length === 2 && spec.segmentLabels) {
    const t1Pts = activeTrans[0][1];
    const t2Pts = activeTrans[1][1];
    for (const [k, v] of Object.entries(spec.segmentLabels)) {
      const cleanK = k.trim();
      if (cleanK.length !== 2) continue;
      const [c1, c2] = [cleanK[0], cleanK[1]];
      if (t1Pts[0] === c1 && t2Pts[1] === c2 && t2Pts[0] && !resolvedSides[`${t2Pts[0]}${c2}`]) {
        resolvedSides[`${t2Pts[0]}${c2}`] = v;
      } else if (t2Pts[0] === c1 && t1Pts[1] === c2 && t1Pts[0] && !resolvedSides[`${t1Pts[0]}${c2}`]) {
        resolvedSides[`${t1Pts[0]}${c2}`] = v;
      }
    }
  }
  annotateSegmentsTicksParallelAndLabels({
    segments,
    sides: resolvedSides,
    equalSegmentGroups: spec.equalSegmentGroups,
    asked: spec.asked,
  });

  // إذا طُلب جزء محدد أو عُرفت شريحة متساوية بأسماء معكوسة، نظّف أي تكرار محتمل
  const seenEdges = new Set<string>();
  const deduped = segments.filter((s) => {
    const k = geomPairKey(s.fromVertexId, s.toVertexId);
    if (seenEdges.has(k)) return false;
    seenEdges.add(k);
    return true;
  });

  return {
    figureId,
    familyId: "quadrilateral_family",
    branchId: "quad_parallelogram_diagonals",
    titleArabic: spec.title || "مستقيمات متوازية وقاطعان (طاليس)",
    notationLanguage,
    vertices,
    segments: deduped,
    angles: [],
  };
}
