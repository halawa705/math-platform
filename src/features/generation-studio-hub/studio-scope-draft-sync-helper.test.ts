import { describe, it, expect } from "vitest";
import {
  buildExpectedStudioTabDocumentTitle,
  isDraftTitleMismatchedWithScope,
} from "./studio-scope-draft-sync-helper";

describe("studio-scope-draft-sync-helper", () => {
  it("builds accurate expected titles for review, exam, forms, booklet, and worksheet tabs", () => {
    const reviewTitle = buildExpectedStudioTabDocumentTitle({
      activeTabId: "review",
      gradeId: "prep-1",
      unitTitle: "الوحدة الثالثة: الهندسة والقياس",
      lessonTitle: "الإحداثيات",
      lessonOrder: 8,
      targetedScopeText: "الوحدة الأولى: الأعداد والعمليات عليها - القطاعات الدائرية",
    });
    expect(reviewTitle).toContain("مراجعة");
    expect(reviewTitle).toContain("1ع");
    expect(reviewTitle).toContain("الوحدة الأولى");
    expect(reviewTitle).not.toContain("الوحدة الثالثة");

    const examNightReviewTitle = buildExpectedStudioTabDocumentTitle({
      activeTabId: "review",
      gradeId: "prim-5",
      unitTitle: "الوحدة الأولى",
      lessonTitle: "",
      lessonOrder: 1,
      targetedScopeText: "الوحدة 1 (القيمة المكانية) كاملة + الوحدة 2 (العلاقات) كاملة + الوحدة 3 (الضرب) كاملة",
      reviewScope: "final_exam_night_capsule",
    });
    expect(examNightReviewTitle).toBe("مراجعة ليلة الامتحان • 5ب - تطبيقات الوحدات (1، 2، 3)");
    expect(examNightReviewTitle).not.toContain("القيمة المكانية");

    const examTitle = buildExpectedStudioTabDocumentTitle({
      activeTabId: "exam",
      gradeId: "prep-1",
      unitTitle: "الوحدة الأولى: الأعداد والعمليات عليها",
      lessonTitle: "التناسب",
      lessonOrder: 1,
      targetedScopeText: "",
    });
    expect(examTitle).toContain("اختبار");
    expect(examTitle).toContain("1ع");

    const formsTitle = buildExpectedStudioTabDocumentTitle({
      activeTabId: "forms",
      gradeId: "prep-1",
      unitTitle: "الوحدة الأولى: الأعداد والعمليات عليها",
      lessonTitle: "التناسب",
      lessonOrder: 1,
      targetedScopeText: "",
    });
    expect(formsTitle).toContain("نماذج اختبار");

    const bookletTitle = buildExpectedStudioTabDocumentTitle({
      activeTabId: "booklet",
      gradeId: "prep-1",
      unitTitle: "الوحدة الأولى: الأعداد والعمليات عليها",
      lessonTitle: "التناسب",
      lessonOrder: 1,
      targetedScopeText: "",
    });
    expect(bookletTitle).toContain("1ع");
    expect(bookletTitle).toContain("التناسب");

    const worksheetTitle = buildExpectedStudioTabDocumentTitle({
      activeTabId: "worksheet",
      gradeId: "prep-1",
      unitTitle: "الوحدة الأولى: الأعداد والعمليات عليها",
      lessonTitle: "التناسب",
      lessonOrder: 1,
      targetedScopeText: "الوحدة الأولى: الأعداد والعمليات عليها [دروس: التناسب]",
    });
    expect(worksheetTitle).toContain("1ع");
    expect(worksheetTitle).toContain("التناسب");

    expect(
      buildExpectedStudioTabDocumentTitle({
        activeTabId: "geometry_lab",
        gradeId: "prep-1",
        unitTitle: "",
        lessonTitle: "",
        lessonOrder: 1,
        targetedScopeText: "",
      })
    ).toBe("");
  });

  it("detects mismatch between stale draft title and active scope title accurately", () => {
    const staleTitle = "8 - 1ع - الوحدة الثالثة: الهندسة والقياس - الإحداثيات";
    const expectedReviewTitle =
      "مراجعة شهر • 1ع - الوحدة الأولى: الأعداد والعمليات عليها - القطاعات الدائرية";

    expect(isDraftTitleMismatchedWithScope(staleTitle, expectedReviewTitle)).toBe(true);
    expect(isDraftTitleMismatchedWithScope(expectedReviewTitle, expectedReviewTitle)).toBe(false);
    expect(
      isDraftTitleMismatchedWithScope(
        "مراجعة شهر - 1ع • الوحدة الأولى: الأعداد والعمليات عليها • القطاعات الدائرية",
        expectedReviewTitle
      )
    ).toBe(false);
    expect(isDraftTitleMismatchedWithScope("", expectedReviewTitle)).toBe(false);
  });
});
