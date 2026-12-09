import { describe, expect, it } from "vitest";
import { isStudentShortAnswerCorrect } from "./short-answer-matcher";

describe("short-answer-matcher (Comprehensive Math Input Grading)", () => {
  it("matches equivalent fractions, decimals, mixed numbers, and Arabic digits", () => {
    expect(isStudentShortAnswerCorrect("0.5", ["1/2"])).toBe(true);
    expect(isStudentShortAnswerCorrect("٠٫٥", ["\\frac{1}{2}"])).toBe(true);
    expect(isStudentShortAnswerCorrect("1/2", ["\\dfrac{2}{4}"])).toBe(true);
    expect(isStudentShortAnswerCorrect("2 1/2", ["2.5"])).toBe(true);
    expect(isStudentShortAnswerCorrect("٥/٢", ["2 1/2"])).toBe(true);
  });

  it("matches square roots, cube roots, powers, and negative cube roots", () => {
    expect(isStudentShortAnswerCorrect("√(9)", ["3"])).toBe(true);
    expect(isStudentShortAnswerCorrect("√25", ["\\sqrt{25}"])).toBe(true);
    expect(isStudentShortAnswerCorrect("∛(8)", ["2"])).toBe(true);
    expect(isStudentShortAnswerCorrect("∛(-27)", ["-3"])).toBe(true);
    expect(isStudentShortAnswerCorrect("3^2", ["9"])).toBe(true);
    expect(isStudentShortAnswerCorrect("٣²", ["9"])).toBe(true);
  });

  it("grades intervals strictly by open/closed brackets and supports Egyptian ][ and infinity", () => {
    expect(isStudentShortAnswerCorrect("[2, 5]", ["[2,5]"])).toBe(true);
    expect(isStudentShortAnswerCorrect("[٢، ٥]", ["[2, 5]"])).toBe(true);
    // Egyptian open interval ]2, 5[ matches standard (2, 5)
    expect(isStudentShortAnswerCorrect("]2, 5[", ["(2, 5)"])).toBe(true);
    expect(isStudentShortAnswerCorrect("]2, 5]", ["(2, 5]"])).toBe(true);
    expect(isStudentShortAnswerCorrect("[2, ∞)", ["[2, +\\infty)"])).toBe(true);
    expect(isStudentShortAnswerCorrect("(-∞, 3]", ["(-\\infty, 3]"])).toBe(true);

    // Must NOT match mismatched closedness or set brackets
    expect(isStudentShortAnswerCorrect("(2, 5)", ["[2, 5]"])).toBe(false);
    expect(isStudentShortAnswerCorrect("]2, 5[", ["[2, 5]"])).toBe(false);
    expect(isStudentShortAnswerCorrect("{2, 5}", ["[2, 5]"])).toBe(false);
  });

  it("grades ordered pairs strictly by coordinate order", () => {
    expect(isStudentShortAnswerCorrect("(3, 5)", ["(3, 5)"])).toBe(true);
    expect(isStudentShortAnswerCorrect("(٣، ٥)", ["(3, 5)"])).toBe(true);
    expect(isStudentShortAnswerCorrect("(5, 3)", ["(3, 5)"])).toBe(false);
  });

  it("grades sets order-independently and matches ± notation and empty set", () => {
    expect(isStudentShortAnswerCorrect("{5, -2}", ["{-2, 5}"])).toBe(true);
    expect(isStudentShortAnswerCorrect("±3", ["{3, -3}"])).toBe(true);
    expect(isStudentShortAnswerCorrect("{-3, 3}", ["\\pm 3"])).toBe(true);
    expect(isStudentShortAnswerCorrect("∅", ["\\emptyset"])).toBe(true);
    expect(isStudentShortAnswerCorrect("{}", ["∅"])).toBe(true);
    expect(isStudentShortAnswerCorrect("فاي", ["∅"])).toBe(true);
  });

  it("strips units, variable prefixes, and matches π expressions", () => {
    expect(isStudentShortAnswerCorrect("س = 12 سم²", ["12"])).toBe(true);
    expect(isStudentShortAnswerCorrect("45°", ["45 درجة"])).toBe(true);
    expect(isStudentShortAnswerCorrect("2π", ["2\\pi"])).toBe(true);
  });
});
