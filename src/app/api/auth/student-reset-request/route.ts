/**
 * @file route.ts
 * @description نقطة تقديم طلب استعادة كود الطالب أو إعادة تعيين الرقم السري (`/api/auth/student-reset-request`):
 * تبحث عن حساب الطالب برقم الهاتف أو الكود (ومطابقة الاسم عند تعدد الإخوة) وتسجّل الطلب بانتظار موافقة المعلم.
 */

import { NextResponse } from "next/server";
import { createPinResetToken } from "@/core/auth/student-auth-server-ssot";
import {
  findStudentPinResetRequestServer,
  upsertStudentPinResetRequestServer,
} from "@/core/auth/student-pin-reset-server-store";
import {
  normalizeArabicFullNameForComparison,
  normalizeStudentPhoneNumber,
} from "@/core/auth/student-phone-and-name-normalizer";
import { sanitizePostgrestFilterValue } from "@/core/auth/postgrest-filter-value-sanitizer";
import {
  checkAuthRateLimit,
  extractRequestClientIp,
} from "@/core/auth/simple-auth-rate-limiter";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

interface StudentRow {
  student_code: string;
  alt_numeric_code?: string | null;
  full_name: string;
  grade_id: string;
  phone?: string | null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      phoneOrCode?: string;
      studentNameHint?: string;
    };
    const trimmed = sanitizePostgrestFilterValue(body.phoneOrCode || "");
    const normalizedPhone = sanitizePostgrestFilterValue(
      normalizeStudentPhoneNumber(trimmed)
    );
    const nameHint = normalizeArabicFullNameForComparison(body.studentNameHint || "");

    if (!trimmed) {
      return NextResponse.json(
        { success: false, error: "يرجى كتابة رقم الهاتف أو الكود السريع للطالب." },
        { status: 400 }
      );
    }
    const ip = extractRequestClientIp(request);
    const limit = checkAuthRateLimit({
      bucketKey: `student-reset-req:${ip}`,
      maxAttempts: 8,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: "تم إرسال عدة طلبات مؤخراً. انتظر قليلاً ثم حاول مجدداً." },
        { status: 429 }
      );
    }

    const orFilters = [
      `student_code.ilike.${trimmed}`,
      `alt_numeric_code.eq.${trimmed}`,
      `phone.eq.${trimmed}`,
      ...(normalizedPhone && normalizedPhone !== trimmed ? [`phone.eq.${normalizedPhone}`] : []),
    ];

    const query = new URLSearchParams({
      select: "student_code,alt_numeric_code,full_name,grade_id,phone",
      or: `(${orFilters.join(",")})`,
      limit: "5",
    });

    const res = await fetch(`${SUPABASE_URL}/rest/v1/students?${query.toString()}`, {
      headers: buildSupabaseServerHeaders(),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر الاتصال بقاعدة بيانات الطلاب حالياً." },
        { status: 502 }
      );
    }

    const rows = (await res.json()) as StudentRow[];
    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "لم يتم العثور على حساب بهذا الرقم أو الكود." },
        { status: 404 }
      );
    }

    let target = rows[0];
    if (rows.length > 1) {
      if (!nameHint) {
        return NextResponse.json(
          {
            success: false,
            needsNameHint: true,
            error: "يوجد أكثر من أخ مسجل على هذا الرقم؛ اكتب اسمك الأول لتحديد حسابك بدقة.",
          },
          { status: 409 }
        );
      }
      const matched = rows.find((r) =>
        normalizeArabicFullNameForComparison(r.full_name).includes(nameHint)
      );
      if (!matched) {
        return NextResponse.json(
          {
            success: false,
            needsNameHint: true,
            error: "لم يطابق الاسم أياً من الحسابات المسجلة على هذا الرقم.",
          },
          { status: 404 }
        );
      }
      target = matched;
    }

    const existing = await findStudentPinResetRequestServer(target.student_code);
    const altNumericCode =
      target.alt_numeric_code || target.student_code.replace(/^MATH-/i, "");

    if (existing?.status === "approved") {
      const resetToken = await createPinResetToken(target.student_code);
      return NextResponse.json({
        success: true,
        alreadyApproved: true,
        resetToken,
        student: {
          studentCode: target.student_code,
          altNumericCode,
          fullNameAr: target.full_name,
          gradeId: target.grade_id,
        },
        message: "تمت موافقة المعلم بالفعل! يمكنك الآن تعيين رقم سري جديد.",
      });
    }

    await upsertStudentPinResetRequestServer({
      studentCode: target.student_code,
      altNumericCode,
      fullNameAr: target.full_name,
      phone: target.phone || normalizedPhone || trimmed,
      gradeId: target.grade_id,
      status: "pending",
      requestedAtIso: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      alreadyApproved: false,
      studentNameAr: target.full_name,
      message:
        "تم إرسال طلبك للمعلم بنجاح. فور موافقة المعلم، سجّل دخولك برقم هاتفك ليُطلب منك كتابة رقم سري جديد وعرض كودك.",
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع أثناء إرسال الطلب." },
      { status: 500 }
    );
  }
}
