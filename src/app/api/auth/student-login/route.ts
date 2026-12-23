/**
 * @file route.ts
 * @description نقطة مصادقة دخول الطالب على مستوى الخادم (`/api/auth/student-login`):
 * تفحص كود الطالب أو رقم هاتفه (بما في ذلك الإخوة المشتركون في رقم ولي الأمر) وتصدر كوكي `HttpOnly` لمدة ٩٠ يوماً.
 */

import { NextResponse } from "next/server";
import {
  createStudentSessionToken,
  STUDENT_AUTH_COOKIE_MAX_AGE,
  STUDENT_AUTH_COOKIE_NAME,
} from "@/core/auth/student-auth-server-ssot";
import { isStudentCodeSiblingServer } from "@/core/auth/exam-attempt-state-server-store";
import { findStudentPinResetRequestServer } from "@/core/auth/student-pin-reset-server-store";
import { normalizeStudentPhoneNumber } from "@/core/auth/student-phone-and-name-normalizer";
import { sanitizePostgrestFilterValue } from "@/core/auth/postgrest-filter-value-sanitizer";
import { verifyStudentPinPbkdf2 } from "@/core/auth/pbkdf2-student-pin-codec";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

interface StudentLoginDbRow {
  id: string;
  student_code: string;
  alt_numeric_code?: string | null;
  full_name: string;
  grade_id: string;
  grade_name_ar?: string | null;
  phone?: string | null;
  pin_code?: string | null;
  pin_hash?: string | null;
  pin_salt?: string | null;
  avatar_url?: string | null;
  approval_status?: string | null;
  is_active?: boolean | null;
  created_at: string;
}

async function doesStudentRowMatchPin(
  row: StudentLoginDbRow,
  pin: string
): Promise<boolean> {
  if (row.pin_hash && row.pin_salt) {
    return verifyStudentPinPbkdf2(pin, row.pin_hash, row.pin_salt);
  }
  return Boolean(row.pin_code && row.pin_code === pin);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      codeOrPhone?: string;
      passwordPin?: string;
    };

    const trimmed = sanitizePostgrestFilterValue(body.codeOrPhone || "");
    const normalizedPhone = sanitizePostgrestFilterValue(
      normalizeStudentPhoneNumber(trimmed)
    );
    const pin = (body.passwordPin || "").trim();

    if (!trimmed) {
      return NextResponse.json(
        { success: false, error: "يرجى إدخال كود الطالب أو رقم الهاتف المسجل." },
        { status: 400 }
      );
    }

    const orFilters = [
      `student_code.ilike.${trimmed}`,
      `alt_numeric_code.eq.${trimmed}`,
      `phone.eq.${trimmed}`,
      ...(normalizedPhone && normalizedPhone !== trimmed ? [`phone.eq.${normalizedPhone}`] : []),
    ];

    const query = new URLSearchParams({
      select:
        "id,student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,pin_code,pin_hash,pin_salt,avatar_url,approval_status,is_active,created_at",
      or: `(${orFilters.join(",")})`,
      limit: "5",
    });

    const res = await fetch(`${SUPABASE_URL}/rest/v1/students?${query.toString()}`, {
      method: "GET",
      headers: buildSupabaseServerHeaders(),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر الاتصال بقاعدة بيانات الطلاب حالياً." },
        { status: 502 }
      );
    }

    const rows = (await res.json()) as StudentLoginDbRow[];
    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "لم يتم العثور على هذا الكود أو الرقم. إذا كنت طالباً جديداً اضغط على تبويب «تسجيل طالب جديد».",
        },
        { status: 404 }
      );
    }

    let studentRow: StudentLoginDbRow = rows[0];
    if (rows.length > 1) {
      if (!pin) {
        for (const r of rows) {
          const approvedReq = await findStudentPinResetRequestServer(r.student_code);
          if (approvedReq?.status === "approved") {
            return NextResponse.json({
              success: false,
              requiresNewPin: true,
              student: {
                studentCode: r.student_code,
                altNumericCode: r.alt_numeric_code || r.student_code.replace(/^MATH-/i, ""),
                fullNameAr: r.full_name,
                gradeId: r.grade_id,
              },
            });
          }
        }
        return NextResponse.json(
          {
            success: false,
            error:
              "يوجد أكثر من حساب للإخوة على هذا الرقم. يرجى إدخال الرقم السري الخاص بك أو الدخول بكود الطالب الشخصي (MATH-...).",
          },
          { status: 409 }
        );
      }
      const pinMatchChecks = await Promise.all(
        rows.map(async (r) => ({ row: r, matched: await doesStudentRowMatchPin(r, pin) }))
      );
      const pinMatches = pinMatchChecks.filter((x) => x.matched).map((x) => x.row);
      if (pinMatches.length === 0) {
        for (const r of rows) {
          const approvedReq = await findStudentPinResetRequestServer(r.student_code);
          if (approvedReq?.status === "approved") {
            return NextResponse.json({
              success: false,
              requiresNewPin: true,
              student: {
                studentCode: r.student_code,
                altNumericCode: r.alt_numeric_code || r.student_code.replace(/^MATH-/i, ""),
                fullNameAr: r.full_name,
                gradeId: r.grade_id,
              },
            });
          }
        }
        return NextResponse.json(
          { success: false, error: "الرقم السري غير صحيح لأي من حسابات هذا الرقم." },
          { status: 401 }
        );
      }
      if (pinMatches.length > 1) {
        return NextResponse.json(
          {
            success: false,
            error:
              "يوجد أكثر من أخ بنفس الرقم السري على هذا الهاتف. يرجى الدخول باستخدام كود الطالب الشخصي (MATH-...).",
          },
          { status: 409 }
        );
      }
      studentRow = pinMatches[0];
    } else {
      const resetReq = await findStudentPinResetRequestServer(studentRow.student_code);
      if (resetReq?.status === "approved") {
        return NextResponse.json({
          success: false,
          requiresNewPin: true,
          student: {
            studentCode: studentRow.student_code,
            altNumericCode:
              studentRow.alt_numeric_code || studentRow.student_code.replace(/^MATH-/i, ""),
            fullNameAr: studentRow.full_name,
            gradeId: studentRow.grade_id,
          },
        });
      }
      const pinOk = await doesStudentRowMatchPin(studentRow, pin);
      if ((studentRow.pin_hash && studentRow.pin_salt || studentRow.pin_code) && !pinOk) {
        if (resetReq?.status === "pending") {
          return NextResponse.json(
            {
              success: false,
              error:
                "طلب استعادة الرقم السري الخاص بك ما زال بانتظار موافقة المعلم. جرّب الدخول فور موافقته.",
            },
            { status: 403 }
          );
        }
        return NextResponse.json(
          { success: false, error: "الرقم السري غير صحيح." },
          { status: 401 }
        );
      }
    }

    if (studentRow.approval_status === "pending") {
      return NextResponse.json(
        {
          success: false,
          error:
            "حسابك بانتظار موافقة أ/ إسلام حلاوة — ستتمكن من الدخول للموقع والتطبيق فور قبول طلبك.",
        },
        { status: 403 }
      );
    }

    if (studentRow.approval_status === "rejected") {
      return NextResponse.json(
        {
          success: false,
          error: "تم رفض طلب التسجيل. يرجى التواصل مع المعلم.",
        },
        { status: 403 }
      );
    }

    if (studentRow.is_active === false) {
      return NextResponse.json(
        {
          success: false,
          error: "تم إيقاف هذا الحساب مؤقتاً. يرجى التواصل مع المعلم لتفعيله.",
        },
        { status: 403 }
      );
    }

    const isSibling = await isStudentCodeSiblingServer(studentRow.student_code);
    const safeStudent = {
      id: studentRow.id || `student-${studentRow.student_code}`,
      studentCode: studentRow.student_code,
      altNumericCode:
        studentRow.alt_numeric_code ||
        studentRow.student_code.replace(/^MATH-/i, ""),
      fullNameAr: studentRow.full_name,
      studentPhone: studentRow.phone || "",
      passwordPin: "",
      gradeId: studentRow.grade_id,
      gradeNameAr: studentRow.grade_name_ar || "",
      avatarUrl: studentRow.avatar_url || "",
      approvalStatus: studentRow.approval_status || "approved",
      isSibling,
      createdAtIso: studentRow.created_at || new Date().toISOString(),
    };

    const token = await createStudentSessionToken(
      safeStudent.studentCode,
      safeStudent.gradeId,
      { fullNameAr: safeStudent.fullNameAr, isSibling }
    );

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
      { success: false, error: "حدث خطأ غير متوقع أثناء تسجيل دخول الطالب." },
      { status: 500 }
    );
  }
}
