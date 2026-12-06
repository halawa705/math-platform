import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseLinearFunctionOrInequality } from "./linear-function-parser";
import { parseQuadraticFunction } from "./quadratic-function-parser";
import { synthesizeQuadraticCurveFromPrompt } from "./quadratic-curve-prompt-synthesizer";
import { synthesizeLinearIntersectionFromPrompt } from "./linear-intersection-prompt-synthesizer";
import {
  enrichGraphingQuestionWithTableAndSolutionGraph,
  isFunctionGraphingQuestionPrompt,
} from "./function-graphing-solution-synthesizer";
import { parseNotebookLMExamQuestionsToIR } from "../../ingestion/notebooklm-exam-questions-parser";
import { healPrintableMathQuestionItem } from "../../ingestion/printable-question-self-healer-ssot";
import { splitExamIntoPublicAndKey } from "@/core/exam-grading/online-exam-public-key-splitter";
import { ModernEditorialPairedSolutionStrip } from "../../pdf-layout-engine/modern-editorial-paired-solution-strip";
import { StructuredStepByStepSolutionBox } from "../../pdf-layout-engine/structured-step-by-step-solution-box";
import { OfficialSchoolExamQuestionRow } from "../../pdf-layout-engine/official-school-exam-question-row";
import { CompactTextbookMcqRow } from "../../pdf-layout-engine/compact-textbook-mcq-row";
import { AdaptiveMCQChoicesCard } from "../../pdf-layout-engine/adaptive-mcq-choices-card";
import {
  resolveAdaptiveMCQColumnsCount,
  resolveMCQGridTailwindClass,
} from "../../pdf-layout-engine/adaptive-mcq-options-grid-solver";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../../ssot/pdf-print-settings-ssot";
import {
  convertQuestionAssessmentIRToPrintableItem,
  resolvePrintThemePalette,
  type PrintableMathQuestionItem,
} from "../../pdf-layout-engine/a4-vector-html-sheet-renderer";

describe("Proactive Synergy Upgrades & Universal Function-Graphing Solution Engine", () => {
  it("1. parses fractional coefficients & full vertex forms in quadratic & linear parsers", () => {
    const qFrac = parseQuadraticFunction(String.raw`f(x) = \frac{1}{2}x^2 - 2`);
    expect(qFrac).not.toBeNull();
    expect(qFrac?.a).toBeCloseTo(0.5);
    expect(qFrac?.c).toBe(-2);

    const qVertex = parseQuadraticFunction("f(x) = 2(x - 3)^2 + 1");
    expect(qVertex).not.toBeNull();
    expect(qVertex?.a).toBe(2);
    expect(qVertex?.b).toBe(-12);
    expect(qVertex?.c).toBe(19);

    const qInvVertex = parseQuadraticFunction("f(x) = 4 - (x + 1)^2");
    expect(qInvVertex).not.toBeNull();
    expect(qInvVertex?.a).toBe(-1);
    expect(qInvVertex?.b).toBe(-2);
    expect(qInvVertex?.c).toBe(3);

    const lFrac = parseLinearFunctionOrInequality(String.raw`f(x) = \frac{1}{2}x + 3`);
    expect(lFrac?.a).toBeCloseTo(0.5);
    expect(lFrac?.b).toBe(3);

    const lConstFirst = parseLinearFunctionOrInequality("ص = 4 - 2س");
    expect(lConstFirst?.a).toBe(-2);
    expect(lConstFirst?.b).toBe(4);
  });

  it("2. synthesizes Unit-2 #10/#11 symbolic parabolas and linear axis-intersection △AOB without coordinate leaks", () => {
    const q11 = synthesizeQuadraticCurveFromPrompt(
      "الشكل المقابل يمثل منحنى الدالة f(x) = x^2 - 6x + m ، فإذا كان طول القطعة المستقيمة AB = 2 وحدة طول (حيث A و B هما نقطتا تقاطع المنحنى مع المحور x) أوجد قيمة m."
    );
    expect(q11).toBeDefined();
    expect(q11?.hideGridTicks).toBe(true);
    expect(q11?.points.every((p) => p.hideCoordinates)).toBe(true);
    expect(q11?.points.some((p) => p.label === "A" && p.y === 0)).toBe(true);
    expect(q11?.points.some((p) => p.label === "B" && p.y === 0)).toBe(true);

    const linExplicit = synthesizeLinearIntersectionFromPrompt(
      "في الشكل المقابل يمثل المستقيم الدالة f(x) = 2x + 4 ويقطع محوري الإحداثيات في النقطتين A و B، أوجد مساحة المثلث AOB."
    );
    expect(linExplicit).toBeDefined();
    expect(linExplicit?.hideGridTicks).toBe(true);
    expect(linExplicit?.polygons?.length).toBe(1);
    expect(linExplicit?.points.every((p) => p.hideCoordinates)).toBe(true);

    const linStd = synthesizeLinearIntersectionFromPrompt(
      "الشكل المقابل يمثل المستقيم 2x + 3y = 6 حيث يقطع محوري الإحداثيات، أوجد مساحة المثلث."
    );
    expect(linStd).toBeDefined();
    expect(linStd?.functions[0]?.a).toBeCloseTo(-2 / 3);
    expect(linStd?.functions[0]?.b).toBeCloseTo(2);
  });

  it("3. auto-synthesizes vertex-centered 7-integer tables (3 left + 3 right) & solutionGraphSpec for Prep-3 graphing prompts", () => {
    expect(isFunctionGraphingQuestionPrompt("مثل بيانياً الدالة f(x) = -x^2 + 6x - 5")).toBe(true);
    expect(isFunctionGraphingQuestionPrompt("مثل البيانات الآتية بمدرج تكراري")).toBe(false);

    // #2: لا توجد فترة معطاة -> يأخذ 3 نقاط يمين و3 نقاط يسار رأس المنحنى (3, 4) -> [0, 1, 2, 3, 4, 5, 6]
    const q2 = enrichGraphingQuestionWithTableAndSolutionGraph({
      promptText:
        "مثل بيانياً الدالة f حيث f(x) = -x^2 + 6x - 5 ، ومن الرسم حدد إحداثيي نقطة رأس المنحنى، ومعادلة محور التماثل، والقيمة العظمى للدالة.",
      solutionSteps: [
        "إحداثي x للرأس هو 3، والقيمة العظمى تساوي 4",
        "الناتج النهائي: رأس المنحنى (3, 4)",
      ],
    });
    expect(q2).not.toBeNull();
    expect(q2?.solutionGraphSpec).toBeDefined();
    expect(q2?.enrichedSteps[0]).toContain("$0$ | $1$ | $2$ | $3$ | $4$ | $5$ | $6$");
    expect(q2?.solutionGraphSpec?.points.length).toBe(7);

    // #1 & #3 & #12: فترات صريحة ومتغيرات t / h(t)
    const q1 = enrichGraphingQuestionWithTableAndSolutionGraph({
      promptText: "مثل بيانياً الدالة f حيث f(x) = x^2 - 2x - 3 مستعيناً بالفترة [-2, 4]",
    });
    expect(q1?.enrichedSteps[0]).toContain("$-2$ | $-1$ | $0$ | $1$ | $2$ | $3$ | $4$");

    const q12 = enrichGraphingQuestionWithTableAndSolutionGraph({
      promptText:
        "يركل لاعب كرة قدم كرة لأعلى فيتحدد الارتفاع بالعلاقة h(t) = -t^2 + 6t. مثل العلاقة بيانياً لقيم 0 <= t <= 6، ثم أوجد أقصى ارتفاع.",
    });
    expect(q12?.enrichedSteps[0]).toContain("$t$");
    expect(q12?.enrichedSteps[0]).toContain("$h(t)$");
    expect(q12?.solutionGraphSpec?.xAxisLabel).toBe("t");
    expect(q12?.solutionGraphSpec?.yAxisLabel).toBe("h(t)");
  });

  it("4. enforces strict anti-leak on student prompts & renders solution table+SVG only in solved templates / worked examples", () => {
    const leakedRaw = [
      "[1] مثل بيانياً الدالة f(x) = (x - 1)^2 + 2 في الفترة [-1, 3]، وأوجد رأس المنحنى.",
      "| $x$ | $-1$ | $0$ | $1$ | $2$ | $3$ |",
      "| --- | --- | --- | --- | --- | --- |",
      "| $f(x)$ | $6$ | $3$ | $2$ | $3$ | $6$ |",
      "خطوات الحل:",
      "رأس المنحنى هو (1, 2) ومعادلة محور التماثل x = 1",
    ].join("\n");

    const parsed = parseNotebookLMExamQuestionsToIR({
      rawText: leakedRaw,
      branchId: "algebra",
      unitId: "u2",
      lessonId: "l1",
      lessonTitleArabic: "الدالة التربيعية",
    });
    expect(parsed.length).toBe(1);
    expect(parsed[0].graphSpec).toBeUndefined();
    expect(parsed[0].promptArabic).not.toContain("|");
    expect(parsed[0].solutionGraphSpec).toBeDefined();
    expect(parsed[0].modelSolutionStepsArabic[0]).toContain("| $x$ |");

    // الاختبار الإلكتروني العام لا يتسرب إليه لا graphSpec ولا solutionGraphSpec
    const split = splitExamIntoPublicAndKey(parsed, { includeEssayPhotoQuestions: true });
    expect(split.publicQuestions[0]?.graphSpec).toBeUndefined();
    expect(split.answerKey[0]?.solutionGraphSpec).toBeDefined();

    // التحقق من مثال محلول في المذكرة بلا خطوات من المصدر
    const worked = healPrintableMathQuestionItem({
      ...convertQuestionAssessmentIRToPrintableItem(parsed[0], "جبر"),
      id: "booklet-s1-example-1-1",
      isWorkedExample: true,
      promptAr: "مثل بيانياً الدالة f(x) = x^2 - 4x + 3",
      solutionStepsAr: undefined,
      modelAnswerAr: "",
      solutionGraphSpec: undefined,
    });
    expect(worked.graphSpec).toBeUndefined();
    expect(worked.solutionGraphSpec).toBeDefined();
    expect(worked.solutionStepsAr?.[0]).toContain("| $x$ |");

    const palette = resolvePrintThemePalette("sky_editorial");

    // 1. القالب المدرسي الحديث
    const edUnsolved = renderToStaticMarkup(
      React.createElement(ModernEditorialPairedSolutionStrip, {
        slots: [{ question: worked, displayNumber: 1, isSolved: false }],
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
      })
    );
    expect(edUnsolved).not.toContain("<table");
    expect(edUnsolved).not.toContain("التمثيل البياني للدالة");

    const edSolved = renderToStaticMarkup(
      React.createElement(ModernEditorialPairedSolutionStrip, {
        slots: [{ question: worked, displayNumber: 1, isSolved: true }],
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
      })
    );
    expect(edSolved).toContain("<table");
    expect(edSolved).toContain("<polyline");

    // 2. القالب السيادي الكلاسيكي
    const sovSolved = renderToStaticMarkup(
      React.createElement(StructuredStepByStepSolutionBox, {
        item: worked,
        palette,
        numeralMode: "western",
        notationLanguage: "english",
        columnsCount: 1,
      })
    );
    expect(sovSolved).toContain("<table");
    expect(sovSolved).toContain("<polyline");

    // 3. قالب الامتحان المدرسي الرسمي
    const schoolUnsolved = renderToStaticMarkup(
      React.createElement(OfficialSchoolExamQuestionRow, {
        question: worked,
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
        isSolvedMode: false,
      })
    );
    expect(schoolUnsolved).not.toContain("<table");
    expect(schoolUnsolved).not.toContain("التمثيل البياني للدالة");

    const schoolSolved = renderToStaticMarkup(
      React.createElement(OfficialSchoolExamQuestionRow, {
        question: worked,
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
        isSolvedMode: true,
      })
    );
    expect(schoolSolved).toContain("<table");
    expect(schoolSolved).toContain("<polyline");
  });

  it("5. protects compound MCQ choices from mid-formula wrapping in CompactTextbookMcqRow & AdaptiveMCQChoicesCard", () => {
    const choices = [
      String.raw`\(\mathbb{R} - \{2\}\)`,
      String.raw`\(\mathbb{R} - \{-2\}\)`,
      String.raw`\(\mathbb{R} - \{2, -2\}\)`,
      String.raw`\(\mathbb{R}\)`,
    ] as const;

    const cols = resolveAdaptiveMCQColumnsCount(choices, false, false);
    expect(cols).toBe(2);

    const palette = resolvePrintThemePalette("sky_editorial");
    const sampleQ: PrintableMathQuestionItem = {
      id: "mcq-synergy",
      questionNumber: 1,
      kind: "mcq",
      branchBadgeAr: "جبر",
      marks: 1,
      promptAr: "مجال الدالة:",
      mcqChoicesAr: choices,
      correctMcqIndex: 2,
      modelAnswerAr: String.raw`\(\mathbb{R} - \{2, -2\}\)`,
    };

    const compactHtml = renderToStaticMarkup(
      React.createElement(CompactTextbookMcqRow, {
        question: sampleQ,
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
      })
    );
    expect(compactHtml).toContain("grid-cols-2");
    expect(compactHtml).toContain('data-no-math-wrap="true"');

    const adaptiveHtml = renderToStaticMarkup(
      React.createElement(AdaptiveMCQChoicesCard, {
        mcqChoicesAr: choices,
        mcqGridClass: resolveMCQGridTailwindClass(cols),
        optionsFontEm: "0.86em",
        isSolvedMode: false,
        palette,
        numeralMode: "western",
      })
    );
    expect(adaptiveHtml).toContain('data-no-math-wrap="true"');
  });
});
