/**
 * @file route.ts
 * @description نقطة تغذية بنك أسئلة الألعاب التعليمية فائق الخفة (`/api/game-bank/sync`):
 * تستقبل الأسئلة المهيكلة (أو المستخلصة من رد NotebookLM) وتنقيها من التعقيد والرسومات ثم
 * تحفظها في جدول `game_question_bank` لسحبها في تطبيق الطالب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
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
import { extractCleanGameQuestionsFromIR } from "@/core/game-bank/notebooklm-game-question-extractor";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";

export async function POST(req: Request) {
  try {
    const teacherToken = readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME);
    const isTeacher = await verifyTeacherSessionToken(teacherToken);
    if (!isTeacher) {
      return NextResponse.json(
        { success: false, error: "غير مصرح بتغذية بنك الألعاب إلا للمعلم المالك." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      gradeId?: string;
      lessonTitleAr?: string;
      questions?: readonly QuestionAssessmentIR[];
    };
    const gradeId = (body.gradeId || "").trim();
    const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
    if (!gradeId || rawQuestions.length === 0) {
      return NextResponse.json(
        { success: false, error: "الصف والأسئلة مطلوبان لتغذية بنك الألعاب." },
        { status: 400 }
      );
    }

    const cleanRows = extractCleanGameQuestionsFromIR({
      gradeId,
      lessonTitleAr: (body.lessonTitleAr || "").trim(),
      questions: rawQuestions,
    });

    let savedCount = 0;
    for (const row of cleanRows) {
      const ok = await sbInsert("game_question_bank", { ...row }, "id");
      if (ok) savedCount++;
    }

    return NextResponse.json({
      success: true,
      extractedCount: cleanRows.length,
      savedCount,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ أثناء حفظ أسئلة بنك الألعاب." },
      { status: 500 }
    );
  }
}
