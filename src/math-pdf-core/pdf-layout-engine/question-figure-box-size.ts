/**
 * @file question-figure-box-size.ts
 * @description يحسب مقاس صندوق الشكل بجوار السؤال بحسب نسبة أبعاد الشكل ومعامل التحجيم (figureScale) وعدد الأعمدة.
 */
export const MODULE_ID_QUESTION_FIGURE_BOX_SIZE = "question_figure_box_size" as const;

export interface FigureBoxSizePx {
  readonly boxWidthPx: number;
  readonly boxHeightPx: number;
  readonly svgWidthPx: number;
  readonly svgHeightPx: number;
}

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";

const BASE_AREA_PX2 = 146 * 102; // مساحة الرسم الحالية (146×102) عند figureScale = 1
const EDITORIAL_BASE_AREA_PX2 = 206 * 134; // مساحة أشكال الكتب المدرسية الكبيرة الشفافة عند figureScale = 1
const BOX_PADDING_PX = 6;

export function computeGeometryFigureComplexityScore(
  figure: CanonicalGeometryFigureIR
): number {
  return (
    figure.vertices.length +
    figure.segments.length * 0.5 +
    figure.angles.length * 1.2 +
    (figure.circles?.length ?? 0) * 2
  );
}

/** @param aspect العرض ÷ الارتفاع للشكل (يُقصّ بين 0.6 و 2.6). */
export function computeFigureBoxSizePx(params: {
  readonly aspect: number;
  readonly figureScale: number;
  readonly columnsCount: 1 | 2;
  readonly editorialTextbook?: boolean;
  readonly isCoordinateGrid?: boolean;
  readonly allowZoomBoost?: boolean;
  readonly complexityScore?: number;
}): FigureBoxSizePx {
  const aspect = Math.min(2.6, Math.max(0.6, Number.isFinite(params.aspect) ? params.aspect : 1.4));
  const scale = Math.min(1.85, Math.max(0.55, params.figureScale));
  const zoomBoost = params.allowZoomBoost && scale > 1 ? Math.min(1.42, scale) : 1;
  const isEd = Boolean(params.editorialTextbook);
  const isComplex = params.complexityScore !== undefined && params.complexityScore >= 12;
  const complexityBoost = isComplex
    ? Math.min(1.22, 1 + ((params.complexityScore as number) - 10) * 0.018)
    : 1;
  const extraMaxW = isComplex ? (params.columnsCount === 2 ? 16 : 24) : 0;
  const extraMaxH = isComplex ? (params.columnsCount === 2 ? 14 : 18) : 0;
  const maxW = Math.round(((isEd ? (params.columnsCount === 2 ? 235 : 265) : params.columnsCount === 2 ? 190 : 260) + extraMaxW) * zoomBoost);
  const maxH = Math.round(
    ((params.isCoordinateGrid
      ? (isEd ? (params.columnsCount === 2 ? 176 : 196) : 192)
      : (isEd ? (params.columnsCount === 2 ? 152 : 165) : 170)) + extraMaxH) * zoomBoost
  );
  const area = (isEd ? EDITORIAL_BASE_AREA_PX2 : BASE_AREA_PX2) * scale * scale * complexityBoost * complexityBoost;
  let w = Math.sqrt(area * aspect);
  let h = w / aspect;
  if (params.isCoordinateGrid) {
    const minGridW = params.columnsCount === 2 ? 185 : 210;
    if (w < minGridW) { w = minGridW; h = w / aspect; }
  }
  if (w > maxW) { w = maxW; h = w / aspect; }
  if (h > maxH) { h = maxH; w = h * aspect; }
  if (w < 84) { w = 84; h = w / aspect; }
  const svgWidthPx = Math.round(w);
  const svgHeightPx = Math.round(h);
  const pad = isEd ? 0 : BOX_PADDING_PX;
  return { boxWidthPx: svgWidthPx + pad, boxHeightPx: svgHeightPx + pad, svgWidthPx, svgHeightPx };
}

/** نسبة أبعاد شكل هندسي أو شبكة إحداثية بشكل مقروء يمنع انضغاط الرسوم الإحداثية. */
export function computeGeometryFigureAspect(figure: CanonicalGeometryFigureIR): number {
  if (figure.coordinateGrid?.enabled) {
    const xr = figure.coordinateGrid.xRange;
    const yr = figure.coordinateGrid.yRange;
    const spanX = xr ? Math.max(xr[1] - xr[0], 1) : 6;
    const spanY = yr ? Math.max(yr[1] - yr[0], 1) : 6;
    return Math.min(1.45, Math.max(1.15, spanX / spanY));
  }
  return computeFigureAspectFromVertices(figure.vertices);
}

/** نسبة أبعاد شكل من إحداثيات رؤوسه (عرض ÷ ارتفاع). */
export function computeFigureAspectFromVertices(vertices: readonly { readonly position: { readonly x: number; readonly y: number } }[]): number {
  if (vertices.length === 0) return 1.4;
  const xs = vertices.map((v) => v.position.x);
  const ys = vertices.map((v) => v.position.y);
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  return w / Math.max(h, 1e-6);
}
