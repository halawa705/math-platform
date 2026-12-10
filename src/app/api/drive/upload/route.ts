/**
 * @file route.ts
 * @description نقطة رفع المستندات إلى جوجل درايف (`overmath.math@gmail.com`) عبر جسر Google Apps Script:
 * تتحقق من جلسة المعلم وصحة رابط Apps Script وتُرسل المستند مع مسار المجلدات (الترم / النوع / الصف).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import { readCookieFromRequest } from "@/core/auth/exam-server-supabase-helper";

interface DriveUploadRequestBody {
  readonly webhookUrl?: string;
  readonly titleAr?: string;
  readonly termFolderAr?: string;
  readonly categoryFolderAr?: string;
  readonly gradeFolderAr?: string;
  readonly htmlContent?: string;
  readonly testOnly?: boolean;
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

    const body = (await req.json()) as DriveUploadRequestBody;
    const effectiveUrl = (
      body.webhookUrl?.trim() ||
      process.env.OVERMATH_DRIVE_WEBHOOK_URL ||
      process.env.NEXT_PUBLIC_OVERMATH_DRIVE_WEBHOOK_URL ||
      ""
    ).trim();

    if (!effectiveUrl) {
      return NextResponse.json(
        { success: false, error: "لم يُربط رابط جسر Google Drive بعد من الإعدادات." },
        { status: 400 }
      );
    }

    if (!effectiveUrl.startsWith("https://script.google.com/")) {
      return NextResponse.json(
        { success: false, error: "يجب أن يبدأ الرابط بـ https://script.google.com/" },
        { status: 400 }
      );
    }

    const upstream = await fetch(effectiveUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      redirect: "follow",
      body: JSON.stringify({
        testOnly: Boolean(body.testOnly),
        titleAr: body.titleAr || "مستند رياضيات",
        termFolderAr: body.termFolderAr || "الترم الأول",
        categoryFolderAr: body.categoryFolderAr || "المذكرات",
        gradeFolderAr: body.gradeFolderAr || "صفوف عامة",
        htmlContent: body.htmlContent || "",
      }),
    });

    const rawText = await upstream.text();
    let parsed: { ok?: boolean; fileUrl?: string; downloadUrl?: string; folderPath?: string; error?: string } = {};
    try {
      parsed = JSON.parse(rawText) as typeof parsed;
    } catch {
      return NextResponse.json(
        { success: false, error: "استجابة غير صالحة من Google Apps Script — تأكد من نشره بصلاحية «Anyone»." },
        { status: 502 }
      );
    }

    if (!upstream.ok || !parsed.ok) {
      return NextResponse.json(
        { success: false, error: parsed.error || "تعذر الحفظ داخل Google Drive." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      fileUrl: parsed.fileUrl || "",
      downloadUrl: parsed.downloadUrl || "",
      folderPath: parsed.folderPath || "",
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ أثناء الاتصال بجسر Google Drive." },
      { status: 500 }
    );
  }
}
