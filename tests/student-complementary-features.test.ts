import { describe, expect, it } from "vitest";
import {
  resolveDailyMathMotivationTipAr,
  resolveSmartStudentGreetingAr,
} from "@/features/student-learning-portal/student-smart-greeting-helper";
import { computeStudentHonorStreak } from "@/features/student-learning-portal/student-exam-streak-badge";
import { getPocketFormulasForGradeSSOT } from "@/core/ssot/egyptian-math-pocket-formulas-ssot";
import { sanitizeTeacherIdentity } from "@/math-pdf-core/ssot/pdf-teacher-branding-contract";

describe("Student Complementary Launch Features", () => {
  it("resolves time-appropriate Arabic student greeting and daily tip", () => {
    expect(resolveSmartStudentGreetingAr("أحمد", 9)).toBe("صباح النشاط يا أحمد");
    expect(resolveSmartStudentGreetingAr("سارة", 14)).toBe("نهارك سعيد يا سارة");
    expect(resolveSmartStudentGreetingAr("عمر", 20)).toBe("مساء التفوق يا عمر");
    expect(resolveDailyMathMotivationTipAr(new Date("2026-12-18T10:00:00Z")).length).toBeGreaterThan(10);
  });

  it("computes consecutive honor streak accurately from latest submissions", () => {
    expect(computeStudentHonorStreak([])).toEqual({
      totalCompleted: 0,
      consecutiveHonor: 0,
    });

    const stats = computeStudentHonorStreak([
      {
        examId: "e1",
        examTitleAr: "اختبار 1",
        submittedAtIso: "2026-12-01T10:00:00Z",
        studentPercentage: 65,
        classAveragePercentage: 70,
        earnedMarks: 13,
        allocatedMarks: 20,
        isArchived: false,
        hasPendingEssay: false,
      },
      {
        examId: "e2",
        examTitleAr: "اختبار 2",
        submittedAtIso: "2026-12-05T10:00:00Z",
        studentPercentage: 85,
        classAveragePercentage: 75,
        earnedMarks: 17,
        allocatedMarks: 20,
        isArchived: false,
        hasPendingEssay: false,
      },
      {
        examId: "e3",
        examTitleAr: "اختبار 3",
        submittedAtIso: "2026-12-10T10:00:00Z",
        studentPercentage: 95,
        classAveragePercentage: 78,
        earnedMarks: 19,
        allocatedMarks: 20,
        isArchived: false,
        hasPendingEssay: false,
      },
    ]);

    expect(stats).toEqual({ totalCompleted: 3, consecutiveHonor: 2 });
  });

  it("provides pocket formulas across primary, prep, and secondary grades", () => {
    for (const gradeId of ["prim-4", "prep-1", "prep-2", "prep-3", "sec-1", "sec-3"]) {
      const formulas = getPocketFormulasForGradeSSOT(gradeId);
      expect(formulas.length).toBeGreaterThanOrEqual(3);
      expect(formulas[0].titleAr.length).toBeGreaterThan(2);
      expect(formulas[0].formulaText.length).toBeGreaterThan(4);
    }
  });

  it("preserves and trims studentAnnouncementText in sanitizeTeacherIdentity", () => {
    const out = sanitizeTeacherIdentity({
      studentAnnouncementText: "  اختبار الوحدة الأولى متاح اليوم حتى ١٠ مساءً  ",
      studentAnnouncementUpdatedAt: "2026-12-18T12:00:00Z",
    });
    expect(out.studentAnnouncementText).toBe("اختبار الوحدة الأولى متاح اليوم حتى ١٠ مساءً");
    expect(out.studentAnnouncementUpdatedAt).toBe("2026-12-18T12:00:00Z");
  });
});
