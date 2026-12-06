/**
 * @file structured-parallel-zigzag-figure-builder.ts
 * @description الباني الحتمي لشكل التوازي المتعرج (حرف M / W بين متوازيين أو 3 متوازيات) المقرر في 1ع:
 * يضع رأس الانعطاف E بين المستقيمين المتوازيين AB // CD مع أسهم التوازي وشعاع العمل المساعد الاختياري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { ParallelZigzagFigureSpec } from "./structured-extended-geometry-spec-types";

export const MODULE_ID_STRUCTURED_PARALLEL_ZIGZAG_FIGURE_BUILDER =
  "structured_parallel_zigzag_figure_builder" as const;

export function buildStructuredParallelZigzagIR(
  spec: ParallelZigzagFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const [tStart, tCorner] = spec.topLabels ?? ["A", "B"];
  const [bStart, bCorner] = spec.bottomLabels ?? ["C", "D"];
  const midV = (spec.middleVertex ?? "E").trim() || "E";

  const vertices: CanonicalVertexNode[] = [
    { id: tStart, label: tStart, position: { x: 0, y: 4 } },
    { id: tCorner, label: tCorner, position: { x: 4.5, y: 4 } },
    { id: midV, label: midV, position: { x: 2.3, y: 2 } },
    { id: bStart, label: bStart, position: { x: 0, y: 0 } },
    { id: bCorner, label: bCorner, position: { x: 4.5, y: 0 } },
  ];

  const segments: CanonicalSegmentNode[] = [
    { id: `${figureId}_top`, fromVertexId: tStart, toVertexId: tCorner, parallelArrows: 1, arrowAtStart: true },
    { id: `${figureId}_arm1`, fromVertexId: tCorner, toVertexId: midV },
    { id: `${figureId}_arm2`, fromVertexId: midV, toVertexId: bCorner },
    { id: `${figureId}_bot`, fromVertexId: bStart, toVertexId: bCorner, parallelArrows: 1, arrowAtStart: true },
  ];

  if (spec.drawMiddleParallel) {
    const midEnd = (spec.middleLineEnd ?? "F").trim() || "F";
    vertices.push({ id: midEnd, label: midEnd, position: { x: 0, y: 2 } });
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
    angles.push({
      id: `${figureId}_ang_${vertexId}_${angles.length}`,
      vertexId,
      arm1VertexId: arm1,
      arm2VertexId: arm2,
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
