"use client";

/**
 * @file side-by-side-diagram-docker.tsx
 * @description مكون ذري مستقل لتصيير بطاقة المثال المحلول أو السؤال الرياضي داخل ورقة الـ A4.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 195 سطراً).
 */

import type { PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import { formatNumeralsByModeSSOT } from "../ssot/numeral-and-unit-ssot";
import {
  resolvePrintThemePalette,
  type PrintableMathQuestionItem,
} from "./a4-vector-html-sheet-renderer";
import {
  resolveAdaptiveMCQColumnsCount,
  resolveMCQGridTailwindClass,
} from "./adaptive-mcq-options-grid-solver";
import { StructuredStepByStepSolutionBox } from "./structured-step-by-step-solution-box";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import { QuestionCardBadgeHeader } from "./question-card-badge-header";
import { AdaptiveMCQChoicesCard } from "./adaptive-mcq-choices-card";
import { StudentAnswerSpaceDocker } from "./student-answer-space-docker";
import { QuestionGivenRequiredBadges } from "./question-given-required-badges";
import { EmbeddedGeometrySVGDocker } from "./embedded-geometry-svg-docker";
import { PdfPenIcon } from "./pdf-inline-vector-badge-icons";
import { resolveQuestionCardColorScheme } from "./question-card-palette-resolver";
import { cleanStudentFacingMathPromptSSOT } from "../ingestion/notebooklm-citation-latex-sanitizer";
import { resolveQuestionCardDensity } from "./question-card-compact-density-resolver";
import { resolveAdaptiveAnswerLinesCount } from "./question-answer-lines-adaptive-resolver";
import type { FlowSolutionSlice } from "./flow-item-model";

export const MODULE_ID_SIDE_BY_SIDE_DIAGRAM_DOCKER = "side_by_side_diagram_docker" as const;

export interface SideBySideDiagramDockerProps {
  readonly question: PrintableMathQuestionItem;
  readonly displayQuestionNumber?: number;
  readonly settings: PDFPrintSettingsStateSSOT;
  /** عند تقسيم حل المثال بين صفحتين: الشريحة المعروضة من الخطوات (from = 0 رأس البطاقة، from > 0 ذيلها). */
  readonly solutionSlice?: FlowSolutionSlice;
  /** إخفاء الحل حتى لو كانت النسخة مع الإجابات (لنسخة الطالب). */
  readonly forceHideSolution?: boolean;
  /** بطاقة حل معتمدة في نهاية المذكرة (تظهر شارة إجابة سؤال X). */
  readonly isAnswerCard?: boolean;
}

export default function SideBySideDiagramDocker({
  question,
  displayQuestionNumber,
  settings,
  solutionSlice,
  forceHideSolution = false,
  isAnswerCard = false,
}: SideBySideDiagramDockerProps) {
  const isContinuation = Boolean(solutionSlice && (solutionSlice.from > 0 || solutionSlice.isTail));
  const palette = resolvePrintThemePalette(settings.colorThemeId);
  const effectiveQuestionNumber = displayQuestionNumber ?? question.questionNumber;
  const formattedQNum = formatNumeralsByModeSSOT(effectiveQuestionNumber, settings.numeralMode);
  const formattedIdeaIndex =
    question.ideaIndex !== undefined ? formatNumeralsByModeSSOT(question.ideaIndex, settings.numeralMode) : undefined;
  const isBookletDrill = question.id.includes("-drill-");
  const isBookletSolvedExample =
    Boolean(question.isWorkedExample) ||
    (question.id.startsWith("booklet-s1-") && !isBookletDrill);
  const isBookletHomework = question.id.includes("-hw-") || question.id.startsWith("booklet-s2-");
  const isBookletDrillOrHomework = isBookletDrill || isBookletHomework;
  const isAnswerCardMode = Boolean(isAnswerCard);
  const isSolvedMode =
    !forceHideSolution &&
    (isAnswerCardMode ||
      (!isAnswerCardMode &&
        (isBookletSolvedExample ||
          (!isBookletDrillOrHomework &&
            (settings.answerVisibilityMode === "questions_with_answers" ||
              settings.answerVisibilityMode === "answer_key_only")) ||
          (isBookletDrillOrHomework && settings.answerVisibilityMode === "answer_key_only"))));

  const isAnswerKeyOnlyMode = settings.answerVisibilityMode === "answer_key_only";
  const isEffectiveAnswerCard = isAnswerCardMode || isAnswerKeyOnlyMode;
  const isOddQuestion = effectiveQuestionNumber % 2 === 1;
  const { cardSurfaceBgHex, cardBorderColorHex, badgeBgColorHex, badgeGradientCss, exampleRoleLabel } =
    resolveQuestionCardColorScheme({
      isBookletSolvedExample,
      isBookletDrill,
      isBookletHomework,
      isOddQuestion,
      palette,
      isAnswerCard: isEffectiveAnswerCard,
      themeId: settings.colorThemeId,
    });

  const mcqCols = resolveAdaptiveMCQColumnsCount(
    question.mcqChoicesAr,
    settings.columnsCount === 2,
    Boolean(settings.compactHeader)
  );
  const mcqGridClass = resolveMCQGridTailwindClass(mcqCols);

  const densityMetrics = resolveQuestionCardDensity({
    question,
    isBookletSolvedExample,
    isAnswerCard: isEffectiveAnswerCard,
    columnsCount: settings.columnsCount === 2 ? 2 : 1,
  });
  const effectiveFigureScale = (settings.figureScale ?? 1) * densityMetrics.figureScaleFactor * (question.figureScaleOverride ?? 1);
  const adaptiveLines = resolveAdaptiveAnswerLinesCount({
    question,
    defaultSettingsLines: settings.essayAnswerLinesCount ?? settings.answerSpaceLines,
    hasManualEssayLinesLock: settings.hasManualEssayLinesLock,
  });

  const stepsCount = question.solutionStepsAr?.length ?? 0;
  const totalStepsLength = (question.solutionStepsAr ?? []).reduce((sum, s) => sum + s.length, 0);
  const autoCompactScale =
    stepsCount >= 5 || totalStepsLength > 240 ? 0.95 : stepsCount >= 3 || totalStepsLength > 130 ? 0.98 : 1;
  const optionsFontEm = question.mcqChoicesAr && question.mcqChoicesAr.some((c) => c.length > 18) ? "0.82em" : "0.88em";
  const cleanPromptText = cleanStudentFacingMathPromptSSOT(question.promptAr);
  const hasEmbeddedDiagram = Boolean(question.geometryFigure || question.graphSpec || question.rawSvgMarkup);

  const hasWatermarkBg = Boolean(settings.watermarkEnabled && (settings.watermarkOpacityPct ?? 0) > 0);
  const effectiveCardBg = hasWatermarkBg
    ? cardSurfaceBgHex === "#FFFFFF"
      ? "rgba(255, 255, 255, 0.72)"
      : cardSurfaceBgHex
    : cardSurfaceBgHex;

  return (
    <article
      style={{
        backgroundColor: effectiveCardBg,
        borderColor: cardBorderColorHex,
        boxShadow: "0 1px 4px rgba(15, 23, 42, 0.05)",
        breakInside: "avoid",
      }}
      className="min-w-0 w-full rounded-xl border-2 flex flex-col flex-1 h-full justify-between break-inside-avoid print:break-inside-avoid"
    >
      <div className={`${densityMetrics.cardPaddingClass} min-w-0 flex-1 flex flex-col justify-start gap-1`}>
        {!isContinuation && (
          <QuestionCardBadgeHeader
            isBookletSolvedExample={isBookletSolvedExample}
            isBookletDrill={isBookletDrill}
            isBookletHomework={isBookletHomework}
            isAnswerCard={isEffectiveAnswerCard}
            formattedQNum={formattedQNum}
            formattedMarks={formatNumeralsByModeSSOT(question.marks, settings.numeralMode)}
            exampleRoleLabel={exampleRoleLabel}
            badgeBgColorHex={badgeBgColorHex}
            badgeGradientCss={badgeGradientCss}
            cardBorderColorHex={cardBorderColorHex}
            palette={palette}
            citationBadgeAr={question.citationBadgeAr ? formatNumeralsByModeSSOT(question.citationBadgeAr, settings.numeralMode) : undefined}
            formattedIdeaIndex={formattedIdeaIndex}
          />
        )}

        {(!isAnswerKeyOnlyMode || isAnswerCardMode) && !isContinuation && (
          <div className="min-w-0" style={{ breakAfter: "avoid" }}>
            <div className="flow-root min-w-0">
              {hasEmbeddedDiagram && (
                <div className="float-left mr-2.5 mb-1.5 clear-left">
                  <EmbeddedGeometrySVGDocker
                    questionId={question.id}
                    figureScaleOverride={question.figureScaleOverride}
                    geometryFigure={question.geometryFigure}
                    graphSpec={question.graphSpec}
                    rawSvgMarkup={question.rawSvgMarkup}
                    borderHex={palette.borderHex}
                    softSurfaceHex={palette.softSurfaceHex}
                    primaryHex={palette.primaryHex}
                    accentHex={palette.accentHex}
                    numeralMode={settings.numeralMode}
                    notationLanguage={settings.notationLanguage}
                    figureScale={effectiveFigureScale}
                    columnsCount={settings.columnsCount}
                    monochromePrintSafe={settings.colorThemeId === "photocopy_black"}
                    strokeWidthMultiplier={settings.exactFontSizePt >= 15 ? 1.35 : settings.exactFontSizePt >= 14 ? 1.2 : 1}
                  />
                </div>
              )}

              <div
                style={{ lineHeight: densityMetrics.promptLineHeight }}
                className={`min-w-0 space-y-1 text-[0.95em] text-slate-900 break-words ${
                  settings.boldProseText ? "font-extrabold" : "font-normal"
                }`}
              >
                <div>
                  <SafeKaTeXBiDiMathRenderer
                    text={cleanPromptText}
                    numeralMode={settings.numeralMode}
                    notationLanguage={settings.notationLanguage}
                  />
                </div>
                <QuestionGivenRequiredBadges
                  givenDataAr={question.givenDataAr}
                  requiredToFindAr={question.requiredToFindAr}
                  primaryHex={palette.primaryHex}
                  secondaryHex={palette.secondaryHex}
                  softSurfaceHex={palette.softSurfaceHex}
                  solvedBorderHex={palette.solvedBorderHex}
                  numeralMode={settings.numeralMode}
                  notationLanguage={settings.notationLanguage}
                />
              </div>
            </div>

            {question.mcqChoicesAr && (
              <AdaptiveMCQChoicesCard
                mcqChoicesAr={question.mcqChoicesAr}
                mcqGridClass={mcqGridClass}
                optionsFontEm={optionsFontEm}
                isSolvedMode={isSolvedMode}
                correctMcqIndex={question.correctMcqIndex}
                synthesizedMcqIndices={question.synthesizedMcqIndices}
                palette={palette}
                themeId={settings.colorThemeId}
                numeralMode={settings.numeralMode}
                notationLanguage={settings.notationLanguage}
              />
            )}
          </div>
        )}

        {isSolvedMode && (
          <StructuredStepByStepSolutionBox
            item={question}
            displayQuestionNumber={effectiveQuestionNumber}
            palette={palette}
            themeId={settings.colorThemeId}
            numeralMode={settings.numeralMode}
            notationLanguage={settings.notationLanguage}
            compactScale={autoCompactScale}
            slice={solutionSlice}
            columnsCount={settings.columnsCount}
            solutionStepsStyle={settings.solutionStepsStyle ?? "numbered_badges"}
          />
        )}

        {question.studentDrillPromptAr && (!solutionSlice || solutionSlice.to >= solutionSlice.total) && (
          <div
            style={{ backgroundColor: "#FFFFFF", borderColor: palette.ruleBorderHex }}
            className="mt-1.5 px-2 py-1 rounded-lg border border-r-4 bg-white text-[0.84em] font-bold text-slate-900 shadow-2xs"
          >
            <span style={{ color: palette.accentHex }} className="font-black ml-1.5 inline-flex items-center gap-1">
              <PdfPenIcon />
              <span>حاول بنفسك:</span>
            </span>
            <SafeKaTeXBiDiMathRenderer
              text={question.studentDrillPromptAr}
              numeralMode={settings.numeralMode}
              notationLanguage={settings.notationLanguage}
            />
          </div>
        )}
      </div>

      {!isAnswerCardMode &&
        !isBookletSolvedExample &&
        (forceHideSolution || settings.answerVisibilityMode === "questions_only" || isBookletDrillOrHomework) && (
        <StudentAnswerSpaceDocker
          isBookletDrill={isBookletDrill}
          isBookletHomework={isBookletHomework}
          primaryHex={palette.primaryHex}
          answerSpaceStyle={settings.answerSpaceStyle}
          isMcq={Boolean(question.mcqChoicesAr && question.mcqChoicesAr.length > 0)}
          lineCount={adaptiveLines}
          blankStudentAxisSvgMarkup={question.blankStudentAxisSvgMarkup}
          solutionStripBgHex={palette.solutionStripBgHex}
          solutionStripGradientCss={palette.solutionStripGradientCss}
          solutionStripBorderHex={palette.solutionStripBorderHex}
          solutionStripTextHex={palette.solutionStripTextHex}
        />
      )}
    </article>
  );
}


