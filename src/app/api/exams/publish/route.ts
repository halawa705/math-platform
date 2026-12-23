/**
 * @file route.ts
 * @description نقطة نشر الاختبار الإلكتروني على الخادم للمعلم المالك فقط (`/api/exams/publish`):
 * تفصل الأسئلة العامة عن مفتاح الإجابات، وتخزن المفتاح سرياً في `exam_answer_keys` والأسئلة العامة فقط في `electronic_exams`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 120 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import {
  readCookieFromRequest,
  sbInsert,
} from "@/core/auth/exam-server-supabase-helper";
import { splitExamIntoPublicAndKey } from "@/core/exam-grading/online-exam-public-key-splitter";
import { publishSupabaseGradeNotification } from "@/core/notifications/supabase-unified-notification-publisher";
import { extractCleanGameQuestionsFromIR } from "@/core/game-bank/notebooklm-game-question-extractor";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";

export async function POST(req: Request) {
  try {
    const teacherToken = readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME);
    const isTeacher = await verifyTeacherSessionToken(teacherToken);
    if (!isTeacher) {
      return NextResponse.json(
        { success: false, error: "غير مصرح بنشر الاختبار إلا للمعلم المالك." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      examCode?: string;
      gradeId?: string;
      gradeNameArabic?: string;
      titleAr?: string;
      lessonTitleAr?: string;
      unitTitleAr?: string;
      termNumber?: 1 | 2;
      durationMinutes?: number;
      availabilityDays?: number;
      revealAnswers?: boolean;
      includeEssayPhotoQuestions?: boolean;
      questions?: readonly QuestionAssessmentIR[];
    };

    const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
    const { publicQuestions, answerKey, excludedQuestionNumbers } =
      splitExamIntoPublicAndKey(rawQuestions, {
        includeEssayPhotoQuestions: Boolean(body.includeEssayPhotoQuestions),
      });

    if (publicQuestions.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "لا توجد أسئلة قابلة للتصحيح الآلي (اختر أو إجابة قصيرة).",
          excludedQuestionNumbers,
        },
        { status: 400 }
      );
    }

    const gradeId = (body.gradeId || "prep-3").trim();
    const gradeNameArabic = (body.gradeNameArabic || "").trim();
    const titleAr = (body.titleAr || "اختبار إلكتروني").trim();
    const lessonTitleAr = (body.lessonTitleAr || titleAr).trim();
    const unitTitleAr = (body.unitTitleAr || "").trim();
    const durationMinutes = Math.max(5, Math.min(180, Number(body.durationMinutes) || 60));
    const availabilityDays = Math.max(1, Math.min(365, Number(body.availabilityDays) || 7));
    const revealAnswers = body.revealAnswers !== false;

    const nowMs = Date.now();
    const termNumber: 1 | 2 = body.termNumber === 2 ? 2 : 1;
    const publishedAtIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + availabilityDays * 86_400_000).toISOString();
    const examCode =
      (body.examCode || "").trim() ||
      (termNumber === 2 ? `exam_${gradeId}_t2_${nowMs}` : `exam_${gradeId}_${nowMs}`);

    await sbInsert(
      "exam_answer_keys",
      {
        exam_code: examCode,
        answer_key: answerKey,
        reveal_answers: revealAnswers,
        created_at: publishedAtIso,
      },
      "exam_code"
    );

    await sbInsert(
      "electronic_exams",
      {
        exam_code: examCode,
        title_ar: titleAr,
        grade_id: gradeId,
        grade_name_ar: gradeNameArabic,
        branch_id: "general",
        ...(unitTitleAr ? { unit_title_ar: unitTitleAr } : {}),
        lesson_title_ar: lessonTitleAr,
        duration_minutes: durationMinutes,
        availability_days: availabilityDays,
        expires_at: expiresAtIso,
        pass_percentage: 70,
        questions_json: publicQuestions,
        status: "active",
        is_published: true,
        created_at: publishedAtIso,
      },
      "exam_code"
    );

    const notification = await publishSupabaseGradeNotification({
      gradeId,
      kind: "exam",
      titleAr,
      bodyAr: `اختبار إلكتروني جديد متاح الآن (${durationMinutes} دقيقة)`,
      lessonTitleAr,
      unitTitleAr,
      externalItemId: examCode,
      deepLinkTab: "live_exam",
    });

    const gameRows = extractCleanGameQuestionsFromIR({
      gradeId,
      lessonTitleAr,
      questions: rawQuestions,
    });
    await Promise.allSettled(
      gameRows.map((row) => sbInsert("game_question_bank", { ...row }, "id"))
    );

    return NextResponse.json({
      success: true,
      examCode,
      termNumber,
      publishedCount: publicQuestions.length,
      gameBankSyncedCount: gameRows.length,
      excludedQuestionNumbers,
      publicQuestions,
      publishedAtIso,
      expiresAtIso,
      fcm: notification,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع أثناء نشر الاختبار." },
      { status: 500 }
    );
  }
}
