/**
 * @file studio-printable-questions-list-actions.ts
 * @description دوال ذرية نقية لإضافة سؤال جديد (اختر أو مقالي) وإعادة ترتيب الأسئلة لأعلى/لأسفل
 * وإعادة الترقيم التلقائي داخل شاشة مراجعة وتعديل الأسئلة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 70 سطراً).
 */

import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";

export const MODULE_ID_STUDIO_PRINTABLE_QUESTIONS_LIST_ACTIONS =
  "studio_printable_questions_list_actions" as const;

export function renumberPrintableQuestionsList(
  list: readonly PrintableMathQuestionItem[]
): readonly PrintableMathQuestionItem[] {
  return list.map((item, idx) => ({
    ...item,
    questionNumber: idx + 1,
  }));
}

export function createBlankPrintableQuestionItem(
  kind: "mcq" | "essay_algebra",
  nextNumber: number,
  branchBadgeAr = "الرياضيات"
): PrintableMathQuestionItem {
  const uniqueId = `manual-${kind}-${Date.now()}-${nextNumber}`;
  if (kind === "mcq") {
    return {
      id: uniqueId,
      questionNumber: nextNumber,
      kind: "mcq",
      branchBadgeAr,
      marks: 1,
      promptAr: "اكتب نص سؤال الاختيار من متعدد هنا...",
      mcqChoicesAr: ["الاختيار الأول", "الاختيار الثاني", "الاختيار الثالث", "الاختيار الرابع"],
      correctMcqIndex: 0,
      modelAnswerAr: "الاختيار الأول",
      answerLinesCount: 0,
      hasDottedDivider: true,
    };
  }
  return {
    id: uniqueId,
    questionNumber: nextNumber,
    kind: "essay_algebra",
    branchBadgeAr,
    marks: 2,
    promptAr: "اكتب نص السؤال المقالي هنا...",
    modelAnswerAr: "",
    solutionStepsAr: [""],
    answerLinesCount: 3,
    hasDottedDivider: true,
  };
}

export function movePrintableQuestionInList(
  list: readonly PrintableMathQuestionItem[],
  questionId: string,
  direction: "up" | "down"
): readonly PrintableMathQuestionItem[] {
  const idx = list.findIndex((item) => item.id === questionId);
  if (idx === -1) return list;
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= list.length) return list;

  const next = [...list];
  const current = next[idx];
  next[idx] = next[swapIdx];
  next[swapIdx] = current;
  return renumberPrintableQuestionsList(next);
}
