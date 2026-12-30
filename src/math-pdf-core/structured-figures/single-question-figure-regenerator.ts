/**
 * @file single-question-figure-regenerator.ts
 * @description مساعد ذري لإعادة محاولة توليد الشكل الهندسي أو البياني لسؤال واحد داخل محرر السؤال
 * بعد تعديل المعلم لنص السؤال أو الزوايا، سواء من بطاقة `[شكل: {...}]` المخزّنة أو من النص العربي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 95 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { CartesianGraphSpec } from "../ssot/cartesian-graph-spec-ssot";
import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { extractExamQuestionDiagrams } from "../ingestion/exam-question-diagram-extractor";

export const MODULE_ID_SINGLE_QUESTION_FIGURE_REGENERATOR =
  "single_question_figure_regenerator" as const;

export interface SingleQuestionFigureRegenerationResult {
  readonly ok: boolean;
  readonly geometryFigure?: CanonicalGeometryFigureIR;
  readonly graphSpec?: CartesianGraphSpec;
  readonly rawSvgMarkup?: string;
  readonly diagnosticsAr?: readonly string[];
  readonly statusMessageAr: string;
}

export function regenerateFigureForSingleQuestion(params: {
  readonly promptLatex: string;
  readonly rawDrawingTagArabic?: string;
  readonly figureId: string;
  readonly branchId?: MathBranchId;
  readonly notationLanguage: MathNotationLanguage;
  readonly numeralMode: NumeralDisplayMode;
}): SingleQuestionFigureRegenerationResult {
  const promptLatex = (params.promptLatex || "").trim();
  const rawTag = (params.rawDrawingTagArabic || "").trim();
  const { figureId, branchId = "plane_geometry", notationLanguage, numeralMode } = params;

  // المسار الأول: تفضيل بطاقة `[شكل: {...}]` داخل النص المعدّل ثم البطاقة المخزّنة
  const hasInlineTag = /`?\[\s*شكل\s*:/i.test(promptLatex);
  if (hasInlineTag || rawTag) {
    const structured = resolveStructuredFigureFromInput({
      rawText: hasInlineTag ? promptLatex : rawTag,
      figureId,
      notationLanguage,
      numeralMode,
      contextPromptArabic: promptLatex,
    });
    if (structured.handled) {
      if (structured.figure || structured.graphSpec || structured.rawSvgMarkup) {
        return {
          ok: true,
          geometryFigure: structured.figure,
          graphSpec: structured.graphSpec,
          rawSvgMarkup: structured.rawSvgMarkup,
          diagnosticsAr: structured.diagnosticsAr,
          statusMessageAr: "✅ تم إعادة توليد الرسم الهندسي بنجاح.",
        };
      }
      return {
        ok: false,
        diagnosticsAr: structured.diagnosticsAr,
        statusMessageAr:
          structured.diagnosticsAr?.[0] ||
          "⚠️ لا يزال هناك تعارض هندسي يمنع رسم الشكل — راجع المعطيات والزوايا.",
      };
    }
  }

  // المسار الثاني: استنباط الرسم من النص العربي المعدّل مباشرة
  const extracted = extractExamQuestionDiagrams({
    block: promptLatex,
    basePrompt: promptLatex,
    rawDrawing: rawTag,
    branchId,
    lessonId: "manual_retry",
    lessonTitleArabic: "تعديل يدوي",
    orderNumber: 1,
    notationLanguage,
    numeralMode,
  });
  if (extracted.attachedGeometryFigure || extracted.graphSpec || extracted.rawSvgMarkup) {
    return {
      ok: true,
      geometryFigure: extracted.attachedGeometryFigure,
      graphSpec: extracted.graphSpec,
      rawSvgMarkup: extracted.rawSvgMarkup,
      diagnosticsAr: extracted.figureDiagnosticsAr,
      statusMessageAr: "✅ تم توليد الرسم من نص السؤال بنجاح.",
    };
  }
  return {
    ok: false,
    diagnosticsAr: extracted.figureDiagnosticsAr,
    statusMessageAr:
      extracted.figureDiagnosticsAr?.[0] ||
      "⚠️ لم يتم العثور على معطيات رسم كافية في نص السؤال — يمكنك اختيار رسم من المكتبة أو إضافة رسم إحصائي.",
  };
}
