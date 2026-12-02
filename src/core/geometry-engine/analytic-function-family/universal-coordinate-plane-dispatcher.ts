/**
 * @file universal-coordinate-plane-dispatcher.ts
 * @description الموزع الموحد للمستوى الإحداثي الديكارتي عبر كل الصفوف (الابتدائي، الإعدادي، الأول الثانوي):
 * يجمع التحويلات الهندسية والمتجهات، التحليل الإحداثي (المنتصف، التقسيم، المساقط، البعد)،
 * الدوال المثلثية والكسرية، الدوال الخطية والتربيعية والمتباينات، والمضلعات والنقاط الإحداثية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../../ssot/numeral-and-unit-ssot";
import { toWesternNumeralsSSOT } from "../../ssot/numeral-and-unit-ssot";
import { tryBuildCoordinateTransformationOrVectorFigure } from "./coordinate-transformations-and-vectors-builder";
import { tryBuildParametricCoordinateAnalysisFigure } from "./coordinate-plane-projections-and-midpoint-builder";
import { tryBuildAdvancedTrigOrRationalFunctionFigure } from "./advanced-functions-trig-rational-plotter";
import { tryBuildCoordinateFunctionOrLineFigure } from "./coordinate-functions-and-lines-plotter";
import {
  buildCoordinatePlanePolygonFigure,
  extractCoordinatePointsFromText,
} from "./coordinate-plane-polygon-plotter";
import {
  isDiscretePointsProjectionLeakPrompt,
  isQuadrantOrAxisIdentificationLeakPrompt,
} from "./coordinate-quadrant-and-projection-leak-guard";

export const MODULE_ID_UNIVERSAL_COORDINATE_PLANE_DISPATCHER =
  "universal_coordinate_plane_dispatcher" as const;

const COORD_CUE_RE =
  /(?:مستوى\s*(?:ال)?إحداثي|محور(?:ي)?\s*(?:ال)?إحداثيات|محور\s*(?:السينات|الصادات|x|y|س|ص)|شبكة\s*(?:ال)?(?:إحداثيات|تربيعية|بيانية)|مسقط\s*(?:نقطة|القطعة|قطعة)|منتصف\s*(?:ال)?قطعة|منتصف\s*[A-Za-zأ-ي]{2}\b|إحداثي(?:ا|ي|ات)?|الربع\s*(?:الأول|الثاني|الثالث|الرابع)|انعكاس|انتقال|دوران|تمدد|متجه\s*الموضع|جمع\s*متجهين|دالة\s*(?:تربيعية|كسرية|تكعيبية|مثلثية))/i;

export function hasExplicitCoordinatePlaneContext(rawText: string): boolean {
  const norm = toWesternNumeralsSSOT(rawText || "");
  if (!norm) return false;
  const pts = extractCoordinatePointsFromText(norm);
  if (pts.length >= 2) return true;
  if (pts.length >= 1 && COORD_CUE_RE.test(norm)) return true;
  return COORD_CUE_RE.test(norm) && /منحنى|رأس\s*المنحنى|د\s*\(\s*س\s*\)|f\s*\(\s*x\s*\)|ص\s*=|y\s*=/i.test(norm);
}

export function tryBuildAnyCoordinatePlaneFigure(opts: {
  readonly figureId: string;
  readonly description: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly includeSolvedTransformImage?: boolean;
  readonly isWorkedExample?: boolean;
}): CanonicalGeometryFigureIR | undefined {
  const { figureId, description, notationLanguage = "english", isWorkedExample } = opts;
  if (!description || !description.trim()) return undefined;

  if (
    !isWorkedExample &&
    (isQuadrantOrAxisIdentificationLeakPrompt(description) ||
      isDiscretePointsProjectionLeakPrompt(description))
  ) {
    return undefined;
  }

  return (
    tryBuildCoordinateTransformationOrVectorFigure({
      figureId,
      description,
      notationLanguage,
      includeSolvedImage: opts.includeSolvedTransformImage,
    }) ??
    tryBuildParametricCoordinateAnalysisFigure({
      figureId,
      description,
      notationLanguage,
      isWorkedExample,
    }) ??
    tryBuildAdvancedTrigOrRationalFunctionFigure({
      figureId,
      description,
      notationLanguage,
    }) ??
    tryBuildCoordinateFunctionOrLineFigure({
      figureId,
      description,
      notationLanguage,
    }) ??
    (hasExplicitCoordinatePlaneContext(description)
      ? buildCoordinatePlanePolygonFigure({ figureId, description, notationLanguage, isWorkedExample })
      : undefined)
  );
}
