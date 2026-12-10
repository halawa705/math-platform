import { describe, expect, it } from "vitest";
import { parseNotebookLMExamQuestionsToIR } from "./notebooklm-exam-questions-parser";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { renderQuestionFigureSvg } from "../pdf-layout-engine/question-figure-svg-renderer";

describe("Grade 6 Units 4-7 Real Output Regression (Swallowed #45, Balance Scale Strings, Chart Legibility, Balanced Guillemets)", () => {
  it("1. Preserves numbered table question #45 instead of swallowing it into #44 (maintains exact 1-to-1 count)", () => {
    const raw = [
      "#44 من خلال الجدول التكراري التالي لدرجات الحرارة في عدد من المدن، أجب عما يأتي:",
      "| درجة الحرارة | \\(20 - 22\\) | \\(23 - 25\\) | \\(26 - 28\\) | \\(29 - 31\\) | \\(32 - 34\\) |",
      "| :--- | :--- | :--- | :--- | :--- | :--- |",
      "| التكرار | \\(5\\) | \\(8\\) | \\(10\\) | \\(11\\) | \\(7\\) |",
      "(أ) ما إجمالي عدد المدن التي سجلت درجة الحرارة؟",
      "(ب) ما عدد المدن التي درجة حرارتها \\(26\\) درجة فأكثر؟",
      "(جـ) ما عدد المدن التي درجة حرارتها تقل عن \\(29\\) درجة؟",
      "",
      "#45 مثل البيانات التالية بالمدرج التكراري:",
      "| الدرجات | \\(10 - 19\\) | \\(20 - 29\\) | \\(30 - 39\\) | \\(40 - 49\\) |",
      "| :--- | :--- | :--- | :--- | :--- |",
      "| التكرار | \\(5\\) | \\(10\\) | \\(20\\) | \\(15\\) |",
    ].join("\n");

    const parsed = parseNotebookLMExamQuestionsToIR({
      rawText: raw,
      branchId: "statistics_probability",
      unitId: "u7",
      lessonId: "l1",
      lessonTitleArabic: "المدرج التكراري",
      gradeId: "prim-6",
      disableMcqAutoDetection: true,
    });

    expect(parsed).toHaveLength(2);
    expect(parsed[0].promptArabic).toContain("درجات الحرارة");
    expect(parsed[0].promptArabic).not.toContain("مثل البيانات التالية بالمدرج التكراري");
    expect(parsed[1].promptArabic).toContain("مثل البيانات التالية بالمدرج التكراري");
    expect(parsed[1].promptArabic).toContain("| الدرجات |");
  });

  it("2. Normalizes string algebraic expressions in balance_scale pans and renders balance SVG", () => {
    const res1 = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"balance_scale","left":"x + 2","right":"6"}]`,
      figureId: "bal_x2_6",
      notationLanguage: "english",
    });
    expect(res1.handled).toBe(true);
    expect(res1.diagnosticsAr).toBeUndefined();
    expect(res1.rawSvgMarkup).toContain("<svg");
    expect(res1.rawSvgMarkup).toContain(">x</text>");

    const res2 = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"balance_scale","left":"2x + 3","right":"10"}]`,
      figureId: "bal_2x3_10",
      notationLanguage: "english",
    });
    expect(res2.handled).toBe(true);
    expect(res2.diagnosticsAr).toBeUndefined();
    expect(res2.rawSvgMarkup).toContain("<svg");
  });

  it("3. Renders Grade 6 dot_plot, box_plot, and histogram SVGs with compact heights and readable mobile font sizes", () => {
    const dot = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"dot_plot","counts":"3:2,4:3,5:2,6:1,8:1,11:1"}]`,
      figureId: "g6_dot",
      notationLanguage: "english",
    });
    expect(dot.handled).toBe(true);
    const dotSvg = renderQuestionFigureSvg({ rawSvgMarkup: dot.rawSvgMarkup }, {}) ?? "";
    expect(dotSvg).toContain('dir="ltr"');
    const dotVb = dotSvg.match(/viewBox="0 0 (\d+) (\d+)"/);
    expect(dotVb).toBeTruthy();
    expect(Number(dotVb?.[2])).toBeLessThanOrEqual(140);
    const dotFonts = Array.from(dotSvg.matchAll(/font-size="([\d.]+)"/g)).map((m) => Number(m[1]));
    expect(Math.min(...dotFonts)).toBeGreaterThanOrEqual(10.5);

    const box = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"box_plot","min":10,"q1":12,"median":15,"q3":17,"max":18}]`,
      figureId: "g6_box",
      notationLanguage: "english",
    });
    expect(box.handled).toBe(true);
    const boxSvg = renderQuestionFigureSvg({ rawSvgMarkup: box.rawSvgMarkup }, {}) ?? "";
    expect(boxSvg).toContain('dir="ltr"');
    expect(boxSvg).toContain('viewBox="0 0 320 130"');
    const boxFonts = Array.from(boxSvg.matchAll(/font-size="([\d.]+)"/g)).map((m) => Number(m[1]));
    expect(Math.min(...boxFonts)).toBeGreaterThanOrEqual(10.5);

    const hist = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"histogram","labels":"0-9,10-19,20-29,30-39,40-49","values":"4,8,12,10,6"}]`,
      figureId: "g6_hist",
      notationLanguage: "english",
    });
    expect(hist.handled).toBe(true);
    const histSvg = renderQuestionFigureSvg({ rawSvgMarkup: hist.rawSvgMarkup }, {}) ?? "";
    const histFonts = Array.from(histSvg.matchAll(/font-size="([\d.]+)"/g)).map((m) => Number(m[1]));
    expect(Math.min(...histFonts)).toBeGreaterThanOrEqual(10.5);
  });

  it("4. Preserves leading opening guillemet « in solution steps when closed mid-sentence", () => {
    const merged = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: "",
      stage2Raw: "#1 اكتب المتباينة التي تعبر عن: الحد الأدنى لاجتياز الاختبار هو $25$ درجة.",
      stage3Raw:
        "حل السؤال #1:\nخطوات الحل: - «الحد الأدنى $25$» يعني أن الدرجة $x$ يجب أن تكون $25$ فأكثر | - نعبر عن ذلك بعلامة أكبر من أو يساوي\nالناتج النهائي: $x \\ge 25$",
      branchId: "algebra",
      branchNameAr: "الجبر",
      titleArabic: "مراجعة المتباينات",
      gradeId: "prim-6",
    });

    expect(merged).toHaveLength(1);
    expect(merged[0].solutionStepsAr?.[0]).toContain("«الحد الأدنى");
    expect(merged[0].solutionStepsAr?.[0]).toContain("»");
  });
});
