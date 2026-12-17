"use client";

/**
 * @file official-exam-worked-example-card.tsx
 * @description مصير ذري مستقل لبطاقة «مثال محلول» في قالب ورقة الامتحان الرسمي:
 * بطاقة بيضاء مؤطرة تحتوي شارة «مثال محلول» بجانب نص المثال والشكل الهندسي،
 * وأسفلها صندوق مظلل هادئ بعنوان «خطوات الحل التفصيلي والبرهان الرياضي» يعرض الخطوات بنظام المنصة (سطر مستقل أو خطوتين قصيرتين بفاصل صريح).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import React from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import type { PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem, PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import type { FlowSolutionSlice } from "./flow-item-model";
import { EmbeddedGeometrySVGDocker } from "./embedded-geometry-svg-docker";
import { SolutionCartesianGraphBox } from "./solution-cartesian-graph-box";
import { OfficialExamSolutionStepsList } from "./official-exam-solution-steps-list";
import { PdfPenIcon } from "./pdf-inline-vector-badge-icons";
import { cleanStudentFacingMathPromptSSOT } from "../ingestion/notebooklm-citation-latex-sanitizer";

export const MODULE_ID_OFFICIAL_EXAM_WORKED_EXAMPLE_CARD =
  "official_exam_worked_example_card" as const;

export interface OfficialExamWorkedExampleCardProps {
  readonly question: PrintableMathQuestionItem;
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly palette: PrintThemePaletteTokens;
  readonly solutionSlice?: FlowSolutionSlice;
  readonly forceHideSolution?: boolean;
}

export function OfficialExamWorkedExampleCard({
  question,
  settings,
  palette,
  solutionSlice,
  forceHideSolution = false,
}: OfficialExamWorkedExampleCardProps) {
  const numeralMode = settings.numeralMode;
  const notationLanguage = settings.notationLanguage;
  const isPhotocopy = settings.colorThemeId === "photocopy_black" || palette.primaryHex === "#000000";
  const themeAccentHex = isPhotocopy ? "#0F172A" : palette.primaryHex;
  const subtleBorderHex = isPhotocopy ? "#CBD5E1" : palette.borderHex;
  const innerBgHex = isPhotocopy ? "#FAFAFA" : palette.softSurfaceHex;

  const hasFigure = Boolean(question.geometryFigure || question.graphSpec || question.rawSvgMarkup);
  const rawSteps =
    question.solutionStepsAr && question.solutionStepsAr.length > 0
      ? question.solutionStepsAr.filter((s) => s && s.trim().length > 0)
      : question.modelAnswerAr?.trim()
        ? [question.modelAnswerAr]
        : [];
  const stepOffset = solutionSlice ? solutionSlice.from : 0;
  const steps = solutionSlice ? rawSteps.slice(solutionSlice.from, solutionSlice.to) : rawSteps;
  const isContinuation = Boolean(solutionSlice && (solutionSlice.from > 0 || solutionSlice.isTail));
  const isContinuedOnNextPage =
    Boolean(solutionSlice?.isContinuedOnNextPage) ||
    (solutionSlice !== undefined && solutionSlice.to < rawSteps.length);
  const hasSolutionVisual = Boolean(question.solutionGraphSpec || question.solutionRawSvgMarkup);

  return (
    <article
      style={{
        backgroundColor: "#FFFFFF",
        border: `1.2px solid ${themeAccentHex}`,
        borderRadius: "9px",
        padding: "8px 11px",
      }}
      className="w-full min-w-0 break-inside-avoid print:break-inside-avoid text-slate-900 space-y-2"
    >
      {!isContinuation && (
        <div className={hasFigure ? "flex flex-row items-start justify-between gap-3 w-full" : "w-full"}>
          <div className="flex-1 min-w-0 flex items-start gap-2 text-[0.92em] font-extrabold leading-snug">
            <span
              style={{
                backgroundColor: themeAccentHex,
                color: "#FFFFFF",
                borderRadius: "5px",
                padding: "1.5px 9px",
                WebkitPrintColorAdjust: "exact",
                printColorAdjust: "exact",
              }}
              className="shrink-0 inline-flex items-center gap-1 text-[0.82em] font-black mt-0.5 select-none"
            >
              <PdfPenIcon />
              <span>مثال محلول</span>
            </span>
            <div className="flex-1 min-w-0 break-words">
              <SafeKaTeXBiDiMathRenderer
                text={cleanStudentFacingMathPromptSSOT(question.promptAr)}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
              />
            </div>
          </div>

          {hasFigure && (
            <div
              style={{
                maxWidth: `${Math.round(185 * Math.max(1, question.figureScaleOverride ?? 1))}px`,
              }}
              className="shrink-0 flex flex-col items-center justify-start self-start"
            >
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
                figureScale={(settings.figureScale ?? 0.82) * (question.figureScaleOverride ?? 1)}
                columnsCount={1}
                monochromePrintSafe={isPhotocopy}
                strokeWidthMultiplier={settings.exactFontSizePt >= 15 ? 1.35 : settings.exactFontSizePt >= 14 ? 1.2 : 1}
              />
            </div>
          )}
        </div>
      )}

      {!forceHideSolution && (steps.length > 0 || hasSolutionVisual) && (
        <div
          style={{
            backgroundColor: innerBgHex,
            border: `1px solid ${subtleBorderHex}`,
            borderRadius: "7px",
            padding: "7px 10px",
            WebkitPrintColorAdjust: "exact",
            printColorAdjust: "exact",
          }}
          className="w-full min-w-0 space-y-1.5"
        >
          <div
            style={{
              borderBottom: `1px solid ${subtleBorderHex}66`,
              color: themeAccentHex,
            }}
            className="pb-1 text-[0.78em] font-black flex items-center justify-between"
          >
            <span>
              {isContinuation
                ? "تابع خطوات الحل التفصيلي والبرهان الرياضي:"
                : "خطوات الحل التفصيلي والبرهان الرياضي:"}
            </span>
          </div>

          <div
            className={
              hasSolutionVisual && !isContinuedOnNextPage
                ? "flex flex-row items-start justify-between gap-3 w-full"
                : "w-full"
            }
          >
            {steps.length > 0 && (
              <OfficialExamSolutionStepsList
                steps={steps}
                stepOffset={stepOffset}
                totalStepsCount={rawSteps.length}
                isContinuedOnNextPage={isContinuedOnNextPage}
                displayStyle={settings.solutionStepsStyle ?? "numbered_badges"}
                isPhotocopy={isPhotocopy}
                palette={palette}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
                allowTwoColShortPair={true}
              />
            )}
            {hasSolutionVisual && !isContinuedOnNextPage && (
              <SolutionCartesianGraphBox
                solutionGraphSpec={question.solutionGraphSpec}
                solutionRawSvgMarkup={question.solutionRawSvgMarkup}
                primaryHex={palette.primaryHex}
                accentHex={palette.secondaryHex}
                borderHex={palette.borderHex}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
                monochromePrintSafe={isPhotocopy}
                widthPx={question.solutionRawSvgMarkup ? 210 : 185}
                heightPx={145}
              />
            )}
          </div>

          {isContinuedOnNextPage && (
            <div className="text-[0.76em] font-black text-slate-500 text-left">
              يتبع الحل في الصفحة التالية ◂
            </div>
          )}
        </div>
      )}
    </article>
  );
}
