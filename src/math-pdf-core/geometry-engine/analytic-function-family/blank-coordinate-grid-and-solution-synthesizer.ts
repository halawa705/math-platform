/**
 * @file blank-coordinate-grid-and-solution-synthesizer.ts
 * @description مولد الشبكة الإحداثية الفارغة للطالب في أسئلة «مثّل بيانياً / ارسم صورة ...»
 * ومولّد الرسم المحلول النموذجي داخل صندوق الحل فقط دون أي تسريب في نسخة الطالب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type { CartesianGraphSpec } from "../../ssot/cartesian-graph-spec-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../../ssot/numeral-and-unit-ssot";
import { projectGeometryFigureToSVGMarkup } from "../vector-svg-figure-projector";
import { buildCoordinateAxesAndTicksSvg } from "./coordinate-grid-shared-renderer";
import {
  buildCoordinatePlanePolygonFigure,
  extractCoordinatePointsIncludingUnnamed,
} from "./coordinate-plane-polygon-plotter";
import { tryBuildCoordinateTransformationOrVectorFigure } from "./coordinate-transformations-and-vectors-builder";

export const MODULE_ID_BLANK_COORDINATE_GRID_AND_SOLUTION_SYNTHESIZER =
  "blank_coordinate_grid_and_solution_synthesizer" as const;

const PLOT_COORDINATE_TASK_RE =
  /(?:^|[\s،.:؛\-])(?:(?:مث[ّل]|عي[ّن]|وقّ?ع|ارسم)(?:\s*(?:بيانياً?|في\s*المستوى\s*(?:ال)?إحداثي|على\s*(?:ال)?شبكة\s*(?:ال)?تربيعية))*\s*(?:\$?\\triangle\b|△|(?:ال)?(?:نقط|نقاط|رؤوس|مثلث|مستطيل|مربع|معين|متوازي|شكل|صورته|صورتها|صورة))|\bارسم\s+(?:صورته|صورتها|صورة)\s+[\s\S]{0,60}?ب(?:ال)?(?:انعكاس|انتقال|دوران|تمدد))/i;

const COORD_GRID_OR_TRANSFORM_CONTEXT_RE =
  /(?:المستوى\s*(?:ال)?إحداثي|الشبكة\s*(?:ال)?تربيعية|محوري\s*الإحداثيات|الربع\s*(?:الأول|الثاني|الثالث|الرابع)|ب(?:ال)?(?:انعكاس|انتقال|دوران|تمدد))/i;

const STATS_EXCL_RE =
  /(?:مدرج|أعمدة|قطاعات|صندوق|نقاط|ساق\s*وأوراق|مضلع\s*تكراري|منحنى\s*تكراري|متجمع\s*(?:صاعد|نازل|هابط))/i;

export function isStudentAskedToPlotCoordinateTask(promptText: string): boolean {
  if (!promptText || STATS_EXCL_RE.test(promptText)) return false;
  if (/في\s+الشكل\s+المقابل|من\s+الشكل\s+المقابل/i.test(promptText)) return false;
  return COORD_GRID_OR_TRANSFORM_CONTEXT_RE.test(promptText) && PLOT_COORDINATE_TASK_RE.test(promptText);
}

export function renderBlankCartesianGridSvg(params: {
  readonly xMin: number;
  readonly xMax: number;
  readonly yMin: number;
  readonly yMax: number;
  readonly captionAr?: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
  readonly widthPx?: number;
  readonly heightPx?: number;
}): string {
  const width = params.widthPx ?? 245;
  const height = params.heightPx ?? 188;
  const pad = 20;
  const bottomCaptionH = 14;
  const plotW = width - pad * 2;
  const plotH = height - pad * 2 - bottomCaptionH;
  const spanX = Math.max(1, params.xMax - params.xMin);
  const spanY = Math.max(1, params.yMax - params.yMin);
  const scale = Math.min(plotW / spanX, plotH / spanY);
  const offX = (width - spanX * scale) / 2;
  const offY = (height - bottomCaptionH - spanY * scale) / 2;

  const toScreen = (x: number, y: number) => ({
    sx: Number((offX + (x - params.xMin) * scale).toFixed(1)),
    sy: Number((height - bottomCaptionH - offY - (y - params.yMin) * scale).toFixed(1)),
  });

  const axes = buildCoordinateAxesAndTicksSvg({
    xMin: params.xMin,
    xMax: params.xMax,
    yMin: params.yMin,
    yMax: params.yMax,
    isFirstQuadrant: params.xMin >= 0 && params.yMin >= 0,
    toScreen,
    showGridLines: true,
    showAxesArrows: true,
    showTickNumbers: true,
    numeralMode: params.numeralMode ?? "western",
    notation: params.notationLanguage ?? "english",
  });

  const caption = params.captionAr ?? "مثّل النقاط والشكل على الشبكة الإحداثية";
  return `<svg xmlns="http://www.w3.org/2000/svg" dir="ltr" data-blank-student-axis="true" viewBox="0 0 ${width} ${height}" width="100%" height="100%" style="background-color:#ffffff;direction:ltr"><rect x="0" y="0" width="${width}" height="${height}" rx="6" fill="#FFFFFF" />${axes.svgMarkup}<text x="${(width / 2).toFixed(1)}" y="${(height - 4).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" font-family="system-ui, sans-serif" fill="#64748B">${caption}</text></svg>`;
}

export function synthesizeBlankStudentCoordinateGridSvg(params: {
  readonly promptText: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
}): string | null {
  if (!isStudentAskedToPlotCoordinateTask(params.promptText)) return null;
  const pts = extractCoordinatePointsIncludingUnnamed(params.promptText);
  const hasReflectOrNegative = /انعكاس|دوران|الأرباع|الربع\s*(?:الثاني|الثالث|الرابع)|سالب/i.test(params.promptText) || pts.some((p) => p.x < 0 || p.y < 0);
  const isFirst = !hasReflectOrNegative && pts.length > 0 && pts.every((p) => p.x >= 0 && p.y >= 0);

  const absMaxX = Math.max(4, ...pts.map((p) => Math.abs(p.x)));
  const absMaxY = Math.max(4, ...pts.map((p) => Math.abs(p.y)));
  const xMin = isFirst ? 0 : Math.min(-4, -Math.ceil(absMaxX + 1));
  const xMax = Math.max(isFirst ? 6 : 4, Math.ceil(absMaxX + 1));
  const yMin = isFirst ? 0 : Math.min(-4, -Math.ceil(absMaxY + 1));
  const yMax = Math.max(isFirst ? 6 : 4, Math.ceil(absMaxY + 1));

  return renderBlankCartesianGridSvg({
    xMin,
    xMax,
    yMin,
    yMax,
    numeralMode: params.numeralMode,
    notationLanguage: params.notationLanguage,
  });
}

export function synthesizeBlankGridFromGraphSpec(
  spec: CartesianGraphSpec,
  numeralMode: NumeralDisplayMode = "western",
  notationLanguage: MathNotationLanguage = "arabic"
): string {
  return renderBlankCartesianGridSvg({
    xMin: spec.xMin,
    xMax: spec.xMax,
    yMin: spec.yMin,
    yMax: spec.yMax,
    captionAr: "ارسم المنحنى على الشبكة الإحداثية",
    numeralMode,
    notationLanguage,
  });
}

export function synthesizeCoordinateTaskSolutionSvg(params: {
  readonly promptText: string;
  readonly solutionSteps?: readonly string[];
  readonly modelAnswerText?: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
}): string | null {
  if (!isStudentAskedToPlotCoordinateTask(params.promptText)) return null;
  const hasSolution =
    Boolean(params.solutionSteps && params.solutionSteps.some((s) => s.trim().length > 0)) ||
    Boolean(params.modelAnswerText && params.modelAnswerText.trim().length > 0);
  if (!hasSolution) return null;

  const solCombined = [...(params.solutionSteps ?? []), params.modelAnswerText ?? ""].filter(Boolean).join(" ");
  const fig =
    tryBuildCoordinateTransformationOrVectorFigure({
      figureId: "coord_sol_trans",
      description: params.promptText,
      solutionText: solCombined,
      notationLanguage: params.notationLanguage ?? "english",
      includeSolvedImage: true,
    }) ??
    buildCoordinatePlanePolygonFigure({
      figureId: "coord_sol_poly",
      description: params.promptText,
      notationLanguage: params.notationLanguage ?? "english",
    });
  if (!fig) return null;

  return projectGeometryFigureToSVGMarkup(fig, {
    widthPx: 225,
    heightPx: 175,
    numeralMode: params.numeralMode ?? "western",
    notationLanguage: params.notationLanguage ?? "english",
    backgroundColorHex: "#FFFFFF",
  });
}
