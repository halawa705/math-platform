import { describe, expect, it } from "vitest";
import { buildRemedialWorksheetNotebookLMPrompt } from "./remedial-worksheet-prompt-builder";

describe("remedial-worksheet-prompt-builder", () => {
  it("builds valid worksheet markers strictly scoped to weak lessons and requested counts", () => {
    const prompt = buildRemedialWorksheetNotebookLMPrompt({
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      mcqCount: 6,
      essayCount: 3,
      lessons: [
        {
          lessonTitleAr: "تشابه المثلثات",
          branchId: "plane_geometry",
          examineeErrorPct: 75,
          topCommonMistakeAr: "أكثر خطأ شائع: البديل (ب)",
        },
        {
          lessonTitleAr: "النسبة والتناسب",
          branchId: "algebra",
          examineeErrorPct: 55,
        },
      ],
    });

    expect(prompt).toContain("تشابه المثلثات، النسبة والتناسب");
    expect(prompt).toContain("(6) اختيار من متعدد [MCQ] + (3) مقالي [ESSAY]");
    expect(prompt).toContain("75٪");
    expect(prompt).toContain("=== [WORKSHEET_CORE] ===");
    expect(prompt).toContain("=== [LAWS_TABLE: 1]");
    expect(prompt).toContain("=== [QUESTION: 1]");
  });
});
