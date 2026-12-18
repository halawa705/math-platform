import { describe, expect, it } from "vitest";
import {
  resolveDailyMathMotivationTipAr,
  resolveSmartStudentGreetingAr,
} from "@/features/student-learning-portal/student-smart-greeting-helper";
import { computeNexusStudentAttentionAndStreaks } from "@/core/integrations/nexus-honor-roll-sync-calculator";
import { getPocketFormulasForGradeSSOT } from "@/core/ssot/egyptian-math-pocket-formulas-ssot";
import { sanitizeTeacherIdentity } from "@/math-pdf-core/ssot/pdf-teacher-branding-contract";

describe("Student Academic Launch Features & Nexus Sync", () => {
  it("resolves time-appropriate Arabic student greeting and daily tip", () => {
    expect(resolveSmartStudentGreetingAr("أحمد", 9)).toBe("صباح النشاط يا أحمد");
    expect(resolveSmartStudentGreetingAr("سارة", 14)).toBe("نهارك سعيد يا سارة");
    expect(resolveSmartStudentGreetingAr("عمر", 20)).toBe("مساء التفوق يا عمر");
    expect(resolveDailyMathMotivationTipAr(new Date("2026-12-18T10:00:00Z")).length).toBeGreaterThan(10);
  });

  it("computes student consecutive honor streaks and at-risk attention list for Academy Nexus", () => {
    const out = computeNexusStudentAttentionAndStreaks([
      {
        exam_code: "e1",
        grade_id: "prep-3",
        student_code: "MATH-1001",
        student_name: "أحمد",
        percentage: 65,
        submitted_at: "2026-12-01T10:00:00Z",
      },
      {
        exam_code: "e2",
        grade_id: "prep-3",
        student_code: "MATH-1001",
        student_name: "أحمد",
        percentage: 85,
        submitted_at: "2026-12-05T10:00:00Z",
      },
      {
        exam_code: "e3",
        grade_id: "prep-3",
        student_code: "MATH-1001",
        student_name: "أحمد",
        percentage: 95,
        submitted_at: "2026-12-10T10:00:00Z",
      },
      {
        exam_code: "e3",
        grade_id: "prep-3",
        student_code: "MATH-1002",
        student_name: "زياد",
        percentage: 55,
        submitted_at: "2026-12-10T11:00:00Z",
      },
    ]);

    expect(out.studentStreaksByCode["MATH-1001"]).toEqual({
      studentCode: "MATH-1001",
      totalCompleted: 3,
      consecutiveHonor: 2,
    });
    expect(out.studentsNeedingAttention).toHaveLength(1);
    expect(out.studentsNeedingAttention[0].studentCode).toBe("MATH-1002");
    expect(out.studentsNeedingAttention[0].averagePercentage).toBe(55);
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
