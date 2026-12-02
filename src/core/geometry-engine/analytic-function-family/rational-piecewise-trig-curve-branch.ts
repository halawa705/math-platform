/**
 * @file rational-piecewise-trig-curve-branch.ts
 * @description غلاف توافقي مؤقت يفوض إلى `advanced-functions-trig-rational-plotter.ts`
 * (مجدول للحذف النهائي بعد المراجعة البشرية وفق المرحلة 3 و4 من دستور المنصة).
 */

import type { CanonicalGeometryFigureIR } from "../../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../../ssot/numeral-and-unit-ssot";
import { tryBuildAdvancedTrigOrRationalFunctionFigure } from "./advanced-functions-trig-rational-plotter";
import { createCartesianPlaneRootCore } from "./cartesian-plane-root-core";

export const MODULE_ID_RATIONAL_PIECEWISE_TRIG_CURVE_BRANCH =
  "rational_piecewise_trig_curve_branch" as const;

export function buildTrigAndRationalCurveFigure(params: {
  readonly figureId: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly description?: string;
}): CanonicalGeometryFigureIR {
  const realFig = tryBuildAdvancedTrigOrRationalFunctionFigure({
    figureId: params.figureId,
    description: params.description ?? "",
    notationLanguage: params.notationLanguage,
  });
  if (realFig) return realFig;

  const plane = createCartesianPlaneRootCore({
    idPrefix: params.figureId,
    spanUnits: 5,
    notationLanguage: params.notationLanguage,
  });

  return {
    figureId: params.figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic: "التمثيل البياني للدالة على الشبكة المتعامدة",
    notationLanguage: plane.notationLanguage,
    vertices: [
      plane.originO,
      plane.xMaxVertex,
      plane.xMinVertex,
      plane.yMaxVertex,
      plane.yMinVertex,
    ],
    segments: [...plane.axesSegments],
    angles: [],
  };
}
