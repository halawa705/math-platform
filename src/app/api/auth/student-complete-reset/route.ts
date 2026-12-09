/**
 * @file route.ts
 * @description نقطة إكمال تعيين الرقم السري الجديد للطالب بعد موافقة المعلم (`/api/auth/student-complete-reset`).
 */

import { NextResponse } from "next/server";
import {
  clearStudentPinResetRequestServer,
  findStudentPinResetRequestServer,
} from "@/core/auth/student-pin-reset-server-store";
import {
  createStudentSessionToken,
  STUDENT_AUTH_COOKIE_MAX_AGE,
  STUDENT_AUTH_COOKIE_NAME,
} from "@/core/auth/student-auth-server-ssot";
import { isStudentCodeSiblingServer } from "@/core/auth/exam-attempt-state-server-store";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";

const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || SUPABASE_PUBLIC_KEY;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      studentCode?: string;
      newPin?: string;
    };
    const studentCode = (body.studentCode || "").trim();
    const newPin = (body.newPin || "").trim();

    if (!studentCode) {
      return NextResponse.json({ success: false, error: "كود الطالب غير محدد." }, { status: 400 });
    }
    if (!newPin || newPin.length < 4) {
      return NextResponse.json(
        { success: false, error: "يرجى إدخال رقم سري جديد لا يقل عن ٤ أرقام أو أحرف." },
        { status: 400 }
      );
    }

    const reqRecord = await findStudentPinResetRequestServer(studentCode);
    if (!reqRecord || reqRecord.status !== "approved") {
      return NextResponse.json(
        { success: false, error: "لا توجد موافقة مفعّلة لإعادة تعيين الرقم السري لهذا الحساب." },
        { status: 403 }
      );
    }

    const patchRes = await fetch(
      `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(reqRecord.studentCode)}`,
      {
        method: "PATCH",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({ pin_code: newPin }),
      }
    );

    if (!patchRes.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر حفظ الرقم السري الجديد في قاعدة البيانات." },
        { status: 502 }
      );
    }

    await clearStudentPinResetRequestServer(reqRecord.studentCode);
    const isSibling = await isStudentCodeSiblingServer(reqRecord.studentCode);

    const safeStudent = {
      id: `student-${reqRecord.studentCode}`,
      studentCode: reqRecord.studentCode,
      altNumericCode: reqRecord.altNumericCode,
      fullNameAr: reqRecord.fullNameAr,
      studentPhone: reqRecord.phone,
      passwordPin: "",
      gradeId: reqRecord.gradeId,
      gradeNameAr: "",
      isSibling,
      createdAtIso: new Date().toISOString(),
    };

    const token = await createStudentSessionToken(safeStudent.studentCode, safeStudent.gradeId, {
      fullNameAr: safeStudent.fullNameAr,
      isSibling,
    });

    const response = NextResponse.json({ success: true, student: safeStudent });
    response.cookies.set({
      name: STUDENT_AUTH_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: STUDENT_AUTH_COOKIE_MAX_AGE,
    });
    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع أثناء تحديث الرقم السري." },
      { status: 500 }
    );
  }
}
