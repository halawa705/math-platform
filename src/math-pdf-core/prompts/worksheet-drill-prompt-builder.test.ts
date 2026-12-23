import { describe, it, expect } from "vitest";
import { buildWorksheetDrillNotebookLMPrompt } from "./worksheet-drill-prompt-builder";

describe("worksheet-drill-prompt-builder", () => {
  it("emits EXAMPLE template block and counts when workedExamplesCount > 0", () => {
    const prompt = buildWorksheetDrillNotebookLMPrompt({
      gradeId: "prim-6",
      gradeNameArabic: "الصف السادس الابتدائي",
      branchId: "numbers",
      lessonTitleArabic: "ع.م.أ و م.م.أ",
      workedExamplesCount: 2,
      includeFoundationalIntro: false,
      quickMcqCount: 15,
      quickEssayCount: 10,
      durationMinutes: 30,
    });

    expect(prompt).toContain("(2) أمثلة محلولة");
    expect(prompt).toContain("=== [EXAMPLE: 1] | الفكرة: 1 ===");
    expect(prompt).not.toContain("🌱 تأسيس مبسط");
  });

  it("omits EXAMPLE template when workedExamplesCount is 0 and includes foundational intro when enabled", () => {
    const prompt = buildWorksheetDrillNotebookLMPrompt({
      gradeId: "prim-6",
      gradeNameArabic: "الصف السادس الابتدائي",
      branchId: "numbers",
      lessonTitleArabic: "ع.م.أ و م.م.أ",
      workedExamplesCount: 0,
      includeFoundationalIntro: true,
      quickMcqCount: 10,
      quickEssayCount: 5,
      durationMinutes: 25,
    });

    expect(prompt).not.toContain("=== [EXAMPLE: 1]");
    expect(prompt).toContain("🌱 تأسيس مبسط");
  });
});
