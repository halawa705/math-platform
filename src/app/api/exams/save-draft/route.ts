/**
 * @file route.ts
 * @description نقطة الحفظ التلقائي لمسودة الطالب على الخادم (`/api/exams/save-draft`) لحماية الإجابات من انقطاع النت أو الكهرباء.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 95 سطراً).
 */

import { NextResponse } from "next/server";
import {
  STUDENT_AUTH_COOKIE_NAME,
  verifyStudentSessionToken,
} from "@/core/auth/student-auth-server-ssot";
import { readCookieFromRequest, sbSelect } from "@/core/auth/exam-server-supabase-helper";
import {
  loadExamAttemptMetaServer,
  mergeDraftPreservingLockedQuestions,
  saveExamAttemptMetaServer,
} from "@/core/auth/exam-attempt-state-server-store";
import type { StudentAnswerInput } from "@/core/exam-grading/online-exam-grader";

export async function POST(req: Request) {
  try {
    const session = await verifyStudentSessionToken(
      readCookieFromRequest(req, STUDENT_AUTH_COOKIE_NAME)
    );
    if (!session) {
      return NextResponse.json({ success: false }, { status: 401 });
    }

    const body = (await req.json()) as {
      examCode?: string;
      answers?: Readonly<Record<string, StudentAnswerInput | undefined>>;
    };
    const examCode = (body.examCode || "").trim();
    if (!examCode || !body.answers) {
      return NextResponse.json({ success: false }, { status: 400 });
    }

    const meta = await loadExamAttemptMetaServer(examCode, session.studentCode);
    if (!meta) {
      return NextResponse.json({ success: false, notStarted: true }, { status: 200 });
    }

    const exams = await sbSelect<{
      grade_id?: string | null;
      duration_minutes?: number | null;
      status?: string | null;
      is_published?: boolean | null;
      expires_at?: string | null;
    }>(
      `electronic_exams?exam_code=eq.${encodeURIComponent(examCode)}&select=grade_id,duration_minutes,status,is_published,expires_at`
    );
    const exam = exams?.[0];
    if (
      !exam ||
      (exam.grade_id && exam.grade_id !== session.gradeId) ||
      exam.status === "archived" ||
      exam.is_published === false ||
      (exam.expires_at && Date.parse(exam.expires_at) <= Date.now())
    ) {
      return NextResponse.json({ success: false, expired: true }, { status: 200 });
    }
    const durationMin = exam.duration_minutes || 60;
    if (Date.now() > Date.parse(meta.startedAtIso) + durationMin * 60_000 + 90_000) {
      return NextResponse.json({ success: false, expired: true }, { status: 200 });
    }

    const mergedDraft = mergeDraftPreservingLockedQuestions({
      existingDraft: meta.draftAnswers,
      incomingDraft: body.answers,
      lockedQuestionIds: meta.lockedQuestionIds,
    });

    const saved = await saveExamAttemptMetaServer({
      ...meta,
      draftAnswers: mergedDraft,
      updatedAtIso: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      savedAtIso: saved.updatedAtIso,
    });
  } catch {
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
