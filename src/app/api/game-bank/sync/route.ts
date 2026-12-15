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
  sbDelete,
  sbInsert,
  sbSelect,
} from "@/core/auth/exam-server-supabase-helper";
import { extractCleanGameQuestionsFromIR } from "@/core/game-bank/notebooklm-game-question-extractor";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";

export async function GET(req: Request) {
  try {
    const teacherToken = readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME);
    if (!(await verifyTeacherSessionToken(teacherToken))) {
      return NextResponse.json({ success: false, error: "غير مصرح." }, { status: 401 });
    }
    const url = new URL(req.url);
    const gradeId = (url.searchParams.get("gradeId") || "").trim();
    const filter = gradeId ? `grade_id=eq.${encodeURIComponent(gradeId)}&` : "";
    const rows =
      (await sbSelect<{
        id: string;
        grade_id: string;
        lesson_title_ar: string;
        prompt_ar: string;
        options_json: readonly string[];
        correct_index: number;
      }>(`game_question_bank?${filter}select=id,grade_id,lesson_title_ar,prompt_ar,options_json,correct_index&order=created_at.desc&limit=100`)) ?? [];

    return NextResponse.json({ success: true, count: rows.length, items: rows });
  } catch {
    return NextResponse.json({ success: false, count: 0, items: [] }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const teacherToken = readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME);
    if (!(await verifyTeacherSessionToken(teacherToken))) {
      return NextResponse.json({ success: false, error: "غير مصرح." }, { status: 401 });
    }
    const url = new URL(req.url);
    const id = (url.searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ success: false, error: "معرف السؤال مطلوب." }, { status: 400 });
    }
    const ok = await sbDelete(`game_question_bank?id=eq.${encodeURIComponent(id)}`);
    return NextResponse.json({ success: ok });
  } catch {
    return NextResponse.json({ success: false }, { status: 500 });
  }
}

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
