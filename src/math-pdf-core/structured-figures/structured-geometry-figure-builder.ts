/**
 * @file structured-geometry-figure-builder.ts
 * @description المنسق والباني الحتمي لجميع قوالب الهندسة المستوية والمجسمات المهيكلة (`CanonicalGeometryFigureIR`).
 * يحول المواصفة المهيكلة إلى رسم متجهي خالٍ من الالتباس مع تشغيل بوابة التحقق الهندسي (`verifyGeometryFigure`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";
import type { StructuredFigureSpec } from "./structured-figure-spec-ssot";
import {
  buildStructuredParallelTransversalIR,
  buildStructuredPolygonRegularIR,
} from "./structured-parallel-polygon-builder";
import {
  buildStructuredQuadrilateralIR,
  buildStructuredTriangleIR,
} from "./structured-geometry-shapes-helper";
import { buildStructuredGeometrySceneIR } from "./structured-geometry-scene-builder";
import { buildStructuredSolid3DFigureIR } from "./structured-solid3d-figure-builder";
import { buildStructuredSingleCircleIR } from "./structured-single-circle-figure-builder";
import { buildStructuredTwoCirclesIR } from "./structured-two-circles-figure-builder";
import { buildStructuredPairedPolygonsIR } from "./structured-paired-polygons-figure-builder";
import { buildStructuredDilationIR } from "./structured-dilation-homothety-figure-builder";
import { buildStructuredParallelZigzagIR } from "./structured-parallel-zigzag-figure-builder";
import { buildStructuredPythagorasSquaresIR } from "./structured-pythagoras-squares-figure-builder";
import { buildStructuredVennDiagramIR } from "./structured-venn-sets-figure-builder";
import { buildStructuredCircularSectorIR } from "./structured-circular-sector-figure-builder";
import { buildStructuredCompositeRectilinearIR } from "./structured-composite-rectilinear-figure-builder";
import { buildStructuredVectorDiagramIR } from "./structured-vector-diagram-figure-builder";
import { buildStructuredLinearProgrammingIR } from "./structured-linear-programming-figure-builder";
import { enrichMissingConstructionsFromPrompt } from "./geometry-prompt-constructions-auto-enricher";
import { enrichGeometryFigureMarkingsFromPrompt } from "./geometry-prompt-markings-auto-enricher";

export const MODULE_ID_STRUCTURED_GEOMETRY_FIGURE_BUILDER =
  "structured_geometry_figure_builder" as const;

const SCHEMATIC_TOLERANT_TEMPLATES = new Set<string>([
  "geometry_scene",
  "paired_polygons",
  "dilation_figure",
  "circle",
  "two_circles",
]);

const SCALE_TOLERANT_TEMPLATES = new Set<string>([
  "triangle",
  "quadrilateral",
  "polygon_regular",
  "parallel_transversal",
]);

export function buildStructuredGeometryFigure(
  spec: StructuredFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  contextPromptArabic?: string,
  numeralMode: NumeralDisplayMode = "western"
): { readonly figure?: CanonicalGeometryFigureIR; readonly diagnosticsAr?: readonly string[] } {
  let figure: CanonicalGeometryFigureIR | undefined;

  if (spec.template === "geometry_points" || spec.template === "geometry_scene") {
    const scene = buildStructuredGeometrySceneIR(spec, figureId, notationLanguage, contextPromptArabic);
    if (scene.errorsAr && scene.errorsAr.length > 0) {
      return { diagnosticsAr: scene.errorsAr };
    }
    figure = scene.figure;
  } else if (spec.template === "solid_3d") {
    figure = buildStructuredSolid3DFigureIR(spec, figureId, notationLanguage, numeralMode);
  } else if (spec.template === "triangle") figure = buildStructuredTriangleIR(spec, figureId, notationLanguage, contextPromptArabic);
  else if (spec.template === "quadrilateral") figure = buildStructuredQuadrilateralIR(spec, figureId, notationLanguage, contextPromptArabic);
  else if (spec.template === "circle") figure = buildStructuredSingleCircleIR(spec, figureId, notationLanguage, contextPromptArabic);
  else if (spec.template === "two_circles") figure = buildStructuredTwoCirclesIR(spec, figureId, notationLanguage, numeralMode);
  else if (spec.template === "paired_polygons") figure = buildStructuredPairedPolygonsIR(spec, figureId, notationLanguage);
  else if (spec.template === "dilation_figure") figure = buildStructuredDilationIR(spec, figureId, notationLanguage, contextPromptArabic);
  else if (spec.template === "parallel_transversal") figure = buildStructuredParallelTransversalIR(spec, figureId, notationLanguage);
  else if (spec.template === "parallel_zigzag") figure = buildStructuredParallelZigzagIR(spec, figureId, notationLanguage);
  else if (spec.template === "pythagoras_squares") figure = buildStructuredPythagorasSquaresIR(spec, figureId, notationLanguage, numeralMode);
  else if (spec.template === "polygon_regular") figure = buildStructuredPolygonRegularIR(spec, figureId, notationLanguage, contextPromptArabic);
  else if (spec.template === "venn_diagram") figure = buildStructuredVennDiagramIR(spec, figureId, notationLanguage, numeralMode);
  else if (spec.template === "circular_sector") figure = buildStructuredCircularSectorIR(spec, figureId, notationLanguage, numeralMode);
  else if (spec.template === "composite_rectilinear") figure = buildStructuredCompositeRectilinearIR(spec, figureId, notationLanguage, numeralMode);
  else if (spec.template === "vector_diagram") figure = buildStructuredVectorDiagramIR(spec, figureId, notationLanguage, numeralMode);
  else if (spec.template === "linear_programming_region") figure = buildStructuredLinearProgrammingIR(spec, figureId, notationLanguage, numeralMode);

  if (!figure) return {};
  if (figure.rawSvgMarkup) {
    return { figure };
  }
  const enrichableTemplates = new Set(["triangle", "quadrilateral", "polygon_regular", "geometry_scene"]);
  if (contextPromptArabic && enrichableTemplates.has(spec.template ?? "")) {
    figure = enrichMissingConstructionsFromPrompt(figure, contextPromptArabic);
    figure = enrichGeometryFigureMarkingsFromPrompt(figure, contextPromptArabic);
  }
  const report = verifyGeometryFigure(figure);
  const nonFatalSchematicRules = new Set(["length-scale", "length-order", "angle-degrees", "tick-equality", "parallel-marks"]);
  const scaleOnlyRules = new Set(["length-scale", "length-order"]);
  const isSchematicScene =
    SCHEMATIC_TOLERANT_TEMPLATES.has(spec.template ?? "") &&
    (spec.template !== "geometry_scene" || Boolean(spec.isSchematicInput));
  const isScaleTolerant = SCALE_TOLERANT_TEMPLATES.has(spec.template ?? "");
  const isDowngradedRule = (rule: string): boolean =>
    (isSchematicScene && nonFatalSchematicRules.has(rule)) || (isScaleTolerant && scaleOnlyRules.has(rule));

  const fatalErrors = report.issues
    .filter((i) => i.severity === "error" && !isDowngradedRule(i.rule))
    .map((i) => i.message);
  if (fatalErrors.length > 0) {
    return { diagnosticsAr: fatalErrors };
  }
  const hasDowngradedScaleIssue = report.issues.some(
    (i) => i.severity === "error" && isDowngradedRule(i.rule) && scaleOnlyRules.has(i.rule)
  );
  if (hasDowngradedScaleIssue && !figure.titleArabic.includes("غير مرسوم بمقياس رسم")) {
    figure = { ...figure, titleArabic: `${figure.titleArabic} (غير مرسوم بمقياس رسم)` };
  }
  const warnings = report.issues
    .filter((i) => i.severity === "warning" || (i.severity === "error" && isDowngradedRule(i.rule)))
    .map((i) => (i.severity === "error" ? `تحذير تخطيطي: ${i.message}` : i.message));
  return { figure, diagnosticsAr: warnings.length > 0 ? warnings : undefined };
}
