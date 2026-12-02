/**
 * @file vector-svg-coordinate-grid-projector.ts
 * @description مصيّر متجهي نقي للشبكة الإحداثية الديكارتية (الربع الأول أو الأرباع الأربعة)،
 * يفوض رسم المحاور والتدريجات إلى المحرك المشترك `coordinate-grid-shared-renderer.ts` ويحسب عوائق التصادم الكاملة
 * للمحاور الأربعة، مع رسم منحنيات الدوال الملساء والمتصلة ومنقطعاتها.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { ScreenBox } from "./svg-label-collision-layout-solver";
import {
  buildCoordinateAxesAndTicksSvg,
  buildRoundedLabelPillSvg,
} from "./analytic-function-family/coordinate-grid-shared-renderer";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_VECTOR_SVG_COORDINATE_GRID_PROJECTOR =
  "vector_svg_coordinate_grid_projector" as const;

export interface CoordinateGridProjectorOptions {
  readonly figure: CanonicalGeometryFigureIR;
  readonly toScreen: (x: number, y: number) => { readonly sx: number; readonly sy: number };
  readonly strokeColor: string;
  readonly accentColor: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly notation: MathNotationLanguage;
}

export function resolveCoordinateGridBounds(figure: CanonicalGeometryFigureIR): {
  readonly xMin: number;
  readonly xMax: number;
  readonly yMin: number;
  readonly yMax: number;
  readonly isFirstQuadrant: boolean;
} {
  const grid = figure.coordinateGrid;
  const xs = [0, ...figure.vertices.map((v) => v.position.x)];
  const ys = [0, ...figure.vertices.map((v) => v.position.y)];
  for (const c of grid?.curves ?? []) {
    for (const pt of c.points) {
      if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
        xs.push(pt.x);
        ys.push(pt.y);
      }
    }
  }
  const rawXMin = Math.min(...xs);
  const rawXMax = Math.max(...xs);
  const rawYMin = Math.min(...ys);
  const rawYMax = Math.max(...ys);
  const inferredFirst =
    grid?.quadrantMode === "first_quadrant" ||
    (grid?.quadrantMode === undefined && rawXMin >= 0 && rawYMin >= 0 && !grid?.xRange && !grid?.yRange);

  const xMin = grid?.xRange ? grid.xRange[0] : inferredFirst ? 0 : Math.floor(rawXMin - 1);
  const xMax = grid?.xRange ? grid.xRange[1] : Math.max(inferredFirst ? 5 : 4, Math.ceil(rawXMax + 1));
  const yMin = grid?.yRange ? grid.yRange[0] : inferredFirst ? 0 : Math.floor(rawYMin - 1);
  const yMax = grid?.yRange ? grid.yRange[1] : Math.max(inferredFirst ? 5 : 4, Math.ceil(rawYMax + 1));

  return { xMin, xMax, yMin, yMax, isFirstQuadrant: inferredFirst };
}

export function computeCoordinateGridOccupiedBoxes(
  figure: CanonicalGeometryFigureIR,
  toScreen: (x: number, y: number) => { readonly sx: number; readonly sy: number }
): ScreenBox[] {
  if (!figure.coordinateGrid?.enabled) return [];
  const { xMin, xMax, yMin, yMax } = resolveCoordinateGridBounds(figure);
  const xStart = toScreen(xMin, 0);
  const xEnd = toScreen(xMax, 0);
  const yStart = toScreen(0, yMin);
  const yEnd = toScreen(0, yMax);
  const origin = toScreen(0, 0);

  return [
    { minX: Math.min(xStart.sx, xEnd.sx) - 4, minY: origin.sy - 5, maxX: Math.max(xStart.sx, xEnd.sx) + 4, maxY: origin.sy + 14 },
    { minX: origin.sx - 18, minY: Math.min(yStart.sy, yEnd.sy) - 4, maxX: origin.sx + 6, maxY: Math.max(yStart.sy, yEnd.sy) + 4 },
    { minX: xEnd.sx - 14, minY: xEnd.sy - 16, maxX: xEnd.sx + 6, maxY: xEnd.sy + 4 },
    { minX: yEnd.sx - 2, minY: yEnd.sy - 6, maxX: yEnd.sx + 16, maxY: yEnd.sy + 12 },
  ];
}

export function projectCoordinateGridAndCurvesSVGMarkup(
  opts: CoordinateGridProjectorOptions
): string {
  const grid = opts.figure.coordinateGrid;
  if (!grid?.enabled) return "";

  const { toScreen, numeralMode, notation, accentColor } = opts;
  const { xMin, xMax, yMin, yMax, isFirstQuadrant } = resolveCoordinateGridBounds(opts.figure);

  const axesRes = buildCoordinateAxesAndTicksSvg({
    xMin,
    xMax,
    yMin,
    yMax,
    isFirstQuadrant,
    toScreen,
    step: grid.step,
    minorSubdivisions: grid.minorSubdivisions,
    tickFormat: grid.tickFormat,
    showGridLines: grid.showGridLines,
    showAxesArrows: grid.showAxesArrows,
    showTickNumbers: grid.showTickNumbers,
    xAxisLabel: grid.xAxisLabel,
    yAxisLabel: grid.yAxisLabel,
    numeralMode,
    notation,
  });

  const parts: string[] = [axesRes.svgMarkup];
  const ySpan = Math.max(1, yMax - yMin);

  // منحنيات الدوال والمعادلات (مع قطع خطوط التقارب العمودية تلقائياً)
  for (const curve of grid.curves ?? []) {
    if (curve.points.length < 2) continue;
    const segmentsD: string[] = [];
    let currentD = "";
    let prevPt: { x: number; y: number } | null = null;
    for (const pt of curve.points) {
      if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
        if (currentD) {
          segmentsD.push(currentD);
          currentD = "";
        }
        prevPt = null;
        continue;
      }
      const isJump = prevPt !== null && Math.abs(pt.y - prevPt.y) > ySpan * 1.35;
      const sc = toScreen(pt.x, pt.y);
      if (!currentD || isJump) {
        if (currentD) segmentsD.push(currentD);
        currentD = `M ${sc.sx} ${sc.sy}`;
      } else {
        currentD += ` L ${sc.sx} ${sc.sy}`;
      }
      prevPt = pt;
    }
    if (currentD) segmentsD.push(currentD);

    const cStroke = curve.strokeColorHex ?? accentColor;
    const cWidth = curve.strokeWidth ?? 2.0;
    const dash =
      curve.strokeStyle === "dashed"
        ? ' stroke-dasharray="4,3"'
        : curve.strokeStyle === "dotted"
          ? ' stroke-dasharray="2,2"'
          : "";

    for (const dAttr of segmentsD) {
      parts.push(
        `<path data-coord-curve="${curve.id}" d="${dAttr}" fill="none" stroke="${cStroke}" stroke-width="${cWidth}" stroke-linecap="round" stroke-linejoin="round"${dash} />`
      );
    }

    if (curve.label && curve.labelPosition) {
      const lsc = toScreen(curve.labelPosition.x, curve.labelPosition.y);
      parts.push(
        buildRoundedLabelPillSvg({
          x: lsc.sx,
          y: lsc.sy,
          text: curve.label,
          fontSize: 7.8,
          fill: cStroke,
          bgOpacity: 0.9,
          isLtr: true,
        })
      );
    }
  }

  return `<g class="coordinate-grid-and-curves">${parts.join("")}</g>`;
}
