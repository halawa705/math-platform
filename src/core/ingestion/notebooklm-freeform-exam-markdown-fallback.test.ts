import { describe, it, expect } from "vitest";
import { parseNotebookLMExamQuestionsToIR } from "./notebooklm-exam-questions-parser";

describe("notebooklm-freeform-exam-markdown-fallback", () => {
  it("extracts MCQs, quick answer key, and embedded table from freeform NotebookLM Markdown in exams", () => {
    const raw = `
## مراجعة الهندسة

| الشكل | عدد الأضلاع |
| :--- | :---: |
| الخماسي | 5 |

### أسئلة اختر
عدد أقطار الخماسي يساوي:
- (أ) \\\\(3\\\\)
- (ب) \\\\(5\\\\)
- (جـ) \\\\(8\\\\)
- (د) \\\\(10\\\\)

مجموع الزوايا الخارجة للمضلع المحدب يساوي:
- (أ) $180^\\circ$
- (ب) $540^\\circ$
- (جـ) $720^\\circ$
- (د) $360^\\circ$

### مفتاح الإجابات السريع
- (ب) | (د)
`;

    const questions = parseNotebookLMExamQuestionsToIR({
      rawText: raw,
      branchId: "plane_geometry",
      unitId: "u1",
      lessonId: "l1",
      lessonTitleArabic: "المضلعات",
    });

    expect(questions).toHaveLength(2);
    expect(questions[0].patternKind).toBe("mcq");
    expect(questions[0].mcqChoicesArabic).toEqual(["$3$", "$5$", "$8$", "$10$"]);
    expect(questions[0].correctMcqChoiceIndex).toBe(1);
    expect(questions[0].promptArabic).toContain("| الشكل | عدد الأضلاع |");
    expect(questions[1].correctMcqChoiceIndex).toBe(3);
  });
});
