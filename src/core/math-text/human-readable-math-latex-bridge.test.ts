import { describe, expect, it } from "vitest";
import {
  humanReadableMathToLatex,
  latexTextToHumanReadableMath,
  TEACHER_MATH_QUICK_SYMBOLS,
} from "./human-readable-math-latex-bridge";

describe("human-readable-math-latex-bridge", () => {
  it("strips LaTeX wrappers and turns fractions, roots, powers, and geometry into readable math", () => {
    const raw =
      "في المثلث $\\Delta ABC$، إذا كان $\\sin A = \\frac{3}{5}$ و $AB = \\sqrt{12}$ و $m(\\angle B) = 90^\\circ$ و $x^2 - 4 = 0$";
    const human = latexTextToHumanReadableMath(raw);

    expect(human).not.toContain("$");
    expect(human).not.toContain("\\frac");
    expect(human).not.toContain("\\sqrt");
    expect(human).toContain("△ABC");
    expect(human).toContain("3/5");
    expect(human).toContain("√12");
    expect(human).toContain("90°");
    expect(human).toContain("x²");
  });

  it("converts human-edited math tokens back to $...$ LaTeX while keeping Arabic words intact", () => {
    const edited = "أوجد قيمة 3/5 + x² عندما يكون x = √(9) و m(∠B) = 45° في △ABC";
    const latex = humanReadableMathToLatex(edited);

    expect(latex).toContain("أوجد قيمة");
    expect(latex).toContain("\\frac{3}{5}");
    expect(latex).toContain("x^2");
    expect(latex).toContain("\\sqrt{9}");
    expect(latex).toContain("45^\\circ");
    expect(latex).toContain("\\angle B");
    expect(latex).toContain("\\Delta ABC");
  });

  it("preserves existing $...$ math blocks when editing surrounding Arabic words", () => {
    const mixed = "عدّل النص فقط قبل $\\frac{2}{3}x + 1$ وبعده";
    const out = humanReadableMathToLatex(mixed);
    expect(out).toBe("عدّل النص فقط قبل $\\frac{2}{3}x + 1$ وبعده");
    expect(TEACHER_MATH_QUICK_SYMBOLS.length).toBeGreaterThanOrEqual(15);
  });
});
