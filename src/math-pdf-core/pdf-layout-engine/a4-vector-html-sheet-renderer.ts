/**
 * @file a4-vector-html-sheet-renderer.ts
 * @description مصير صفحات A4 HTML/SVG بالطابع الوزاري المصري الفاخر (المعاصر / الفارس المطوّر)
 * والخلفية البيضاء الناصعة (#ffffff).
 * يوفر نظام السمات اللونية الخمس الفاخرة وعقد العناصر القابلة للطباعة (بما يشمل كبسولات المفاهيم،
 * القوانين المؤطرة، خطوات الحل المرقمة، شارات المحافظات، وجدول مفاتيح الإجابة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 195 سطراً).
 */

import type { MathQuestionCognitiveDepth, QuestionAssessmentIR } from "../ir/question-assessment-ir";
import type { WorksheetLawsTableIR } from "../ir/worksheet-laws-table-ir";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { CartesianGraphSpec } from "../ssot/cartesian-graph-spec-ssot";
import type { PrintColorThemeId } from "../ssot/pdf-print-settings-ssot";
import type { PartialStatsFigureSpec } from "../structured-figures/structured-figure-json-extractor";

export const MODULE_ID_A4_VECTOR_HTML_SHEET_RENDERER =
  "a4_vector_html_sheet_renderer" as const;

export interface PrintableMathQuestionItem {
  readonly id: string;
  readonly questionNumber: number;
  readonly kind: "mcq" | "essay_geometry" | "essay_algebra";
  readonly branchBadgeAr: string;
  readonly marks: number;
  readonly promptAr: string;
  readonly mcqChoicesAr?: readonly [string, string, string, string];
  readonly correctMcqIndex?: 0 | 1 | 2 | 3;
  /** فهارس البدائل التي كانت فارغة في المصدر وملأها النظام تلقائياً بقيمة مشابهة خاطئة (تُلوّن بالأخضر) */
  readonly synthesizedMcqIndices?: readonly number[];
  readonly modelAnswerAr: string;
  readonly finalCanonicalAnswerAr?: string;
  readonly solutionStepsAr?: readonly string[];
  readonly givenDataAr?: string;
  readonly requiredToFindAr?: string;
  readonly citationBadgeAr?: string;
  readonly ideaIndex?: number;
  readonly geometryFigure?: CanonicalGeometryFigureIR;
  readonly graphSpec?: CartesianGraphSpec;
  readonly solutionGraphSpec?: CartesianGraphSpec;
  readonly solutionRawSvgMarkup?: string;
  readonly blankStudentAxisSvgMarkup?: string;
  readonly figureScaleOverride?: number;
  readonly rawSvgMarkup?: string;
  readonly isFigureLocked?: boolean;
  readonly rawDrawingTagArabic?: string;
  readonly figureDiagnosticsAr?: readonly string[];
  readonly partialStatsFigureSpec?: PartialStatsFigureSpec;
  readonly answerLinesCount?: number;
  readonly hasCustomAnswerLines?: boolean;
  readonly hasDottedDivider?: boolean;
  /** حقول إضافية اختيارية خاصة بالمذكرات التعليمية والمراجعات النهائية */
  readonly ideaBannerTitleAr?: string;
  readonly conceptExplanationAr?: string;
  readonly framedRuleAr?: string;
  readonly worksheetLawsTables?: readonly WorksheetLawsTableIR[];
  readonly studentDrillPromptAr?: string;
  readonly isWorkedExample?: boolean;
  readonly isLawsOnlyAnchor?: boolean;
  readonly isLawsReferenceDocument?: boolean;
  readonly capsuleBranchBadgeAr?: string;
  readonly cognitiveDepth?: MathQuestionCognitiveDepth;
}

export interface PrintThemePaletteTokens {
  readonly primaryHex: string;
  readonly secondaryHex: string;
  readonly accentHex: string;
  readonly questionKeywordHex: string;
  readonly badgeBgHex: string;
  readonly borderHex: string;
  readonly softSurfaceHex: string;
  readonly solutionStripBgHex: string;
  readonly solutionStripGradientCss: string;
  readonly solutionStripBorderHex: string;
  readonly solutionStripTextHex: string;
  readonly ruleBgHex: string;
  readonly ruleBorderHex: string;
  readonly solvedBgHex: string;
  readonly solvedBorderHex: string;
  readonly solvedTextHex: string;
  readonly headerGradientCss: string;
}

export function resolvePrintThemePalette(
  themeId: PrintColorThemeId
): PrintThemePaletteTokens {
  if (themeId === "sky_editorial") {
    return {
      primaryHex: "#0284C7",
      secondaryHex: "#7E6BA8",
      accentHex: "#C81E1E",
      questionKeywordHex: "#C81E1E",
      badgeBgHex: "#E3F2F8",
      borderHex: "#2998D0",
      softSurfaceHex: "#F6F4FB",
      solutionStripBgHex: "#F4F1FA",
      solutionStripGradientCss: "linear-gradient(90deg, #F9F7FD 0%, #EFEBF8 50%, #F9F7FD 100%)",
      solutionStripBorderHex: "#DDD5EE",
      solutionStripTextHex: "#6D569A",
      ruleBgHex: "#F0F8FC",
      ruleBorderHex: "#0284C7",
      solvedBgHex: "#F0FDF4",
      solvedBorderHex: "#15803D",
      solvedTextHex: "#064E3B",
      headerGradientCss: "linear-gradient(135deg, #0369A1 0%, #0284C7 55%, #0EA5E9 100%)",
    };
  }
  if (themeId === "emerald_moasser") {
    return {
      primaryHex: "#047857",
      secondaryHex: "#0F5257",
      accentHex: "#059669",
      questionKeywordHex: "#C81E1E",
      badgeBgHex: "#E6F6F0",
      borderHex: "#2F9E7E",
      softSurfaceHex: "#DCF2EA",
      solutionStripBgHex: "#D1EFE5",
      solutionStripGradientCss: "linear-gradient(90deg, #DEF4EC 0%, #C6EADC 50%, #DEF4EC 100%)",
      solutionStripBorderHex: "#74C6AA",
      solutionStripTextHex: "#065F46",
      ruleBgHex: "#F0FAF6",
      ruleBorderHex: "#047857",
      solvedBgHex: "#ECFDF5",
      solvedBorderHex: "#047857",
      solvedTextHex: "#064E3B",
      headerGradientCss: "linear-gradient(135deg, #065F46 0%, #047857 55%, #10B981 100%)",
    };
  }
  if (themeId === "math_teal") {
    return {
      primaryHex: "#B81D53",
      secondaryHex: "#6B2146",
      accentHex: "#D6336C",
      questionKeywordHex: "#0369A1",
      badgeBgHex: "#FCEBF1",
      borderHex: "#D65A84",
      softSurfaceHex: "#F7E2EA",
      solutionStripBgHex: "#F7D9E4",
      solutionStripGradientCss: "linear-gradient(90deg, #FAE4EC 0%, #F4CDD9 50%, #FAE4EC 100%)",
      solutionStripBorderHex: "#E39BB5",
      solutionStripTextHex: "#7A153E",
      ruleBgHex: "#FDF2F6",
      ruleBorderHex: "#B81D53",
      solvedBgHex: "#F0FDF4",
      solvedBorderHex: "#15803D",
      solvedTextHex: "#064E3B",
      headerGradientCss: "linear-gradient(135deg, #9B1644 0%, #B81D53 55%, #D6336C 100%)",
    };
  }
  if (themeId === "amber_gold") {
    return {
      primaryHex: "#C65D3B",
      secondaryHex: "#3D3929",
      accentHex: "#D97757",
      questionKeywordHex: "#1E40AF",
      badgeBgHex: "#FDF2EC",
      borderHex: "#D97757",
      softSurfaceHex: "#F6E7DC",
      solutionStripBgHex: "#F7E2D4",
      solutionStripGradientCss: "linear-gradient(90deg, #FAEBDF 0%, #F3D7C4 50%, #FAEBDF 100%)",
      solutionStripBorderHex: "#E2A887",
      solutionStripTextHex: "#7C2D12",
      ruleBgHex: "#FEF7F4",
      ruleBorderHex: "#C65D3B",
      solvedBgHex: "#F0FDF4",
      solvedBorderHex: "#15803D",
      solvedTextHex: "#064E3B",
      headerGradientCss: "linear-gradient(135deg, #B34F2E 0%, #C65D3B 55%, #D97757 100%)",
    };
  }
  if (themeId === "photocopy_black") {
    return {
      primaryHex: "#000000",
      secondaryHex: "#1E293B",
      accentHex: "#334155",
      questionKeywordHex: "#000000",
      badgeBgHex: "#F8FAFC",
      borderHex: "#1E293B",
      softSurfaceHex: "#F1F5F9",
      solutionStripBgHex: "#E2E8F0",
      solutionStripGradientCss: "linear-gradient(90deg, #E2E8F0 0%, #CBD5E1 50%, #E2E8F0 100%)",
      solutionStripBorderHex: "#64748B",
      solutionStripTextHex: "#0F172A",
      ruleBgHex: "#FFFFFF",
      ruleBorderHex: "#334155",
      solvedBgHex: "#FFFFFF",
      solvedBorderHex: "#475569",
      solvedTextHex: "#000000",
      headerGradientCss: "linear-gradient(135deg, #000000 0%, #1E293B 100%)",
    };
  }
  if (themeId === "navy_gold") {
    return {
      primaryHex: "#0F1E36",
      secondaryHex: "#1C3358",
      accentHex: "#9A7828",
      questionKeywordHex: "#B91C1C",
      badgeBgHex: "#F8F4EA",
      borderHex: "#344D73",
      softSurfaceHex: "#F2EBDA",
      solutionStripBgHex: "#EFE6CE",
      solutionStripGradientCss: "linear-gradient(90deg, #F5EEDD 0%, #E8DCBC 50%, #F5EEDD 100%)",
      solutionStripBorderHex: "#C9AD6A",
      solutionStripTextHex: "#1C3358",
      ruleBgHex: "#FBF8F0",
      ruleBorderHex: "#B08D3A",
      solvedBgHex: "#F4F7F4",
      solvedBorderHex: "#7A9E84",
      solvedTextHex: "#193824",
      headerGradientCss: "linear-gradient(135deg, #0A1526 0%, #132644 58%, #1E3A63 100%)",
    };
  }
  return {
    primaryHex: "#7654B8",
    secondaryHex: "#5B3F96",
    accentHex: "#8B6CD0",
    questionKeywordHex: "#C81E1E",
    badgeBgHex: "#F5F2FD",
    borderHex: "#A890DF",
    softSurfaceHex: "#F2EEFC",
    solutionStripBgHex: "#EEE8FC",
    solutionStripGradientCss: "linear-gradient(90deg, #F5F1FE 0%, #E7DFFA 50%, #F5F1FE 100%)",
    solutionStripBorderHex: "#C7B5F2",
    solutionStripTextHex: "#5B3F96",
    ruleBgHex: "#FAF8FF",
    ruleBorderHex: "#7654B8",
    solvedBgHex: "#F0FDF4",
    solvedBorderHex: "#15803D",
    solvedTextHex: "#064E3B",
    headerGradientCss: "linear-gradient(135deg, #6A49AD 0%, #7B5AC0 55%, #9577D4 100%)",
  };
}

/**
 * يحول عنصر `QuestionAssessmentIR` القياسي إلى عنصر مطبعي غني بكافة البيانات (`PrintableMathQuestionItem`).
 */
export function convertQuestionAssessmentIRToPrintableItem(
  q: QuestionAssessmentIR,
  branchNameAr: string
): PrintableMathQuestionItem {
  const isGeo = Boolean(q.attachedGeometryFigure);
  return {
    id: q.questionId,
    questionNumber: q.displayOrderNumber,
    kind: q.patternKind === "mcq" ? "mcq" : isGeo ? "essay_geometry" : "essay_algebra",
    branchBadgeAr: branchNameAr,
    marks: q.allocatedMarks,
    promptAr: q.promptArabic,
    mcqChoicesAr: q.mcqChoicesArabic,
    correctMcqIndex: q.correctMcqChoiceIndex,
    synthesizedMcqIndices: q.synthesizedMcqIndices,
    modelAnswerAr:
      q.modelSolutionStepsArabic.length > 0
        ? q.modelSolutionStepsArabic.join(" ⇐ ")
        : q.finalCanonicalAnswerArabic,
    finalCanonicalAnswerAr: q.finalCanonicalAnswerArabic || undefined,
    solutionStepsAr:
      q.modelSolutionStepsArabic.length > 0
        ? q.modelSolutionStepsArabic
        : q.finalCanonicalAnswerArabic?.trim().length > 0
          ? [q.finalCanonicalAnswerArabic]
          : undefined,
    givenDataAr:
      q.givenDataArabic && q.givenDataArabic.length > 0
        ? q.givenDataArabic.join(" ، ")
        : undefined,
    requiredToFindAr: q.requiredToProveOrFindArabic,
    citationBadgeAr: q.authenticCitation?.governorateNameArabic,
    geometryFigure: q.attachedGeometryFigure,
    graphSpec: q.graphSpec,
    solutionGraphSpec: q.solutionGraphSpec,
    solutionRawSvgMarkup: q.solutionRawSvgMarkup,
    blankStudentAxisSvgMarkup: q.blankStudentAxisSvgMarkup,
    rawSvgMarkup: q.rawSvgMarkup,
    isFigureLocked: q.isFigureLocked,
    rawDrawingTagArabic: q.rawDrawingTagArabic,
    figureDiagnosticsAr: q.figureDiagnosticsAr,
    partialStatsFigureSpec: q.partialStatsFigureSpec,
    answerLinesCount: q.answerLinesCount,
    hasCustomAnswerLines: q.hasCustomAnswerLines,
    hasDottedDivider: q.hasDottedDivider,
    cognitiveDepth: q.cognitiveDepth,
  };
}
