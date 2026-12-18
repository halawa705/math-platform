import { describe, expect, it } from "vitest";
import { isExamExpiringUnder24Hours } from "@/core/notifications/exam-expiry-24h-alert-runner";
import {
  buildNexusActiveExamsSyncList,
  computeNexusGradeHonorRollTopThree,
} from "@/core/integrations/nexus-honor-roll-sync-calculator";

describe("Archived Exam Lockdown, <24h Alert & Nexus Honor Roll Sync", () => {
  it("flags active exams expiring under 24h and ignores archived/expired/far exams", () => {
    const now = Date.parse("2026-12-18T12:00:00Z");

    expect(
      isExamExpiringUnder24Hours(
        { status: "active", is_published: true, expires_at: "2026-12-19T04:00:00Z" },
        now
      )
    ).toEqual({ expiringSoon: true, hoursLeft: 16 });

    expect(
      isExamExpiringUnder24Hours(
        { status: "active", is_published: true, expires_at: "2026-12-22T12:00:00Z" },
        now
      ).expiringSoon
    ).toBe(false);

    expect(
      isExamExpiringUnder24Hours(
        { status: "active", is_published: true, expires_at: "2026-12-18T10:00:00Z" },
        now
      ).expiringSoon
    ).toBe(false);

    expect(
      isExamExpiringUnder24Hours(
        { status: "archived", is_published: true, expires_at: "2026-12-19T04:00:00Z" },
        now
      ).expiringSoon
    ).toBe(false);
  });

  it("computes exact top 3 winners per grade and builds Arabic Telegram congratulation message", () => {
    const payloads = computeNexusGradeHonorRollTopThree({
      exams: [
        {
          exam_code: "ex_prep3_1",
          grade_id: "prep-3",
          title_ar: "اختبار الجبر الأول",
          created_at: "2026-12-10T10:00:00Z",
        },
      ],
      submissions: [
        {
          exam_code: "ex_prep3_1",
          grade_id: "prep-3",
          student_code: "MATH-1001",
          student_name: "أحمد علي",
          percentage: 95,
          submitted_at: "2026-12-10T12:00:00Z",
        },
        {
          exam_code: "ex_prep3_1",
          grade_id: "prep-3",
          student_code: "MATH-1002",
          student_name: "سارة محمود",
          percentage: 100,
          submitted_at: "2026-12-10T12:05:00Z",
        },
        {
          exam_code: "ex_prep3_1",
          grade_id: "prep-3",
          student_code: "MATH-1003",
          student_name: "يوسف حسن",
          percentage: 85,
          submitted_at: "2026-12-10T12:10:00Z",
        },
        {
          exam_code: "ex_prep3_1",
          grade_id: "prep-3",
          student_code: "MATH-1004",
          student_name: "مريم طارق",
          percentage: 60,
          submitted_at: "2026-12-10T12:15:00Z",
        },
      ],
    });

    expect(payloads).toHaveLength(1);
    expect(payloads[0].winners.map((w) => [w.rank, w.studentNameAr, w.percentageScore])).toEqual([
      [1, "سارة محمود", 100],
      [2, "أحمد علي", 95],
      [3, "يوسف حسن", 85],
    ]);
    expect(payloads[0].telegramCongratulationAr).toContain("سارة محمود");
    expect(payloads[0].telegramCongratulationAr).toContain("أحمد علي");
    expect(payloads[0].telegramCongratulationAr).toContain("يوسف حسن");
    expect(payloads[0].telegramCongratulationAr).not.toContain("مريم طارق");
  });

  it("filters archived/expired exams out of Nexus active sync list and marks <24h exams", () => {
    const now = Date.parse("2026-12-18T12:00:00Z");
    const active = buildNexusActiveExamsSyncList(
      [
        {
          exam_code: "ex_live_soon",
          grade_id: "prep-3",
          title_ar: "اختبار قريب الإغلاق",
          duration_minutes: 45,
          expires_at: "2026-12-19T00:00:00Z",
          status: "active",
          is_published: true,
        },
        {
          exam_code: "ex_archived",
          grade_id: "prep-3",
          title_ar: "اختبار مؤرشف",
          expires_at: "2026-12-20T00:00:00Z",
          status: "archived",
          is_published: true,
        },
        {
          exam_code: "ex_expired",
          grade_id: "prep-3",
          title_ar: "اختبار منتهي",
          expires_at: "2026-12-17T00:00:00Z",
          status: "active",
          is_published: true,
        },
      ],
      now
    );

    expect(active).toHaveLength(1);
    expect(active[0].examCode).toBe("ex_live_soon");
    expect(active[0].isUnder24Hours).toBe(true);
    expect(active[0].hoursRemaining).toBe(12);
    expect(active[0].studentEntryUrl).toBe("/student?tab=live_exam&gradeId=prep-3&examId=ex_live_soon");
  });
});
