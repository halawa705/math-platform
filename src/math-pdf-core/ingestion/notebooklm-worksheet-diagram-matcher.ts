/**
 * @file notebooklm-worksheet-diagram-matcher.ts
 * @description مساعد ذري موحد لمطابقة الأشكال الهندسية والرسوم البيانية في أوراق عمل NotebookLM عبر البطاقة المهيكلة `[شكل: {...}]`.
 */
import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { CartesianGraphSpec } from "../ssot/cartesian-graph-spec-ssot";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import type { CurriculumStageKind } from "./unsolicited-diagram-guard";

export const MODULE_ID_NOTEBOOKLM_WORKSHEET_DIAGRAM_MATCHER = "notebooklm_worksheet_diagram_matcher" as const;

export function resolveWorksheetItemDiagram(params: {
  readonly promptText: string;
  readonly diagramDesc?: string;
  readonly branchId: MathBranchId;
  readonly gradeId?: string;
  readonly stage?: CurriculumStageKind;
  readonly lessonTitleArabic?: string;
}): { readonly geometryFigure?: CanonicalGeometryFigureIR; readonly graphSpec?: CartesianGraphSpec } {
  const structured = resolveStructuredFigureFromInput({
    rawText: params.diagramDesc || params.promptText,
    figureId: "worksheet_struct_fig",
    contextPromptArabic: params.promptText,
  });
  if (structured.handled) {
    return {
      geometryFigure: structured.figure,
      graphSpec: structured.graphSpec,
    };
  }
  return {};
}
