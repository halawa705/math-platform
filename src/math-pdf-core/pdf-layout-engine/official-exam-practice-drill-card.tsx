"use client";

/**
 * @file official-exam-practice-drill-card.tsx
 * @description مصير ذري مستقل لبطاقة التمرين الفردي («حاول بنفسك [1]» أو «الواجب المنزلي #1»)
 * في قالب ورقة الامتحان الرسمي، بتنسيق بطاقة بيضاء مستديرة الزوايا بعمودين مع سطور الحل المنقطة أو عرض الخطوات عند الحل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import React from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import type { PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import {
  formatNumeralsByModeSSOT,
  getChoiceLetterByNotationSSOT,
} from "../ssot/numeral-and-unit-ssot";
import type { PrintableMathQuestionItem, PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import { EmbeddedGeometrySVGDocker } from "./embedded-geometry-svg-docker";
import { OfficialExamSolutionStepsList } from "./official-exam-solution-steps-list";
import { resolveMcqChoiceVisualTokens } from "./pdf-mcq-choice-palette-resolver";
import { resolveWordSafeMcqGridColumns } from "./mcq-arabic-word-safe-grid-helper";
import { cleanStudentFacingMathPromptSSOT } from "../ingestion/notebooklm-citation-latex-sanitizer";

export const MODULE_ID_OFFICIAL_EXAM_PRACTICE_DRILL_CARD =
  "official_exam_practice_drill_card" as const;

export interface OfficialExamPracticeDrillCardProps {
  readonly question: PrintableMathQuestionItem;
  readonly displayNumber?: number;
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly palette: PrintThemePaletteTokens;
  readonly isSolvedMode?: boolean;
  readonly isHomework?: boolean;
  readonly isNarrowColumn?: boolean;
}

export function OfficialExamPracticeDrillCard({
  question,
  displayNumber,
  settings,
  palette,
  isSolvedMode = false,
  isHomework = false,
  isNarrowColumn = true,
}: OfficialExamPracticeDrillCardProps) {
  const numeralMode = settings.numeralMode;
  const notationLanguage = settings.notationLanguage;
  const isPhotocopy = settings.colorThemeId === "photocopy_black" || palette.primaryHex === "#000000";
  const themeAccentHex = isPhotocopy ? "#0F172A" : palette.primaryHex;
  const borderHex = isPhotocopy ? "#94A3B8" : palette.borderHex;

  const qNum = displayNumber ?? question.questionNumber;
  const formattedNum = formatNumeralsByModeSSOT(qNum, numeralMode);
  const badgeStr = isHomework ? `#${formattedNum}` : `[${formattedNum}]`;

  const hasFigure = Boolean(question.geometryFigure || question.graphSpec || question.rawSvgMarkup);
  const choices = question.mcqChoicesAr ?? [];
  const isMcq = question.kind === "mcq" || choices.length >= 2;

  const configuredLines = question.hasCustomAnswerLines && typeof question.answerLinesCount === "number"
    ? question.answerLinesCount
    : (settings.essayAnswerLinesCount ?? settings.answerSpaceLines ?? 2);
  const linesCount = isMcq ? 0 : Math.max(1, Math.min(4, configuredLines));

  const lineBorderClass =
    settings.answerSpaceStyle === "lined"
      ? "border-b border-solid border-slate-400"
      : settings.answerSpaceStyle === "grid"
        ? "border-b border-dashed border-slate-300 bg-slate-50/40"
        : "border-b border-dotted border-slate-400";

  const steps =
    question.solutionStepsAr && question.solutionStepsAr.length > 0
      ? question.solutionStepsAr.filter((s) => s && s.trim().length > 0)
      : question.modelAnswerAr?.trim()
        ? [question.modelAnswerAr]
        : [];

  const colsCount = isMcq
    ? resolveWordSafeMcqGridColumns({
        choices,
        isNarrowContext: isNarrowColumn,
        hasFigure,
      })
    : 2;
  const mcqGridClass =
    colsCount === 4
      ? "grid-cols-4 gap-1.5"
      : colsCount === 2
        ? "grid-cols-2 gap-1.5"
        : "grid-cols-1 gap-1";
  const mcqTokens = isMcq ? resolveMcqChoiceVisualTokens(settings.colorThemeId, palette) : undefined;

  return (
    <article
      style={{
        backgroundColor: "#FFFFFF",
        border: `1px solid ${borderHex}`,
        borderRadius: "8px",
        padding: "7px 10px",
      }}
      className="w-full min-w-0 break-inside-avoid print:break-inside-avoid text-slate-900 space-y-1.5"
    >
      {isHomework && question.ideaBannerTitleAr && (
        <div
          style={{ color: themeAccentHex }}
          className="text-[0.76em] font-black leading-tight truncate"
        >
          {question.ideaBannerTitleAr}
        </div>
      )}

      <div className={hasFigure ? "flex flex-row items-start justify-between gap-2 w-full" : "w-full"}>
        <div
          dir="rtl"
          className="flex-1 min-w-0 flex items-start justify-between gap-2 text-[0.88em] font-extrabold leading-snug"
        >
          <div className="flex-1 min-w-0 break-words">
            <SafeKaTeXBiDiMathRenderer
              text={cleanStudentFacingMathPromptSSOT(question.promptAr)}
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
            />
          </div>
          <span
            style={{ color: themeAccentHex }}
            className="shrink-0 font-mono font-black text-[0.95em] select-none"
          >
            {badgeStr}
          </span>
        </div>

        {hasFigure && (
          <div className="shrink-0 max-w-[125px] flex flex-col items-center">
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
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
              figureScale={(settings.figureScale ?? 0.72) * (question.figureScaleOverride ?? 1)}
              columnsCount={2}
              monochromePrintSafe={isPhotocopy}
              strokeWidthMultiplier={1}
            />
          </div>
        )}
      </div>

      {isMcq && mcqTokens && (
        <div className={`grid ${mcqGridClass} w-full pt-0.5`}>
          {choices.slice(0, 4).map((choiceText, optIdx) => {
            const isCorrect = isSolvedMode && question.correctMcqIndex === optIdx;
            const letter = getChoiceLetterByNotationSSOT(optIdx, notationLanguage);
            return (
              <div
                key={optIdx}
                style={{
                  backgroundColor: isCorrect ? mcqTokens.correctBgHex : "#FFFFFF",
                  border: `1px solid ${isCorrect ? mcqTokens.correctBorderHex : mcqTokens.capsuleBorderHex}`,
                  borderRadius: "5px",
                  padding: "1px 5px",
                }}
                className="min-w-0 flex items-center gap-1 text-[0.82em] font-bold"
              >
                <span style={{ color: themeAccentHex }} className="font-black shrink-0">
                  ({letter})
                </span>
                <div className="min-w-0 flex-1 break-words">
                  <SafeKaTeXBiDiMathRenderer
                    text={choiceText}
                    numeralMode={numeralMode}
                    notationLanguage={notationLanguage}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!isMcq && !isSolvedMode && settings.answerSpaceStyle !== "hidden" && (
        <div className="w-full space-y-1 pt-0.5" aria-label="مساحة الحل">
          <div className="flex items-end gap-1.5 w-full">
            <span className="shrink-0 text-[0.8em] font-black text-slate-800">
              {isHomework ? "إجابة الواجب:" : "الحل:"}
            </span>
            <span className={`flex-1 h-4 ${lineBorderClass}`} />
          </div>
          {Array.from({ length: Math.max(0, linesCount - 1) }).map((_, lineIdx) => (
            <div key={lineIdx} className={`w-full h-4 ${lineBorderClass}`} />
          ))}
        </div>
      )}

      {!isMcq && isSolvedMode && steps.length > 0 && (
        <div
          style={{
            backgroundColor: isPhotocopy ? "#FAFAFA" : palette.softSurfaceHex,
            border: `1px solid ${borderHex}`,
            borderRadius: "6px",
            padding: "5px 8px",
          }}
          className="w-full min-w-0"
        >
          <OfficialExamSolutionStepsList
            steps={steps}
            displayStyle={settings.solutionStepsStyle ?? "numbered_badges"}
            isPhotocopy={isPhotocopy}
            palette={palette}
            numeralMode={numeralMode}
            notationLanguage={notationLanguage}
            allowTwoColShortPair={false}
          />
        </div>
      )}
    </article>
  );
}
