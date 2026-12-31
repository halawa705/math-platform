/**
 * @file route.ts
 * @description نقطة إكمال تعيين الرقم السري الجديد للطالب بعد موافقة المعلم أو إعادة التعيين المؤقت `000000`
 * (`/api/auth/student-complete-reset`) — تشفّر الرمز الجديد بـ PBKDF2 وتحدّث الموقع وتطبيق الطالب معاً.
 *
 * TODO(SECURITY-HARDENING-FUTURE):
 * عند التوسع المستقبلي، اربط هذه النقطة بتوكن إعادة تعيين أحادي الاستخدام (OTP/Signed Token)
 * بدلاً من الاعتماد فقط على حالة `approved` / `must_rotate_pin`.
 */

import { NextResponse } from "next/server";
import { hashStudentPinPbkdf2 } from "@/core/auth/pbkdf2-student-pin-codec";
import {
  clearStudentPinResetRequestServer,
  findStudentPinResetRequestServer,
} from "@/core/auth/student-pin-reset-server-store";
import {
  createStudentSessionToken,
  STUDENT_AUTH_COOKIE_MAX_AGE,
  STUDENT_AUTH_COOKIE_NAME,
  verifyPinResetToken,
} from "@/core/auth/student-auth-server-ssot";
import { isStudentCodeSiblingServer } from "@/core/auth/exam-attempt-state-server-store";
import { mirrorApprovedMathStudentToNexus } from "@/core/integrations/nexus-owner-student-mirror-helper";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

const WEAK_PINS = new Set([
  "0000", "1111", "2222", "3333", "4444", "5555", "6666", "7777", "8888", "9999",
  "1234", "4321", "12345", "123456", "654321", "000000", "111111", "2580",
]);

function isWeakOrInvalidPin(pin: string): boolean {
  if (!/^[0-9]{4,6}$/.test(pin)) return true;
  if (WEAK_PINS.has(pin)) return true;
  return /^(\d)\1+$/.test(pin);
}

interface StudentRowForReset {
  readonly student_code: string;
  readonly alt_numeric_code?: string | null;
  readonly full_name: string;
  readonly grade_id: string;
  readonly phone?: string | null;
  readonly parent_phone?: string | null;
  readonly avatar_url?: string | null;
  readonly approval_status?: string | null;
  readonly is_active?: boolean | null;
  readonly must_rotate_pin?: boolean | null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      studentCode?: string;
      newPin?: string;
      resetToken?: string;
    };
    const studentCode = (body.studentCode || "").trim();
    const newPin = (body.newPin || "").trim();

    if (!studentCode) {
      return NextResponse.json({ success: false, error: "كود الطالب غير محدد." }, { status: 400 });
    }
    if (isWeakOrInvalidPin(newPin)) {
      return NextResponse.json(
        {
          success: false,
          error: "اختر رقماً سرياً قوياً من 4 إلى 6 أرقام غير مكررة أو متسلسلة (ممنوع 000000 أو 1234).",
        },
        { status: 400 }
      );
    }

    const reqRecord = await findStudentPinResetRequestServer(studentCode);

    let rowRes = await fetch(
      `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(studentCode)}&select=student_code,alt_numeric_code,full_name,grade_id,phone,parent_phone,avatar_url,approval_status,is_active,must_rotate_pin&limit=1`,
      { headers: buildSupabaseServerHeaders(), cache: "no-store" }
    );
    if (rowRes.status === 400) {
      rowRes = await fetch(
        `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(studentCode)}&select=student_code,alt_numeric_code,full_name,grade_id,phone,parent_phone,avatar_url,approval_status,is_active&limit=1`,
        { headers: buildSupabaseServerHeaders(), cache: "no-store" }
      );
    }
    const rows = rowRes.ok ? ((await rowRes.json()) as StudentRowForReset[]) : [];
    const stuRow = rows[0];

    if (
      !stuRow ||
      stuRow.approval_status === "pending" ||
      stuRow.approval_status === "rejected" ||
      stuRow.is_active === false
    ) {
      return NextResponse.json(
        { success: false, error: "هذا الحساب غير مفعّل لإعادة تعيين الرقم السري حالياً." },
        { status: 403 }
      );
    }

    const tokenValid = await verifyPinResetToken(body.resetToken, stuRow.student_code);
    const hasResetState =
      reqRecord?.status === "approved" || stuRow.must_rotate_pin === true;
    const isAllowed = tokenValid && hasResetState;
    if (!isAllowed) {
      return NextResponse.json(
        { success: false, error: "لا توجد موافقة مفعّلة لإعادة تعيين الرقم السري لهذا الحساب." },
        { status: 403 }
      );
    }

    const digest = await hashStudentPinPbkdf2(newPin);
    const nowIso = new Date().toISOString();

    let patchRes = await fetch(
      `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(stuRow.student_code)}`,
      {
        method: "PATCH",
        headers: buildSupabaseServerHeaders("return=minimal"),
        body: JSON.stringify({
          pin_hash: digest.pinHash,
          pin_salt: digest.pinSalt,
          pin_code: null,
          must_rotate_pin: false,
          updated_at: nowIso,
        }),
      }
    );

    if (patchRes.status === 400) {
      patchRes = await fetch(
        `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(stuRow.student_code)}`,
        {
          method: "PATCH",
          headers: buildSupabaseServerHeaders("return=minimal"),
          body: JSON.stringify({
            pin_hash: digest.pinHash,
            pin_salt: digest.pinSalt,
            pin_code: null,
            updated_at: nowIso,
          }),
        }
      );
    }

    if (!patchRes.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر حفظ الرقم السري الجديد في قاعدة البيانات." },
        { status: 502 }
      );
    }

    await clearStudentPinResetRequestServer(stuRow.student_code);

    if (stuRow.approval_status !== "pending") {
      await mirrorApprovedMathStudentToNexus({
        studentCode: stuRow.student_code,
        fullNameAr: stuRow.full_name,
        gradeId: stuRow.grade_id,
        phone: stuRow.phone,
        parentPhone: stuRow.parent_phone || stuRow.phone,
        pinHash: digest.pinHash,
        pinSalt: digest.pinSalt,
        avatarUrl: stuRow.avatar_url,
        mustRotatePin: false,
        isActive: true,
      }).catch(() => {});
    }

    const isSibling = await isStudentCodeSiblingServer(stuRow.student_code);
    const altNumericCode =
      stuRow.alt_numeric_code || stuRow.student_code.replace(/^MATH-/i, "");

    const safeStudent = {
      id: `student-${stuRow.student_code}`,
      studentCode: stuRow.student_code,
      altNumericCode,
      fullNameAr: stuRow.full_name,
      studentPhone: stuRow.phone || "",
      passwordPin: "",
      gradeId: stuRow.grade_id,
      gradeNameAr: "",
      isSibling,
      createdAtIso: nowIso,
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
