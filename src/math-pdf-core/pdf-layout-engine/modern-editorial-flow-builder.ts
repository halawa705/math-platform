/**
 * @file modern-editorial-flow-builder.ts
 * @description محرك بناء تدفق القالب المدرسي الحديث المعزول (للمذكرات والمراجعات وأوراق العمل):
 * - يحافظ بالكامل على كبسولات الأفكار والشرح والقوانين والأمثلة المحلولة في المذكرات.
 * - يستقل تماماً عن زر عدد الأعمدة الخاص بالقالب السيادي، ويطبق التصنيف التكيّفي الذكي (3 أعمدة / عمودان / عرض كامل).
 * - يرفع الجمل الأمرية المتكررة (مثل «حلل تحليلاً تاماً:») إلى شريط القسم الفرعي مع ترقيم موحد بين الأسئلة وكراسة الإجابة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import type {
  DocumentAnswerVisibilityMode,
  PageOrientationMode,
} from "../ssot/pdf-print-settings-ssot";
import type { FlowItem } from "./flow-item-model";
import { expandCapsuleIntoFlowReadyAnchors } from "./worksheet-laws-table-flow-slicer";
import {
  hoistSharedGroupInstructions,
  packEditorialQuestionsAdaptive,
} from "./modern-editorial-adaptive-columns-solver";
import { estimateQuestionMinTableWidthPx } from "./ultra-wide-table-page-detector";
import {
  buildAnswerBookletEssaySectionTitle,
  hasMeaningfulMcqExplanation,
  isPrimaryLevelQuestionsList,
} from "./mcq-explanation-extractor-helper";

export const MODULE_ID_MODERN_EDITORIAL_FLOW_BUILDER = "modern_editorial_flow_builder" as const;

function emitAdaptiveEditorialMcqRun(params: {
  readonly target: FlowItem[];
  readonly mcqs: readonly PrintableMathQuestionItem[];
  readonly idPrefix: string;
  readonly isWorkedExample: boolean;
  readonly isHomeworkOrReviewSection: boolean;
  readonly ideaIndex?: number;
  readonly isPracticeDrill?: boolean;
}): void {
  const {
    target,
    mcqs,
    idPrefix,
    isWorkedExample,
    isHomeworkOrReviewSection,
    ideaIndex,
    isPracticeDrill,
  } = params;
  mcqs.forEach((q1, i) => {
    target.push({
      id: `${idPrefix}-${q1.id || i}`,
      kind: "question",
      span: "full",
      question: q1,
      sectionLocalNumber: isHomeworkOrReviewSection ? i + 1 : undefined,
      forceHideSolution: !isWorkedExample,
      isWorkedExample,
      ...(isPracticeDrill ? { isPracticeDrill: true } : {}),
      ideaIndex,
      requiresLandscapePage: estimateQuestionMinTableWidthPx(q1).requiresLandscapePage,
    });
  });
}

const ARABIC_ORDINALS = [
  "الأول", "الثاني", "الثالث", "الرابع", "الخامس",
  "السادس", "السابع", "الثامن", "التاسع", "العاشر",
  "الحادي عشر", "الثاني عشر", "الثالث عشر", "الرابع عشر", "الخامس عشر",
  "السادس عشر", "السابع عشر", "الثامن عشر", "التاسع عشر", "العشرون",
] as const;

const isMcqItem = (q: PrintableMathQuestionItem): boolean =>
  !q.isLawsOnlyAnchor &&
  (q.kind === "mcq" || (Array.isArray(q.mcqChoicesAr) && q.mcqChoicesAr.length >= 2));

const isWorkedExampleItem = (q: PrintableMathQuestionItem): boolean =>
  !q.isLawsOnlyAnchor &&
  (Boolean(q.isWorkedExample) || (q.id.startsWith("booklet-s1-") && !q.id.includes("-drill-")));

/** يميز مسائل الهندسة الإقليدية الصرفة (بما يشمل متوازي الأضلاع والمستطيل والمعين وشبه المنحرف) عن النماذج الحسابية والبصرية. */
const isTrueEuclideanGeometryEssay = (q: PrintableMathQuestionItem): boolean => {
  if (!q.geometryFigure) return false;
  const fig = q.geometryFigure;
  if (fig.familyId === "primary_visual_models_family" || fig.familyId === "statistics_family") {
    return false;
  }
  if (fig.branchId === "quad_composite_rectilinear_shape" || fig.rawSvgMarkup || q.rawSvgMarkup) {
    return false;
  }
  if (
    fig.familyId === "quadrilateral_family" &&
    fig.branchId === "quad_rectangle_square_rhombus" &&
    !/(?:هندسة|مثلثات)/.test(q.branchBadgeAr || "") &&
    !/برهن|أثبت|متوازي|معين|مربع|مستطيل|شبه\s*منحرف/.test(q.promptAr)
  ) {
    return false;
  }
  return true;
};

export function buildModernEditorialFlowItems(params: {
  readonly questions: readonly PrintableMathQuestionItem[];
  readonly columnsCount?: 1 | 2;
  readonly includeAnswerKey: boolean;
  readonly includeAccreditation?: boolean;
  readonly answerVisibilityMode?: DocumentAnswerVisibilityMode;
  readonly pageOrientation?: PageOrientationMode;
}): { readonly items: readonly FlowItem[]; readonly totalIdeasCount: number } {
  const { questions, answerVisibilityMode, pageOrientation } = params;
  const isParentEdition = answerVisibilityMode === "questions_with_answers";
  const isAnswerKeyOnly = answerVisibilityMode === "answer_key_only";
  const allAreLawsOnly = questions.length > 0 && questions.every((q) => Boolean(q.isLawsOnlyAnchor));
  const showQuestionsFlow = !isAnswerKeyOnly || allAreLawsOnly;
  const showAnswersSection = !allAreLawsOnly && (isParentEdition || isAnswerKeyOnly);
  const hasPedagogicalBooklet = questions.some(
    (q) =>
      Boolean(
        q.isLawsOnlyAnchor ||
          q.conceptExplanationAr ||
          q.framedRuleAr ||
          (q.worksheetLawsTables && q.worksheetLawsTables.length > 0) ||
          isWorkedExampleItem(q) ||
          (q.ideaBannerTitleAr && /^(?:###?\s*)?(?:الفكرة|ورقة\s*عمل|موسوعة\s*القوانين)\b/i.test(q.ideaBannerTitleAr.trim()))
      )
  );

  const items: FlowItem[] = [];
  let ideasCount = 1;

  // حساب ترتيب وترقيم المقالي الحتمي الموحد بين ورقة الأسئلة وكراسة الإجابة
  const allEssays = questions.filter((q) => !q.isLawsOnlyAnchor && !isMcqItem(q));
  const firstGeoIdx = allEssays.findIndex(isTrueEuclideanGeometryEssay);
  const areGeoEssaysTrailing =
    firstGeoIdx >= 0 && allEssays.slice(firstGeoIdx).every(isTrueEuclideanGeometryEssay);
  const nonGeoEssays = areGeoEssaysTrailing ? allEssays.slice(0, firstGeoIdx) : allEssays;
  const trueGeoEssays = areGeoEssaysTrailing ? allEssays.slice(firstGeoIdx) : [];
  const orderedEssays = areGeoEssaysTrailing ? [...nonGeoEssays, ...trueGeoEssays] : allEssays;
  const essayDisplayNumberMap = new Map<string, number>();
  orderedEssays.forEach((q, idx) => {
    if (q.id) essayDisplayNumberMap.set(q.id, idx + 1);
  });

  if (showQuestionsFlow) {
    if (hasPedagogicalBooklet) {
      const groups: Array<{ anchor?: PrintableMathQuestionItem; list: PrintableMathQuestionItem[] }> = [];
      for (const q of questions) {
        const hasCap = Boolean(
          q.ideaBannerTitleAr ||
            q.conceptExplanationAr ||
            q.framedRuleAr ||
            (q.worksheetLawsTables && q.worksheetLawsTables.length > 0)
        );
        if (hasCap || groups.length === 0) groups.push({ anchor: hasCap ? q : undefined, list: [q] });
        else groups[groups.length - 1].list.push(q);
      }
      ideasCount = Math.max(1, groups.filter((g) => !g.anchor?.ideaBannerTitleAr?.includes("الواجب المنزلي")).length);

      groups.forEach((grp, gIdx) => {
        const ideaIdx = gIdx + 1;
        if (grp.anchor) {
          const capsuleAnchors = expandCapsuleIntoFlowReadyAnchors(
            grp.anchor,
            pageOrientation === "landscape",
            { separateProseFromTables: true }
          );
          capsuleAnchors.forEach((capAnchor, cIdx) => {
            items.push({
              id: cIdx === 0 ? `ed-capsule-${ideaIdx}` : `ed-capsule-${ideaIdx}-s-${cIdx}`,
              kind: "idea_capsule",
              span: "full",
              anchorQuestion: capAnchor,
              ideaIndex: ideaIdx,
              requiresLandscapePage: estimateQuestionMinTableWidthPx(capAnchor, { capsuleOnly: true }).requiresLandscapePage,
            });
          });
        }
        const worked = grp.list.filter(isWorkedExampleItem);
        const practice = grp.list.filter((q) => !q.isLawsOnlyAnchor && !isWorkedExampleItem(q));
        const isHomeworkGroup = Boolean(grp.anchor?.ideaBannerTitleAr?.includes("الواجب المنزلي"));
        if (worked.length > 0) {
          items.push(
            ...packEditorialQuestionsAdaptive({
              questions: worked,
              startNumber: worked[0].questionNumber,
              isSolved: true,
              idPrefix: `ed-ex-${ideaIdx}`,
            })
          );
        }
        const practiceMcqs = practice.filter(isMcqItem);
        const practiceEssays = practice.filter((q) => !isMcqItem(q));
        if (!isHomeworkGroup && practice.length > 0) {
          items.push({
            id: `ed-practice-div-${ideaIdx}`,
            kind: "editorial_practice_divider",
            span: "full",
            hasPrecedingWorkedExamples: worked.length > 0,
            ideaIndex: ideaIdx,
          });
        }
        const showHwDividers = isHomeworkGroup && practiceMcqs.length > 0 && practiceEssays.length > 0;
        if (showHwDividers) {
          items.push({
            id: `ed-hw-ribbon-mcq-${ideaIdx}`,
            kind: "editorial_ribbon_banner",
            span: "full",
            titleArabic: "أولاً: اختر الإجابة الصحيحة من بين الإجابات المعطاة",
          });
        }
        emitAdaptiveEditorialMcqRun({
          target: items,
          mcqs: practiceMcqs,
          idPrefix: `ed-pr-mcq-${ideaIdx}`,
          isWorkedExample: false,
          isHomeworkOrReviewSection: isHomeworkGroup,
          ideaIndex: ideaIdx,
          isPracticeDrill: !isHomeworkGroup,
        });
        if (practiceEssays.length > 0) {
          if (showHwDividers) {
            items.push({
              id: `ed-hw-ribbon-essay-${ideaIdx}`,
              kind: "editorial_ribbon_banner",
              span: "full",
              titleArabic: "ثانياً: الأسئلة المقالية",
            });
          }
          items.push(
            ...packEditorialQuestionsAdaptive({
              questions: practiceEssays,
              startNumber: isHomeworkGroup ? 1 : practiceEssays[0].questionNumber,
              isSolved: false,
              idPrefix: `ed-pr-${ideaIdx}`,
              isPracticeDrill: !isHomeworkGroup,
            })
          );
        }
      });
    } else {
      const mcqs = questions.filter(isMcqItem);
      if (mcqs.length > 0) {
        items.push({ id: "ed-ribbon-mcq", kind: "editorial_ribbon_banner", span: "full", titleArabic: "اختر الإجابة الصحيحة من بين الإجابات المعطاة" });
        emitAdaptiveEditorialMcqRun({
          target: items,
          mcqs,
          idPrefix: "ed-mcq",
          isWorkedExample: false,
          isHomeworkOrReviewSection: true,
        });
      }
      if (orderedEssays.length > 0) {
        items.push({ id: "ed-ribbon-essay", kind: "editorial_ribbon_banner", span: "full", titleArabic: "المقالي" });
        let subIdx = 0;
        const emitRuns = (
          essays: readonly PrintableMathQuestionItem[],
          defaultInstruction: string,
          idBase: string,
          startNum: number
        ) => {
          const runs = hoistSharedGroupInstructions(essays);
          let runningNum = startNum;
          runs.forEach((run, rIdx) => {
            items.push({
              id: `ed-sub-${idBase}-${rIdx}`,
              kind: "editorial_sub_banner",
              span: "full",
              badgeLabelAr: `السؤال ${ARABIC_ORDINALS[subIdx++] ?? subIdx}`,
              instructionAr: run.hoistedInstructionAr ?? defaultInstruction,
            });
            items.push(
              ...packEditorialQuestionsAdaptive({
                questions: run.questions,
                startNumber: runningNum,
                isSolved: false,
                idPrefix: `ed-${idBase}-${rIdx}`,
                explicitDisplayNumbers: essayDisplayNumberMap,
              })
            );
            runningNum += run.questions.length;
          });
        };

        if (areGeoEssaysTrailing) {
          if (nonGeoEssays.length > 0) {
            emitRuns(nonGeoEssays, "أجب عن الأسئلة الآتية :", "alg", 1);
          }
          if (trueGeoEssays.length > 0) {
            emitRuns(trueGeoEssays, "أسئلة الهندسة والبرهان :", "geo", nonGeoEssays.length + 1);
          }
        } else {
          emitRuns(orderedEssays, "أجب عن الأسئلة الآتية :", "mix", 1);
        }
      }
    }
  }

  if (showAnswersSection) {
    const nonExampleQs = questions.filter((q) => !q.isLawsOnlyAnchor && !isWorkedExampleItem(q));
    const hasMcqs = nonExampleQs.some((q) => isMcqItem(q) && q.correctMcqIndex !== undefined);
    const answerSourceEssays = hasPedagogicalBooklet ? nonExampleQs.filter((q) => !isMcqItem(q)) : orderedEssays.filter((q) => !isWorkedExampleItem(q));
    const nonMcqAnswerables = answerSourceEssays.filter(
      (q) => (q.solutionStepsAr?.length ?? 0) > 0 || Boolean(q.modelAnswerAr?.trim())
    );
    items.push({ id: "ed-ans-banner", kind: "answer_section_banner", span: "full", titleArabic: "كراسة الإجابة ونماذج الحل المعتمدة", subtitleArabic: "مراجعة وتدقيق نموذجي لولي الأمر والمعلم" });
    const mcqDisplayNumberMap: Record<string, number> = {};
    if (hasMcqs) {
      for (const it of items) {
        if (it.kind === "question" && isMcqItem(it.question) && !it.isWorkedExample) {
          mcqDisplayNumberMap[it.question.id] = it.sectionLocalNumber ?? it.question.questionNumber;
        }
      }
      if (!showQuestionsFlow) {
        if (hasPedagogicalBooklet) nonExampleQs.filter((q) => isMcqItem(q) && q.id.startsWith("booklet-s2-hw-")).forEach((q, idx) => { mcqDisplayNumberMap[q.id] = idx + 1; });
        else questions.filter(isMcqItem).forEach((q, idx) => { mcqDisplayNumberMap[q.id] = idx + 1; });
      }
      items.push({ id: "ed-mcq-key", kind: "mcq_answer_key", span: "full", displayNumberByQuestionId: mcqDisplayNumberMap });
    }
    const explainedMcqs = nonExampleQs.filter((q) => isMcqItem(q) && hasMeaningfulMcqExplanation(q));
    if (explainedMcqs.length > 0) {
      items.push({ id: "ed-ans-mcq-exp-ribbon", kind: "editorial_ribbon_banner", span: "full", titleArabic: "أولاً: شرح وخطوات حل أسئلة الاختيار من متعدد" });
      for (let i = 0; i < explainedMcqs.length; i += 2) {
        const pair = explainedMcqs.slice(i, i + 2).map((q) => ({
          question: q,
          displayNumber: mcqDisplayNumberMap[q.id] ?? q.questionNumber,
        }));
        items.push({ id: `ed-ans-mcq-exp-${i}`, kind: "mcq_explanation_pair", span: "full", entries: pair });
      }
    }
    if (nonMcqAnswerables.length > 0) {
      items.push({
        id: "ed-ans-essay-ribbon",
        kind: "editorial_ribbon_banner",
        span: "full",
        titleArabic: buildAnswerBookletEssaySectionTitle({
          hasMcqExplanationsSection: explainedMcqs.length > 0,
          isPrimaryLevel: isPrimaryLevelQuestionsList(nonExampleQs),
        }),
      });
      const bookletPracticeNumById = new Map<string, number>();
      if (hasPedagogicalBooklet && showQuestionsFlow) {
        for (const it of items) {
          if (it.kind === "editorial_question_group") {
            for (const sl of it.slots) {
              if (!sl.isSolved && sl.question.id) bookletPracticeNumById.set(sl.question.id, sl.displayNumber);
            }
          }
        }
      }
      items.push(
        ...packEditorialQuestionsAdaptive({
          questions: nonMcqAnswerables,
          startNumber: 1,
          isSolved: true,
          idPrefix: "ed-ans",
          explicitDisplayNumbers: hasPedagogicalBooklet
            ? bookletPracticeNumById.size > 0
              ? bookletPracticeNumById
              : undefined
            : essayDisplayNumberMap,
        })
      );
    }
  }

  return { items, totalIdeasCount: ideasCount };
}
