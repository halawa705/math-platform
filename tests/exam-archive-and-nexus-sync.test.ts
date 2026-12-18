import { describe, expect, it } from "vitest";
import { isExamExpiringUnder24Hours } from "@/core/notifications/exam-expiry-24h-alert-runner";
import {
  buildNexusActiveExamsSyncList,
  computeNexusGradeHonorRollTopThree,
} from "@/core/integrations/nexus-honor-roll-sync-calculator";
import { annotateAndFilterTelegramAnnouncements } from "@/core/integrations/nexus-telegram-announcement-tracker-store";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

describe("Archived Exam Lockdown, <24h Alert, sb_secret_ Headers & Finalized Honor Roll", () => {
  it("omits Authorization Bearer for new sb_secret_ keys and keeps it for legacy JWT keys", () => {
    const newSecretHeaders = buildSupabaseServerHeaders(
      "return=minimal",
      "sb_secret_xCSnQ_example_key"
    );
    expect(newSecretHeaders.apikey).toBe("sb_secret_xCSnQ_example_key");
    expect(newSecretHeaders.Authorization).toBeUndefined();
    expect(newSecretHeaders.Prefer).toBe("return=minimal");

    const legacyHeaders = buildSupabaseServerHeaders(undefined, "eyJhbGciOiJIUzI1NiJ9.legacy");
    expect(legacyHeaders.apikey).toBe("eyJhbGciOiJIUzI1NiJ9.legacy");
    expect(legacyHeaders.Authorization).toBe("Bearer eyJhbGciOiJIUzI1NiJ9.legacy");
  });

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

  it("withholds Top-3 Honor Roll & Telegram message while exam is open, and releases them ONLY after deadline ends", () => {
    const submissions = [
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
    ];

    const openExam = {
      exam_code: "ex_prep3_1",
      grade_id: "prep-3",
      title_ar: "اختبار الجبر الأول",
      status: "active",
      expires_at: "2026-12-20T23:59:00Z",
      created_at: "2026-12-10T10:00:00Z",
    };

    const beforeDeadline = computeNexusGradeHonorRollTopThree({
      exams: [openExam],
      submissions,
      nowMs: Date.parse("2026-12-18T12:00:00Z"),
    });
    expect(beforeDeadline).toHaveLength(0);

    const afterDeadline = computeNexusGradeHonorRollTopThree({
      exams: [openExam],
      submissions,
      nowMs: Date.parse("2026-12-21T01:00:00Z"),
    });

    expect(afterDeadline).toHaveLength(1);
    expect(afterDeadline[0].isFinalized).toBe(true);
    expect(afterDeadline[0].winners.map((w) => [w.rank, w.studentNameAr, w.percentageScore])).toEqual([
      [1, "سارة محمود", 100],
      [2, "أحمد علي", 95],
      [3, "يوسف حسن", 85],
    ]);
    expect(afterDeadline[0].telegramCongratulationAr).toContain("سارة محمود");
    expect(afterDeadline[0].telegramCongratulationAr).not.toContain("مريم طارق");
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

  it("excludes already-announced finished exams from pendingTelegramAnnouncements to prevent duplicate Telegram posts", () => {
    const finalized = computeNexusGradeHonorRollTopThree({
      exams: [
        {
          exam_code: "ex_done_1",
          grade_id: "prep-3",
          title_ar: "اختبار منتهي ١",
          status: "archived",
          expires_at: "2026-12-10T12:00:00Z",
        },
        {
          exam_code: "ex_done_2",
          grade_id: "prep-2",
          title_ar: "اختبار منتهي ٢",
          status: "archived",
          expires_at: "2026-12-11T12:00:00Z",
        },
      ],
      submissions: [
        {
          exam_code: "ex_done_1",
          grade_id: "prep-3",
          student_code: "MATH-1001",
          student_name: "أحمد",
          percentage: 90,
          submitted_at: "2026-12-10T11:00:00Z",
        },
        {
          exam_code: "ex_done_2",
          grade_id: "prep-2",
          student_code: "MATH-2001",
          student_name: "مريم",
          percentage: 95,
          submitted_at: "2026-12-11T11:00:00Z",
        },
      ],
    });

    const { annotatedHonorRoll, pendingTelegramAnnouncements } =
      annotateAndFilterTelegramAnnouncements(finalized, {
        ex_done_1: { announcedAtIso: "2026-12-10T13:00:00Z", gradeId: "prep-3" },
      });

    expect(annotatedHonorRoll).toHaveLength(2);
    expect(
      annotatedHonorRoll.find((i) => i.examCode === "ex_done_1")?.telegramAlreadyAnnounced
    ).toBe(true);
    expect(
      annotatedHonorRoll.find((i) => i.examCode === "ex_done_2")?.telegramAlreadyAnnounced
    ).toBe(false);
    expect(pendingTelegramAnnouncements.map((i) => i.examCode)).toEqual(["ex_done_2"]);
  });
});
