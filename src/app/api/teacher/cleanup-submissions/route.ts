/**
 * @file route.ts
 * @description نقطة تنظيف صور حلول الطلاب الثقيلة ومسودات الاختبارات القديمة (`/api/teacher/cleanup-submissions`):
 * تحذف الصور الثقيلة المرفوعة والمسودات المنتهية فقط مع الحفاظ التام على درجات الطلاب ونتائجهم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 115 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import {
  readCookieFromRequest,
  sbDelete,
  sbPatch,
  sbSelect,
} from "@/core/auth/exam-server-supabase-helper";
import {
  isStaleExamAttemptStateRow,
  stripProofPhotosFromAnswersJson,
} from "@/core/supabase/submissions-storage-cleanup-helper";

interface SubmissionCleanupRow {
  readonly submission_code: string;
  readonly exam_code?: string | null;
  readonly is_reviewed_by_teacher?: boolean | null;
  readonly answers_json?: unknown;
}

interface AttemptStateCleanupRow {
  readonly id: string;
  readonly updated_at?: string | null;
}

export async function POST(req: Request) {
  try {
    const isTeacher = await verifyTeacherSessionToken(
      readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME)
    );
    if (!isTeacher) {
      return NextResponse.json(
        { success: false, error: "مخصص للمعلم المالك فقط." },
        { status: 401 }
      );
    }

    const ownerRows = await sbSelect<{ identity_json?: { activeTermNumber?: number } }>(
      "platform_ssot_state?id=eq.owner_ssot&select=identity_json&limit=1"
    );
    const activeTermNumber: 1 | 2 =
      ownerRows?.[0]?.identity_json?.activeTermNumber === 2 ? 2 : 1;

    const submissions = await sbSelect<SubmissionCleanupRow>(
      "exam_submissions?select=submission_code,exam_code,is_reviewed_by_teacher,answers_json"
    );

    let cleanedSubmissionsCount = 0;
    let wipedPhotosCount = 0;
    let freedBytes = 0;

    for (const row of submissions ?? []) {
      const examCode = String(row.exam_code || "");
      const rowTerm: 1 | 2 = /_t2_/i.test(examCode) ? 2 : 1;
      if (!row.is_reviewed_by_teacher && rowTerm === activeTermNumber) continue;

      const stripped = stripProofPhotosFromAnswersJson(row.answers_json);
      if (!stripped.changed) continue;

      const ok = await sbPatch(
        `exam_submissions?submission_code=eq.${encodeURIComponent(row.submission_code)}`,
        { answers_json: stripped.cleanedAnswers }
      );
      if (ok) {
        cleanedSubmissionsCount += 1;
        wipedPhotosCount += stripped.wipedPhotosCount;
        freedBytes += stripped.freedBytes;
      }
    }

    const attemptRows = await sbSelect<AttemptStateCleanupRow>(
      "platform_ssot_state?id=like.exam_attempt_*&select=id,updated_at"
    );
    const nowMs = Date.now();
    let deletedDraftsCount = 0;

    for (const attempt of attemptRows ?? []) {
      if (!isStaleExamAttemptStateRow(attempt, nowMs, activeTermNumber === 2)) continue;
      const ok = await sbDelete(
        `platform_ssot_state?id=eq.${encodeURIComponent(attempt.id)}`
      );
      if (ok) {
        deletedDraftsCount += 1;
        freedBytes += 1024;
      }
    }

    const freedMb = Math.round((freedBytes / (1024 * 1024)) * 100) / 100;
    return NextResponse.json({
      success: true,
      cleanedSubmissionsCount,
      wipedPhotosCount,
      deletedDraftsCount,
      freedMb,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "تعذر تنظيف صور الحلول والمسودات حالياً." },
      { status: 500 }
    );
  }
}
