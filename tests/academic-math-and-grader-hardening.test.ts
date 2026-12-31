import { describe, expect, it } from "vitest";
import { evaluateSimpleMathExpression } from "@/core/exam-grading/math-simple-expression-evaluator";
import { isStudentShortAnswerCorrect } from "@/core/exam-grading/short-answer-matcher";
import { canonicalizeMathText } from "@math-pdf-core/math-text/math-text-canonicalizer";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import { buildStructuredVennDiagramIR } from "@math-pdf-core/structured-figures/structured-venn-sets-figure-builder";

describe("Academic Math Evaluator & Short Answer Grader Hardening", () => {
  it("handles operator precedence with implicit multiplication on fn and lp", () => {
    expect(evaluateSimpleMathExpression("1/2sqrt(4)")).toBe(1);
    expect(evaluateSimpleMathExpression("2^3sqrt(4)")).toBe(16);
    expect(evaluateSimpleMathExpression("10/2(5)")).toBe(25);
  });

  it("does not corrupt Arabic words containing unit substrings when stripping units", () => {
    expect(isStudentShortAnswerCorrect("مجموعة الحل = {3}", ["{3}"])).toBe(true);
    expect(isStudentShortAnswerCorrect("قسمة", ["قسمة"])).toBe(true);
    expect(isStudentShortAnswerCorrect("رسم", ["رسم"])).toBe(true);
    expect(isStudentShortAnswerCorrect("5 سم", ["5"])).toBe(true);
  });

  it("matches ordered pairs, single-element sets, and multi-point sets regardless of order", () => {
    expect(isStudentShortAnswerCorrect("{(2, 3)}", ["(2, 3)"])).toBe(true);
    expect(isStudentShortAnswerCorrect("(2, 3)", ["{(2, 3)}"])).toBe(true);
    expect(isStudentShortAnswerCorrect("{(1,2),(3,4)}", ["(3,4)، (1,2)"])).toBe(true);
  });

  it("normalizes braced exponents, Arabic/English percent signs, and variable prefixes", () => {
    expect(isStudentShortAnswerCorrect("2^{3}", ["8"])).toBe(true);
    expect(isStudentShortAnswerCorrect("25%", ["0.25"])).toBe(true);
    expect(isStudentShortAnswerCorrect("25٪", ["25%"])).toBe(true);
    expect(isStudentShortAnswerCorrect("أ = 5", ["5"])).toBe(true);
  });
});

describe("Academic Rendering, Table Pipe Safety, SVG Numerals & Venn Escaping", () => {
  it("keeps Markdown table cells containing absolute value pipes intact", () => {
    const table = [
      "| الشرط | الوصف |",
      "| --- | --- |",
      "| $|k| > 1$ | نص |",
    ].join("\n");
    const out = canonicalizeMathText(table);
    expect(out).toContain("|k|");
    expect(out).toContain("نص");
    // Ensure the data row still has exactly 2 content cells (3 pipe delimiters)
    const dataRow = out.split("\n").find((l) => l.includes("نص")) || "";
    const nonMathPipes = dataRow.replace(/\$[^$]*\$/g, "M").split("|").length - 1;
    expect(nonMathPipes).toBe(3);
  });

  it("localizes rawSvgMarkup text-node digits without altering SVG attributes and strips style tags", () => {
    const rawSvg = `<svg viewBox="0 0 100 50"><style>.c12{stroke-width:2;}</style><text x="12" y="34">5 + 7 = 12</text></svg>`;
    const eastern = renderQuestionFigureSvg({ rawSvgMarkup: rawSvg }, { numeralMode: "eastern" });
    expect(eastern).toContain('viewBox="0 0 100 50"');
    expect(eastern).toContain('x="12"');
    expect(eastern).toContain('y="34"');
    expect(eastern).not.toContain("<style");
    expect(eastern).toContain("٥ + ٧ = ١٢");

    const western = renderQuestionFigureSvg(
      { rawSvgMarkup: `<svg viewBox="0 0 100 50"><text x="10" y="20">٥ + ٧</text></svg>` },
      { numeralMode: "western" }
    );
    expect(western).toContain("5 + 7");
  });

  it("escapes XML special characters and renders 3-set Venn regions and shading", () => {
    const ir = buildStructuredVennDiagramIR(
      {
        template: "venn_diagram",
        setsCount: 3,
        setLabels: ["A&1", "B<2", "C>3"],
        shade: "intersection",
        regions: {
          leftOnly: "1",
          rightOnly: "2",
          bottomOnly: "3",
          abOnly: "4",
          acOnly: "5",
          bcOnly: "6",
          allThree: "7",
        },
      },
      "venn_3set_test",
      "arabic",
      "eastern"
    );
    const svg = ir.rawSvgMarkup || "";
    expect(svg).toContain("A&amp;1");
    expect(svg).toContain("B&lt;2");
    expect(svg).toContain("C&gt;3");
    expect(svg).toContain("١");
    expect(svg).toContain("٧");
    expect(svg).toContain("clip-path=");
  });
});
