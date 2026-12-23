/**
 * @file route.ts
 * @description نقطة فحص حالة إشعارات Supabase الموحدة وإرسال إشعار تجريبي فوري للمعلم المالك
 * (`/api/notifications/fcm-status-and-test`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 75 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import { readCookieFromRequest } from "@/core/auth/exam-server-supabase-helper";
import {
  loadUnifiedNotificationStatsServer,
  publishSupabaseGradeNotification,
} from "@/core/notifications/supabase-unified-notification-publisher";

async function requireTeacher(req: Request): Promise<boolean> {
  const token = readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME);
  return await verifyTeacherSessionToken(token);
}

export async function GET(req: Request) {
  if (!(await requireTeacher(req))) {
    return NextResponse.json(
      { success: false, error: "غير مصرح إلا للمعلم المالك." },
      { status: 401 }
    );
  }
  const stats = await loadUnifiedNotificationStatsServer();
  return NextResponse.json({
    success: true,
    configured: true,
    provider: "supabase",
    projectId: "ribcyosvoiwtrpynyzjp",
    stats,
  });
}

export async function POST(req: Request) {
  if (!(await requireTeacher(req))) {
    return NextResponse.json(
      { success: false, error: "غير مصرح إلا للمعلم المالك." },
      { status: 401 }
    );
  }
  const body = (await req.json().catch(() => ({}))) as { gradeId?: string };
  const gradeId = (body.gradeId || "prep-3").trim();
  const outcome = await publishSupabaseGradeNotification({
    gradeId,
    kind: "announcement",
    titleAr: "إشعار تجريبي من منصة الرياضيات",
    bodyAr: "اختبار اتصال الإشعارات الموحدة عبر Supabase بتطبيق الطالب",
    lessonTitleAr: "إشعار تجريبي",
    externalItemId: `test_${Date.now()}`,
    deepLinkTab: "overview",
  });
  const stats = await loadUnifiedNotificationStatsServer();
  return NextResponse.json({
    success: outcome.sent,
    outcome,
    stats,
  });
}
