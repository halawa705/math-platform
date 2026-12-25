"use client";

/**
 * @file modern-editorial-item-renderer.tsx
 * @description مصيّر عناصر التدفق المعزول بالكامل للقالب المدرسي الحديث (`modern_editorial_handout`):
 * مستقل تماماً عن مصيّرات القالب السيادي (المعاصر) وقالب الامتحان الرسمي، ولا يطبّق شروطهما.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import React from "react";
import type { PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import type { OwnerTeacherIdentity } from "../ssot/pdf-teacher-branding-contract";
import type { PrintThemePaletteTokens, PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import type { FlowItem } from "./flow-item-model";
import { PedagogicalIdeaAndRuleCapsule } from "./a4-pedagogical-capsule-and-key-table";
import { OfficialMcqAnswerKeySummaryTable } from "./official-mcq-answer-key-summary-table";
import { AnswerSectionBanner } from "./answer-section-banner";
import {
  ModernEditorialSectionRibbonBar,
  ModernEditorialSubQuestionBanner,
} from "./modern-editorial-section-banners";
import { ModernEditorialPracticeDividerBanner } from "./modern-editorial-practice-divider-banner";
import { ModernEditorialMcqRow } from "./modern-editorial-mcq-row";
import { ModernEditorialPairedGroupRow } from "./modern-editorial-paired-group-row";
import { SovereignDocumentAccreditationBox } from "./sovereign-a4-page-chrome-elements";
import { resolveLiveQuestionById } from "./preview-figure-live-mutation-helpers";
import { McqExplanationsClassifiedGridCard } from "./mcq-explanations-classified-grid-card";

export const MODULE_ID_MODERN_EDITORIAL_ITEM_RENDERER =
  "modern_editorial_item_renderer" as const;

export interface ModernEditorialItemRendererProps {
  readonly item: FlowItem;
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly palette: PrintThemePaletteTokens;
  readonly identity: OwnerTeacherIdentity;
  readonly questions: readonly PrintableMathQuestionItem[];
  readonly extraStretchPx?: number;
  readonly trimmedLinesCount?: number;
}

export const ModernEditorialItemRenderer = React.memo(function ModernEditorialItemRenderer({
  item,
  settings,
  palette,
  identity,
  questions,
  extraStretchPx = 0,
  trimmedLinesCount = 0,
}: ModernEditorialItemRendererProps) {
  const isSolvedMode = settings.answerVisibilityMode !== "questions_only";

  switch (item.kind) {
    case "editorial_ribbon_banner":
      return <ModernEditorialSectionRibbonBar titleArabic={item.titleArabic} palette={palette} />;

    case "editorial_sub_banner":
      return (
        <ModernEditorialSubQuestionBanner
          badgeLabelAr={item.badgeLabelAr}
          instructionAr={item.instructionAr}
          palette={palette}
          numeralMode={settings.numeralMode}
          notationLanguage={settings.notationLanguage}
        />
      );

    case "editorial_practice_divider":
      return (
        <ModernEditorialPracticeDividerBanner
          hasPrecedingWorkedExamples={item.hasPrecedingWorkedExamples}
          palette={palette}
        />
      );

    case "editorial_question_group":
      return (
        <ModernEditorialPairedGroupRow
          slots={item.slots.map((s) => {
            const liveQ = resolveLiveQuestionById(s.question, questions);
            const isSplitSlot = Boolean(
              item.isContinuationTail || s.isContinuedOnNextPage || s.totalStepsCount !== undefined
            );
            const hasHoistedPrompt =
              s.question.promptAr.length > 0 &&
              s.question.promptAr.length < liveQ.promptAr.length &&
              liveQ.promptAr.includes(s.question.promptAr);
            return {
              ...s,
              question: {
                ...liveQ,
                ...(hasHoistedPrompt ? { promptAr: s.question.promptAr } : {}),
                ...(isSplitSlot
                  ? {
                      solutionStepsAr: s.question.solutionStepsAr,
                      modelAnswerAr: s.question.modelAnswerAr,
                    }
                  : {}),
              },
            };
          })}
          settings={settings}
          palette={palette}
          isContinuationTail={item.isContinuationTail}
          hideSolutionStrip={item.hideSolutionStrip}
          extraStretchPx={extraStretchPx}
          trimmedLinesCount={trimmedLinesCount}
        />
      );

    case "idea_capsule": {
      const isLawsRef = Boolean(
        item.anchorQuestion.isLawsOnlyAnchor ||
          item.anchorQuestion.isLawsReferenceDocument ||
          /موسوعة\s*القوانين/.test(item.anchorQuestion.ideaBannerTitleAr || "")
      );
      return (
        <PedagogicalIdeaAndRuleCapsule
          item={item.anchorQuestion}
          palette={palette}
          numeralMode={settings.numeralMode}
          notationLanguage={settings.notationLanguage}
          ideaIndex={item.ideaIndex}
          boldProseText={settings.boldProseText}
          maskLawsForStudent={
            !isLawsRef &&
            Boolean(settings.maskWorksheetLawsForStudent) &&
            settings.answerVisibilityMode === "questions_only"
          }
        />
      );
    }

    case "question": {
      const liveQuestion = resolveLiveQuestionById(item.question, questions);
      const effectiveSolved = item.forceHideSolution
        ? false
        : item.isWorkedExample || item.isAnswerCard
          ? true
          : isSolvedMode;
      return (
        <div className="w-full min-w-0 flex-1 flex flex-col">
          <ModernEditorialMcqRow
            question={liveQuestion}
            displayQuestionNumber={item.sectionLocalNumber ?? liveQuestion.questionNumber}
            settings={settings}
            palette={palette}
            isSolvedMode={effectiveSolved}
            isPracticeDrill={item.isPracticeDrill}
          />
        </div>
      );
    }

    case "answer_section_banner":
      return (
        <AnswerSectionBanner
          titleArabic={item.titleArabic}
          subtitleArabic={item.subtitleArabic}
          palette={palette}
        />
      );

    case "mcq_answer_key":
      return (
        <OfficialMcqAnswerKeySummaryTable
          questions={questions}
          palette={palette}
          numeralMode={settings.numeralMode}
          notationLanguage={settings.notationLanguage}
          displayNumberByQuestionId={item.displayNumberByQuestionId}
        />
      );

    case "mcq_explanation_pair":
      return (
        <McqExplanationsClassifiedGridCard
          entries={item.entries.map((e) => ({
            ...e,
            question: resolveLiveQuestionById(e.question, questions),
          }))}
          settings={settings}
          palette={palette}
        />
      );

    default:
      return (
        <SovereignDocumentAccreditationBox
          identity={identity}
          palette={palette}
          numeralMode={settings.numeralMode}
        />
      );
  }
});
