import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { splitTextIntoProseAndTableSegments } from "../../components/global-ui/math-markdown-table-block-renderer";
import { buildFlowItems } from "../pdf-layout-engine/flow-items-builder";
import { buildModernEditorialFlowItems } from "../pdf-layout-engine/modern-editorial-flow-builder";
import { OfficialMcqAnswerKeySummaryTable } from "../pdf-layout-engine/official-mcq-answer-key-summary-table";
import { resolvePrintThemePalette, type PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import ExamQuestionTrainingFeedbackBox from "../../features/student-learning-portal/exam-session/exam-question-training-feedback-box";
import { matchAndRenderStatisticsFigure } from "./statistics-orchestrator";
import {
  buildStemAndLeafPlotSvgMarkup,
  parseStemAndLeafSpecFromText,
} from "./stem-and-leaf-plot-svg-builder";
import { buildStatisticsFigurePromptGuidance } from "../prompts/geometry-prompt-guidance-statistics";

describe("Platform-Wide Statistics & Solution Table Enhancements", () => {
  it("1. Preserves math pipe delimiters like $|-2| = 2$ inside Markdown table cells", () => {
    const mdTable = [
      "| $x$ | $|x - \\bar{x}|$ | $(x - \\bar{x})^2$ |",
      "| :---: | :---: | :---: |",
      "| $13$ | $|-2| = 2$ | $4$ |",
      "| $15$ | $|0| = 0$ | $0$ |",
    ].join("\n");

    const segments = splitTextIntoProseAndTableSegments(mdTable);
    expect(segments).toHaveLength(1);
    expect(segments[0].kind).toBe("table");
    if (segments[0].kind === "table") {
      expect(segments[0].rows).toHaveLength(3);
      expect(segments[0].rows[1]).toEqual(["$13$", "$|-2| = 2$", "$4$"]);
    }
  });

  it("2. Renders Markdown solution tables as HTML <table> inside student ExamQuestionTrainingFeedbackBox", () => {
    const html = renderToStaticMarkup(
      React.createElement(ExamQuestionTrainingFeedbackBox, {
        isSubmitted: true,
        hasAnswer: true,
        numeralMode: "western",
        notationLanguage: "english",
        reviewState: {
          questionId: "q-review-1",
          finalAnswerArabic: "\\sigma \\approx 2.28",
          modelSolutionStepsArabic: [
            "نحسب الوسط الحسابي: $\\bar{x} = 15$",
            "| $x$ | $x - \\bar{x}$ | $(x - \\bar{x})^2$ |\n| :---: | :---: | :---: |\n| $13$ | $-2$ | $4$ |",
          ],
        },
      })
    );

    expect(html).toContain("<table");
    expect(html).toContain("<thead>");
    expect(html).toContain("<tbody>");
  });

  it("3. Unifies MCQ Answer Key numbering with sectionLocalNumber across Modern Editorial & Official Exam templates", () => {
    const questions: PrintableMathQuestionItem[] = [
      {
        id: "booklet-s1-example-1-1",
        questionNumber: 1,
        kind: "essay_algebra",
        branchBadgeAr: "الإحصاء",
        marks: 2,
        isWorkedExample: true,
        promptAr: "مثال محلول",
        modelAnswerAr: "الحل",
        ideaBannerTitleAr: "الفكرة الأولى",
        conceptExplanationAr: "التشتت",
      },
      {
        id: "booklet-s2-hw-1",
        questionNumber: 1,
        kind: "mcq",
        branchBadgeAr: "الإحصاء",
        marks: 1,
        promptAr: "سؤال اختيار 1",
        mcqChoicesAr: ["1", "2", "3", "4"],
        correctMcqIndex: 0,
        modelAnswerAr: "1",
        ideaBannerTitleAr: "تمارين الواجب المنزلي الشاملة",
      },
      {
        id: "booklet-s2-hw-2",
        questionNumber: 2,
        kind: "essay_algebra",
        branchBadgeAr: "الإحصاء",
        marks: 2,
        promptAr: "سؤال مقالي 1",
        modelAnswerAr: "5",
      },
      {
        id: "booklet-s2-hw-3",
        questionNumber: 3,
        kind: "mcq",
        branchBadgeAr: "الإحصاء",
        marks: 1,
        promptAr: "سؤال اختيار 2",
        mcqChoicesAr: ["5", "6", "7", "8"],
        correctMcqIndex: 1,
        modelAnswerAr: "6",
      },
      {
        id: "booklet-s2-hw-4",
        questionNumber: 4,
        kind: "mcq",
        branchBadgeAr: "الإحصاء",
        marks: 1,
        promptAr: "سؤال اختيار 3",
        mcqChoicesAr: ["9", "10", "11", "12"],
        correctMcqIndex: 2,
        modelAnswerAr: "11",
      },
    ];

    const edFlow = buildModernEditorialFlowItems({
      questions,
      includeAnswerKey: true,
      answerVisibilityMode: "questions_with_answers",
    });
    const edKey = edFlow.items.find((i) => i.kind === "mcq_answer_key");
    expect(edKey?.kind).toBe("mcq_answer_key");
    if (edKey?.kind === "mcq_answer_key") {
      expect(edKey.displayNumberByQuestionId).toEqual({
        "booklet-s2-hw-1": 1,
        "booklet-s2-hw-3": 2,
        "booklet-s2-hw-4": 3,
      });
      const palette = resolvePrintThemePalette("sky_editorial");
      const keyHtml = renderToStaticMarkup(
        React.createElement(OfficialMcqAnswerKeySummaryTable, {
          questions,
          palette,
          numeralMode: "western",
          notationLanguage: "english",
          displayNumberByQuestionId: edKey.displayNumberByQuestionId,
        })
      );
      expect(keyHtml).toContain("س1");
      expect(keyHtml).toContain("س2");
      expect(keyHtml).toContain("س3");
      expect(keyHtml).not.toContain("س4");
    }

    const examFlow = buildFlowItems({
      questions,
      columnsCount: 1,
      includeAnswerKey: true,
      paperTemplateId: "official_school_exam",
      answerVisibilityMode: "answer_key_only",
    });
    const examKey = examFlow.items.find((i) => i.kind === "mcq_answer_key");
    expect(examKey?.kind).toBe("mcq_answer_key");
    if (examKey?.kind === "mcq_answer_key") {
      expect(examKey.displayNumberByQuestionId).toEqual({
        "booklet-s2-hw-1": 1,
        "booklet-s2-hw-3": 2,
        "booklet-s2-hw-4": 3,
      });
    }
  });

  it("4. Parses and renders Stem-and-Leaf SVG without hijacking raw Markdown tables", () => {
    const markdownTablePrompt = [
      "| الساق | الأوراق |",
      "| :---: | :---: |",
      "| 26 | 1, 4 |",
      "| 27 | 4, 6, 7 |",
    ].join("\n");
    expect(parseStemAndLeafSpecFromText(markdownTablePrompt)).toBeNull();

    const tag = "[رسم إحصائي: نوع=مخطط الساق والأوراق ; 26: 1, 4 ؛ 27: 4, 6, 7 ؛ 28: 7, 8, 9 ؛ مفتاح=6 | 27 تعني 27.6]";
    const spec = parseStemAndLeafSpecFromText(tag);
    expect(spec).not.toBeNull();
    expect(spec!.rows).toHaveLength(3);
    expect(spec!.keyArabic).toBe("6 | 27 تعني 27.6");

    const svg = buildStemAndLeafPlotSvgMarkup(spec!, { numeralMode: "western" });
    expect(svg).toContain("<svg");
    expect(svg).toContain("الساق");
    expect(svg).toContain("الأوراق");
    expect(svg).toContain("26");
    expect(svg).toContain("27.6");

    const fig = matchAndRenderStatisticsFigure(tag, "stem_fig", "western", "english");
    expect(fig?.familyId).toBe("statistics_family");
    expect(fig?.rawSvgMarkup).toContain("<svg");
  });

  it("5. Prompt guidance SSOT includes compact Stem-and-Leaf tag format within < 450 chars and parses cleanly", () => {
    const guidance = buildStatisticsFigurePromptGuidance();
    expect(guidance).toContain("مخطط الساق والأوراق");
    expect(guidance.length).toBeLessThan(450);

    const sampleInGuidance = guidance.match(/`([^`]*مخطط الساق والأوراق[^`]*)`/)?.[1];
    expect(sampleInGuidance).toBeDefined();
    const parsedFromGuidance = parseStemAndLeafSpecFromText(`[رسم إحصائي: ${sampleInGuidance}]`);
    expect(parsedFromGuidance).not.toBeNull();
    expect(parsedFromGuidance!.rows).toHaveLength(2);
    expect(parsedFromGuidance!.keyArabic).toBe("6|27 تعني 27.6");
  });
});
