"use client";

/**
 * @file flow-item-renderer.tsx
 * @description مصيّر كائن التدفق المفرد (كبسولة فكرة، سؤال/مثال/تدريب، فاصل، جدول إجابات، اعتماد).
 * هو نفسه المستخدم في القياس الخفي وفي الصفحة الفعلية فتتطابق الارتفاعات المقاسة مع المعروضة.
 */

import type { PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import type { OwnerTeacherIdentity } from "../ssot/pdf-teacher-branding-contract";
import { formatNumeralsByModeSSOT } from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens, PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { PedagogicalIdeaAndRuleCapsule } from "./a4-pedagogical-capsule-and-key-table";
import { OfficialMcqAnswerKeySummaryTable } from "./official-mcq-answer-key-summary-table";
import SideBySideDiagramDocker from "./side-by-side-diagram-docker";
import type { FlowItem } from "./flow-item-model";
import { SovereignDocumentAccreditationBox } from "./sovereign-a4-page-chrome-elements";
import { OfficialSchoolExamQuestionRow } from "./official-school-exam-question-row";
import { OfficialSchoolExamSectionBanner } from "./official-school-exam-section-banner";
import {
  OfficialSchoolAccreditationBox,
  OfficialSchoolEndWishBanner,
  OfficialSchoolIdeaEndDivider,
} from "./official-school-exam-frame-and-footer";
import { OfficialExamBookletIdeaCapsule } from "./official-exam-booklet-idea-capsule";
import { OfficialExamWorkedExampleCard } from "./official-exam-worked-example-card";
import { OfficialExamPracticeDrillCard } from "./official-exam-practice-drill-card";
import { PdfBookIcon, PdfTargetIcon } from "./pdf-inline-vector-badge-icons";
import { AnswerSectionBanner } from "./answer-section-banner";
import { CompactTextbookMcqRow, isCompactTextbookMcqQuestion } from "./compact-textbook-mcq-row";
import { resolveLiveQuestionById } from "./preview-figure-live-mutation-helpers";
import { McqExplanationsClassifiedGridCard } from "./mcq-explanations-classified-grid-card";

export const MODULE_ID_FLOW_ITEM_RENDERER = "flow_item_renderer" as const;

export interface FlowItemRendererProps {
  readonly item: FlowItem;
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly palette: PrintThemePaletteTokens;
  readonly identity: OwnerTeacherIdentity;
  readonly questions: readonly PrintableMathQuestionItem[];
  readonly extraStretchPx?: number;
  readonly extraAutoFillLines?: number;
}

export function FlowItemRenderer({
  item,
  settings,
  palette,
  identity,
  questions,
  extraAutoFillLines,
}: FlowItemRendererProps) {
  const isSchoolExam = settings.paperTemplateId === "official_school_exam";
  const isSolvedMode = settings.answerVisibilityMode !== "questions_only";

  switch (item.kind) {
    case "exam_section_banner":
      return (
        <OfficialSchoolExamSectionBanner
          sectionOrdinalArabic={item.sectionOrdinalArabic}
          sectionTitleArabic={item.sectionTitleArabic}
          questionsCount={item.questionsCount}
          numeralMode={settings.numeralMode}
          palette={palette}
        />
      );
    case "official_practice_header": {
      const isPhotocopy = settings.colorThemeId === "photocopy_black" || palette.primaryHex === "#000000";
      const accentHex = isPhotocopy ? "#0F172A" : palette.primaryHex;
      if (item.isHomework) {
        return (
          <div className="w-full pt-1.5 pb-0.5 space-y-1.5 select-none break-inside-avoid print:break-inside-avoid">
            <div
              style={{
                borderTop: `2px solid ${accentHex}`,
                borderBottom: `1px solid ${accentHex}`,
                height: "4px",
              }}
              className="w-full"
            />
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span style={{ color: accentHex }} className="inline-flex items-center gap-1.5 text-[0.92em] font-black">
                <PdfBookIcon />
                <span>{item.titleArabic}</span>
              </span>
              <span
                style={{
                  backgroundColor: accentHex,
                  color: "#FFFFFF",
                  borderRadius: "6px",
                  padding: "1.5px 9px",
                  WebkitPrintColorAdjust: "exact",
                  printColorAdjust: "exact",
                }}
                className="text-[0.78em] font-black shrink-0"
              >
                {formatNumeralsByModeSSOT(item.countBadgeArabic, settings.numeralMode)}
              </span>
            </div>
          </div>
        );
      }
      return (
        <div
          style={{ borderBottom: `1.5px solid ${accentHex}` }}
          className="w-full flex items-center justify-between gap-2 pb-1 pt-0.5 select-none break-inside-avoid print:break-inside-avoid"
        >
          <span style={{ color: accentHex }} className="inline-flex items-center gap-1.5 text-[0.86em] font-black">
            <PdfTargetIcon />
            <span>{item.titleArabic}</span>
          </span>
          <span className="text-[0.78em] font-bold text-slate-600 shrink-0">
            {formatNumeralsByModeSSOT(item.countBadgeArabic, settings.numeralMode)}
          </span>
        </div>
      );
    }
    case "exam_wish_banner":
      return <OfficialSchoolEndWishBanner palette={palette} />;
    case "answer_section_banner":
      return (
        <AnswerSectionBanner
          titleArabic={item.titleArabic}
          subtitleArabic={item.subtitleArabic}
          palette={palette}
        />
      );
    case "idea_capsule": {
      const isLawsRef = Boolean(
        item.anchorQuestion.isLawsOnlyAnchor ||
          item.anchorQuestion.isLawsReferenceDocument ||
          /موسوعة\s*القوانين/.test(item.anchorQuestion.ideaBannerTitleAr || "")
      );
      const shouldMaskLaws =
        !isLawsRef &&
        Boolean(settings.maskWorksheetLawsForStudent) &&
        settings.answerVisibilityMode === "questions_only";
      if (isSchoolExam) {
        return (
          <OfficialExamBookletIdeaCapsule
            item={item.anchorQuestion}
            palette={palette}
            numeralMode={settings.numeralMode}
            notationLanguage={settings.notationLanguage}
            ideaIndex={item.ideaIndex}
            boldProseText={settings.boldProseText}
            maskLawsForStudent={shouldMaskLaws}
          />
        );
      }
      return (
        <PedagogicalIdeaAndRuleCapsule
          item={item.anchorQuestion}
          palette={palette}
          numeralMode={settings.numeralMode}
          notationLanguage={settings.notationLanguage}
          ideaIndex={item.ideaIndex}
          boldProseText={settings.boldProseText}
          maskLawsForStudent={shouldMaskLaws}
        />
      );
    }
    case "question": {
      const liveQuestion = resolveLiveQuestionById(item.question, questions);
      const effectiveSolved = item.forceHideSolution ? false : item.isAnswerCard ? true : isSolvedMode;
      if (isSchoolExam) {
        if (item.isWorkedExample) {
          return (
            <div className="w-full min-w-0 flex-1 flex flex-col">
              <OfficialExamWorkedExampleCard
                question={liveQuestion}
                settings={settings}
                palette={palette}
                solutionSlice={item.solutionSlice}
                forceHideSolution={item.forceHideSolution}
              />
            </div>
          );
        }
        if (item.isPracticeDrill) {
          const isHw =
            liveQuestion.id.includes("-hw-") ||
            Boolean(liveQuestion.ideaBannerTitleAr?.includes("الواجب"));
          return (
            <div className="w-full min-w-0 flex-1 flex flex-col">
              <OfficialExamPracticeDrillCard
                question={liveQuestion}
                displayNumber={item.sectionLocalNumber ?? liveQuestion.questionNumber}
                settings={settings}
                palette={palette}
                isSolvedMode={effectiveSolved}
                isHomework={isHw}
                isNarrowColumn={item.span === "column"}
              />
            </div>
          );
        }
      }
      const isCompactMcq = isCompactTextbookMcqQuestion(liveQuestion, item.isAnswerCard);
      return (
        <div className="w-full min-w-0 flex-1 flex flex-col">
          {isCompactMcq ? (
            <CompactTextbookMcqRow
              question={liveQuestion}
              displayQuestionNumber={item.sectionLocalNumber ?? liveQuestion.questionNumber}
              settings={settings}
              palette={palette}
              isSolvedMode={effectiveSolved}
              isInsideNarrowHalfColumn={item.span === "column"}
            />
          ) : isSchoolExam ? (
            <OfficialSchoolExamQuestionRow
              question={liveQuestion}
              sectionLocalNumber={item.sectionLocalNumber}
              settings={settings}
              palette={palette}
              isSolvedMode={effectiveSolved}
              extraAutoFillLines={extraAutoFillLines}
            />
          ) : (
            <SideBySideDiagramDocker
              question={liveQuestion}
              displayQuestionNumber={item.sectionLocalNumber ?? liveQuestion.questionNumber}
              settings={settings}
              solutionSlice={item.solutionSlice}
              forceHideSolution={item.forceHideSolution}
              isAnswerCard={item.isAnswerCard}
            />
          )}
        </div>
      );
    }
    case "idea_divider":
      if (isSchoolExam) {
        return (
          <OfficialSchoolIdeaEndDivider
            ideaIndex={item.ideaIndex}
            numeralMode={settings.numeralMode}
            palette={palette}
          />
        );
      }
      return (
        <div className="py-0.5 flex items-center justify-center gap-2 text-[7.8pt] font-black text-slate-500">
          <span className="w-12 border-t border-dashed border-slate-300" />
          <span>نهاية الفكرة ({formatNumeralsByModeSSOT(item.ideaIndex, settings.numeralMode)})</span>
          <span className="w-12 border-t border-dashed border-slate-300" />
        </div>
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
      if (isSchoolExam) {
        return (
          <OfficialSchoolAccreditationBox
            identity={identity}
            palette={palette}
            numeralMode={settings.numeralMode}
          />
        );
      }
      return (
        <SovereignDocumentAccreditationBox identity={identity} palette={palette} numeralMode={settings.numeralMode} />
      );
  }
}

