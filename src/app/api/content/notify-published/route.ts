/**
 * @file route.ts
 * @description نقطة مزامنة نشر الواجبات والمذكرات مع Supabase + إرسال إشعار FCM الفوري لصف الطالب
 * (`/api/content/notify-published`):
 * متاحة حصرياً للمعلم المالك لحفظ `lesson_title_ar` وإطلاق تنبيه Firebase Cloud Messaging لموضوع `grade_<grade_id>`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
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
import { publishSupabaseGradeNotification } from "@/core/notifications/supabase-unified-notification-publisher";
import { extractCleanGameQuestionsFromIR } from "@/core/game-bank/notebooklm-game-question-extractor";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";

interface NotifyPublishedBody {
  readonly kind?: "homework" | "document";
  readonly gradeId?: string;
  readonly gradeAr?: string;
  readonly branchId?: string;
  readonly branchAr?: string;
  readonly termNumber?: 1 | 2;
  readonly unitTitleAr?: string;
  readonly lessonTitleAr?: string;
  readonly titleAr?: string;
  readonly homeworkCode?: string;
  readonly questions?: unknown;
  readonly docKind?: string;
  readonly pagesCount?: number;
  readonly fontUsed?: string;
  readonly driveFileId?: string;
  readonly driveViewUrl?: string;
  readonly driveDownloadUrl?: string;
  readonly driveFolderPathAr?: string;
}

export async function POST(req: Request) {
  try {
    const teacherToken = readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME);
    const isTeacher = await verifyTeacherSessionToken(teacherToken);
    if (!isTeacher) {
      return NextResponse.json(
        { success: false, error: "غير مصرح بالنشر إلا للمعلم المالك." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as NotifyPublishedBody;
    const gradeId = (body.gradeId || "").trim();
    const titleAr = (body.titleAr || "").trim();
    const lessonTitleAr = (body.lessonTitleAr || titleAr).trim();

    if (!gradeId || !titleAr) {
      return NextResponse.json(
        { success: false, error: "معرف الصف والعنوان مطلوبان." },
        { status: 400 }
      );
    }

    if (body.kind === "homework") {
      const homeworkCode = (body.homeworkCode || `hw_${Date.now()}`).trim();
      await sbInsert(
        "homework_assignments",
        {
          homework_code: homeworkCode,
          title_ar: titleAr,
          grade_id: gradeId,
          term_id: body.termNumber === 2 ? "term-2" : "term-1",
          branch_id: (body.branchId || "general").trim(),
          unit_title_ar: (body.unitTitleAr || "الوحدة الأولى").trim(),
          lesson_title_ar: lessonTitleAr,
          questions_json: Array.isArray(body.questions) ? body.questions : [],
          is_published: true,
        },
        "homework_code"
      );

      const notification = await publishSupabaseGradeNotification({
        gradeId,
        kind: "homework",
        titleAr,
        bodyAr: "تم نشر واجب إلكتروني جديد لصفك الدراسي",
        lessonTitleAr,
        unitTitleAr: (body.unitTitleAr || "الوحدة الأولى").trim(),
        externalItemId: homeworkCode,
        deepLinkTab: "homework",
      });

      const gameRows = Array.isArray(body.questions)
        ? extractCleanGameQuestionsFromIR({
            gradeId,
            lessonTitleAr,
            questions: body.questions as readonly QuestionAssessmentIR[],
          })
        : [];
      await Promise.allSettled(
        gameRows.map((row) => sbInsert("game_question_bank", { ...row }, "id"))
      );

      return NextResponse.json({
        success: true,
        kind: "homework",
        gameBankSyncedCount: gameRows.length,
        fcm: notification,
      });
    }

    if (body.kind === "document") {
      const baseRow = {
        title_ar: titleAr,
        doc_kind: (body.docKind || "lesson_booklet").trim(),
        grade_ar: (body.gradeAr || gradeId).trim(),
        branch_ar: (body.branchAr || "رياضيات").trim(),
        pages_count: Number(body.pagesCount) || 1,
        font_used: body.fontUsed || "Cairo",
        drive_file_id: body.driveFileId || null,
        drive_view_url: body.driveViewUrl || "/student?tab=booklets",
        drive_download_url: body.driveDownloadUrl || "/student?tab=booklets",
        drive_folder_path_ar: body.driveFolderPathAr || null,
      };

      const insertedWithLesson = await sbInsert("drive_archived_documents", {
        ...baseRow,
        grade_id: gradeId,
        lesson_title_ar: lessonTitleAr,
      });
      if (!insertedWithLesson) {
        await sbInsert("drive_archived_documents", baseRow);
      }

      const docKindLower = (body.docKind || "").toLowerCase();
      const notifKind = docKindLower.includes("review") ? "review" : "booklet";
      const notification = await publishSupabaseGradeNotification({
        gradeId,
        kind: notifKind,
        titleAr,
        bodyAr:
          notifKind === "review"
            ? "تمت إضافة مراجعة نهائية / شهرية جديدة لصفك"
            : "تمت إضافة مذكرة شرح جديدة لصفك",
        lessonTitleAr,
        externalItemId: body.driveFileId || `doc_${gradeId}_${Date.now()}`,
        deepLinkTab: "booklets",
      });

      return NextResponse.json({ success: true, kind: "document", fcm: notification });
    }

    return NextResponse.json(
      { success: false, error: "نوع المحتوى غير مدعوم." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "تعذر تنفيذ مزامنة النشر والإشعار." },
      { status: 500 }
    );
  }
}
