import { describe, expect, it } from "vitest";
import {
  MATH_DIFFICULTY_LEVELS_LIST,
  normalizeMathDifficultyLevelSSOT,
  type MathDifficultyLevel,
} from "../ssot/math-difficulty-level-ssot";
import { buildFinalReviewNotebookLMPrompt } from "./final-review-prompt-builder";
import { buildWorksheetDrillNotebookLMPrompt } from "./worksheet-drill-prompt-builder";
import { buildOfficialExamNotebookLMPrompt } from "./official-exam-prompt-builder";
import { buildOnlineExamNotebookLMPrompt } from "./online-exam-prompt-builder";
import { buildExamFormsNotebookLMPrompt } from "./exam-forms-notebooklm-prompt-builder";
import { NOTEBOOKLM_PROMPT_CHAR_BUDGET } from "@/features/generation-studio-hub/studio-prompt-budget-live-meter";

const ALL_LEVELS: readonly MathDifficultyLevel[] = [
  "easy",
  "medium",
  "above_medium",
  "hard",
  "gifted",
];

describe("Unified 5-Level Difficulty Scale across Prompt Builders", () => {
  it("normalizes legacy difficulty identifiers cleanly to the 5-level scale", () => {
    expect(normalizeMathDifficultyLevelSSOT("foundational_gradual")).toBe("easy");
    expect(normalizeMathDifficultyLevelSSOT("standard_balanced")).toBe("medium");
    expect(normalizeMathDifficultyLevelSSOT("comprehensive_rigorous")).toBe("hard");
    expect(normalizeMathDifficultyLevelSSOT("olympiad_challenge")).toBe("gifted");
    expect(normalizeMathDifficultyLevelSSOT("above_medium")).toBe("above_medium");
    expect(normalizeMathDifficultyLevelSSOT(undefined)).toBe("medium");
    expect(normalizeMathDifficultyLevelSSOT("unknown_value")).toBe("medium");
    expect(MATH_DIFFICULTY_LEVELS_LIST.map((l) => l.labelAr)).toEqual([
      "سهل",
      "متوسط",
      "فوق المتوسط",
      "صعب",
      "فائقين",
    ]);
  });

  it("injects high-priority difficulty directive into Final Review (Stage 1 & 2 only) within 2700 chars", () => {
    for (const level of ALL_LEVELS) {
      const stage1 = buildFinalReviewNotebookLMPrompt({
        reviewScope: "monthly_revision",
        stageNumber: 1,
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        termNumber: 1,
        branchId: "plane_geometry",
        coveredUnitsTitlesArabic: ["الدائرة"],
        totalReviewQuestionsCount: 20,
        mcqCount: 15,
        essayCount: 5,
        difficultyLevel: level,
      });
      const stage2 = buildFinalReviewNotebookLMPrompt({
        reviewScope: "final_exam_night_capsule",
        stageNumber: 2,
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        termNumber: 1,
        branchId: "plane_geometry",
        coveredUnitsTitlesArabic: ["الدائرة"],
        totalReviewQuestionsCount: 20,
        mcqCount: 15,
        essayCount: 5,
        difficultyLevel: level,
      });
      const label = MATH_DIFFICULTY_LEVELS_LIST.find((x) => x.id === level)!.labelAr;
      expect(stage1).toContain("أولوية قصوى");
      expect(stage1).toContain(label);
      expect(stage1.length).toBeLessThanOrEqual(NOTEBOOKLM_PROMPT_CHAR_BUDGET);

      expect(stage2).toContain("أولوية قصوى");
      expect(stage2).toContain(label);
      expect(stage2.length).toBeLessThanOrEqual(NOTEBOOKLM_PROMPT_CHAR_BUDGET);
    }

    const stage3 = buildFinalReviewNotebookLMPrompt({
      reviewScope: "monthly_revision",
      stageNumber: 3,
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      coveredUnitsTitlesArabic: ["الدائرة"],
      totalReviewQuestionsCount: 20,
      essayCount: 5,
      difficultyLevel: "gifted",
    });
    expect(stage3).not.toContain("أولوية قصوى");
  });

  it("injects high-priority difficulty directive into Worksheet, Official Exam, and Online Exam within 2700 chars", () => {
    for (const level of ALL_LEVELS) {
      const label = MATH_DIFFICULTY_LEVELS_LIST.find((x) => x.id === level)!.labelAr;

      const worksheet = buildWorksheetDrillNotebookLMPrompt({
        gradeId: "prep-2",
        gradeNameArabic: "الصف الثاني الإعدادي",
        branchId: "algebra",
        lessonTitleArabic: "تحليل المقدار الثلاثي",
        quickMcqCount: 10,
        quickEssayCount: 5,
        durationMinutes: 25,
        difficultyLevel: level,
      });
      expect(worksheet).toContain("أولوية قصوى");
      expect(worksheet).toContain(label);
      expect(worksheet.length).toBeLessThanOrEqual(NOTEBOOKLM_PROMPT_CHAR_BUDGET);

      const officialExam = buildOfficialExamNotebookLMPrompt({
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        termNumber: 1,
        branchId: "trigonometry",
        targetedLessonTitlesArabic: ["النسب المثلثية الأساسية للزاوية الحادة"],
        mcqQuestionsCount: 6,
        essayAndProofQuestionsCount: 3,
        totalMarks: 15,
        durationTextArabic: "ساعة ونصف",
        difficultyProfile: level,
      });
      expect(officialExam).toContain("أولوية قصوى");
      expect(officialExam).toContain(label);
      expect(officialExam.length).toBeLessThanOrEqual(NOTEBOOKLM_PROMPT_CHAR_BUDGET);

      const onlineExam = buildOnlineExamNotebookLMPrompt({
        gradeId: "sec-1",
        gradeNameArabic: "الصف الأول الثانوي",
        termNumber: 1,
        branchId: "algebra",
        targetedLessonTitlesArabic: ["الأعداد المركبة"],
        mcqQuestionsCount: 8,
        shortAnswerQuestionsCount: 4,
        totalMarks: 20,
        durationTextArabic: "ساعة",
        difficultyProfile: level,
      });
      expect(onlineExam).toContain("أولوية قصوى");
      expect(onlineExam).toContain(label);
      expect(onlineExam.length).toBeLessThanOrEqual(NOTEBOOKLM_PROMPT_CHAR_BUDGET);
    }
  });

  it("injects high-priority difficulty into Exam Forms for both uniform and progressive modes across all 5 levels", () => {
    for (const level of ALL_LEVELS) {
      const uniform = buildExamFormsNotebookLMPrompt({
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        termNumber: 1,
        branchId: "plane_geometry",
        scopeKind: "monthly_exam",
        scopeDescriptionArabic: "الوحدة الأولى",
        formsCount: 3,
        mcqQuestionsCount: 9,
        essayAndProofQuestionsCount: 8,
        totalMarksPerForm: 33,
        durationTextArabic: "ساعة ونصف",
        difficultyProfile: level,
        progressionMode: "uniform_equivalent",
      });
      expect(uniform).toContain("أولوية قصوى");
      expect(uniform).toContain("سياسة الصعوبة والتكافؤ");
      expect(uniform.length).toBeLessThanOrEqual(NOTEBOOKLM_PROMPT_CHAR_BUDGET);

      const progressive = buildExamFormsNotebookLMPrompt({
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        termNumber: 1,
        branchId: "plane_geometry",
        scopeKind: "monthly_exam",
        scopeDescriptionArabic: "الوحدة الأولى",
        formsCount: 3,
        mcqQuestionsCount: 9,
        essayAndProofQuestionsCount: 8,
        totalMarksPerForm: 33,
        durationTextArabic: "ساعة ونصف",
        difficultyProfile: level,
        progressionMode: "progressive_escalating",
      });
      expect(progressive).toContain("أولوية قصوى");
      expect(progressive).toContain("سياسة الصعوبة المتدرجة تصاعدياً عبر النماذج");
      expect(progressive.length).toBeLessThanOrEqual(NOTEBOOKLM_PROMPT_CHAR_BUDGET);
    }
  });
});
