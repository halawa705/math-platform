/**
 * @file route.ts
 * @description نقطة فحص حالة اتصال Firebase Cloud Messaging وإرسال إشعار تجريبي فوري للمعلم المالك
 * (`/api/notifications/fcm-status-and-test`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import { readCookieFromRequest } from "@/core/auth/exam-server-supabase-helper";
import {
  resolveFirebaseCredentialsFromEnv,
  sendGradeTopicFcmNotification,
} from "@/core/notifications/firebase-fcm-v1-topic-dispatcher";
import { loadFcmNotificationStatsServer } from "@/core/notifications/fcm-notification-stats-store";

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
  const creds = resolveFirebaseCredentialsFromEnv();
  const stats = await loadFcmNotificationStatsServer();
  return NextResponse.json({
    success: true,
    configured: Boolean(creds),
    projectId: creds?.projectId ?? null,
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
  const outcome = await sendGradeTopicFcmNotification({
    gradeId,
    contentType: "exam",
    titleAr: "إشعار تجريبي من منصة الرياضيات",
    lessonTitleAr: "اختبار اتصال الإشعارات الفورية بتطبيق الطالب",
    tab: "live_exam",
  });
  const stats = await loadFcmNotificationStatsServer();
  return NextResponse.json({
    success: outcome.sent,
    outcome,
    stats,
  });
}
