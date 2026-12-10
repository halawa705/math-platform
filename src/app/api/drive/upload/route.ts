/**
 * @file route.ts
 * @description نقطة المزامنة مع Google Drive (`overmath.math@gmail.com`) عبر جسر Apps Script:
 * تدعم الحفظ/الاستبدال داخل مجلدات (الترم / النوع / الصف / الوحدة) والحذف المباشر عند إزالة الملف من الموقع.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { NextResponse } from "next/server";
import { TEACHER_AUTH_COOKIE_NAME, verifyTeacherSessionToken } from "@/core/auth/teacher-auth-server-ssot";
import { readCookieFromRequest } from "@/core/auth/exam-server-supabase-helper";

interface DriveUploadRequestBody {
  readonly action?: "upsert" | "delete";
  readonly webhookUrl?: string;
  readonly titleAr?: string;
  readonly termFolderAr?: string;
  readonly categoryFolderAr?: string;
  readonly gradeFolderAr?: string;
  readonly unitFolderAr?: string;
  readonly existingFileId?: string;
  readonly fileIds?: readonly string[];
  readonly htmlContent?: string;
  readonly testOnly?: boolean;
}

export async function POST(req: Request) {
  try {
    const isTeacher = await verifyTeacherSessionToken(readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME));
    if (!isTeacher) return NextResponse.json({ success: false, error: "مخصص للمعلم المالك فقط." }, { status: 401 });

    const body = (await req.json()) as DriveUploadRequestBody;
    const effectiveUrl = (
      body.webhookUrl?.trim() ||
      process.env.OVERMATH_DRIVE_WEBHOOK_URL ||
      process.env.NEXT_PUBLIC_OVERMATH_DRIVE_WEBHOOK_URL ||
      ""
    ).trim();

    if (!effectiveUrl) return NextResponse.json({ success: false, error: "لم يُربط رابط جسر Google Drive بعد من الإعدادات." }, { status: 400 });
    if (!effectiveUrl.startsWith("https://script.google.com/")) {
      return NextResponse.json({ success: false, error: "يجب أن يبدأ الرابط بـ https://script.google.com/" }, { status: 400 });
    }

    const payload =
      body.action === "delete"
        ? { action: "delete", fileIds: Array.isArray(body.fileIds) ? body.fileIds : [] }
        : {
            action: "upsert",
            testOnly: Boolean(body.testOnly),
            titleAr: body.titleAr || "مستند رياضيات",
            termFolderAr: body.termFolderAr || "الترم الأول",
            categoryFolderAr: body.categoryFolderAr || "المذكرات",
            gradeFolderAr: body.gradeFolderAr || "صفوف عامة",
            unitFolderAr: body.unitFolderAr || "عام - كل الوحدات",
            existingFileId: body.existingFileId || "",
            htmlContent: body.htmlContent || "",
          };

    const upstream = await fetch(effectiveUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      redirect: "follow",
      body: JSON.stringify(payload),
    });

    const rawText = await upstream.text();
    let parsed: { ok?: boolean; fileId?: string; fileUrl?: string; downloadUrl?: string; folderPath?: string; deletedCount?: number; error?: string } = {};
    try {
      parsed = JSON.parse(rawText) as typeof parsed;
    } catch {
      return NextResponse.json(
        { success: false, error: "استجابة غير صالحة من Google Apps Script — تأكد من نشره بصلاحية «Anyone»." },
        { status: 502 }
      );
    }

    if (!upstream.ok || !parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error || "تعذر تنفيذ العملية في Google Drive." }, { status: 502 });
    }

    return NextResponse.json({
      success: true,
      fileId: parsed.fileId || "",
      fileUrl: parsed.fileUrl || "",
      downloadUrl: parsed.downloadUrl || "",
      folderPath: parsed.folderPath || "",
      deletedCount: parsed.deletedCount ?? 0,
    });
  } catch {
    return NextResponse.json({ success: false, error: "حدث خطأ أثناء الاتصال بجسر Google Drive." }, { status: 500 });
  }
}
