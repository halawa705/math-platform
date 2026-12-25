/**
 * @file official-exam-booklet-flow-builder.ts
 * @description بنّاء تدفق المذكرات والمراجعات داخل قالب ورقة الامتحان الرسمي:
 * يحوّل الأفكار والأمثلة المحلولة وتمارين «حاول بنفسك» والواجب المنزلي إلى عناصر تدفق مطابقة للتنسيق الأكاديمي المعتمد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطراً).
 */

import type {
  DocumentAnswerVisibilityMode,
  PageOrientationMode,
} from "../ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import type { FlowItem } from "./flow-item-model";
import { expandCapsuleIntoFlowReadyAnchors } from "./worksheet-laws-table-flow-slicer";
import { estimateQuestionMinTableWidthPx } from "./ultra-wide-table-page-detector";
import { formatNumeralsByModeSSOT } from "../ssot/numeral-and-unit-ssot";
import {
  buildAnswerBookletEssaySectionTitle,
  hasMeaningfulMcqExplanation,
  isPrimaryLevelQuestionsList,
} from "./mcq-explanation-extractor-helper";

export const MODULE_ID_OFFICIAL_EXAM_BOOKLET_FLOW_BUILDER =
  "official_exam_booklet_flow_builder" as const;

export interface OfficialBookletIdeaGroup {
  readonly anchorQuestion?: PrintableMathQuestionItem;
  readonly items: readonly PrintableMathQuestionItem[];
}

export function buildOfficialExamBookletFlowItems(params: {
  readonly groups: readonly OfficialBookletIdeaGroup[];
  readonly questions: readonly PrintableMathQuestionItem[];
  readonly columnsCount: 1 | 2;
  readonly includeAnswerKey: boolean;
  readonly includeAccreditation: boolean;
  readonly answerVisibilityMode?: DocumentAnswerVisibilityMode;
  readonly pageOrientation?: PageOrientationMode;
  readonly isSolvedExample: (q: PrintableMathQuestionItem) => boolean;
  readonly isMcqQuestion: (q: PrintableMathQuestionItem) => boolean;
  readonly shouldGenerateAnswerCard: (q: PrintableMathQuestionItem) => boolean;
}): { readonly items: readonly FlowItem[]; readonly totalIdeasCount: number } {
  const {
    groups,
    questions,
    columnsCount,
    includeAnswerKey,
    includeAccreditation,
    answerVisibilityMode,
    pageOrientation,
    isSolvedExample,
    isMcqQuestion,
    shouldGenerateAnswerCard,
  } = params;

  const questionSpan = columnsCount === 2 ? "column" : "full";
  const allAreLawsOnly = questions.length > 0 && questions.every((q) => Boolean(q.isLawsOnlyAnchor));
  const nonExampleQuestions = questions.filter((q) => !q.isLawsOnlyAnchor && !isSolvedExample(q));
  const hasMcqs = nonExampleQuestions.some((q) => isMcqQuestion(q) && q.correctMcqIndex !== undefined);
  const answerableQuestions = nonExampleQuestions.filter(shouldGenerateAnswerCard);

  const isParentEdition = answerVisibilityMode === "questions_with_answers";
  const isAnswerKeyOnly = answerVisibilityMode === "answer_key_only";
  const isStudentOnly = answerVisibilityMode === "questions_only";
  const isLegacyMode = answerVisibilityMode === undefined;

  const showQuestionsFlow = !isAnswerKeyOnly || allAreLawsOnly;
  const showAnswersSection = !allAreLawsOnly && (isParentEdition || isAnswerKeyOnly);
  const forceHideSolutionInQuestionsFlow = isParentEdition || isStudentOnly;

  const isHwGroup = (g: OfficialBookletIdeaGroup): boolean =>
    Boolean(g.anchorQuestion?.ideaBannerTitleAr?.includes("الواجب")) ||
    (g.items.length > 0 && g.items.every((q) => q.id.includes("-hw-")));

  const ideaGroups = groups.filter((g) => !isHwGroup(g));
  const homeworkQuestions = groups.filter(isHwGroup).flatMap((g) => g.items);

  const items: FlowItem[] = [];

  if (showQuestionsFlow) {
    ideaGroups.forEach((group, groupIdx) => {
      const ideaIndex = groupIdx + 1;
      if (group.anchorQuestion) {
        const capsuleAnchors = expandCapsuleIntoFlowReadyAnchors(
          group.anchorQuestion,
          pageOrientation === "landscape"
        );
        capsuleAnchors.forEach((capAnchor, cIdx) => {
          items.push({
            id: cIdx === 0 ? `flow-official-capsule-${ideaIndex}` : `flow-official-capsule-${ideaIndex}-s-${cIdx}`,
            kind: "idea_capsule",
            span: "full",
            anchorQuestion: capAnchor,
            ideaIndex,
            requiresLandscapePage: estimateQuestionMinTableWidthPx(capAnchor).requiresLandscapePage,
          });
        });
      }

      const examples = group.items.filter(isSolvedExample);
      const drills = group.items.filter((q) => !q.isLawsOnlyAnchor && !isSolvedExample(q));

      examples.forEach((ex) => {
        items.push({
          id: `flow-official-ex-${ideaIndex}-${ex.id}`,
          kind: "question",
          span: "full",
          question: ex,
          forceHideSolution: false,
          isWorkedExample: true,
          ideaIndex,
        });
      });

      if (drills.length > 0) {
        const countLabel = drills.length > 2 && drills.length <= 10 ? "مسائل للحل" : "مسألة للحل";
        items.push({
          id: `flow-official-practice-hdr-${ideaIndex}`,
          kind: "official_practice_header",
          span: "full",
          titleArabic: "حاول بنفسك — تمارين وتطبيقات الفكرة:",
          countBadgeArabic: `(${formatNumeralsByModeSSOT(drills.length, "western")} ${countLabel})`,
          isHomework: false,
        });

        drills.forEach((drill, dIdx) => {
          items.push({
            id: `flow-official-drill-${ideaIndex}-${drill.id}`,
            kind: "question",
            span: questionSpan,
            question: drill,
            sectionLocalNumber: dIdx + 1,
            forceHideSolution: forceHideSolutionInQuestionsFlow,
            isPracticeDrill: true,
            ideaIndex,
          });
        });
      }

      if (drills.length > 0 || examples.length > 0) {
        items.push({
          id: `flow-official-divider-${ideaIndex}`,
          kind: "idea_divider",
          span: "full",
          ideaIndex,
        });
      }
    });

    if (homeworkQuestions.length > 0) {
      items.push({
        id: "flow-official-hw-header",
        kind: "official_practice_header",
        span: "full",
        titleArabic: "تمارين الواجب المنزلي والتطبيقات الممتدة",
        countBadgeArabic: `${formatNumeralsByModeSSOT(homeworkQuestions.length, "western")} مسألة شاملة`,
        isHomework: true,
      });

      homeworkQuestions.forEach((hw, hIdx) => {
        items.push({
          id: `flow-official-hw-${hw.id || hIdx + 1}`,
          kind: "question",
          span: questionSpan,
          question: hw,
          sectionLocalNumber: hIdx + 1,
          forceHideSolution: forceHideSolutionInQuestionsFlow,
          isPracticeDrill: true,
        });
      });
    }
  }

  const mcqNumMap: Record<string, number> = {};
  nonExampleQuestions.filter(isMcqQuestion).forEach((q, idx) => {
    mcqNumMap[q.id] = idx + 1;
  });

  if (showAnswersSection && (hasMcqs || answerableQuestions.length > 0)) {
    items.push({
      id: "flow-official-answer-banner",
      kind: "answer_section_banner",
      span: "full",
      titleArabic: "كراسة الإجابة ونماذج الحل الرسمية",
      subtitleArabic: "مراجعة وتدقيق معتمد لولي الأمر والمعلم",
    });
    if (hasMcqs) {
      items.push({
        id: "flow-mcq-answer-key",
        kind: "mcq_answer_key",
        span: "full",
        displayNumberByQuestionId: mcqNumMap,
      });
    }
    const explainedOfficialMcqs = nonExampleQuestions.filter((q) => isMcqQuestion(q) && hasMeaningfulMcqExplanation(q));
    const essayOfficialAnswerables = answerableQuestions.filter((q) => !isMcqQuestion(q));
    if (explainedOfficialMcqs.length > 0) {
      items.push({
        id: "flow-official-ans-mcq-exp-header",
        kind: "official_practice_header",
        span: "full",
        titleArabic: "أولاً: شرح وخطوات حل أسئلة الاختيار من متعدد",
        countBadgeArabic: `${formatNumeralsByModeSSOT(explainedOfficialMcqs.length, "western")} سؤالاً`,
        isHomework: false,
      });
      for (let i = 0; i < explainedOfficialMcqs.length; i += 2) {
        items.push({
          id: `flow-official-ans-mcq-exp-${i}`,
          kind: "mcq_explanation_pair",
          span: "full",
          entries: explainedOfficialMcqs.slice(i, i + 2).map((q) => ({ question: q, displayNumber: mcqNumMap[q.id] ?? q.questionNumber })),
        });
      }
    }
    if (essayOfficialAnswerables.length > 0) {
      items.push({
        id: "flow-official-ans-essay-header",
        kind: "official_practice_header",
        span: "full",
        titleArabic: buildAnswerBookletEssaySectionTitle({
          hasMcqExplanationsSection: explainedOfficialMcqs.length > 0,
          isPrimaryLevel: isPrimaryLevelQuestionsList(questions),
        }),
        countBadgeArabic: `${formatNumeralsByModeSSOT(essayOfficialAnswerables.length, "western")} مسألة`,
        isHomework: false,
      });
    }
    essayOfficialAnswerables.forEach((q) => {
      items.push({
        id: `flow-official-ans-${q.id || q.questionNumber}`,
        kind: "question",
        span: "full",
        question: q,
        isAnswerCard: true,
        forceHideSolution: false,
      });
    });
  } else if (isLegacyMode && includeAnswerKey && hasMcqs) {
    items.push({
      id: "flow-mcq-answer-key",
      kind: "mcq_answer_key",
      span: "full",
      displayNumberByQuestionId: mcqNumMap,
    });
  }

  if (includeAccreditation) {
    items.push({
      id: "flow-accreditation-footer",
      kind: "accreditation_footer",
      span: "full",
    });
  }

  return { items, totalIdeasCount: Math.max(1, ideaGroups.length) };
}
