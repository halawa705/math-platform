import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "node:fs";
import path from "node:path";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";
import { synthesizeStatisticalConstructionSolutionSvg } from "../statistics-engine/statistics-construction-solution-svg-synthesizer";
import { extractStructuredFigurePayload } from "../structured-figures/structured-figure-json-extractor";
import { validateStructuredFigureMath } from "../structured-figures/structured-figure-math-validator";
import { buildStructuredStatisticsFigure } from "../structured-figures/structured-statistics-figure-builder";
import { buildFinalReviewNotebookLMPrompt } from "../prompts/final-review-prompt-builder";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import { buildIsolatedA4PrintCss } from "../../features/pdf-preview-controls/pdf-print-stylesheet-builder";
import { OfficialMcqAnswerKeySummaryTable } from "../pdf-layout-engine/official-mcq-answer-key-summary-table";
import { resolvePrintThemePalette } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import {
  buildUniversalStatsSvgFromState,
  createDefaultStatsEditorState,
  parseExistingStatsSvgToEditorState,
} from "../../features/generation-studio-hub/studio-universal-stats-svg-serializer";

describe("Prep-1 Units 2 & 4 Review Hardening & Universal Stats Editor", () => {
  it("1. Strips Markdown backticks wrapping inline/display math delimiters cleanly", () => {
    expect(canonicalizeMathText("الصورة `$5x - 2 = 3$` تمثل:")).toBe("الصورة $5x - 2 = 3$ تمثل:");
    expect(canonicalizeMathText("`$-5$` و `\\(x \\ge 15\\)` و `$\\emptyset$`")).toBe("$-5$ و $x \\ge 15$ و $\\emptyset$");
  });

  it("2. Isolates Arabic \\text{...} inside KaTeX in both globals.css and PDF print stylesheet", () => {
    const globalsCss = fs.readFileSync(path.resolve(process.cwd(), "src/app/globals.css"), "utf8");
    const coreMathCss = fs.readFileSync(
      path.resolve(process.cwd(), "src/math-pdf-core/styles/math-katex-and-pdf-print.css"),
      "utf8"
    );
    expect(globalsCss).toContain("math-katex-and-pdf-print.css");
    expect(coreMathCss).toContain(".katex .text");
    expect(coreMathCss).toContain("direction: rtl !important;");
    const printCss = buildIsolatedA4PrintCss({ settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT, isAppleWebKit: false });
    expect(printCss).toContain(".katex .text, .katex .mord.text { unicode-bidi: isolate !important; direction: rtl !important; }");
  });

  it("3. Synthesizes Essay #23 box plot cleanly without leaking raw \\frac{ LaTeX", () => {
    const svg = synthesizeStatisticalConstructionSolutionSvg({
      promptText: "مثل هذه الدرجات بمخطط الساق والأوراق، ثم أوجد كلاً من الوسيط والمنوال، وارسم المخطط الصندوقي للبيانات.",
      solutionSteps: [
        "قيم المخطط الصندوقي: الحد الأدنى = 11 ، الربيع الأول = \\frac{13 + 13}{2} = 13 ، الوسيط = 24.5 ، الربيع الثالث = \\frac{30 + 37}{2} = 33.5 ، الحد الأقصى = 40",
      ],
      modelAnswerText: "الوسيط = 24.5 ، المنوال = 13 ، وقيم الصندوق: (11, 13, 24.5, 33.5, 40)",
      numeralMode: "western",
    });
    expect(svg).toBeTruthy();
    expect(svg).not.toContain("frac");
    expect(svg).toContain('data-given-values="11,13,24.5,33.5,40"');
  });

  it("4. Synthesizes Essay #20 bar chart and Essay #21 histogram directly from Markdown tables", () => {
    const barPrompt = String.raw`
يوضح الجدول التالي درجات 25 طالباً في أحد الاختبارات:
| الدرجة | 3 | 4 | 5 | 6 | 7 | 8 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| التكرار | 2 | 2 | 9 | 4 | 5 | 3 |
ارسم مخطط الأعمدة البيانية لهذه البيانات، ثم أوجد الدرجة المنوالية.
`;
    const barSvg = synthesizeStatisticalConstructionSolutionSvg({
      promptText: barPrompt,
      solutionSteps: ["الدرجة المنوالية هي 5 (تكرارها 9)"],
      numeralMode: "western",
    });
    expect(barSvg).toBeTruthy();
    expect(barSvg).toContain('data-bar-label="5"');
    expect(barSvg).not.toContain("والدرجة المنوالية");

    const histPrompt = String.raw`
البيانات الآتية هي درجات 48 طالباً:
| الفترات | 10- | 20- | 30- | 40- | 50- |
| :---: | :---: | :---: | :---: | :---: | :---: |
| التكرار | 9 | 10 | 15 | 8 | 6 |
مثل هذه البيانات بالمدرج التكراري، ثم أوجد عدد الطلاب.
`;
    const histSvg = synthesizeStatisticalConstructionSolutionSvg({
      promptText: histPrompt,
      solutionSteps: ["عدد الطلاب = 29 طالباً"],
      numeralMode: "western",
    });
    expect(histSvg).toBeTruthy();
    expect(histSvg).toContain("<!-- الأعمدة المتلاصقة للمدرج التكراري -->");
    expect(histSvg).toContain('data-given-values="15"');
  });

  it("5. Recovers Essay #22 stem-and-leaf SVG from Stage 3 and extracts partial metadata when arrays are stripped", () => {
    const stemTag = extractStructuredFigurePayload(
      '[شكل: {"template":"stem_and_leaf","key":"1|7 = 17","stems":[{"stem":1,"leaves":},{"stem":2,"leaves":},{"stem":3,"leaves":}]}]'
    );
    expect(stemTag.partialStatsSpec?.template).toBe("stem_and_leaf");
    expect(stemTag.partialStatsSpec?.stems).toEqual(["1", "2", "3"]);
    expect(stemTag.partialStatsSpec?.keyArabic).toBe("1|7 = 17");

    const merged = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: "",
      stage2Raw: String.raw`
#1 يوضح مخطط الساق والأوراق التالي متوسط عمر البطارية (المفتاح: 3|1 تمثل 31 ساعة):
[شكل: {"template":"stem_and_leaf","key":"3|1 = 31","stems":[{"stem":0,"leaves":},{"stem":1,"leaves":},{"stem":2,"leaves":},{"stem":3,"leaves":}]}]
أوجد الوسيط والمدى.
`,
      stage3Raw: String.raw`
حل السؤال #1:
خطوات الحل:
- من مخطط الساق والأوراق في كتاب التقييمات لـ 20 تليفوناً (الساق 0: 8 | الساق 1: 0,1,1,2,3,4,4,4,6 | الساق 2: 0,1,5,6,7,8,9 | الساق 3: 0,1,1)
- الوسيط = 18 ساعة
`,
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء",
      titleArabic: "مراجعة شهر",
    });
    expect(merged).toHaveLength(1);
    expect(merged[0].rawSvgMarkup).toBeTruthy();
    expect(merged[0].rawSvgMarkup).toContain("الساق");
    expect(merged[0].rawSvgMarkup).toContain("0,1,1,2,3,4,4,4,6");
  });

  it("6. Round-trips all 6 statistical chart types cleanly in Universal Stats SVG Serializer", () => {
    const stemSvg = buildUniversalStatsSvgFromState(
      { ...createDefaultStatsEditorState("stem_and_leaf"), stemKeyAr: "1|7 = 17", stemRows: [{ stem: "1", leavesText: "7, 9" }, { stem: "2", leavesText: "3, 4, 5" }] },
      "western"
    );
    expect(stemSvg).toBeTruthy();
    expect(parseExistingStatsSvgToEditorState(stemSvg!).parsedKind).toBe("stem_and_leaf");

    const dotSvg = buildUniversalStatsSvgFromState(
      { ...createDefaultStatsEditorState("dot_plot"), dotValuesText: "1, 2, 2, 3, 3, 3, 4" },
      "western"
    );
    expect(dotSvg).toBeTruthy();
    expect(parseExistingStatsSvgToEditorState(dotSvg!).parsedKind).toBe("dot_plot");

    const boxSvg = buildUniversalStatsSvgFromState(
      { ...createDefaultStatsEditorState("box_plot"), boxMin: "18", boxQ1: "27", boxMedian: "40", boxQ3: "49", boxMax: "58" },
      "western"
    );
    expect(boxSvg).toBeTruthy();
    expect(parseExistingStatsSvgToEditorState(boxSvg!).parsedKind).toBe("box_plot");

    const histSvg = buildUniversalStatsSvgFromState(
      { ...createDefaultStatsEditorState("histogram"), pairRows: [{ label: "10-", valueText: "4" }, { label: "20-", valueText: "6" }] },
      "western"
    );
    expect(histSvg).toBeTruthy();
    expect(parseExistingStatsSvgToEditorState(histSvg!).parsedKind).toBe("histogram");

    const barSvg = buildUniversalStatsSvgFromState(
      { ...createDefaultStatsEditorState("bar_chart"), yMinText: "3", pairRows: [{ label: "مريم", valueText: "5" }, { label: "عبد الرحمن", valueText: "9" }] },
      "western"
    );
    expect(barSvg).toBeTruthy();
    const parsedBar = parseExistingStatsSvgToEditorState(barSvg!);
    expect(parsedBar.parsedKind).toBe("bar_chart");
    expect(parsedBar.state.yMinText).toBe("3");
    expect(parsedBar.state.pairRows[1].label).toBe("عبد الرحمن");

    const pieSvg = buildUniversalStatsSvgFromState(
      { ...createDefaultStatsEditorState("pie_chart"), pairRows: [{ label: "كرة القدم", valueText: "40" }, { label: "السباحة", valueText: "60" }] },
      "western"
    );
    expect(pieSvg).toBeTruthy();
    expect(parseExistingStatsSvgToEditorState(pieSvg!).parsedKind).toBe("pie_chart");
  });

  it("7. Renders Question #21 answer text 'مخطط الأعمدة البيانية' in MCQ answer key table", () => {
    const html = renderToStaticMarkup(
      React.createElement(OfficialMcqAnswerKeySummaryTable, {
        questions: [
          {
            id: "q-21",
            questionNumber: 21,
            kind: "mcq",
            branchBadgeAr: "الإحصاء",
            marks: 1,
            promptAr: "أي من المخططات يصلح للبيانات الوصفية؟",
            mcqChoicesAr: ["المدرج التكراري", "مخطط النقاط", "مخطط الأعمدة البيانية", "الساق والأوراق"],
            correctMcqIndex: 2,
            modelAnswerAr: "مخطط الأعمدة البيانية",
          },
        ],
        palette: resolvePrintThemePalette(DEFAULT_PDF_PRINT_SETTINGS_SSOT.colorThemeId),
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(html).toContain("مخطط الأعمدة البيانية");
  });

  it("8. Extracts, validates, and renders SVG from bracket-free quoted numeric stats payloads (immune to NotebookLM copy stripping)", () => {
    const payloads = [
      {
        raw: '[شكل: {"template":"stem_and_leaf","key":"1|7 = 17","stems":[{"stem":1,"leaves":"7,9"},{"stem":2,"leaves":"1,3,4,5,8"}]}]',
        expectedSnippet: "1,3,4,5,8",
      },
      {
        raw: '[شكل: {"template":"dot_plot","values":"1,2,2,3,3,3,4"}]',
        expectedSnippet: 'data-given-values="3,3"',
      },
      {
        raw: '[شكل: {"template":"bar_chart","labels":["مريم","زياد","عبد الرحمن"],"values":"5,7,9","y_min":3}]',
        expectedSnippet: 'data-y-min="3"',
      },
      {
        raw: '[شكل: {"template":"histogram","labels":"10-,20-,30-","values":"9,10,15"}]',
        expectedSnippet: "<!-- الأعمدة المتلاصقة للمدرج التكراري -->",
      },
      {
        raw: '[شكل: {"template":"pie_chart","labels":["أ","ب"],"values":"40,60"}]',
        expectedSnippet: "<path data-given-values=",
      },
    ];

    for (const p of payloads) {
      const ext = extractStructuredFigurePayload(p.raw);
      expect(ext.found).toBe(true);
      expect(ext.parseErrorAr).toBeUndefined();
      expect(ext.spec).toBeTruthy();
      const val = validateStructuredFigureMath(ext.spec!);
      expect(val.isValid).toBe(true);
      const fig = buildStructuredStatisticsFigure(ext.spec!, "test-fig", "english", "western");
      expect(fig?.rawSvgMarkup).toContain(p.expectedSnippet);
    }
  });

  it("9. Ensures Prep-1 Units 2 & 4 review prompts mandate stem_and_leaf, dot_plot, and quoted numeric strings within budget", () => {
    const s1Prompt = buildFinalReviewNotebookLMPrompt({
      reviewScope: "monthly_revision",
      stageNumber: 1,
      gradeId: "prep-1",
      gradeNameArabic: "الصف الأول الإعدادي",
      termNumber: 1,
      branchId: "algebra",
      coveredUnitsTitlesArabic: ["الوحدة الثانية: الجبر", "الوحدة الرابعة: الإحصاء"],
      targetedScopeArabic: "الوحدة الثانية: الجبر - تطبيقات الوحدات (2، 4)",
      totalReviewQuestionsCount: 40,
      mcqCount: 40,
      essayCount: 30,
    });
    expect(s1Prompt.length).toBeLessThanOrEqual(2700);
    expect(s1Prompt).toContain("stem_and_leaf");
    expect(s1Prompt).toContain("dot_plot");
    expect(s1Prompt).toContain('"values":"1,2,3"');
    expect(s1Prompt).toContain('"leaves":"0,1,4"');
  });
});
