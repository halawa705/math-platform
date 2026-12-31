/**
 * @file route.ts
 * @description نقطة تسليم وتصحيح المحاولة الرسمية الأولى للاختبار الإلكتروني على الخادم (`/api/exams/submit`):
 * - تضمن اعتماد المحاولة الأولى فقط رسمياً في `exam_submissions`.
 * - تحمي الطالب عند انقطاع الإنترنت أو الكهرباء باعتماد وتصحيح آخر مسودة محفوظة على الخادم تلقائياً بدلاً من ضياع درجته.
 * - تحفظ تناسق الأسئلة المقفولة في وضع التدريب.
 */

import { NextResponse } from "next/server";
import {
  STUDENT_AUTH_COOKIE_NAME,
  verifyStudentSessionToken,
} from "@/core/auth/student-auth-server-ssot";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import {
  readCookieFromRequest,
  sbInsert,
  sbInsertIgnore,
  sbSelect,
} from "@/core/auth/exam-server-supabase-helper";
import {
  loadExamAttemptMetaServer,
  mergeDraftPreservingLockedQuestions,
} from "@/core/auth/exam-attempt-state-server-store";
import {
  gradeOnlineExam,
  type StudentAnswerInput,
} from "@/core/exam-grading/online-exam-grader";
import type { OnlineAnswerKeyItem } from "@/core/exam-grading/online-exam-public-key-splitter";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      examCode?: string;
      studentNameAr?: string;
      isTeacherSimulation?: boolean;
      answers?: Readonly<Record<string, StudentAnswerInput | undefined>>;
    };
    const examCode = (body.examCode || "").trim();
    if (!examCode) {
      return NextResponse.json({ success: false, error: "رمز الاختبار مفقود." }, { status: 400 });
    }

    if (body.isTeacherSimulation) {
      const isTeacher = await verifyTeacherSessionToken(
        readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME)
      );
      if (!isTeacher) {
        return NextResponse.json(
          { success: false, error: "محاكاة المعلم متاحة للمعلم المالك فقط." },
          { status: 401 }
        );
      }
      const keyRows = await sbSelect<{ answer_key: readonly OnlineAnswerKeyItem[] }>(
        `exam_answer_keys?exam_code=eq.${encodeURIComponent(examCode)}&select=answer_key`
      );
      const keyRow = keyRows?.[0];
      if (!keyRow || !Array.isArray(keyRow.answer_key)) {
        return NextResponse.json(
          { success: false, error: "مفتاح تصحيح هذا الاختبار غير متوفر على الخادم." },
          { status: 404 }
        );
      }
      const result = gradeOnlineExam(keyRow.answer_key, body.answers ?? {});
      const review = keyRow.answer_key.map((k) => ({
        questionId: k.questionId,
        correctMcqChoiceIndex: k.correctMcqChoiceIndex,
        finalAnswerArabic: k.finalAnswerArabic,
        modelSolutionStepsArabic: k.modelSolutionStepsArabic,
        solutionGraphSpec: k.solutionGraphSpec,
        solutionRawSvgMarkup: k.solutionRawSvgMarkup,
      }));
      return NextResponse.json({
        success: true,
        percentage: result.percentage,
        totalEarnedMarks: result.totalEarnedMarks,
        totalAllocatedMarks: result.totalAllocatedMarks,
        items: result.items,
        review,
      });
    }

    const session = await verifyStudentSessionToken(
      readCookieFromRequest(req, STUDENT_AUTH_COOKIE_NAME)
    );
    if (!session) {
      return NextResponse.json({ success: false, error: "يرجى تسجيل دخول الطالب أولاً." }, { status: 401 });
    }

    const exams = await sbSelect<{
      grade_id: string;
      status?: string | null;
      is_published?: boolean | null;
      expires_at?: string | null;
      duration_minutes?: number | null;
      title_ar: string;
    }>(
      `electronic_exams?exam_code=eq.${encodeURIComponent(examCode)}&select=grade_id,status,is_published,expires_at,duration_minutes,title_ar`
    );

    const exam = exams?.[0];
    if (
      !exam ||
      exam.grade_id !== session.gradeId ||
      exam.status === "archived" ||
      exam.is_published === false ||
      (exam.expires_at && Date.parse(exam.expires_at) <= Date.now())
    ) {
      return NextResponse.json(
        { success: false, error: "هذا الاختبار غير متاح أو انتهت صلاحيته." },
        { status: 403 }
      );
    }

    const submissionCode = `${examCode}__${session.studentCode}`;
    const existing = await sbSelect<{ percentage: number; result_json?: unknown }>(
      `exam_submissions?submission_code=eq.${encodeURIComponent(submissionCode)}&select=percentage,result_json`
    );

    if (existing && existing.length > 0) {
      const resObj = existing[0].result_json as
        | { items?: unknown[]; totalEarnedMarks?: number; totalAllocatedMarks?: number }
        | null
        | undefined;
      return NextResponse.json(
        {
          success: false,
          error: "تم احتساب محاولتك الرسمية الأولى مسبقاً؛ يمكنك التدرب الإضافي دون تغيير الدرجة.",
          percentage: existing[0].percentage,
          result: existing[0].result_json,
          items: resObj?.items,
          totalEarnedMarks: resObj?.totalEarnedMarks,
          totalAllocatedMarks: resObj?.totalAllocatedMarks,
        },
        { status: 409 }
      );
    }

    const attempts = await sbSelect<{ started_at: string }>(
      `exam_attempts?exam_code=eq.${encodeURIComponent(examCode)}&student_code=eq.${encodeURIComponent(session.studentCode)}&select=started_at`
    );
    const meta = await loadExamAttemptMetaServer(examCode, session.studentCode);
    const startedAtIso = attempts?.[0]?.started_at || meta?.startedAtIso;
    if (!startedAtIso) {
      return NextResponse.json({ success: false, error: "ابدأ الاختبار أولاً." }, { status: 400 });
    }

    const nowMs = Date.now();
    const startedMs = Date.parse(startedAtIso);
    const durationMin = exam.duration_minutes || 60;
    const isExpiredOrOutage = nowMs > startedMs + durationMin * 60_000 + 90_000;

    const answersToGrade = isExpiredOrOutage
      ? meta?.draftAnswers ?? {}
      : mergeDraftPreservingLockedQuestions({
          existingDraft: meta?.draftAnswers ?? {},
          incomingDraft: body.answers ?? {},
          lockedQuestionIds: meta?.lockedQuestionIds ?? [],
        });

    const keyRows = await sbSelect<{
      answer_key: readonly OnlineAnswerKeyItem[];
      reveal_answers?: boolean;
    }>(
      `exam_answer_keys?exam_code=eq.${encodeURIComponent(examCode)}&select=answer_key,reveal_answers`
    );
    const keyRow = keyRows?.[0];
    if (!keyRow || !Array.isArray(keyRow.answer_key)) {
      return NextResponse.json(
        { success: false, error: "مفتاح تصحيح هذا الاختبار غير متوفر على الخادم." },
        { status: 404 }
      );
    }

    const result = gradeOnlineExam(keyRow.answer_key, answersToGrade);
    const studentRows = await sbSelect<{
      full_name: string;
      is_active?: boolean | null;
      approval_status?: string | null;
    }>(
      `students?student_code=eq.${encodeURIComponent(session.studentCode)}&select=full_name,is_active,approval_status&limit=1`
    );
    const stuDbRow = studentRows?.[0];
    if (
      stuDbRow &&
      (stuDbRow.is_active === false || stuDbRow.approval_status === "rejected")
    ) {
      return NextResponse.json(
        { success: false, error: "هذا الحساب موقوف حالياً ولا يمكنه تسليم الاختبار." },
        { status: 403 }
      );
    }
    const studentName =
      stuDbRow?.full_name || body.studentNameAr || session.fullNameAr || session.studentCode;
    const nowIso = new Date(nowMs).toISOString();

    const baseRow = {
      submission_code: submissionCode,
      exam_code: examCode,
      exam_title_ar: exam.title_ar,
      grade_id: session.gradeId,
      student_code: session.studentCode,
      student_name: studentName,
      percentage: result.percentage,
      score: result.totalEarnedMarks,
      total_marks: result.totalAllocatedMarks,
      is_reviewed_by_teacher: false,
      submitted_at: nowIso,
    };

    const insertedFull = await sbInsertIgnore(
      "exam_submissions",
      { ...baseRow, started_at: startedAtIso, answers_json: answersToGrade, result_json: result },
      "submission_code"
    );
    if (!insertedFull) {
      await sbInsertIgnore("exam_submissions", baseRow, "submission_code");
    }

    const review =
      keyRow.reveal_answers !== false
        ? keyRow.answer_key.map((k) => ({
            questionId: k.questionId,
            correctMcqChoiceIndex: k.correctMcqChoiceIndex,
            finalAnswerArabic: k.finalAnswerArabic,
            modelSolutionStepsArabic: k.modelSolutionStepsArabic,
            solutionGraphSpec: k.solutionGraphSpec,
            solutionRawSvgMarkup: k.solutionRawSvgMarkup,
          }))
        : null;

    return NextResponse.json({
      success: true,
      autoSubmittedFromDraft: isExpiredOrOutage,
      examMode: meta?.examMode ?? "exam",
      percentage: result.percentage,
      totalEarnedMarks: result.totalEarnedMarks,
      totalAllocatedMarks: result.totalAllocatedMarks,
      items: result.items,
      answersUsed: answersToGrade,
      review,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ أثناء تصحيح وتسليم الاختبار." },
      { status: 500 }
    );
  }
}
