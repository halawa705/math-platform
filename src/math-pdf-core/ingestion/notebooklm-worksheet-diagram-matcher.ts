/**
 * @file notebooklm-worksheet-diagram-matcher.ts
 * @description مساعد ذري موحد لمطابقة الأشكال الهندسية والرسوم البيانية في أوراق عمل NotebookLM عبر البطاقة المهيكلة `[شكل: {...}]`.
 */
import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { CartesianGraphSpec } from "../ssot/cartesian-graph-spec-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { detectAndBuildMathElementaryVisualFigure } from "../geometry-engine/elementary-visuals/math-elementary-visuals-dispatcher";
import type { CurriculumStageKind } from "./unsolicited-diagram-guard";

export const MODULE_ID_NOTEBOOKLM_WORKSHEET_DIAGRAM_MATCHER = "notebooklm_worksheet_diagram_matcher" as const;

const EMPTY_DIAGRAM_DESC_RE =
  /^(?:\[?\s*(?:فارغ|لا\s*يوجد(?:\s*رسم)?|بدون\s*رسم|لا\s*رسم|غير\s*مطلوب|none|null|n\/a|-+|—+)\s*\]?)$/i;

export function resolveWorksheetItemDiagram(params: {
  readonly promptText: string;
  readonly diagramDesc?: string;
  readonly branchId: MathBranchId;
  readonly gradeId?: string;
  readonly stage?: CurriculumStageKind;
  readonly lessonTitleArabic?: string;
  readonly figureId?: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
}): {
  readonly geometryFigure?: CanonicalGeometryFigureIR;
  readonly graphSpec?: CartesianGraphSpec;
  readonly rawSvgMarkup?: string;
  readonly figureDiagnosticsAr?: readonly string[];
} {
  const uniqueFigId = params.figureId || "worksheet_struct_fig";
  const structured = resolveStructuredFigureFromInput({
    rawText: params.diagramDesc || params.promptText,
    figureId: uniqueFigId,
    notationLanguage: params.notationLanguage,
    numeralMode: params.numeralMode,
    contextPromptArabic: params.promptText,
  });
  if (structured.handled) {
    return {
      geometryFigure: structured.figure,
      graphSpec: structured.graphSpec,
      rawSvgMarkup: structured.rawSvgMarkup,
      figureDiagnosticsAr: structured.diagnosticsAr,
    };
  }

  const trimmedDesc = (params.diagramDesc || "").trim();
  if (trimmedDesc && !EMPTY_DIAGRAM_DESC_RE.test(trimmedDesc)) {
    const isPrimary = params.stage === "primary" || Boolean(params.gradeId?.startsWith("prim"));
    if (isPrimary) {
      const elemFig = detectAndBuildMathElementaryVisualFigure(trimmedDesc, params.figureId || "worksheet_elem_fig");
      if (elemFig) {
        return {
          geometryFigure: elemFig,
          rawSvgMarkup: elemFig.rawSvgMarkup,
        };
      }
    }
    return {
      figureDiagnosticsAr: [
        "وصف الرسم في ورقة العمل غير مكتوب بصيغة [شكل: {...}]؛ يرجى مراجعة السؤال قبل الطباعة.",
      ],
    };
  }
  return {};
}
