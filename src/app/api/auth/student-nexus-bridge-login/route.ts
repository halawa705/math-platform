/**
 * @file route.ts
 * @description نقطة الدخول السريع الآمن للطلاب القادمين من تطبيق Academy Nexus (`/api/auth/student-nexus-bridge-login`):
 * تتحقق من هيدر جسر التطبيق (`x-academy-nexus-bridge: 1` + السر المشترك إن وُجد في البيئة)،
 * وتتحقق من وجود كود الطالب فعلياً في جدول `students`، ثم تصدر كوكي جلسة `HttpOnly` موقّعة بـ HMAC-SHA256.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import { NextResponse } from "next/server";
import {
  createStudentSessionToken,
  STUDENT_AUTH_COOKIE_MAX_AGE,
  STUDENT_AUTH_COOKIE_NAME,
} from "@/core/auth/student-auth-server-ssot";
import {
  checkAuthRateLimit,
  extractRequestClientIp,
} from "@/core/auth/simple-auth-rate-limiter";
import { isStudentCodeSiblingServer } from "@/core/auth/exam-attempt-state-server-store";
import { sanitizePostgrestFilterValue } from "@/core/auth/postgrest-filter-value-sanitizer";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

interface NexusStudentDbRow {
  id: string;
  student_code: string;
  alt_numeric_code?: string | null;
  full_name: string;
  grade_id: string;
  grade_name_ar?: string | null;
  phone?: string | null;
  is_active?: boolean | null;
  approval_status?: string | null;
  created_at: string;
}

export async function POST(request: Request) {
  try {
    const bridgeFlag = request.headers.get("x-academy-nexus-bridge");
    if (bridgeFlag !== "1") {
      return NextResponse.json(
        { success: false, error: "الدخول السريع متاح حصرياً من داخل تطبيق Academy Nexus." },
        { status: 403 }
      );
    }

    const expectedSecret = (process.env.ACADEMY_NEXUS_BRIDGE_SECRET || "").trim();
    if (expectedSecret) {
      const providedSecret = (request.headers.get("x-academy-nexus-secret") || "").trim();
      if (providedSecret !== expectedSecret) {
        return NextResponse.json(
          { success: false, error: "رمز توثيق جسر التطبيق غير صالح." },
          { status: 403 }
        );
      }
    }

    const body = (await request.json()) as { studentCode?: string; gradeId?: string };
    const rawCode = sanitizePostgrestFilterValue(body.studentCode || "");
    if (!rawCode) {
      return NextResponse.json(
        { success: false, error: "كود الطالب مطلوب للدخول السريع." },
        { status: 400 }
      );
    }
    const ip = extractRequestClientIp(request);
    const limit = checkAuthRateLimit({
      bucketKey: `nexus-bridge:${ip}:${rawCode.toLowerCase()}`,
      maxAttempts: 20,
      windowMs: 10 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: "محاولات كثيرة متتالية. انتظر قليلاً ثم حاول مجدداً." },
        { status: 429 }
      );
    }

    const normalizedNumeric = sanitizePostgrestFilterValue(
      rawCode.replace(/^MATH-/i, "")
    );
    const orFilters = [
      `student_code.ilike.${rawCode}`,
      `alt_numeric_code.eq.${rawCode}`,
      ...(normalizedNumeric && normalizedNumeric !== rawCode
        ? [`student_code.ilike.MATH-${normalizedNumeric}`, `alt_numeric_code.eq.${normalizedNumeric}`]
        : []),
    ];

    const query = new URLSearchParams({
      select: "id,student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,is_active,approval_status,created_at",
      or: `(${orFilters.join(",")})`,
      limit: "2",
    });

    const res = await fetch(`${SUPABASE_URL}/rest/v1/students?${query.toString()}`, {
      method: "GET",
      headers: buildSupabaseServerHeaders(),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر التحقق من بيانات الطالب حالياً." },
        { status: 502 }
      );
    }

    const rows = (await res.json()) as NexusStudentDbRow[];
    const studentRow = Array.isArray(rows) ? rows[0] : undefined;
    if (!studentRow) {
      return NextResponse.json(
        { success: false, error: "لم يتم العثور على كود الطالب في المنصة." },
        { status: 404 }
      );
    }
    if (studentRow.is_active === false) {
      return NextResponse.json(
        { success: false, error: "تم إيقاف هذا الحساب مؤقتاً. يرجى التواصل مع المعلم لتفعيله." },
        { status: 403 }
      );
    }
    if (studentRow.approval_status === "pending") {
      return NextResponse.json(
        { success: false, error: "حسابك بانتظار موافقة المعلم قبل الدخول." },
        { status: 403 }
      );
    }
    if (studentRow.approval_status === "rejected") {
      return NextResponse.json(
        { success: false, error: "تم رفض طلب التسجيل. يرجى التواصل مع المعلم." },
        { status: 403 }
      );
    }

    const isSibling = await isStudentCodeSiblingServer(studentRow.student_code);
    const resolvedGradeId = studentRow.grade_id || (body.gradeId || "").trim();
    const safeStudent = {
      id: studentRow.id || `student-${studentRow.student_code}`,
      studentCode: studentRow.student_code,
      altNumericCode:
        studentRow.alt_numeric_code || studentRow.student_code.replace(/^MATH-/i, ""),
      fullNameAr: studentRow.full_name,
      gradeId: resolvedGradeId,
      gradeNameAr: studentRow.grade_name_ar || "",
      isSibling,
      createdAtIso: studentRow.created_at || new Date().toISOString(),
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
      { success: false, error: "حدث خطأ غير متوقع أثناء الدخول السريع من التطبيق." },
      { status: 500 }
    );
  }
}
