/**
 * @file route.ts
 * @description نقطة المعلم المالك لإدارة بوت تنشيط Supabase اليومي والتنظيف السنوي الكامل للطلاب (`/api/teacher/annual-student-wipe`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import { readCookieFromRequest } from "@/core/auth/exam-server-supabase-helper";
import {
  executeFullStudentDataWipeServer,
  executeSupabaseRealKeepaliveHeartbeatServer,
  readAnnualWipeAndKeepaliveStatusServer,
} from "@/core/supabase/annual-student-wipe-and-keepalive-server";

export const dynamic = "force-dynamic";

async function isAuthorizedTeacher(req: Request): Promise<boolean> {
  return verifyTeacherSessionToken(readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME));
}

export async function GET(req: Request) {
  if (!(await isAuthorizedTeacher(req))) {
    return NextResponse.json({ success: false, error: "مخصص للمعلم المالك فقط." }, { status: 401 });
  }
  const status = await readAnnualWipeAndKeepaliveStatusServer();
  return NextResponse.json({ success: true, status });
}

export async function POST(req: Request) {
  if (!(await isAuthorizedTeacher(req))) {
    return NextResponse.json({ success: false, error: "مخصص للمعلم المالك فقط." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { action?: string; confirmPhrase?: string };

    if (body.action === "ping") {
      const heartbeat = await executeSupabaseRealKeepaliveHeartbeatServer();
      return NextResponse.json({ success: heartbeat.ok, heartbeat });
    }

    if (body.action === "wipe_now") {
      if ((body.confirmPhrase ?? "").trim() !== "مسح") {
        return NextResponse.json(
          { success: false, error: "اكتب كلمة «مسح» للتأكيد قبل تنظيف بيانات الطلاب." },
          { status: 400 }
        );
      }
      const wipeLog = await executeFullStudentDataWipeServer({ trigger: "manual_teacher" });
      return NextResponse.json({ success: true, wipeLog });
    }

    return NextResponse.json({ success: false, error: "إجراء غير مدعوم." }, { status: 400 });
  } catch {
    return NextResponse.json(
      { success: false, error: "تعذر تنفيذ العملية حالياً." },
      { status: 500 }
    );
  }
}
