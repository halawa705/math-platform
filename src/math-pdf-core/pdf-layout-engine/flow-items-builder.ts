/**
 * @file flow-items-builder.ts
 * @description يحوّل أسئلة المذكرة إلى كائنات تدفق مرنة: لكل فكرة كبسولة (فكرة+قاعدة) بعرض كامل، ثم أمثلتها
 * وتدريباتها كأسئلة بعرض العمود (أو الكامل إن كان التخطيط عموداً واحداً)، ثم فاصل «نهاية الفكرة» للأفكار فقط.
 * في نسخة الطالب: الأسئلة فقط بدون إجابات أسفلها.
 * في نسخة ولي الأمر: نسخة الطالب كاملة أولاً، ثم في النهاية كراسة الإجابة (جدول إجابات اختر + بطاقات حل كل سؤال).
 */

import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import type {
  DocumentAnswerVisibilityMode,
  PageOrientationMode,
  PrintPaperTemplateId,
} from "../ssot/pdf-print-settings-ssot";
import { isCompactTextbookMcqQuestion } from "./compact-textbook-mcq-row";
import { expandCapsuleIntoFlowReadyAnchors } from "./worksheet-laws-table-flow-slicer";
import { estimateQuestionMinTableWidthPx } from "./ultra-wide-table-page-detector";
import { buildOfficialExamBookletFlowItems } from "./official-exam-booklet-flow-builder";
import type { FlowItem } from "./flow-item-model";
import {
  buildAnswerBookletEssaySectionTitle,
  hasMeaningfulMcqExplanation,
  isPrimaryLevelQuestionsList,
} from "./mcq-explanation-extractor-helper";

export const MODULE_ID_FLOW_ITEMS_BUILDER = "flow_items_builder" as const;

interface IdeaGroup {
  readonly anchorQuestion?: PrintableMathQuestionItem;
  readonly items: PrintableMathQuestionItem[];
}

function groupQuestionsByIdea(questions: readonly PrintableMathQuestionItem[]): IdeaGroup[] {
  const groups: IdeaGroup[] = [];
  for (const q of questions) {
    const hasCapsule = Boolean(
      q.ideaBannerTitleAr ||
        q.conceptExplanationAr ||
        q.framedRuleAr ||
        (q.worksheetLawsTables && q.worksheetLawsTables.length > 0)
    );
    if (hasCapsule || groups.length === 0) {
      groups.push({ anchorQuestion: hasCapsule ? q : undefined, items: [q] });
    } else {
      groups[groups.length - 1].items.push(q);
    }
  }
  return groups;
}

function isSolvedExample(q: PrintableMathQuestionItem): boolean {
  return (
    !q.isLawsOnlyAnchor &&
    (Boolean(q.isWorkedExample) ||
      (q.id.startsWith("booklet-s1-") && !q.id.includes("-drill-")))
  );
}

function isMcqQuestion(q: PrintableMathQuestionItem): boolean {
  return (
    !q.isLawsOnlyAnchor &&
    (q.kind === "mcq" || (Array.isArray(q.mcqChoicesAr) && q.mcqChoicesAr.length >= 2))
  );
}

function shouldGenerateAnswerCard(q: PrintableMathQuestionItem): boolean {
  if (q.isLawsOnlyAnchor || isSolvedExample(q)) return false;
  const hasSteps = Boolean(q.solutionStepsAr?.some((s) => s.trim().length > 0));
  const hasModelAnswer = Boolean(q.modelAnswerAr && q.modelAnswerAr.trim().length > 0);
  if (!isMcqQuestion(q)) {
    return hasSteps || hasModelAnswer;
  }
  return Boolean(q.solutionStepsAr && q.solutionStepsAr.filter((s) => s.trim().length > 0).length > 1);
}

export function buildFlowItems(params: {
  readonly questions: readonly PrintableMathQuestionItem[];
  readonly columnsCount: 1 | 2;
  readonly includeAnswerKey: boolean;
  readonly includeAccreditation?: boolean;
  readonly paperTemplateId?: PrintPaperTemplateId;
  readonly answerVisibilityMode?: DocumentAnswerVisibilityMode;
  readonly pageOrientation?: PageOrientationMode;
}): { readonly items: readonly FlowItem[]; readonly totalIdeasCount: number } {
  const {
    questions,
    columnsCount,
    includeAnswerKey,
    includeAccreditation = true,
    paperTemplateId,
    answerVisibilityMode,
    pageOrientation,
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

  if (paperTemplateId === "official_school_exam") {
    const hasBookletStructure = questions.some((q) =>
      Boolean(q.ideaBannerTitleAr || q.conceptExplanationAr || q.framedRuleAr || isSolvedExample(q))
    );
    if (hasBookletStructure) {
      return buildOfficialExamBookletFlowItems({
        groups: groupQuestionsByIdea(questions),
        questions,
        columnsCount,
        includeAnswerKey,
        includeAccreditation,
        answerVisibilityMode,
        pageOrientation,
        isSolvedExample,
        isMcqQuestion,
        shouldGenerateAnswerCard,
      });
    }

    const mcqs = questions.filter(isMcqQuestion);
    const nonMcqs = questions.filter((q) => !isMcqQuestion(q));
    const items: FlowItem[] = [];
    let secIdx = 0;

    if (showQuestionsFlow) {
      if (mcqs.length > 0) {
        secIdx++;
        items.push({
          id: "flow-exam-sec-mcq",
          kind: "exam_section_banner",
          span: "full",
          sectionOrdinalArabic: "الأول",
          sectionTitleArabic: "اختر الإجابة الصحيحة من بين القوسين :",
          questionsCount: mcqs.length,
        });
        mcqs.forEach((q, idx) => {
          items.push({
            id: `flow-exam-q-mcq-${q.id || idx + 1}`,
            kind: "question",
            span: "full",
            question: q,
            sectionLocalNumber: idx + 1,
            forceHideSolution: true,
          });
        });
      }

      if (nonMcqs.length > 0) {
        const ordinal = secIdx === 0 ? "الأول" : "الثاني";
        secIdx++;
        items.push({
          id: "flow-exam-sec-essay",
          kind: "exam_section_banner",
          span: "full",
          sectionOrdinalArabic: ordinal,
          sectionTitleArabic: "أجب عن الأسئلة الآتية (الأسئلة المقالية والمسائل) :",
          questionsCount: nonMcqs.length,
        });
        nonMcqs.forEach((q, idx) => {
          items.push({
            id: `flow-exam-q-essay-${q.id || idx + 1}`,
            kind: "question",
            span: "full",
            question: q,
            sectionLocalNumber: idx + 1,
            forceHideSolution: true,
          });
        });
      }

      items.push({
        id: "flow-exam-wish-banner",
        kind: "exam_wish_banner",
        span: "full",
      });
    }

    if (showAnswersSection) {
      items.push({
        id: "flow-exam-answer-section-banner",
        kind: "answer_section_banner",
        span: "full",
        titleArabic: "نموذج الإجابة الرسمي للاختبار المعتمد",
        subtitleArabic: "إجابات وتوزيع درجات رسمي لولي الأمر والمعلم",
      });

      const examMcqMap: Record<string, number> = {};
      mcqs.forEach((q, idx) => { examMcqMap[q.id] = idx + 1; });
      if (hasMcqs) items.push({ id: "flow-mcq-answer-key", kind: "mcq_answer_key", span: "full", displayNumberByQuestionId: examMcqMap });

      const explainedExamMcqs = mcqs.filter((q) => hasMeaningfulMcqExplanation(q));
      const essayExamAnswerables = answerableQuestions.filter((q) => !isMcqQuestion(q));
      if (explainedExamMcqs.length > 0) {
        items.push({
          id: "flow-exam-ans-mcq-exp-header",
          kind: "official_practice_header",
          span: "full",
          titleArabic: "أولاً: شرح وخطوات حل أسئلة الاختيار من متعدد",
          countBadgeArabic: `${explainedExamMcqs.length} سؤالاً`,
          isHomework: false,
        });
        for (let i = 0; i < explainedExamMcqs.length; i += 2) {
          items.push({
            id: `flow-exam-ans-mcq-exp-${i}`,
            kind: "mcq_explanation_pair",
            span: "full",
            entries: explainedExamMcqs.slice(i, i + 2).map((q) => ({ question: q, displayNumber: examMcqMap[q.id] ?? q.questionNumber })),
          });
        }
      }
      if (essayExamAnswerables.length > 0) {
        items.push({
          id: "flow-exam-ans-essay-header",
          kind: "official_practice_header",
          span: "full",
          titleArabic: buildAnswerBookletEssaySectionTitle({
            hasMcqExplanationsSection: explainedExamMcqs.length > 0,
            isPrimaryLevel: isPrimaryLevelQuestionsList(questions),
          }),
          countBadgeArabic: `${essayExamAnswerables.length} مسألة`,
          isHomework: false,
        });
      }
      for (const q of essayExamAnswerables) {
        items.push({ id: `flow-exam-ans-card-${q.id || q.questionNumber}`, kind: "question", span: "full", question: q, isAnswerCard: true, forceHideSolution: false });
      }
    } else if (isLegacyMode && includeAnswerKey && hasMcqs) {
      const examMcqMap: Record<string, number> = {};
      mcqs.forEach((q, idx) => { examMcqMap[q.id] = idx + 1; });
      items.push({ id: "flow-mcq-answer-key", kind: "mcq_answer_key", span: "full", displayNumberByQuestionId: examMcqMap });
    }

    return { items, totalIdeasCount: secIdx };
  }

  const groups = groupQuestionsByIdea(questions);
  const items: FlowItem[] = [];

  if (showQuestionsFlow) {
    groups.forEach((group, groupIndex) => {
      const ideaIndex = groupIndex + 1;
      if (group.anchorQuestion) {
        const capsuleAnchors = expandCapsuleIntoFlowReadyAnchors(
          group.anchorQuestion,
          pageOrientation === "landscape"
        );
        capsuleAnchors.forEach((capAnchor, cIdx) => {
          items.push({
            id: cIdx === 0 ? `flow-capsule-${ideaIndex}` : `flow-capsule-${ideaIndex}-s-${cIdx}`,
            kind: "idea_capsule",
            span: "full",
            anchorQuestion: capAnchor,
            ideaIndex,
            requiresLandscapePage: estimateQuestionMinTableWidthPx(capAnchor).requiresLandscapePage,
          });
        });
      }

      const ordered = [
        ...group.items.filter(isSolvedExample),
        ...group.items.filter((q) => !q.isLawsOnlyAnchor && !isSolvedExample(q)),
      ];
      for (const question of ordered) {
        const workedExample = isSolvedExample(question);
        const isCompactMcq = isCompactTextbookMcqQuestion(question, false);
        items.push({
          id: `flow-q-${ideaIndex}-${question.id}`,
          kind: "question",
          span: isCompactMcq ? "full" : questionSpan,
          question,
          forceHideSolution: workedExample ? false : forceHideSolutionInQuestionsFlow,
          isWorkedExample: workedExample,
          ideaIndex,
        });
      }
    });
  }

  const classicMcqMap: Record<string, number> = {};
  nonExampleQuestions.filter(isMcqQuestion).forEach((q) => { classicMcqMap[q.id] = q.questionNumber; });

  if (showAnswersSection && (hasMcqs || answerableQuestions.length > 0)) {
    items.push({ id: "flow-answer-section-banner", kind: "answer_section_banner", span: "full", titleArabic: "كراسة الإجابة ونماذج الحل الرسمية", subtitleArabic: "مراجعة وتدقيق معتمد لولي الأمر والمعلم" });
    if (hasMcqs) items.push({ id: "flow-mcq-answer-key", kind: "mcq_answer_key", span: "full", displayNumberByQuestionId: classicMcqMap });
    const explainedClassicMcqs = nonExampleQuestions.filter((q) => isMcqQuestion(q) && hasMeaningfulMcqExplanation(q));
    const essayClassicAnswerables = answerableQuestions.filter((q) => !isMcqQuestion(q));
    if (explainedClassicMcqs.length > 0) {
      items.push({
        id: "flow-classic-ans-mcq-exp-header",
        kind: "official_practice_header",
        span: "full",
        titleArabic: "أولاً: شرح وخطوات حل أسئلة الاختيار من متعدد",
        countBadgeArabic: `${explainedClassicMcqs.length} سؤالاً`,
        isHomework: false,
      });
      for (let i = 0; i < explainedClassicMcqs.length; i += 2) {
        items.push({
          id: `flow-classic-ans-mcq-exp-${i}`,
          kind: "mcq_explanation_pair",
          span: "full",
          entries: explainedClassicMcqs.slice(i, i + 2).map((q) => ({ question: q, displayNumber: classicMcqMap[q.id] ?? q.questionNumber })),
        });
      }
    }
    if (essayClassicAnswerables.length > 0) {
      items.push({
        id: "flow-classic-ans-essay-header",
        kind: "official_practice_header",
        span: "full",
        titleArabic: buildAnswerBookletEssaySectionTitle({
          hasMcqExplanationsSection: explainedClassicMcqs.length > 0,
          isPrimaryLevel: isPrimaryLevelQuestionsList(nonExampleQuestions),
        }),
        countBadgeArabic: `${essayClassicAnswerables.length} مسألة`,
        isHomework: false,
      });
    }
    for (const q of essayClassicAnswerables) {
      items.push({ id: `flow-ans-card-${q.id || q.questionNumber}`, kind: "question", span: questionSpan, question: q, isAnswerCard: true, forceHideSolution: false });
    }
  } else if (isLegacyMode && includeAnswerKey && hasMcqs) {
    items.push({ id: "flow-mcq-answer-key", kind: "mcq_answer_key", span: "full", displayNumberByQuestionId: classicMcqMap });
  }

  if (includeAccreditation) {
    items.push({ id: "flow-accreditation-footer", kind: "accreditation_footer", span: "full" });
  }

  const actualIdeasCount = groups.filter(
    (g) => !g.anchorQuestion?.ideaBannerTitleAr?.includes("الواجب المنزلي")
  ).length;
  return { items, totalIdeasCount: Math.max(1, actualIdeasCount) };
}
