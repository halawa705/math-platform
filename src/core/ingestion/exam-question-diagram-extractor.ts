/**
 * @file exam-question-diagram-extractor.ts
 * @description مستخرج ومُنظف الرسوم الهندسية والبيانية والإحصائية ونماذج المساحة والقسمة بالتجزئة لأسئلة الاختبارات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { CartesianGraphSpec } from "../ssot/cartesian-graph-spec-ssot";
import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { detectAndBuildAreaModelSvg } from "../geometry-engine/arithmetic-area-model/area-model-arithmetic-svg-builder";
import { isStudentAskedToConstructAreaModel } from "../geometry-engine/arithmetic-area-model/area-model-decomposer-ssot";
import { detectAndBuildPartialQuotientsDivisionSvg } from "../geometry-engine/arithmetic-area-model/partial-quotients-division-svg-builder";
import { combineProblemAndTagGeometryContext } from "../geometry-engine/description-intake/problem-geometry-context-extractor";
import { parseCartesianGraphDescription } from "../geometry-engine/graph-compositor/graph-fact-parser";
import { synthesizeQuadraticCurveFromPrompt } from "../geometry-engine/graph-compositor/quadratic-curve-prompt-synthesizer";
import { synthesizeLinearIntersectionFromPrompt } from "../geometry-engine/graph-compositor/linear-intersection-prompt-synthesizer";
import { isFunctionGraphingQuestionPrompt } from "../geometry-engine/graph-compositor/function-graphing-solution-synthesizer";
import { isStudentAskedToPlotCoordinateTask } from "../geometry-engine/analytic-function-family/blank-coordinate-grid-and-solution-synthesizer";
import {
  isDiscretePointsProjectionLeakPrompt,
  isQuadrantOrAxisIdentificationLeakPrompt,
} from "../geometry-engine/analytic-function-family/coordinate-quadrant-and-projection-leak-guard";
import { isStudentAskedToConstructStatsChart } from "../statistics-engine/statistics-construction-solution-svg-synthesizer";
import { matchGeometryWithDiagnostics } from "../geometry-engine/natural-arabic-geometry-matcher";
import { matchAndRenderStatisticsFigure } from "../statistics-engine/statistics-orchestrator";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { buildStructuredStatisticsFigure } from "../structured-figures/structured-statistics-figure-builder";
import { recoverStrippedStatsFigureFromContext } from "../statistics-engine/statistics-chart-table-value-recovery";
import {
  stripStructuredFigureTagsFromText,
  type PartialStatsFigureSpec,
} from "../structured-figures/structured-figure-json-extractor";
import { cleanStudentFacingMathPromptSSOT } from "./notebooklm-citation-latex-sanitizer";
import {
  hasMeaningfulPromptText,
  recoverAskedPromptFromFigureTag,
} from "./printable-question-self-healer-ssot";
import {
  isDiagramJustifiedForQuestion,
  shouldTriggerGeometryDiagramForPrompt,
  type CurriculumStageKind,
} from "./unsolicited-diagram-guard";

export const MODULE_ID_EXAM_QUESTION_DIAGRAM_EXTRACTOR =
  "exam_question_diagram_extractor" as const;

export interface ExtractedExamQuestionDiagrams {
  readonly rawSvgMarkup?: string;
  readonly attachedGeometryFigure?: CanonicalGeometryFigureIR;
  readonly graphSpec?: CartesianGraphSpec;
  readonly figureDiagnosticsAr?: readonly string[];
  readonly partialStatsSpec?: PartialStatsFigureSpec;
  readonly rawDrawingTagArabic?: string;
}

const EMPTY_DRAWING_PLACEHOLDER_REGEX =
  /^(?:\[?\s*(?:فارغ|لا\s*يوجد(?:\s*رسم)?|بدون\s*رسم|لا\s*رسم|غير\s*مطلوب|none|null|n\/a|-+|—+)\s*\]?)$/i;

export function sanitizeRawDrawingField(raw: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (EMPTY_DRAWING_PLACEHOLDER_REGEX.test(trimmed)) return "";
  return trimmed;
}

export function extractExamQuestionDiagrams(params: {
  readonly block: string;
  readonly basePrompt: string;
  readonly rawDrawing: string;
  readonly branchId: MathBranchId;
  readonly lessonId: string;
  readonly lessonTitleArabic: string;
  readonly orderNumber: number;
  readonly gradeId?: string;
  readonly stage?: CurriculumStageKind;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
  readonly isWorkedExample?: boolean;
}): ExtractedExamQuestionDiagrams {
  const {
    block,
    basePrompt,
    rawDrawing,
    branchId,
    lessonId,
    lessonTitleArabic,
    orderNumber,
    gradeId,
    stage,
    notationLanguage = "english",
    numeralMode = "western",
    isWorkedExample,
  } = params;
  const effectiveWorkedExample = Boolean(isWorkedExample || /_ex_\d+$/i.test(lessonId));

  const cleanRawDrawing = sanitizeRawDrawingField(rawDrawing);
  const graphMatch = block.match(/`?[ \t]*\[?\s*رسم\s*بياني\s*:\s*([^\]\n`]+)\][ \t]*`?/i);
  const tagMatch = block.match(
    /`?[ \t]*\[?\s*(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:\s*([^\]\n`]+)\][ \t]*`?/i
  );

  const explicitTagText =
    cleanRawDrawing ||
    graphMatch?.[1] ||
    sanitizeRawDrawingField(tagMatch?.[1] ?? "");
  const hasExplicitTag = Boolean(explicitTagText.trim());

  const fullDrawingContext = `${basePrompt} ${explicitTagText}`.trim();

  // أسئلة «مثل بيانياً / ارسم منحنى» أو تحديد الأرباع أو مسقط نقط منفردة لا يُرفق بها رسم في متن السؤال منعاً للتسريب
  if (
    isFunctionGraphingQuestionPrompt(basePrompt) ||
    isStudentAskedToConstructStatsChart(basePrompt) ||
    (!hasExplicitTag && isStudentAskedToPlotCoordinateTask(basePrompt)) ||
    (!hasExplicitTag &&
      !effectiveWorkedExample &&
      (isQuadrantOrAxisIdentificationLeakPrompt(basePrompt) ||
        isDiscretePointsProjectionLeakPrompt(basePrompt)))
  ) {
    return {};
  }

  // 0. المسار الرئيسي المهيكل (`[شكل: {...}]` / `[شكل: null]`): أولوية مطلقة بدون تخمين نصي
  const structuredCandidate = cleanRawDrawing || block;
  const structured = resolveStructuredFigureFromInput({
    rawText: structuredCandidate,
    figureId: `struct_${lessonId}_${orderNumber}`,
    notationLanguage,
    numeralMode,
    contextPromptArabic: basePrompt || block,
  });
  if (structured.handled) {
    if (!structured.rawSvgMarkup && !structured.figure && structured.partialStatsSpec) {
      const recoveredSpec = recoverStrippedStatsFigureFromContext(
        structured.partialStatsSpec,
        [basePrompt, block]
      );
      if (recoveredSpec) {
        const recoveredFig = buildStructuredStatisticsFigure(
          recoveredSpec,
          `struct_rec_${lessonId}_${orderNumber}`,
          notationLanguage,
          numeralMode
        );
        if (recoveredFig?.rawSvgMarkup) {
          return { attachedGeometryFigure: recoveredFig, rawSvgMarkup: recoveredFig.rawSvgMarkup, rawDrawingTagArabic: structured.rawTag };
        }
      }
    }
    if (!structured.rawSvgMarkup && !structured.figure && !structured.graphSpec && !structured.isExplicitNull && !structured.partialStatsSpec) {
      const fb = matchGeometryWithDiagnostics({ problemPrompt: basePrompt }, `geom_fb_${lessonId}_${orderNumber}`, notationLanguage, { isWorkedExample: effectiveWorkedExample });
      if (fb?.figure) return { attachedGeometryFigure: fb.figure, rawDrawingTagArabic: structured.rawTag };
    }
    return {
      attachedGeometryFigure: structured.figure,
      graphSpec: structured.graphSpec,
      rawSvgMarkup: structured.rawSvgMarkup,
      figureDiagnosticsAr: structured.diagnosticsAr,
      partialStatsSpec: structured.partialStatsSpec,
      rawDrawingTagArabic: structured.rawTag,
    };
  }

  // ١. نموذج التجزئة للقسمة (خوارزمية التجزئة)
  if (hasExplicitTag || /المقابل|المقابلة/i.test(basePrompt)) {
    const partialQuotientsSvg = detectAndBuildPartialQuotientsDivisionSvg(
      fullDrawingContext,
      { numeralMode, notationLanguage }
    );
    if (partialQuotientsSvg) {
      return {
        rawSvgMarkup: partialQuotientsSvg,
        rawDrawingTagArabic: explicitTagText || undefined,
      };
    }
  }

  // ٢. نموذج مساحة المستطيل (الضرب والقسمة) — محمي من التسريب عند أسئلة الحل اليدوي والأسئلة النظرية
  if (!isStudentAskedToConstructAreaModel(basePrompt, hasExplicitTag)) {
    const areaModelSource = hasExplicitTag ? explicitTagText : fullDrawingContext;
    const areaModelSvg =
      detectAndBuildAreaModelSvg(areaModelSource, { numeralMode, notationLanguage }) ??
      (hasExplicitTag
        ? detectAndBuildAreaModelSvg(fullDrawingContext, { numeralMode, notationLanguage })
        : null);
    if (areaModelSvg) {
      return {
        rawSvgMarkup: areaModelSvg,
        rawDrawingTagArabic: explicitTagText || undefined,
      };
    }
  }

  // ٣. الرسوم والجداول الإحصائية الصريحة: توجه مباشرةً للمحرك الإحصائي دون المرور بالمعالج الهندسي الإقليدي
  const isExplicitStatsTag =
    /\[\s*رسم\s*(?:إحصائي|احصائي)/i.test(block) ||
    /(?:مخطط\s*(?:ال)?(?:نقاط|صندوق)|الساق\s*والأوراق|ساق\s*وأوراق|مدرج\s*تكراري|أعمدة\s*(?:بيانية|مزدوجة)|قطاع(?:ات)?\s*(?:ال)?دائري|مضلع\s*تكراري|منحنى\s*تكراري|منحنى\s*(?:متجمع\s*)?(?:صاعد|نازل|هابط)|شجر(?:ة)?\s*(?:ال)?احتمال|جدول\s*(?:توزيع\s*)?تكراري|نوع\s*=\s*(?:مخطط|أعمدة|مدرج|صندوق|نقاط|ساق|قطاعات))/i.test(
      explicitTagText
    );
  if (hasExplicitTag && isExplicitStatsTag) {
    const preferFullContext =
      /(?:مخطط\s*(?:ال)?نقاط|التمثيل\s*بالنقاط)/i.test(basePrompt) && /نوع\s*=\s*أعمدة/i.test(explicitTagText);
    const statsFig =
      (preferFullContext
        ? matchAndRenderStatisticsFigure(fullDrawingContext, `stats_${lessonId}_${orderNumber}`, numeralMode, notationLanguage)
        : matchAndRenderStatisticsFigure(explicitTagText, `stats_${lessonId}_${orderNumber}`, numeralMode, notationLanguage)) ??
      matchAndRenderStatisticsFigure(fullDrawingContext, `stats_${lessonId}_${orderNumber}`, numeralMode, notationLanguage);
    if (statsFig) {
      return {
        attachedGeometryFigure: statsFig,
        rawDrawingTagArabic: explicitTagText || undefined,
      };
    }
    return {};
  }

  const rawGraphInput =
    graphMatch?.[1] ??
    (/دالة|منحنى|تمثيل\s*بياني|مستوى\s*إحداثي|شبكة\s*تربيعية|محور(?:ي)?\s*الإحداثيات/i.test(explicitTagText)
      ? explicitTagText
      : undefined);
  const graphSpec =
    (rawGraphInput ? parseCartesianGraphDescription(rawGraphInput) ?? undefined : undefined) ??
    synthesizeQuadraticCurveFromPrompt(basePrompt, explicitTagText) ??
    synthesizeLinearIntersectionFromPrompt(basePrompt, explicitTagText);

  const shouldTryGeo =
    !graphSpec &&
    (hasExplicitTag ||
      shouldTriggerGeometryDiagramForPrompt({
        promptArabic: basePrompt,
        hasExplicitTag: false,
        branchId,
        gradeId,
        stage,
        lessonTitleArabic,
      }));

  const combinedGeo = shouldTryGeo
    ? combineProblemAndTagGeometryContext(explicitTagText, basePrompt)
    : "";

  const diagramAllowed = isDiagramJustifiedForQuestion({
    promptArabic: basePrompt,
    rawDiagramTagText: combinedGeo || explicitTagText || (graphSpec ? basePrompt : ""),
    hasExplicitTag: hasExplicitTag || Boolean(graphSpec),
    branchId,
    gradeId,
    stage,
    lessonTitleArabic,
  });

  if (!diagramAllowed) {
    return {};
  }

  if (graphSpec) {
    return {
      graphSpec,
      rawDrawingTagArabic: explicitTagText || undefined,
    };
  }

  // أسئلة الإحصاء أو المسائل الإحصائية النصية الصريحة في أي فرع: تُمرر للمحرك الإحصائي قبل الهندسي
  const hasProseStatsCue =
    /(?:مخطط\s*(?:ال)?(?:أعمدة|نقاط|صندوق)|مدرج\s*تكراري|الساق\s*والأوراق|قطاع(?:ات)?\s*(?:ال)?دائري|التكرار\s*=|تكرارها\s*\d|يرتفع\s*إلى\s*التكرار|فوق\s*القيمة\s*\d)/i.test(
      fullDrawingContext
    );
  if ((branchId === "statistics_probability" || hasProseStatsCue) && !/\[\s*رسم\s*هندسي\s*:/i.test(block)) {
    const implicitStats =
      matchAndRenderStatisticsFigure(explicitTagText || basePrompt, `stats_${lessonId}_${orderNumber}`, numeralMode, notationLanguage) ??
      matchAndRenderStatisticsFigure(fullDrawingContext, `stats_${lessonId}_${orderNumber}`, numeralMode, notationLanguage);
    if (implicitStats) {
      return {
        attachedGeometryFigure: implicitStats,
        rawDrawingTagArabic: explicitTagText || undefined,
      };
    }
    if (branchId === "statistics_probability") return {};
  }

  const geoDiag = combinedGeo
    ? matchGeometryWithDiagnostics(
        {
          geometryTag: explicitTagText || undefined,
          problemPrompt: basePrompt,
        },
        `geom_${lessonId}_${orderNumber}`,
        notationLanguage,
        { isWorkedExample: effectiveWorkedExample }
      )
    : undefined;

  return {
    attachedGeometryFigure: geoDiag?.figure,
    figureDiagnosticsAr:
      geoDiag && (!geoDiag.figure || geoDiag.warnings.length > 0)
        ? geoDiag.warnings
        : undefined,
    rawDrawingTagArabic: explicitTagText || undefined,
  };
}

export function cleanExamStudentPromptArabic(
  basePrompt: string,
  hasRenderedFigure = true
): string {
  const withoutStructured = stripStructuredFigureTagsFromText(basePrompt);
  const hadLeadingTag = /^`?[ \t]*\[\s*(?:رسم|شكل|نموذج\s*بصري)/i.test(basePrompt.trim());
  const withFallbackTag = hasRenderedFigure
    ? withoutStructured.replace(
        /`?[ \t]*\[?\s*(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:\s*[^\]\n`]+\]\.?[ \t]*`?/gi,
        ""
      )
    : withoutStructured.replace(
        /`?[ \t]*\[\s*(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:\s*([^\]\n`]+)\][ \t]*`?/gi,
        (_m, inner: string) =>
          inner
            .replace(/[;؛]\s*/g, "، ")
            .replace(/\bالمطلوب\s*:\s*/i, "المطلوب: ")
            .trim()
      );
  let stripped = withFallbackTag
    .replace(/`/g, "")
    .replace(
      /(?:^|\n)\s*(?:الرسم|رسم|الشكل)(?:\s*(?:المقابل|الهندسي|البياني|الإحصائي|الاحصائي|التوضيحي|التخطيطي))?\s*:[^\n]*/gi,
      ""
    )
    .replace(/(?:^|\n)\s*(?:الرسم|رسم|الشكل|الدرس|الفكرة)\s*:[^\n]*/gim, "")
    .replace(/(?:^|\n)\s*(?:الرسم|رسم|الشكل)\s*$/gim, "")
    .replace(/(?:^|\n)\s*(?:لا يوجد رسم|بدون رسم|لا رسم)[^\n]*/gi, "")
    .replace(
      /(?:^|\n)\s*(?:الإجابة_الصحيحة|الإجابة الصحيحة|إجابة_الصحيحة|إجابة الصحيحة|الإجابة|الحل|خطوات الحل|خطوات_الحل)\s*:[^\n]*/gi,
      ""
    )
    .replace(
      /(?:\{\s*محافظة\s+[^}\n]+\s*\}|\[\s*(محافظة\s+[^\]\n]+)\s*\]|\(\s*(محافظة\s+[^)\n]+)\s*\))/gi,
      ""
    )
    .replace(/^(?:[\s،,.;:؛\-–]+(?![0-9٠-٩]))+/, "")
    .trim();
  if (hasRenderedFigure && hadLeadingTag && /^[\s،,.:؛\-–]*فإن\s+/i.test(stripped)) {
    stripped = stripped.replace(/^[\s،,.:؛\-–]*فإن\s+/i, "في الشكل المقابل، ");
  }
  const cleaned = cleanStudentFacingMathPromptSSOT(stripped);
  if (!hasMeaningfulPromptText(cleaned)) {
    const recovered = recoverAskedPromptFromFigureTag(basePrompt);
    if (recovered) {
      return cleanStudentFacingMathPromptSSOT(recovered);
    }
  }
  return cleaned;
}
