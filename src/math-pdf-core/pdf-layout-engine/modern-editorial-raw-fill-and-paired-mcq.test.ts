import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { resolvePrintThemePalette, type PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import type { FlowItem, FlowPage } from "./flow-item-model";
import { scorePackedPagesOccupancy } from "./autofit-composite-quality-scorer";
import {
  classifyEditorialSlotTier,
  packEditorialQuestionsAdaptive,
} from "./modern-editorial-adaptive-columns-solver";
import { buildModernEditorialFlowItems } from "./modern-editorial-flow-builder";
import { getLadderForMode } from "./autofit-ladders";
import { ModernEditorialPairedSolutionStrip } from "./modern-editorial-paired-solution-strip";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import { resolveExamAwarePDFSettings } from "./pdf-doc-autofit-defaults-resolver";

function makeQuestion(id: string, num: number): PrintableMathQuestionItem {
  return {
    id,
    questionNumber: num,
    kind: "essay_algebra",
    branchBadgeAr: "الجبر",
    marks: 2,
    promptAr: `أوجد قيمة س في المسألة ${num}`,
    solutionStepsAr: ["الخطوة الأولى", "الخطوة الثانية"],
    modelAnswerAr: "س = ٥",
  };
}

describe("Modern Editorial Raw-Fill Scoring & 2/3-Col Expanded Packing", () => {
  it("scores occupancy on true raw fill (preventing artificial stretch inflation) and expands 2-col & 3-col MCQs/essays", () => {
    const solvedGrp: FlowItem = {
      id: "sol-g-1",
      kind: "editorial_question_group",
      span: "full",
      slots: [{ question: makeQuestion("q-s", 1), displayNumber: 1, isSolved: true }],
    };
    const unsolvedGrp: FlowItem = {
      id: "unsol-g-1",
      kind: "editorial_question_group",
      span: "full",
      slots: [{ question: makeQuestion("q-u", 2), displayNumber: 2, isSolved: false }],
    };
    const ladder = getLadderForMode("booklet_fill");
    const realHeights = new Map<string, number>([
      ["sol-g-1", 360],
      ["unsol-g-1", 360],
    ]);
    const inflatedPage: FlowPage = {
      pageNumber: 1,
      isFirstPage: true,
      segments: [
        { kind: "full", item: solvedGrp, heightPx: 360 },
        { kind: "full", item: unsolvedGrp, heightPx: 360 },
      ],
      usedHeightPx: 910,
      budgetHeightPx: 950,
      gapPx: 40,
      targetHeightPxById: { "unsol-g-1": 500 },
      overflowsBudget: false,
    };
    const densePage: FlowPage = {
      ...inflatedPage,
      budgetHeightPx: 790,
      usedHeightPx: 750,
      gapPx: 8,
    };
    const rawMetricsInflated = scorePackedPagesOccupancy([inflatedPage], ladder[0], realHeights);
    const rawMetricsDense = scorePackedPagesOccupancy([densePage], ladder[2], realHeights);
    expect(rawMetricsInflated.avgFillRatio).toBeLessThan(0.8);
    expect(rawMetricsDense.avgFillRatio).toBeGreaterThanOrEqual(0.9);
    expect(rawMetricsDense.compositeScore).toBeGreaterThan(rawMetricsInflated.compositeScore);

    const coordDrill1: PrintableMathQuestionItem = {
      ...makeQuestion("cd-1", 1),
      promptAr: "إذا كانت النقطة $A(5, 2k - 8)$ تنتمي إلى محور السينات، فأوجد قيمة $k$.",
    };
    const coordDrill2: PrintableMathQuestionItem = {
      ...makeQuestion("cd-2", 2),
      promptAr: "إذا كانت النقطة $B(3m + 9, -7)$ تقع على محور الصادات، فأوجد قيمة $m$.",
    };
    expect(classifyEditorialSlotTier(coordDrill1, false, "ed-pr")).toBeGreaterThanOrEqual(2);
    const packedPairs = packEditorialQuestionsAdaptive({
      questions: [coordDrill1, coordDrill2],
      startNumber: 1,
      isSolved: false,
      idPrefix: "ed-coord",
    });
    expect(packedPairs).toHaveLength(1);

    const shortMcq1: PrintableMathQuestionItem = {
      id: "mcq-s-1",
      questionNumber: 1,
      kind: "mcq",
      branchBadgeAr: "الهندسة",
      marks: 1,
      promptAr: "النقطة $(-3, 5)$ تقع في الربع:",
      mcqChoicesAr: ["الأول", "الثاني", "الثالث", "الرابع"],
      correctMcqIndex: 1,
      modelAnswerAr: "الثاني",
    };
    const shortMcq2: PrintableMathQuestionItem = {
      ...shortMcq1,
      id: "mcq-s-2",
      questionNumber: 2,
      promptAr: "النقطة $(0, -5)$ تقع على:",
      mcqChoicesAr: ["الربع الرابع", "الربع الثالث", "محور y", "محور x"],
      correctMcqIndex: 2,
    };
    const { items: reviewFlow } = buildModernEditorialFlowItems({
      questions: [shortMcq1, shortMcq2],
      includeAnswerKey: true,
      answerVisibilityMode: "questions_with_answers",
    });
    const reviewMcqs = reviewFlow.filter((it) => it.kind === "question");
    expect(reviewMcqs).toHaveLength(2);
    expect(reviewMcqs.every((it) => it.span === "full")).toBe(true);

    const { items: bookletFlow } = buildModernEditorialFlowItems({
      questions: [
        { ...shortMcq1, id: "booklet-s2-hw-1", ideaBannerTitleAr: "الواجب المنزلي" },
        { ...shortMcq2, id: "booklet-s2-hw-2" },
      ],
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });
    const bookletMcqs = bookletFlow.filter((it) => it.kind === "question");
    expect(bookletMcqs).toHaveLength(2);
    expect(bookletMcqs.every((it) => it.span === "full")).toBe(true);
  });

  it("respects manual essay lines lock (2 lines on long division/algorithm), autoFillExamEssaySpace=false, and modern_editorial_handout default for exams", () => {
    const palette = resolvePrintThemePalette("sky_editorial");
    const longDivQ: PrintableMathQuestionItem = {
      id: "alg-div-1",
      questionNumber: 1,
      kind: "essay_algebra",
      branchBadgeAr: "الأعداد",
      marks: 3,
      promptAr: "أوجد خارج قسمة $2456 \\div 12$ باستخدام القسمة المطولة.",
      modelAnswerAr: "204 والباقي 8",
    };

    const html = renderToStaticMarkup(
      React.createElement(ModernEditorialPairedSolutionStrip, {
        slots: [{ question: longDivQ, displayNumber: 1, isSolved: false }],
        settings: {
          ...DEFAULT_PDF_PRINT_SETTINGS_SSOT,
          hasManualEssayLinesLock: true,
          essayAnswerLinesCount: 2,
          autoFillExamEssaySpace: false,
          answerSpaceStyle: "dotted",
        },
        palette,
        extraStretchPx: 120,
      })
    );
    const lineDivCount = (html.match(/h-\[18px\]/g) ?? []).length;
    expect(lineDivCount).toBe(2);

    const examDefaults = resolveExamAwarePDFSettings({
      persisted: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, paperTemplateId: "modern_editorial_handout" },
      customTitle: "اختبار استرشادي",
      customQuestions: [longDivQ],
    });
    expect(examDefaults.paperTemplateId).toBe("modern_editorial_handout");
  });
});
