import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseChoicesTupleFromBlock } from "../ingestion/mcq-choice-markers-parser-helper";
import { mergeFinalReviewThreeStagesToPrintableItems } from "../ingestion/notebooklm-final-review-parser";
import { matchAndRenderStatisticsFigure } from "./statistics-orchestrator";
import {
  buildStemAndLeafPlotSvgMarkup,
  parseStemAndLeafSpecFromText,
} from "./stem-and-leaf-plot-svg-builder";
import { enrichStandardDeviationSolutionWithTable } from "./standard-deviation-solution-table-synthesizer";
import { OfficialMcqAnswerKeySummaryTable } from "../pdf-layout-engine/official-mcq-answer-key-summary-table";
import { resolvePrintThemePalette, type PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";

describe("Prep-3 Unit-4 Statistics System-Wide Fixes Regression", () => {
  it("1. Preserves decimal MCQ choices (3.6, 3.2, 3.4, 2.8, 4.7) without truncating leading digits", () => {
    const block = [
      "#7 ما مدى البيانات الممثلة بمخطط الساق والأوراق المقابل؟",
      "(أ) 3.6",
      "(ب) 3.2",
      "(جـ) 3.4",
      "(د) 2.8",
      "الإجابة الصحيحة: (ب) 3.2",
    ].join("\n");

    const choices = parseChoicesTupleFromBlock(block);
    expect(choices).toEqual(["3.6", "3.2", "3.4", "2.8"]);

    const block2 = [
      "#19 الانحراف المعياري يساوي:",
      "(أ) 3.6",
      "(ب) 2",
      "(جـ) 4.7",
      "(د) 36",
      "الإجابة الصحيحة: (جـ) 4.7",
    ].join("\n");
    expect(parseChoicesTupleFromBlock(block2)).toEqual(["3.6", "2", "4.7", "36"]);
  });

  it("2. Parses and renders Dot Plots with النقاط=... and stacked repeated dots cleanly without raw tag leaks", () => {
    const mcqDotTag =
      "[رسم إحصائي: نوع=مخطط النقاط ; أدنى=220 ; أقصى=270 ; النقاط=220, 225, 230, 240, 260, 270 ; المطلوب: المدى]";
    const fig1 = matchAndRenderStatisticsFigure(mcqDotTag, "dot_1", "western", "english");
    expect(fig1?.rawSvgMarkup).toContain("<svg");
    expect(fig1?.rawSvgMarkup).toContain("220");
    expect(fig1?.rawSvgMarkup).toContain("270");

    const essayDotTag =
      "[رسم إحصائي: نوع=مخطط النقاط ; أدنى=10 ; أقصى=80 ; النقاط=10, 20, 20, 30, 40, 40, 50, 60, 70, 80]";
    const fig2 = matchAndRenderStatisticsFigure(essayDotTag, "dot_2", "western", "english");
    expect(fig2?.rawSvgMarkup).toContain("<svg");
    expect(fig2?.rawSvgMarkup).toContain('data-given-values="20,2"');
    expect(fig2?.rawSvgMarkup).toContain('data-given-values="40,2"');
  });

  it("3. Renders Box Plots including ربيع_أدنى/ربيع_أعلى, symbolic k, and comparative double-group box plots", () => {
    const simpleBox =
      "[رسم إحصائي: نوع=مخطط صندوق ; أدنى=4 ; ربيع_أدنى=10 ; وسيط=14 ; ربيع_أعلى=20 ; أقصى=22]";
    const figSimple = matchAndRenderStatisticsFigure(simpleBox, "box_1", "western", "english");
    expect(figSimple?.rawSvgMarkup).toContain('data-given-values="4,10,14,20,22"');

    const symbolicBox =
      "[رسم إحصائي: نوع=مخطط صندوق ; أدنى=5 ; ربيع_أدنى=k ; وسيط=18 ; ربيع_أعلى=25 ; أقصى=30]";
    const figSym = matchAndRenderStatisticsFigure(symbolicBox, "box_sym", "western", "english");
    expect(figSym?.rawSvgMarkup).toContain(">k<");

    const doubleBox =
      "[رسم إحصائي: نوع=مخطط صندوق مزدوج ; المجموعة 1: أدنى=2, ربيع_أدنى=8, وسيط=12, ربيع_أعلى=16, أقصى=20 ; المجموعة 2: أدنى=4, ربيع_أدنى=6, وسيط=10, ربيع_أعلى=14, أقصى=18]";
    const figDouble = matchAndRenderStatisticsFigure(doubleBox, "box_dbl", "western", "english");
    expect(figDouble?.rawSvgMarkup).toContain("المجموعة 1");
    expect(figDouble?.rawSvgMarkup).toContain("المجموعة 2");
    expect(figDouble?.rawSvgMarkup).toContain('data-given-values="2,8,12,16,20"');
    expect(figDouble?.rawSvgMarkup).toContain('data-given-values="4,6,10,14,18"');
  });

  it("4. Places Stem on the LEFT and Leaves on the RIGHT with dynamic width avoiding divider overlap", () => {
    const spec = parseStemAndLeafSpecFromText(
      "[رسم إحصائي: نوع=مخطط الساق والأوراق ; 26: 1, 4 ; 27: 4, 6, 7 ; 28: 0, 1, 2, 3, 4, 5, 6, 7, 8, 9 ; مفتاح=6|27 تعني 27.6]"
    );
    expect(spec).not.toBeNull();
    const svg = buildStemAndLeafPlotSvgMarkup(spec!, { numeralMode: "western" });

    const stemMatch = svg.match(/<text x="([\d.]+)"[^>]*>الساق<\/text>/);
    const leavesMatch = svg.match(/<text x="([\d.]+)"[^>]*>الأوراق<\/text>/);
    expect(stemMatch && leavesMatch).toBeTruthy();
    expect(Number(stemMatch![1])).toBeLessThan(Number(leavesMatch![1]));
    expect(svg).toContain("27 | 6");
  });

  it("5. Marks histogram interval labels with LTR isolate so 50- never reverses visually", () => {
    const histFig = matchAndRenderStatisticsFigure(
      "[رسم إحصائي: نوع=مدرج تكراري ; فئات=50-, 60-, 70-, 80-, 90-100 ; تكرار=2, 5, 8, 3, 2]",
      "hist_1",
      "western",
      "english"
    );
    expect(histFig?.rawSvgMarkup).toContain('direction="ltr" unicode-bidi="isolate"');
  });

  it("6. Synthesizes accurate Standard Deviation solution tables for ungrouped, (x, f), and grouped data ONLY inside solutions", () => {
    const ungrouped = enrichStandardDeviationSolutionWithTable({
      promptText: "احسب الانحراف المعياري للقيم: 8، 9، 7، 6، 5.",
      solutionSteps: ["الوسط الحسابي = 7"],
      modelAnswerText: "\\sqrt{2}",
    });
    expect(ungrouped).not.toBeNull();
    expect(ungrouped!.enrichedSteps.some((s) => s.includes("| $x$ | $x - \\bar{x}$ | $(x - \\bar{x})^2$ |"))).toBe(true);
    expect(ungrouped!.enrichedSteps.some((s) => s.includes("$10$"))).toBe(true);

    const freqTable = enrichStandardDeviationSolutionWithTable({
      promptText: "احسب الانحراف المعياري للتوزيع التكراري: القيم (x): 1، 2، 3 ؛ التكرار (f): 2، 6، 2",
      solutionSteps: ["الوسط الحسابي = 2"],
      modelAnswerText: "0.63",
    });
    expect(freqTable).not.toBeNull();
    expect(freqTable!.enrichedSteps.some((s) => s.includes("$(x - \\bar{x})^2 \\cdot f$"))).toBe(true);
    expect(freqTable!.enrichedSteps.some((s) => s.includes("$10$"))).toBe(true);

    const grouped = enrichStandardDeviationSolutionWithTable({
      promptText: "احسب الوسط الحسابي والانحراف المعياري من المدرج التكراري.",
      rawDrawingTagArabic: "نوع=مدرج تكراري ; فئات=0-, 4-, 8-12 ; تكرار=2, 6, 2",
      solutionSteps: ["الوسط الحسابي = 6"],
      modelAnswerText: "2.53",
    });
    expect(grouped).not.toBeNull();
    expect(grouped!.enrichedSteps.some((s) => s.includes("مركز المجموعة ($x$)"))).toBe(true);

    // End-to-end check inside mergeFinalReviewThreeStagesToPrintableItems: solution gets table, prompt stays clean
    const merged = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw:
        "#1 [رسم إحصائي: نوع=مخطط النقاط ; أدنى=10 ; أقصى=30 ; النقاط=10, 20, 30] ما مدى القيم؟\n(أ) 10\n(ب) 20\n(جـ) 3.2\n(د) 5\nالإجابة الصحيحة: (ب) 20",
      stage2Raw: "#1 احسب الانحراف المعياري للقيم: 8، 9، 7، 6، 5.",
      stage3Raw: "#1 الوسط الحسابي = 7، سيجما = 1.41",
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء والاحتمالات",
      titleArabic: "مراجعة الوحدة الرابعة",
    });
    expect(merged).toHaveLength(2);
    expect(merged[0].mcqChoicesAr?.[2]).toBe("3.2");
    expect(merged[0].geometryFigure?.rawSvgMarkup).toContain("<svg");
    expect(merged[0].promptAr).not.toContain("نوع=مخطط النقاط");
    expect(merged[1].promptAr).not.toContain("| $x$ |");
    expect(merged[1].solutionStepsAr?.some((s) => s.includes("| $x$ | $x - \\bar{x}$ |"))).toBe(true);
  });

  it("7. Keeps MCQ choice letter (د) always visible in OfficialMcqAnswerKeySummaryTable even with set notation", () => {
    const palette = resolvePrintThemePalette("sky_editorial");
    const items: PrintableMathQuestionItem[] = [
      {
        id: "q28",
        questionNumber: 28,
        kind: "mcq",
        branchBadgeAr: "الإحصاء",
        marks: 1,
        promptAr: "اختر",
        mcqChoicesAr: ["1", "2", "3", "{2, 6, 16, 20}"],
        correctMcqIndex: 3,
        modelAnswerAr: "{2, 6, 16, 20}",
      },
    ];
    const html = renderToStaticMarkup(
      React.createElement(OfficialMcqAnswerKeySummaryTable, {
        questions: items,
        palette,
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(html).toContain("(د)");
    expect(html).toContain("shrink-0");
  });
});
