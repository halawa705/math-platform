"use client";

/**
 * @file modern-editorial-paired-solution-strip.tsx
 * @description شريط «✍ الحـــــل» العرضي المشترك ومساحة النقاط/الحلول المقسومة عمودياً للقالب المدرسي الحديث.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import React from "react";
import type { PrintableMathQuestionItem, PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import type { PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import { formatNumeralsByModeSSOT } from "../ssot/numeral-and-unit-ssot";
import SafeKaTeXBiDiMathRenderer from "@/components/global-ui/safe-katex-bidi-math-renderer";
import { SolutionCartesianGraphBox } from "./solution-cartesian-graph-box";

export const MODULE_ID_MODERN_EDITORIAL_PAIRED_SOLUTION_STRIP =
  "modern_editorial_paired_solution_strip" as const;

export interface EditorialSolutionSlot {
  readonly question: PrintableMathQuestionItem;
  readonly displayNumber: number;
  readonly isSolved: boolean;
  readonly isContinuedOnNextPage?: boolean;
}

function resolveSlotAnswerLines(
  question: PrintableMathQuestionItem,
  slotsCount: number,
  hasFigure: boolean,
  settings: PDFPrintSettingsStateSSOT
): number {
  if (question.hasCustomAnswerLines && typeof question.answerLinesCount === "number") {
    return question.answerLinesCount;
  }
  if (settings.hasManualEssayLinesLock && typeof settings.essayAnswerLinesCount === "number") {
    return settings.essayAnswerLinesCount;
  }
  if (typeof settings.answerSpaceLines === "number" && settings.answerSpaceLines > 0) {
    return hasFigure ? Math.max(settings.answerSpaceLines, 3) : settings.answerSpaceLines;
  }
  if (typeof question.answerLinesCount === "number" && question.answerLinesCount > 0) {
    return question.answerLinesCount;
  }
  if (hasFigure) return 3;
  return slotsCount === 3 ? 2 : 3;
}

export function ModernEditorialPairedSolutionStrip({
  slots,
  settings,
  palette,
  extraStretchPx = 0,
  trimmedLinesCount = 0,
  isContinuationTail = false,
  overrideColumnsCount,
}: {
  readonly slots: readonly EditorialSolutionSlot[];
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly palette: PrintThemePaletteTokens;
  readonly extraStretchPx?: number;
  readonly trimmedLinesCount?: number;
  readonly isContinuationTail?: boolean;
  readonly overrideColumnsCount?: number;
}) {
  const anySolved = slots.some((s) => s.isSolved);
  if (!anySolved && settings.answerSpaceStyle === "hidden") return null;

  const isPhotocopy = settings.colorThemeId === "photocopy_black";
  const visualColsCount =
    !anySolved && overrideColumnsCount && overrideColumnsCount > 1
      ? overrideColumnsCount
      : slots.length;
  const gridColsStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: `repeat(${visualColsCount}, minmax(0, 1fr))`,
  };

  const baseLinesCount = anySolved
    ? 0
    : Math.max(
        1,
        ...slots.map((s) =>
          resolveSlotAnswerLines(
            s.question,
            visualColsCount,
            Boolean(s.question.geometryFigure || s.question.graphSpec || s.question.rawSvgMarkup),
            settings
          )
        )
      );
  const bonusLines = !anySolved && extraStretchPx >= 18 ? Math.min(10, Math.floor(extraStretchPx / 19)) : 0;
  const trimmed = !anySolved && trimmedLinesCount > 0 ? Math.max(0, trimmedLinesCount) : 0;
  const maxLinesCount = Math.max(1, baseLinesCount + bonusLines - trimmed);

  const lineBorderClass =
    settings.answerSpaceStyle === "lined"
      ? "border-b border-solid border-slate-400"
      : "border-b border-dotted border-slate-400";

  const tailActiveSlots = slots.filter(
    (s) => (s.question.solutionStepsAr?.length ?? 0) > 0 || Boolean(s.question.modelAnswerAr?.trim())
  );
  const tailQuestionNumbers = (tailActiveSlots.length > 0 ? tailActiveSlots : slots).map((s) =>
    formatNumeralsByModeSSOT(s.displayNumber, settings.numeralMode)
  );
  const stripLabel = isContinuationTail
    ? `تابع الحـــــــــل (س ${tailQuestionNumbers.join("، ")})`
    : "الحـــــــــل";

  return (
    <>
      <div
        style={{
          background: palette.solutionStripGradientCss,
          backgroundColor: palette.solutionStripBgHex,
          borderTop: `1px solid ${palette.solutionStripBorderHex}`,
          borderBottom: `1px solid ${palette.solutionStripBorderHex}`,
          padding: "2px 8px",
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
        className="w-full flex items-center justify-center"
      >
        <div className="inline-flex flex-col items-center leading-none">
          <div
            style={{ color: palette.solutionStripTextHex }}
            className="inline-flex items-center gap-1 text-[0.86em] font-black"
          >
            <svg
              data-inline-icon="true"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 19l7-7 3 3-7 7-3-3z" />
              <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
              <path d="M2 2l7.586 7.586" />
              <circle cx="11" cy="11" r="1.5" fill="currentColor" />
            </svg>
            <span>{stripLabel}</span>
          </div>
          <svg
            data-inline-icon="true"
            width="82"
            height="6"
            viewBox="0 0 82 6"
            aria-hidden="true"
            className="-mt-0.5"
          >
            <path
              d="M 4 2 Q 41 7 78 2"
              fill="none"
              stroke={palette.solutionStripTextHex}
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      <div style={gridColsStyle} className="w-full items-stretch">
        {!anySolved && overrideColumnsCount && overrideColumnsCount > 1 && slots.length === 1
          ? Array.from({ length: overrideColumnsCount }).map((_, colIdx) => (
              <div
                key={`sub-sol-${colIdx}`}
                style={{
                  borderRight: colIdx > 0 ? `1.5px solid ${palette.solutionStripBorderHex}` : undefined,
                }}
                className="min-w-0 px-3 py-1 flex flex-col justify-start"
              >
                <div className="space-y-0.5 w-full">
                  {Array.from({ length: maxLinesCount }).map((__, lIdx) => (
                    <div key={lIdx} className={`w-full h-[18px] ${lineBorderClass}`} />
                  ))}
                </div>
              </div>
            ))
          : slots.map((slot, idx) => {
          const steps =
            slot.question.solutionStepsAr && slot.question.solutionStepsAr.length > 0
              ? slot.question.solutionStepsAr
              : slot.question.modelAnswerAr
                ? [slot.question.modelAnswerAr]
                : [];

          return (
            <div
              key={`sol-${slot.question.id || idx}`}
              style={{
                borderRight: idx > 0 ? `1.5px solid ${palette.solutionStripBorderHex}` : undefined,
              }}
              className="min-w-0 px-3 py-1 flex flex-col justify-start"
            >
              {slot.isSolved ? (
                <div
                  className={
                    (slot.question.solutionGraphSpec || slot.question.solutionRawSvgMarkup) &&
                    !slot.isContinuedOnNextPage
                      ? "flex flex-row items-start justify-between gap-3 w-full"
                      : "w-full"
                  }
                >
                  <div className="flex-1 min-w-0 space-y-0.5 text-[0.86em] font-bold text-slate-900 leading-[1.45]">
                    {steps.map((st, sIdx) => {
                      const isFinalAnswerStep = !slot.isContinuedOnNextPage && sIdx === steps.length - 1;
                      const cleanStep = st
                        .replace(/(\$)\s*\.\s*$/, "$1")
                        .replace(/^(?:[-•*–—]\s+)+/, "")
                        .trim();
                      const isTableStep = /^\s*\|.*\|/m.test(cleanStep);
                      const showStepBullet =
                        !isFinalAnswerStep &&
                        !isTableStep &&
                        !/^(?:الناتج[_\s]النهائي|الإجابة[_\s]النهائية)/.test(cleanStep);
                      return (
                        <div
                          key={sIdx}
                          style={
                            isFinalAnswerStep
                              ? { color: isPhotocopy ? "#000000" : palette.primaryHex }
                              : undefined
                          }
                          className={`${isFinalAnswerStep ? "font-black" : "font-semibold"} leading-[1.42]`}
                        >
                          {showStepBullet && (
                            <span
                              aria-hidden="true"
                              style={{ color: isPhotocopy ? "#475569" : palette.secondaryHex }}
                              className="inline-block ml-1.5 text-[0.72em] align-baseline select-none"
                            >
                              ▪
                            </span>
                          )}
                          <SafeKaTeXBiDiMathRenderer
                            text={cleanStep}
                            numeralMode={settings.numeralMode}
                            notationLanguage={settings.notationLanguage}
                            className={isTableStep ? "!leading-[1.42] block w-full" : "!leading-[1.42] inline"}
                          />
                        </div>
                      );
                    })}
                  </div>
                  {(slot.question.solutionGraphSpec || slot.question.solutionRawSvgMarkup) &&
                    !slot.isContinuedOnNextPage && (
                    <SolutionCartesianGraphBox
                      solutionGraphSpec={slot.question.solutionGraphSpec}
                      solutionRawSvgMarkup={slot.question.solutionRawSvgMarkup}
                      primaryHex={palette.primaryHex}
                      accentHex={palette.secondaryHex}
                      borderHex={palette.borderHex}
                      numeralMode={settings.numeralMode}
                      notationLanguage={settings.notationLanguage}
                      monochromePrintSafe={isPhotocopy}
                      widthPx={slot.question.solutionRawSvgMarkup ? 235 : 205}
                      heightPx={155}
                    />
                  )}
                </div>
              ) : slot.question.blankStudentAxisSvgMarkup ? (
                <div className="flex flex-row items-center justify-between gap-3 w-full py-0.5">
                  <div className="flex-1 min-w-0 space-y-1">
                    {Array.from({ length: Math.min(4, maxLinesCount) }).map((_, lIdx) => (
                      <div key={lIdx} className={`w-full h-[18px] ${lineBorderClass}`} />
                    ))}
                  </div>
                  <div
                    className="w-[195px] shrink-0 rounded border border-slate-200 bg-white p-0.5 flex items-center justify-center"
                    dangerouslySetInnerHTML={{ __html: slot.question.blankStudentAxisSvgMarkup }}
                  />
                </div>
              ) : (
                <div className="space-y-1 w-full">
                  {Array.from({ length: maxLinesCount }).map((_, lIdx) => (
                    <div key={lIdx} className={`w-full h-[18px] ${lineBorderClass}`} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
