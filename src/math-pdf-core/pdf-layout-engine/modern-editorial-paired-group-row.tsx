"use client";

/**
 * @file modern-editorial-paired-group-row.tsx
 * @description مصيّر الأسئلة والأمثلة المتجاورة (1 أو 2 أو 3 أعمدة) في القالب المدرسي الحديث:
 * عمودان للأمثلة المحلولة ومسائل الهندسة، و3 أعمدة لمسائل الجبر القصيرة، وعرض كامل للمسائل الطويلة،
 * مع تفويض شريط «✍ الحـــــل» ومساحة الكتابة/الحلول إلى `modern-editorial-paired-solution-strip.tsx`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import React from "react";
import type { PrintableMathQuestionItem, PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import type { PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import { formatNumeralsByModeSSOT } from "../ssot/numeral-and-unit-ssot";
import { EmbeddedGeometrySVGDocker } from "./embedded-geometry-svg-docker";
import {
  ModernEditorialDoubleRingNumberBadge,
  renderEditorialHighlightedPrompt,
} from "./modern-editorial-mcq-row";
import { ModernEditorialTryYourselfBadge } from "./modern-editorial-try-yourself-badge";
import {
  ModernEditorialPairedSolutionStrip,
  type EditorialSolutionSlot,
} from "./modern-editorial-paired-solution-strip";
import { EditorialCitationIdeaPill } from "./editorial-citation-idea-pill";
import { extractInlineThreeSubItems } from "./modern-editorial-adaptive-columns-solver";
import { ModernEditorialThreeSubItemsBlock } from "./modern-editorial-three-subitems-block";
import { EditorialWorkedExampleChoicesStrip } from "./editorial-worked-example-choices-strip";
import { EditorialWideFreqTableQuestionSlot } from "./editorial-wide-freq-table-question-slot";
import { isWideFrequencyTableSvgMarkup } from "../statistics-engine/frequency-table-svg-detector";

export const MODULE_ID_MODERN_EDITORIAL_PAIRED_GROUP_ROW =
  "modern_editorial_paired_group_row" as const;

export type EditorialQuestionSlot = EditorialSolutionSlot;

export interface ModernEditorialPairedGroupRowProps {
  readonly slots: readonly EditorialQuestionSlot[];
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly palette: PrintThemePaletteTokens;
  readonly isContinuationTail?: boolean;
  readonly hideSolutionStrip?: boolean;
  readonly extraStretchPx?: number;
  readonly trimmedLinesCount?: number;
}

function stripLeadingFigurePrefix(promptAr: string): string {
  return promptAr.replace(/^\s*(?:\[?\s*في\s+الشكل\s+المقابل\s*\]?\s*[:\-–،]*\s*)/i, "").trim();
}

export function ModernEditorialPairedGroupRow({
  slots,
  settings,
  palette,
  isContinuationTail = false,
  hideSolutionStrip = false,
  extraStretchPx = 0,
  trimmedLinesCount = 0,
}: ModernEditorialPairedGroupRowProps) {
  if (slots.length === 0) return null;
  const numeralMode = settings.numeralMode;
  const notationLanguage = settings.notationLanguage;
  const isPhotocopy = settings.colorThemeId === "photocopy_black";
  const gridColsStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))`,
  };
  const soleSlot = slots.length === 1 ? slots[0] : undefined;
  const soleHasFigure = soleSlot
    ? Boolean(
        soleSlot.question.geometryFigure ||
          soleSlot.question.graphSpec ||
          soleSlot.question.rawSvgMarkup
      )
    : false;
  const inlineThreeSubItems =
    soleSlot && !soleSlot.isSolved && !soleHasFigure
      ? extractInlineThreeSubItems(soleSlot.question.promptAr)
      : null;

  return (
    <article
      style={{
        backgroundColor: "transparent",
        borderBottom: `1.4px solid ${palette.primaryHex}66`,
        breakInside: "avoid",
      }}
      className="w-full min-w-0 break-inside-avoid print:break-inside-avoid text-slate-950"
    >
      {/* ١. شبكة الأسئلة / الأمثلة المتجاورة (تُخفى في ذيل الحل المرحَّل للصفحة التالية) */}
      {!isContinuationTail && (
      <div style={gridColsStyle} className="w-full items-stretch">
        {slots.map((slot, idx) => {
          const { question, displayNumber } = slot;
          const showTryYourselfBadge = Boolean(slot.isPracticeDrill) && !slot.isSolved;
          const formattedNum = formatNumeralsByModeSSOT(displayNumber, numeralMode);
          const numberOrDrillBadge = showTryYourselfBadge ? (
            <ModernEditorialTryYourselfBadge
              formattedNumber={formattedNum}
              palette={palette}
              isPhotocopy={isPhotocopy}
            />
          ) : (
            <ModernEditorialDoubleRingNumberBadge
              formattedNumber={formattedNum}
              primaryHex={palette.primaryHex}
            />
          );
          const hasFigure = Boolean(question.geometryFigure || question.graphSpec || question.rawSvgMarkup);
          const isWideFreqTableSvg =
            isWideFrequencyTableSvgMarkup(question.rawSvgMarkup) ||
            isWideFrequencyTableSvgMarkup(question.geometryFigure?.rawSvgMarkup);
          const cleanPrompt = hasFigure ? stripLeadingFigurePrefix(question.promptAr) : question.promptAr;
          const showOppositeFigureBadge =
            hasFigure &&
            !/(?:المقابل|المقابلة|المجاور|التالي|نموذج|المخطط|مخطط|المدرج|الجدول|الرسم|المنحنى)/i.test(cleanPrompt);

          return (
            <div
              key={question.id || idx}
              style={{
                borderRight: idx > 0 ? `1.2px solid ${palette.borderHex}88` : undefined,
              }}
              className="min-w-0 px-2 py-1 flex flex-col justify-between gap-0.5"
            >
              {hasFigure && slots.length === 1 && isWideFreqTableSvg ? (
                <EditorialWideFreqTableQuestionSlot
                  question={question}
                  formattedNum={formattedNum}
                  cleanPrompt={cleanPrompt}
                  isSolved={slot.isSolved}
                  isPracticeDrill={slot.isPracticeDrill}
                  settings={settings}
                  palette={palette}
                />
              ) : hasFigure && slots.length === 1 ? (
                <div className="flex flex-row items-start justify-between gap-3 w-full">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {numberOrDrillBadge}
                      {showOppositeFigureBadge && (
                        <span
                          style={{
                            border: `1.2px solid ${palette.primaryHex}`,
                            color: palette.primaryHex,
                            backgroundColor: "rgba(255,255,255,0.85)",
                            borderRadius: "9999px",
                            padding: "0px 7px",
                          }}
                          className="text-[0.76em] font-black"
                        >
                          في الشكل المقابل
                        </span>
                      )}
                      {question.isWorkedExample && (
                        <span
                          style={{
                            backgroundColor: isPhotocopy ? "#F1F5F9" : palette.badgeBgHex,
                            color: palette.primaryHex,
                          }}
                          className="px-1.5 py-0.2 rounded text-[0.74em] font-black"
                        >
                          مثال توضيحي
                        </span>
                      )}
                      <EditorialCitationIdeaPill
                        badgeAr={question.citationBadgeAr}
                        numeralMode={numeralMode}
                        palette={palette}
                      />
                    </div>
                    <div
                      className={`text-[0.94em] text-slate-950 break-words leading-[1.38] ${
                        settings.boldProseText ? "font-extrabold" : "font-bold"
                      }`}
                    >
                      {renderEditorialHighlightedPrompt(
                        cleanPrompt,
                        numeralMode,
                        notationLanguage,
                        palette,
                        isPhotocopy
                      )}
                      {question.mcqChoicesAr && question.mcqChoicesAr.length >= 2 && (
                        <EditorialWorkedExampleChoicesStrip
                          choices={question.mcqChoicesAr}
                          correctMcqIndex={question.correctMcqIndex}
                          synthesizedMcqIndices={question.synthesizedMcqIndices}
                          isSolved={slot.isSolved}
                          isPhotocopy={isPhotocopy}
                          palette={palette}
                          numeralMode={numeralMode}
                          notationLanguage={notationLanguage}
                        />
                      )}
                    </div>
                  </div>
                  <div
                    style={{
                      maxWidth: `${Math.round(268 * Math.max(1, question.figureScaleOverride ?? 1))}px`,
                    }}
                    className="shrink-0 flex items-center justify-center"
                  >
                    <EmbeddedGeometrySVGDocker
                      questionId={question.id}
                      figureScaleOverride={question.figureScaleOverride}
                      geometryFigure={question.geometryFigure}
                      graphSpec={question.graphSpec}
                      rawSvgMarkup={question.rawSvgMarkup}
                      borderHex={palette.borderHex}
                      softSurfaceHex="transparent"
                      primaryHex={palette.primaryHex}
                      accentHex={palette.questionKeywordHex}
                      numeralMode={numeralMode}
                      notationLanguage={notationLanguage}
                      figureScale={Math.max(0.94, settings.figureScale ?? 0.96) * (question.figureScaleOverride ?? 1)}
                      columnsCount={1}
                      monochromePrintSafe={isPhotocopy}
                      editorialFrameless={true}
                    />
                  </div>
                </div>
              ) : hasFigure ? (
                <>
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {numberOrDrillBadge}
                      {showOppositeFigureBadge && (
                        <span
                          style={{
                            border: `1.2px solid ${palette.primaryHex}`,
                            color: palette.primaryHex,
                            backgroundColor: "rgba(255,255,255,0.85)",
                            borderRadius: "9999px",
                            padding: "0px 7px",
                          }}
                          className="text-[0.76em] font-black"
                        >
                          في الشكل المقابل
                        </span>
                      )}
                    </div>
                    {question.isWorkedExample && (
                      <span style={{ backgroundColor: isPhotocopy ? "#F1F5F9" : palette.badgeBgHex, color: palette.primaryHex }} className="px-1.5 py-0.2 rounded text-[0.72em] font-black shrink-0">
                        مثال
                      </span>
                    )}
                    <EditorialCitationIdeaPill badgeAr={question.citationBadgeAr} numeralMode={numeralMode} palette={palette} />
                  </div>
                  <div className="w-full flex items-center justify-center py-0.5">
                    <EmbeddedGeometrySVGDocker
                      questionId={question.id}
                      figureScaleOverride={question.figureScaleOverride}
                      geometryFigure={question.geometryFigure} graphSpec={question.graphSpec} rawSvgMarkup={question.rawSvgMarkup}
                      borderHex={palette.borderHex} softSurfaceHex="transparent" primaryHex={palette.primaryHex}
                      accentHex={palette.questionKeywordHex} numeralMode={numeralMode} notationLanguage={notationLanguage}
                      figureScale={Math.max(0.92, settings.figureScale ?? 0.94) * (question.figureScaleOverride ?? 1)} columnsCount={2}
                      monochromePrintSafe={isPhotocopy} editorialFrameless={true}
                    />
                  </div>
                  <div className={`text-[0.93em] text-slate-950 break-words leading-[1.36] ${settings.boldProseText ? "font-extrabold" : "font-bold"}`}>
                    {renderEditorialHighlightedPrompt(cleanPrompt, numeralMode, notationLanguage, palette, isPhotocopy)}
                    {question.mcqChoicesAr && question.mcqChoicesAr.length >= 2 && (
                      <EditorialWorkedExampleChoicesStrip
                        choices={question.mcqChoicesAr}
                        correctMcqIndex={question.correctMcqIndex}
                        synthesizedMcqIndices={question.synthesizedMcqIndices}
                        isSolved={slot.isSolved}
                        isPhotocopy={isPhotocopy}
                        palette={palette}
                        numeralMode={numeralMode}
                        notationLanguage={notationLanguage}
                      />
                    )}
                  </div>
                </>
              ) : inlineThreeSubItems ? (
                <ModernEditorialThreeSubItemsBlock
                  formattedNum={formattedNum}
                  extracted={inlineThreeSubItems}
                  numeralMode={numeralMode}
                  notationLanguage={notationLanguage}
                  palette={palette}
                  isPhotocopy={isPhotocopy}
                  boldProseText={settings.boldProseText}
                  isPracticeDrill={showTryYourselfBadge}
                />
              ) : (
                <div className="flex items-start gap-1.5 w-full min-w-0">
                  {numberOrDrillBadge}
                  <div
                    className={`flex-1 min-w-0 text-[0.94em] text-slate-950 break-words leading-[1.38] ${
                      settings.boldProseText ? "font-extrabold" : "font-bold"
                    }`}
                  >
                    {question.isWorkedExample && (
                      <span
                        style={{
                          backgroundColor: isPhotocopy ? "#F1F5F9" : palette.badgeBgHex,
                          color: palette.primaryHex,
                        }}
                        className="px-1.5 py-0.2 rounded text-[0.74em] font-black ml-1.5"
                      >
                        مثال:
                      </span>
                    )}
                    {renderEditorialHighlightedPrompt(
                      question.promptAr,
                      numeralMode,
                      notationLanguage,
                      palette,
                      isPhotocopy
                    )}
                    {question.mcqChoicesAr && question.mcqChoicesAr.length >= 2 && (
                      <EditorialWorkedExampleChoicesStrip
                        choices={question.mcqChoicesAr}
                        correctMcqIndex={question.correctMcqIndex}
                        synthesizedMcqIndices={question.synthesizedMcqIndices}
                        isSolved={slot.isSolved}
                        isPhotocopy={isPhotocopy}
                        palette={palette}
                        numeralMode={numeralMode}
                        notationLanguage={notationLanguage}
                      />
                    )}
                  </div>
                  <EditorialCitationIdeaPill
                    badgeAr={question.citationBadgeAr}
                    numeralMode={numeralMode}
                    palette={palette}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}

      {/* ٢. شريط «✍ الحـــــل» ومساحة الكتابة / الحلول المقسومة عمودياً */}
      {!hideSolutionStrip && (
        <ModernEditorialPairedSolutionStrip
          slots={slots}
          settings={settings}
          palette={palette}
          extraStretchPx={extraStretchPx}
          trimmedLinesCount={trimmedLinesCount}
          isContinuationTail={isContinuationTail}
          overrideColumnsCount={inlineThreeSubItems ? 3 : undefined}
        />
      )}
    </article>
  );
}
