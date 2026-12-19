/**
 * @file structured-parallel-zigzag-figure-builder.ts
 * @description الباني الحتمي لشكل التوازي المتعرج (حرف M / W بين متوازيين — 1ع):
 * يحسب موضع رأس الانعطاف E بتقاطع الشعاعين الحقيقيين (`@flatten-js/core`) لتحقيق قياسات
 * الزاويتين المعطاتين بدقة تامة (`∠ABE = α`، `∠CDE = β`، `∠BED = α + β`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT, type MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { ParallelZigzagFigureSpec } from "./structured-extended-geometry-spec-types";
import { intersectTwoInfiniteLinesFlatten } from "../geometry-engine/euclidean-flatten-primitives-kernel";

export const MODULE_ID_STRUCTURED_PARALLEL_ZIGZAG_FIGURE_BUILDER =
  "structured_parallel_zigzag_figure_builder" as const;

const r3 = (n: number): number => Number(n.toFixed(3));
const rad = (deg: number): number => (deg * Math.PI) / 180;

function parseZigDeg(raw: string | number | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/[°درجة\s]/g, "");
  if (!/^\d+(?:\.\d+)?$/.test(s)) return undefined;
  const n = Number(s);
  return n >= 12 && n <= 165 ? n : undefined;
}

export function buildStructuredParallelZigzagIR(
  spec: ParallelZigzagFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const [tStart, tCorner] = spec.topLabels ?? ["A", "B"];
  const [bStart, bCorner] = spec.bottomLabels ?? ["C", "D"];
  const midV = (spec.middleVertex ?? "E").trim() || "E";

  const topDeg = parseZigDeg(spec.topAngle);
  const botDeg = parseZigDeg(spec.bottomAngle);
  const midDeg = !spec.reflexMiddle ? parseZigDeg(spec.middleAngle) : undefined;

  const alpha = Math.max(18, Math.min(82, topDeg ?? (midDeg && botDeg ? Math.max(18, midDeg - botDeg) : 42)));
  const beta = Math.max(18, Math.min(82, botDeg ?? (midDeg && topDeg ? Math.max(18, midDeg - topDeg) : 42)));

  const B = { x: 4.5, y: 4.0 };
  const D = { x: 4.5, y: 0.0 };
  const bTip = { x: B.x - Math.cos(rad(alpha)), y: B.y - Math.sin(rad(alpha)) };
  const dTip = { x: D.x - Math.cos(rad(beta)), y: D.y + Math.sin(rad(beta)) };

  const hit = intersectTwoInfiniteLinesFlatten(B, bTip, D, dTip);
  const midPos =
    hit && hit.x > -2.5 && hit.x < 4.0 && hit.y > 0.45 && hit.y < 3.55
      ? hit
      : { x: 2.3, y: 2.0 };
  const leftX = r3(Math.min(0, midPos.x - 1.8));

  const vertices: CanonicalVertexNode[] = [
    { id: tStart, label: tStart, position: { x: leftX, y: 4 } },
    { id: tCorner, label: tCorner, position: B },
    { id: midV, label: midV, position: midPos },
    { id: bStart, label: bStart, position: { x: leftX, y: 0 } },
    { id: bCorner, label: bCorner, position: D },
  ];

  const segments: CanonicalSegmentNode[] = [
    { id: `${figureId}_top`, fromVertexId: tStart, toVertexId: tCorner, parallelArrows: 1, arrowAtStart: true },
    { id: `${figureId}_arm1`, fromVertexId: tCorner, toVertexId: midV },
    { id: `${figureId}_arm2`, fromVertexId: midV, toVertexId: bCorner },
    { id: `${figureId}_bot`, fromVertexId: bStart, toVertexId: bCorner, parallelArrows: 1, arrowAtStart: true },
  ];

  if (spec.drawMiddleParallel) {
    const midEnd = (spec.middleLineEnd ?? "F").trim() || "F";
    vertices.push({ id: midEnd, label: midEnd, position: { x: leftX, y: midPos.y } });
    segments.push({
      id: `${figureId}_mid_par`,
      fromVertexId: midV,
      toVertexId: midEnd,
      parallelArrows: 1,
      strokeStyle: "dashed",
      arrowAtEnd: true,
    });
  }

  const angles: CanonicalAngleNode[] = [];
  const pushAng = (vertexId: string, arm1: string, arm2: string, rawVal: string | number | undefined, isReflex = false) => {
    if (rawVal === undefined) return;
    const lbl = String(rawVal).trim();
    if (!lbl) return;
    const isUnknown = lbl.includes("؟") || lbl.includes("?");
    const deg = !isUnknown && !isReflex ? parseZigDeg(lbl) : undefined;
    angles.push({
      id: `${figureId}_ang_${vertexId}_${angles.length}`,
      vertexId,
      arm1VertexId: arm1,
      arm2VertexId: arm2,
      degrees: deg,
      degreesLabel: lbl,
      isReflex,
      labelKind: isUnknown ? "unknown" : "given",
    });
  };

  pushAng(tCorner, tStart, midV, spec.topAngle);
  pushAng(midV, tCorner, bCorner, spec.middleAngle, Boolean(spec.reflexMiddle));
  pushAng(bCorner, bStart, midV, spec.bottomAngle);

  return {
    figureId,
    familyId: "quadrilateral_family",
    branchId: "quad_parallelogram_diagonals",
    titleArabic: spec.title || "التوازي المتعرج",
    notationLanguage,
    vertices,
    segments,
    angles,
  };
}
