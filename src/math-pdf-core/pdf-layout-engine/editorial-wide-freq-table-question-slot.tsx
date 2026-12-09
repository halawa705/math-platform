"use client";

/**
 * @file editorial-wide-freq-table-question-slot.tsx
 * @description مصيّر ذري لسؤال أو مثال يحتوي على جدول تكراري أفقي عريض (`data-wide-freq-table="true"`)
 * بعرض الصفحة الكامل أسفل نص السؤال لضمان وضوح جميع الخانات والأرقام في القالب المدرسي الحديث.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import React from "react";
import type { PrintableMathQuestionItem, PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import type { PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import { EmbeddedGeometrySVGDocker } from "./embedded-geometry-svg-docker";
import {
  ModernEditorialDoubleRingNumberBadge,
  renderEditorialHighlightedPrompt,
} from "./modern-editorial-mcq-row";
import { ModernEditorialTryYourselfBadge } from "./modern-editorial-try-yourself-badge";
import { EditorialCitationIdeaPill } from "./editorial-citation-idea-pill";
import { EditorialWorkedExampleChoicesStrip } from "./editorial-worked-example-choices-strip";

export const MODULE_ID_EDITORIAL_WIDE_FREQ_TABLE_QUESTION_SLOT =
  "editorial_wide_freq_table_question_slot" as const;

export function EditorialWideFreqTableQuestionSlot({
  question,
  formattedNum,
  cleanPrompt,
  isSolved,
  isPracticeDrill = false,
  settings,
  palette,
}: {
  readonly question: PrintableMathQuestionItem;
  readonly formattedNum: string;
  readonly cleanPrompt: string;
  readonly isSolved: boolean;
  readonly isPracticeDrill?: boolean;
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly palette: PrintThemePaletteTokens;
}) {
  const isPhotocopy = settings.colorThemeId === "photocopy_black";
  const numeralMode = settings.numeralMode;
  const notationLanguage = settings.notationLanguage;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div className="flex items-start gap-1.5 w-full min-w-0">
        {isPracticeDrill && !isSolved ? (
          <ModernEditorialTryYourselfBadge
            formattedNumber={formattedNum}
            palette={palette}
            isPhotocopy={isPhotocopy}
          />
        ) : (
          <ModernEditorialDoubleRingNumberBadge formattedNumber={formattedNum} primaryHex={palette.primaryHex} />
        )}
        <div
          className={`flex-1 min-w-0 text-[0.94em] text-slate-950 break-words leading-[1.38] ${
            settings.boldProseText ? "font-extrabold" : "font-bold"
          }`}
        >
          {question.isWorkedExample && (
            <span
              style={{ backgroundColor: isPhotocopy ? "#F1F5F9" : palette.badgeBgHex, color: palette.primaryHex }}
              className="px-1.5 py-0.2 rounded text-[0.74em] font-black ml-1.5"
            >
              مثال توضيحي
            </span>
          )}
          {renderEditorialHighlightedPrompt(cleanPrompt, numeralMode, notationLanguage, palette, isPhotocopy)}
          {question.mcqChoicesAr && question.mcqChoicesAr.length >= 2 && (
            <EditorialWorkedExampleChoicesStrip
              choices={question.mcqChoicesAr}
              correctMcqIndex={question.correctMcqIndex}
              synthesizedMcqIndices={question.synthesizedMcqIndices}
              isSolved={isSolved}
              isPhotocopy={isPhotocopy}
              palette={palette}
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
            />
          )}
        </div>
        <EditorialCitationIdeaPill badgeAr={question.citationBadgeAr} numeralMode={numeralMode} palette={palette} />
      </div>
      <div className="w-full max-w-[680px] mx-auto flex items-center justify-center">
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
          figureScale={Math.max(1.05, settings.figureScale ?? 1.05) * (question.figureScaleOverride ?? 1)}
          columnsCount={1}
          monochromePrintSafe={isPhotocopy}
          editorialFrameless={true}
        />
      </div>
    </div>
  );
}
