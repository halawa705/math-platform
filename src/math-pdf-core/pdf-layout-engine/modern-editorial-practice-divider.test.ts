import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { resolvePrintThemePalette, type PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { buildModernEditorialFlowItems } from "./modern-editorial-flow-builder";
import { ModernEditorialPracticeDividerBanner } from "./modern-editorial-practice-divider-banner";
import { ModernEditorialTryYourselfBadge } from "./modern-editorial-try-yourself-badge";
import { evaluatePageCandidate } from "./flow-page-break-cost-evaluator";
import { FLOW_DENSITY_PROFILES } from "./flow-page-geometry-constants";
import { FLOW_LAYOUT_COST_WEIGHTS } from "../ssot/flow-layout-cost-weights-ssot";
import { formatNumeralsByModeSSOT } from "../ssot/numeral-and-unit-ssot";
import type { FlowItem } from "./flow-item-model";

function makeItem(
  id: string,
  questionNumber: number,
  extra: Partial<PrintableMathQuestionItem> = {}
): PrintableMathQuestionItem {
  return {
    id,
    questionNumber,
    kind: "essay_algebra",
    branchBadgeAr: "الجبر",
    marks: 2,
    promptAr: `أوجد قيمة $x$ في السؤال ${questionNumber}`,
    solutionStepsAr: ["$x = 5$"],
    modelAnswerAr: "5",
    ...extra,
  };
}

describe("Modern Editorial Practice Divider & 'حاول بنفسك' Badge", () => {
  it("inserts editorial_practice_divider between worked examples and practice items, marks practice slots as isPracticeDrill, and leaves worked examples & answer key unmarked", () => {
    const questions: PrintableMathQuestionItem[] = [
      makeItem("booklet-s1-example-1-1", 1, {
        ideaBannerTitleAr: "الفكرة الأولى: حل المعادلات",
        conceptExplanationAr: "ننقل الثوابت للطرف الآخر.",
        isWorkedExample: true,
      }),
      makeItem("booklet-s1-drill-1-1", 2, {
        kind: "mcq",
        promptAr: "إذا كان $x + 2 = 5$ فإن $x =$",
        mcqChoicesAr: ["1", "2", "3", "4"],
        correctMcqIndex: 2,
      }),
      makeItem("booklet-s1-drill-1-2", 3, {
        promptAr: "حل المعادلة: $2x - 4 = 10$",
      }),
    ];

    const { items } = buildModernEditorialFlowItems({
      questions,
      includeAnswerKey: true,
      answerVisibilityMode: "questions_with_answers",
    });

    const exIdx = items.findIndex(
      (it) =>
        it.kind === "editorial_question_group" &&
        it.slots.some((s) => s.question.id === "booklet-s1-example-1-1")
    );
    const divIdx = items.findIndex((it) => it.kind === "editorial_practice_divider");
    const prMcqIdx = items.findIndex(
      (it) => it.kind === "question" && it.question.id === "booklet-s1-drill-1-1"
    );
    const prEssayIdx = items.findIndex(
      (it) =>
        it.kind === "editorial_question_group" &&
        it.slots.some((s) => s.question.id === "booklet-s1-drill-1-2")
    );

    expect(exIdx).toBeGreaterThan(-1);
    expect(divIdx).toBeGreaterThan(exIdx);
    expect(prMcqIdx).toBeGreaterThan(divIdx);
    expect(prEssayIdx).toBeGreaterThan(prMcqIdx);

    const divider = items[divIdx];
    expect(divider.kind).toBe("editorial_practice_divider");
    if (divider.kind === "editorial_practice_divider") {
      expect(divider.hasPrecedingWorkedExamples).toBe(true);
    }

    const exGroup = items[exIdx];
    if (exGroup.kind === "editorial_question_group") {
      expect(exGroup.slots.every((s) => !s.isPracticeDrill)).toBe(true);
    }

    const prMcq = items[prMcqIdx];
    if (prMcq.kind === "question") {
      expect(prMcq.isPracticeDrill).toBe(true);
    }

    const prEssay = items[prEssayIdx];
    if (prEssay.kind === "editorial_question_group") {
      expect(prEssay.slots.every((s) => s.isPracticeDrill === true)).toBe(true);
    }

    const ansBannerIdx = items.findIndex((it) => it.kind === "answer_section_banner");
    expect(ansBannerIdx).toBeGreaterThan(-1);
    const answerItems = items.slice(ansBannerIdx + 1);
    for (const ansItem of answerItems) {
      if (ansItem.kind === "editorial_question_group") {
        expect(ansItem.slots.every((s) => !s.isPracticeDrill)).toBe(true);
      }
      if (ansItem.kind === "question") {
        expect(ansItem.isPracticeDrill).toBeUndefined();
      }
    }
  });

  it("does NOT emit editorial_practice_divider or isPracticeDrill for homework ('الواجب المنزلي') or non-booklet review ('rev-')", () => {
    const bookletWithHw: PrintableMathQuestionItem[] = [
      makeItem("booklet-s1-example-1-1", 1, {
        ideaBannerTitleAr: "الفكرة الأولى: التحليل",
        isWorkedExample: true,
      }),
      makeItem("booklet-s2-hw-1", 2, {
        ideaBannerTitleAr: "الواجب المنزلي",
        promptAr: "حلل: $x^2 - 9$",
      }),
    ];
    const { items: hwFlow } = buildModernEditorialFlowItems({
      questions: bookletWithHw,
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });
    const hwGroup = hwFlow.find(
      (it) =>
        it.kind === "editorial_question_group" &&
        it.slots.some((s) => s.question.id === "booklet-s2-hw-1")
    );
    expect(hwGroup).toBeDefined();
    if (hwGroup?.kind === "editorial_question_group") {
      expect(hwGroup.slots.every((s) => !s.isPracticeDrill)).toBe(true);
    }
    expect(hwFlow.some((it) => it.kind === "editorial_practice_divider")).toBe(false);

    const reviewQs: PrintableMathQuestionItem[] = [
      makeItem("rev-1", 1, { kind: "mcq", mcqChoicesAr: ["1", "2", "3", "4"], correctMcqIndex: 0 }),
      makeItem("rev-2", 2),
    ];
    const { items: revFlow } = buildModernEditorialFlowItems({
      questions: reviewQs,
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });
    expect(revFlow.some((it) => it.kind === "editorial_practice_divider")).toBe(false);
    for (const it of revFlow) {
      if (it.kind === "question") expect(it.isPracticeDrill).toBeUndefined();
      if (it.kind === "editorial_question_group") {
        expect(it.slots.every((s) => !s.isPracticeDrill)).toBe(true);
      }
    }
  });

  it("penalizes editorial_practice_divider when orphaned as the last item on a non-last page", () => {
    const exampleItem: FlowItem = {
      id: "ex-1",
      kind: "editorial_question_group",
      span: "full",
      slots: [{ question: makeItem("q-ex", 1, { isWorkedExample: true }), displayNumber: 1, isSolved: true }],
    };
    const dividerItem: FlowItem = {
      id: "ed-practice-div-1",
      kind: "editorial_practice_divider",
      span: "full",
      hasPrecedingWorkedExamples: true,
      ideaIndex: 1,
    };
    const heights = new Map<string, number>([
      ["ex-1", 180],
      ["ed-practice-div-1", 34],
    ]);
    const ctx = {
      heights,
      heightOf: (it: FlowItem) => heights.get(it.id) ?? 100,
      stretchRoomOf: () => 0,
      budgets: { firstPagePx: 900, firstPageCompactPx: 950, nextPagePx: 1000 },
      density: FLOW_DENSITY_PROFILES.ultra_compact,
    };

    const withOrphanDivider = evaluatePageCandidate(ctx, [exampleItem, dividerItem], {
      isFirstPage: true,
      isLastPage: false,
    });
    const withoutOrphanDivider = evaluatePageCandidate(ctx, [exampleItem], {
      isFirstPage: true,
      isLastPage: false,
    });

    expect(withOrphanDivider.cost - withoutOrphanDivider.cost).toBeGreaterThanOrEqual(
      FLOW_LAYOUT_COST_WEIGHTS.orphanPenalty - 100
    );
  });

  it("renders ModernEditorialPracticeDividerBanner and ModernEditorialTryYourselfBadge in colored and photocopy themes with western/eastern numerals", () => {
    const coloredPalette = resolvePrintThemePalette("sky_editorial");
    const photocopyPalette = resolvePrintThemePalette("photocopy_black");

    const dividerColoredHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPracticeDividerBanner, {
        hasPrecedingWorkedExamples: true,
        palette: coloredPalette,
      })
    );
    expect(dividerColoredHtml).toContain("تدريبات حاول بنفسك");
    expect(dividerColoredHtml).toContain("دورك في الحل");
    expect(dividerColoredHtml).toContain("2px dashed");

    const dividerPhotocopyHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPracticeDividerBanner, {
        hasPrecedingWorkedExamples: false,
        palette: photocopyPalette,
      })
    );
    expect(dividerPhotocopyHtml).toContain("تدريبات حاول بنفسك");
    expect(dividerPhotocopyHtml).not.toContain("2px dashed");

    const badgeWesternHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialTryYourselfBadge, {
        formattedNumber: formatNumeralsByModeSSOT(12, "western"),
        palette: coloredPalette,
        isPhotocopy: false,
      })
    );
    expect(badgeWesternHtml).toContain("حاول بنفسك 12:");

    const badgeEasternPhotocopyHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialTryYourselfBadge, {
        formattedNumber: formatNumeralsByModeSSOT(12, "eastern"),
        palette: photocopyPalette,
        isPhotocopy: true,
      })
    );
    expect(badgeEasternPhotocopyHtml).toContain("حاول بنفسك ١٢:");
    expect(badgeEasternPhotocopyHtml).toContain("#000000");
  });
});
