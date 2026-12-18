import { describe, expect, it } from "vitest";
import { sanitizePostgrestFilterValue } from "@/core/auth/postgrest-filter-value-sanitizer";
import { isStudentShortAnswerCorrect } from "@/core/exam-grading/short-answer-matcher";

describe("Launch Readiness Security & Short-Answer Hardening", () => {
  it("sanitizes PostgREST filter-breaking characters while keeping valid student codes and phones", () => {
    expect(sanitizePostgrestFilterValue("  MATH-123456  ")).toBe("MATH-123456");
    expect(sanitizePostgrestFilterValue("+201012345678")).toBe("+201012345678");
    expect(sanitizePostgrestFilterValue("01012345678,pin_code.neq.x)")).toBe(
      "01012345678pin_code.neq.x"
    );
    expect(sanitizePostgrestFilterValue(`a(*)"';\r\nb`)).toBe("ab");
  });

  it("matches Arabic conjunction 'و' between set elements in Western and Eastern numerals", () => {
    expect(isStudentShortAnswerCorrect("2 و 3", ["{2,3}"])).toBe(true);
    expect(isStudentShortAnswerCorrect("٢ و ٣", ["{2,3}"])).toBe(true);
    expect(isStudentShortAnswerCorrect("3 و 2", ["{2, 3}"])).toBe(true);
    expect(isStudentShortAnswerCorrect("2 و 4", ["{2,3}"])).toBe(false);
  });
});
