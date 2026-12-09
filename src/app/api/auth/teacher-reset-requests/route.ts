/**
 * @file route.ts
 * @description نقطة إدارة طلبات استعادة الرقم السري للمعلم المالك (`/api/auth/teacher-reset-requests`).
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import {
  loadAllStudentPinResetRequestsServer,
  updateStudentPinResetStatusServer,
} from "@/core/auth/student-pin-reset-server-store";

async function ensureTeacherAuthorized(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(TEACHER_AUTH_COOKIE_NAME)?.value;
  return verifyTeacherSessionToken(token);
}

export async function GET() {
  if (!(await ensureTeacherAuthorized())) {
    return NextResponse.json({ success: false, error: "غير مصرح." }, { status: 401 });
  }
  const requests = await loadAllStudentPinResetRequestsServer();
  return NextResponse.json({ success: true, requests });
}

export async function POST(request: Request) {
  if (!(await ensureTeacherAuthorized())) {
    return NextResponse.json({ success: false, error: "غير مصرح." }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      studentCode?: string;
      action?: "approve" | "reject";
    };
    const code = (body.studentCode || "").trim();
    const action = body.action;
    if (!code || (action !== "approve" && action !== "reject")) {
      return NextResponse.json({ success: false, error: "بيانات الطلب غير مكتملة." }, { status: 400 });
    }
    const requests = await updateStudentPinResetStatusServer(code, action);
    return NextResponse.json({ success: true, requests });
  } catch {
    return NextResponse.json({ success: false, error: "تعذر تحديث الطلب." }, { status: 500 });
  }
}
