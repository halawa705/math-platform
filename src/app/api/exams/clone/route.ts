/**
 * @file route.ts
 * @description نقطة نسخ اختبار إلكتروني مؤرشف كاختبار جديد مستقل للمعلم المالك فقط (`/api/exams/clone`):
 * تنشئ معرفاً جديداً للاختبار (`examCode`) وتنسخ الأسئلة ومفتاح الإجابات السري ليبدأ بتسليمات ودرجات مستقلة تماماً عن الدفعة القديمة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { NextResponse } from "next/server";
import { TEACHER_AUTH_COOKIE_NAME, verifyTeacherSessionToken } from "@/core/auth/teacher-auth-server-ssot";
import { readCookieFromRequest, sbInsert, sbSelect } from "@/core/auth/exam-server-supabase-helper";
import type { OnlineAnswerKeyItem } from "@/core/exam-grading/online-exam-public-key-splitter";

interface SourceExamRow {
  readonly exam_code: string;
  readonly title_ar: string;
  readonly grade_id: string;
  readonly grade_name_ar?: string;
  readonly branch_id?: string;
  readonly duration_minutes?: number;
  readonly pass_percentage?: number;
  readonly questions_json?: readonly unknown[];
}

interface SourceKeyRow {
  readonly exam_code: string;
  readonly answer_key?: readonly OnlineAnswerKeyItem[];
  readonly reveal_answers?: boolean;
}

export async function POST(req: Request) {
  try {
    const isTeacher = await verifyTeacherSessionToken(readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME));
    if (!isTeacher) return NextResponse.json({ success: false, error: "غير مصرح إلا للمعلم المالك." }, { status: 401 });

    const body = (await req.json()) as {
      sourceExamCode?: string;
      newTitleAr?: string;
      durationMinutes?: number;
      availabilityDays?: number;
      termNumber?: 1 | 2;
      fallbackAnswerKey?: readonly OnlineAnswerKeyItem[];
      fallbackExam?: {
        readonly gradeId?: string;
        readonly gradeNameArabic?: string;
        readonly titleAr?: string;
        readonly durationMinutes?: number;
        readonly questions?: readonly unknown[];
      };
    };

    const sourceExamCode = (body.sourceExamCode || "").trim();
    if (!sourceExamCode) return NextResponse.json({ success: false, error: "معرف الاختبار الأصلي مفقود." }, { status: 400 });

    const [examRows, keyRows] = await Promise.all([
      sbSelect<SourceExamRow>(`electronic_exams?exam_code=eq.${encodeURIComponent(sourceExamCode)}`),
      sbSelect<SourceKeyRow>(`exam_answer_keys?exam_code=eq.${encodeURIComponent(sourceExamCode)}`),
    ]);

    const srcExam = examRows?.[0];
    const srcKey = keyRows?.[0];
    const questions = (Array.isArray(srcExam?.questions_json) && srcExam.questions_json.length > 0
      ? srcExam.questions_json
      : body.fallbackExam?.questions) ?? [];

    if (!Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json({ success: false, error: "تعذر العثور على أسئلة الاختبار الأصلي لنسخها." }, { status: 404 });
    }

    const answerKey =
      (Array.isArray(srcKey?.answer_key) && srcKey.answer_key.length > 0 ? srcKey.answer_key : body.fallbackAnswerKey) ?? [];
    if (!Array.isArray(answerKey) || answerKey.length === 0) {
      return NextResponse.json({ success: false, error: "مفتاح الإجابة السري غير متوفر لهذا الاختبار لنسخه." }, { status: 400 });
    }

    const gradeId = (srcExam?.grade_id || body.fallbackExam?.gradeId || "prep-3").trim();
    const gradeNameArabic = (srcExam?.grade_name_ar || body.fallbackExam?.gradeNameArabic || "").trim();
    const baseTitle = (srcExam?.title_ar || body.fallbackExam?.titleAr || "اختبار إلكتروني").trim();
    const titleAr = (body.newTitleAr || `${baseTitle} — دفعة جديدة`).trim();
    const durationMinutes = Math.max(5, Math.min(180, Number(body.durationMinutes) || srcExam?.duration_minutes || body.fallbackExam?.durationMinutes || 60));
    const availabilityDays = Math.max(1, Math.min(365, Number(body.availabilityDays) || 7));
    const termNumber: 1 | 2 =
      body.termNumber === 1 ? 1 : body.termNumber === 2 ? 2 : /_t2_/i.test(sourceExamCode) ? 2 : 1;

    const nowMs = Date.now();
    const publishedAtIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + availabilityDays * 86_400_000).toISOString();
    const newExamCode = termNumber === 2 ? `exam_${gradeId}_t2_${nowMs}` : `exam_${gradeId}_${nowMs}`;

    await sbInsert("exam_answer_keys", {
      exam_code: newExamCode,
      answer_key: answerKey,
      reveal_answers: srcKey?.reveal_answers !== false,
      created_at: publishedAtIso,
    }, "exam_code");

    await sbInsert("electronic_exams", {
      exam_code: newExamCode,
      title_ar: titleAr,
      grade_id: gradeId,
      grade_name_ar: gradeNameArabic,
      branch_id: srcExam?.branch_id || "general",
      duration_minutes: durationMinutes,
      availability_days: availabilityDays,
      expires_at: expiresAtIso,
      pass_percentage: srcExam?.pass_percentage ?? 70,
      questions_json: questions,
      status: "active",
      is_published: true,
      created_at: publishedAtIso,
    }, "exam_code");

    return NextResponse.json({
      success: true,
      examCode: newExamCode,
      titleAr,
      gradeId,
      gradeNameArabic,
      termNumber,
      durationMinutes,
      availabilityDays,
      publishedAtIso,
      expiresAtIso,
      questions,
    });
  } catch {
    return NextResponse.json({ success: false, error: "حدث خطأ غير متوقع أثناء نسخ الاختبار." }, { status: 500 });
  }
}
