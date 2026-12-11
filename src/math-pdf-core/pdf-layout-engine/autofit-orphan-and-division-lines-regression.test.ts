import { describe, expect, it } from "vitest";
import {
  isBasicMentalDivisionFact,
  isLongDivisionEssayPrompt,
  resolveMinimumAlgorithmAnswerLines,
} from "./long-division-and-algorithm-space-detector";
import { resolveAdaptiveAnswerLinesCount } from "./question-answer-lines-adaptive-resolver";
import { scorePackedPagesOccupancy } from "./autofit-composite-quality-scorer";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import type { FlowPage } from "./flow-item-model";
import type { AutoFitRung } from "./autofit-ladders";

function makeQuestion(id: string, promptAr: string): PrintableMathQuestionItem {
  return {
    id,
    questionNumber: 1,
    kind: "essay_algebra",
    branchBadgeAr: "الأعداد",
    marks: 2,
    promptAr,
    modelAnswerAr: "الناتج",
  };
}

function makeMockPages(fillRatios: readonly number[]): readonly FlowPage[] {
  const budget = 1000;
  return fillRatios.map((r, i) => ({
    pageNumber: i + 1,
    isFirstPage: i === 0,
    segments: [],
    usedHeightPx: Math.round(r * budget),
    budgetHeightPx: budget,
    gapPx: 6,
    targetHeightPxById: {},
    overflowsBudget: false,
  }));
}

describe("Basic Division Answer Lines, Manual Lock Enforcement & AutoFit Orphan Prevention", () => {
  it("1. excludes Grade 3 multiplication-table division facts from 6-line long-division space", () => {
    expect(isBasicMentalDivisionFact(56, 8)).toBe(true);
    expect(isBasicMentalDivisionFact(24, 4)).toBe(true);
    expect(isBasicMentalDivisionFact(52, 6)).toBe(true);
    expect(isBasicMentalDivisionFact(8757, 63)).toBe(false);
    expect(isBasicMentalDivisionFact(348, 6)).toBe(false);

    const grade3Prompts = [
      "في عملية القسمة $56 \\div 8 = \\square$، حدد كلاً من المقسوم والمقسوم عليه وخارج القسمة.",
      "اكتب مسألتين كلاميتين تعبران عن العملية الحسابية $24 \\div 4$ ثم أوجد الناتج.",
      "أوجد ناتج العمليات الحسابية التالية: $(42 \\div 7)$، $(72 \\div 8)$، $(24 \\div 8)$، $(35 \\div 5)$.",
      "هل يمكن توزيع العدد 52 على 6 تلاميذ بالتساوي؟",
    ];

    for (const prompt of grade3Prompts) {
      expect(isLongDivisionEssayPrompt(prompt), prompt).toBe(false);
      expect(resolveMinimumAlgorithmAnswerLines(makeQuestion("g3", prompt)), prompt).toBe(0);
    }
  });

  it("2. preserves 6 lines for genuine long division when unlocked", () => {
    const longDivPrompts = [
      "أوجد ناتج القسمة المطولة: 8757 ÷ 63",
      "أوجد خارج قسمة 348 ÷ 6",
      "احسب ناتج: 12.5 ÷ 0.25",
    ];
    for (const prompt of longDivPrompts) {
      expect(isLongDivisionEssayPrompt(prompt), prompt).toBe(true);
      expect(resolveMinimumAlgorithmAnswerLines(makeQuestion("g5", prompt)), prompt).toBe(6);
    }
  });

  it("3. strictly honors teacher's manual essay line lock (e.g. 1 line) over automatic minimums", () => {
    const qDiv = makeQuestion("lock_test", "في عملية القسمة 8757 ÷ 63 أوجد خارج القسمة والباقي.");
    expect(
      resolveAdaptiveAnswerLinesCount({
        question: qDiv,
        defaultSettingsLines: 1,
        hasManualEssayLinesLock: true,
      })
    ).toBe(1);

    // بدون قفل يدوي، تحصل القسمة المطولة الحقيقية على 6 أسطر
    expect(
      resolveAdaptiveAnswerLinesCount({
        question: qDiv,
        defaultSettingsLines: 1,
        hasManualEssayLinesLock: false,
      })
    ).toBe(6);
  });

  it("4. eliminates 1-question orphan last pages by preferring compact 8-page fit within 12pt–14pt", () => {
    const rung8Pages: AutoFitRung = {
      fontPt: 12,
      figureScale: 0.88,
      answerLines: 1,
      compactHeader: true,
      hideAccreditation: false,
    };
    const rung9PagesOrphan: AutoFitRung = {
      fontPt: 13,
      figureScale: 0.95,
      answerLines: 2,
      compactHeader: false,
      hideAccreditation: false,
    };

    const pages8Clean = makeMockPages([0.92, 0.94, 0.91, 0.93, 0.90, 0.92, 0.91, 0.94]);
    const pages9Orphan = makeMockPages([0.92, 0.93, 0.91, 0.90, 0.92, 0.91, 0.93, 0.90, 0.11]);

    const score8 = scorePackedPagesOccupancy(pages8Clean, rung8Pages);
    const score9 = scorePackedPagesOccupancy(pages9Orphan, rung9PagesOrphan);

    expect(score8.compositeScore).toBeGreaterThan(score9.compositeScore);
  });
});
