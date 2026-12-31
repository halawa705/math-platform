/**
 * @file route.ts
 * @description نقطة أرشفة وإغلاق الاختبار الإلكتروني على الخادم للمعلم المالك فقط (`/api/exams/archive`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 60 سطراً).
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
  sbPatch,
  sbSelect,
} from "@/core/auth/exam-server-supabase-helper";

export async function POST(req: Request) {
  try {
    const teacherToken = readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME);
    const isTeacher = await verifyTeacherSessionToken(teacherToken);
    if (!isTeacher) {
      return NextResponse.json(
        { success: false, error: "غير مصرح إلا للمعلم المالك." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      examCode?: string;
      action?: "archive" | "reactivate" | "update_settings" | "delete" | "mark_submissions_reviewed";
      titleAr?: string;
      durationMinutes?: number;
      availabilityDays?: number;
      expiresAtIso?: string;
      status?: "active" | "archived";
      questions?: readonly unknown[];
      answerKey?: readonly unknown[];
    };
    const examCode = (body.examCode || "").trim();
    if (!examCode) {
      return NextResponse.json(
        { success: false, error: "معرف الاختبار مفقود." },
        { status: 400 }
      );
    }

    if (body.action === "delete") {
      await Promise.all([
        sbDelete(`electronic_exams?exam_code=eq.${encodeURIComponent(examCode)}`),
        sbDelete(`exam_answer_keys?exam_code=eq.${encodeURIComponent(examCode)}`),
      ]);
      return NextResponse.json({ success: true, status: "deleted" });
    }

    if (body.action === "mark_submissions_reviewed") {
      await sbPatch(
        `exam_submissions?exam_code=eq.${encodeURIComponent(examCode)}`,
        { is_reviewed_by_teacher: true }
      );
      return NextResponse.json({ success: true, status: "reviewed" });
    }

    if (body.action === "reactivate" || body.action === "update_settings") {
      const safeDays = Math.max(1, Math.min(365, Number(body.availabilityDays) || 7));
      const nextStatus = body.action === "reactivate" ? "active" : (body.status || "active");
      const expiresAt =
        body.expiresAtIso ||
        new Date(Date.now() + safeDays * 86_400_000).toISOString();
      const patchObj: Record<string, unknown> = {
        status: nextStatus,
        is_published: nextStatus === "active",
        availability_days: safeDays,
        expires_at: expiresAt,
      };
      if (body.titleAr?.trim()) patchObj.title_ar = body.titleAr.trim();
      if (body.durationMinutes && Number(body.durationMinutes) >= 5) {
        patchObj.duration_minutes = Math.min(180, Math.round(Number(body.durationMinutes)));
      }
      if (Array.isArray(body.questions) && body.questions.length > 0) {
        patchObj.questions_json = body.questions;
      }
      await sbPatch(`electronic_exams?exam_code=eq.${encodeURIComponent(examCode)}`, patchObj);
      if (Array.isArray(body.answerKey) && body.answerKey.length > 0) {
        const existingKeyRows = await sbSelect<{
          answer_key?: Array<{ questionId?: string } & Record<string, unknown>>;
          reveal_answers?: boolean;
        }>(
          `exam_answer_keys?exam_code=eq.${encodeURIComponent(examCode)}&select=answer_key,reveal_answers&limit=1`
        );
        const existingRow = existingKeyRows?.[0];
        const existingList = Array.isArray(existingRow?.answer_key) ? existingRow.answer_key : [];
        const incomingById = new Map<string, Record<string, unknown>>();
        for (const item of body.answerKey) {
          if (item && typeof item === "object" && "questionId" in item) {
            const qId = String((item as { questionId?: unknown }).questionId || "").trim();
            if (qId) incomingById.set(qId, item as Record<string, unknown>);
          }
        }
        const mergedKey = existingList.map((oldItem) => {
          const qId = String(oldItem?.questionId || "").trim();
          const patch = qId ? incomingById.get(qId) : undefined;
          if (!patch) return oldItem;
          incomingById.delete(qId);
          return { ...oldItem, ...patch };
        });
        for (const remainingItem of incomingById.values()) {
          mergedKey.push(remainingItem);
        }
        await sbInsert(
          "exam_answer_keys",
          {
            exam_code: examCode,
            answer_key: mergedKey.length > 0 ? mergedKey : body.answerKey,
            ...(existingRow?.reveal_answers !== undefined
              ? { reveal_answers: existingRow.reveal_answers }
              : {}),
          },
          "exam_code"
        );
      }
      return NextResponse.json({ success: true, status: nextStatus, expiresAtIso: expiresAt });
    }

    await sbPatch(`electronic_exams?exam_code=eq.${encodeURIComponent(examCode)}`, {
      status: "archived",
      is_published: false,
    });

    return NextResponse.json({ success: true, status: "archived" });
  } catch {
    return NextResponse.json(
      { success: false, error: "تعذر أرشفة الاختبار." },
      { status: 500 }
    );
  }
}
