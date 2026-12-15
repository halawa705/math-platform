import { describe, expect, it } from "vitest";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";
import {
  cleanLatexForMobileDisplay,
  extractCleanGameQuestionsFromIR,
} from "./notebooklm-game-question-extractor";

function makeBaseMcq(overrides: Partial<QuestionAssessmentIR>): QuestionAssessmentIR {
  return {
    questionId: "q1",
    displayOrderNumber: 1,
    branchId: "algebra",
    unitId: "u1",
    lessonId: "l1",
    lessonTitleArabic: "المعادلات",
    patternKind: "mcq",
    cognitiveDepth: "direct_application",
    allocatedMarks: 1,
    estimatedSolveMinutes: 2,
    promptArabic: "إذا كان $x^2 = \\sqrt{81}$ فإن القيمة الموجبة لـ $x$ تساوي:",
    mcqChoicesArabic: ["$\\frac{3}{5}$", "$3$", "$9$", "$81$"],
    correctMcqChoiceIndex: 1,
    modelSolutionStepsArabic: ["بأخذ الجذر"],
    finalCanonicalAnswerArabic: "3",
    ...overrides,
  };
}

describe("notebooklm-game-question-extractor", () => {
  it("cleans simple LaTeX math into readable mobile text", () => {
    expect(cleanLatexForMobileDisplay("$\\frac{3}{5} + \\sqrt{81} - x^2$")).toBe(
      "3/5 + √81 - x²"
    );
  });

  it("extracts only clean, non-graphical MCQ questions and deduplicates them", () => {
    const cleanQ = makeBaseMcq({ questionId: "q_clean" });
    const duplicateQ = makeBaseMcq({ questionId: "q_dup" });
    const withFigureTag = makeBaseMcq({
      questionId: "q_fig",
      promptArabic: "في الشكل المقابل [شكل: مثلث قائم] أوجد قيمة س",
    });
    const essayQ = makeBaseMcq({
      questionId: "q_essay",
      patternKind: "proof_reasoning",
      promptArabic: "برهن أن المثلث متساوي الساقين",
    });

    const rows = extractCleanGameQuestionsFromIR({
      gradeId: "prep-3",
      lessonTitleAr: "الجبر",
      questions: [cleanQ, duplicateQ, withFigureTag, essayQ],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].grade_id).toBe("prep-3");
    expect(rows[0].lesson_title_ar).toBe("المعادلات");
    expect(rows[0].prompt_ar).toContain("√81");
    expect(rows[0].options_json[0]).toBe("3/5");
    expect(rows[0].correct_index).toBe(1);
  });
});
