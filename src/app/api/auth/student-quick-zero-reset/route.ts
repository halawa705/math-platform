/**
 * @file route.ts
 * @description نقطة إعادة تعيين كلمة سر الطالب مؤقتاً إلى `000000` (`/api/auth/student-quick-zero-reset`)
 * عند التحقق من تطابق (رقم ولي الأمر + الصف الدراسي + الاسم العربي/الإنجليزي) لإجباره على تعيين رمز قوي جديد فور الدخول.
 *
 * TODO(SECURITY-HARDENING-FUTURE):
 * هذه الآلية مناسبة حالياً لحجم التطبيق المحدود (حوالي 10 مجموعات خاصة بالمعلم المالك).
 * قبل التوسع لسناتر متعددة أو أعداد كبيرة من الطلاب، يجب ترقيتها إلى:
 * 1) تحقق عبر رمز OTP حقيقي (WhatsApp / Telegram Bot / SMS) مربوط برقم ولي الأمر.
 * 2) استبدال الرمز المؤقت `000000` برابط/توكن أحادي الاستخدام قصير الصلاحية (10 دقائق)
 *    ومخزّن كهاش في قاعدة البيانات مع Rate-Limit دائم (Redis/Postgres) بدلاً من الذاكرة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import { NextResponse } from "next/server";
import { hashStudentPinPbkdf2 } from "@/core/auth/pbkdf2-student-pin-codec";
import { createPinResetToken } from "@/core/auth/student-auth-server-ssot";
import { sanitizePostgrestFilterValue } from "@/core/auth/postgrest-filter-value-sanitizer";
import { upsertStudentPinResetRequestServer } from "@/core/auth/student-pin-reset-server-store";
import {
  computeCrossScriptNameSimilarity,
  normalizeEgyptianPhoneStrict,
} from "@/core/auth/student-strong-deduplication-filter";
import { mirrorApprovedMathStudentToNexus } from "@/core/integrations/nexus-owner-student-mirror-helper";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

// TODO(SECURITY-HARDENING-FUTURE): Move rate limit from in-memory Map to Postgres/Redis.
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 3;
const attemptsByPhone = new Map<string, number[]>();

interface ResetCandidateRow {
  readonly student_code: string;
  readonly alt_numeric_code?: string | null;
  readonly full_name: string;
  readonly grade_id: string;
  readonly phone?: string | null;
  readonly parent_phone?: string | null;
  readonly secondary_parent_phone?: string | null;
  readonly avatar_url?: string | null;
  readonly approval_status?: string | null;
  readonly is_active?: boolean | null;
}

function checkAndRecordRateLimit(phoneKey: string): boolean {
  const now = Date.now();
  const recent = (attemptsByPhone.get(phoneKey) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= RATE_LIMIT_MAX_ATTEMPTS) {
    attemptsByPhone.set(phoneKey, recent);
    return false;
  }
  recent.push(now);
  attemptsByPhone.set(phoneKey, recent);
  return true;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      parentPhone?: string;
      gradeId?: string;
      fullNameAr?: string;
    };

    const rawPhone = (body.parentPhone || "").trim();
    const phone = normalizeEgyptianPhoneStrict(rawPhone);
    const gradeId = (body.gradeId || "").trim();
    const fullNameAr = (body.fullNameAr || "").trim();

    if (phone.length < 10 || !gradeId || fullNameAr.length < 2) {
      return NextResponse.json(
        {
          success: false,
          error: "أدخل الاسم ورقم هاتف ولي الأمر واختر الصف الدراسي للتحقق من حسابك.",
        },
        { status: 400 }
      );
    }

    if (!checkAndRecordRateLimit(phone)) {
      return NextResponse.json(
        {
          success: false,
          error: "تجاوزت عدد المحاولات المسموح بها مؤقتاً. انتظر 15 دقيقة ثم حاول مجدداً.",
        },
        { status: 429 }
      );
    }

    const safePhone = sanitizePostgrestFilterValue(phone);
    const orFilters = [
      `parent_phone.eq.${safePhone}`,
      `phone.eq.${safePhone}`,
      `secondary_parent_phone.eq.${safePhone}`,
    ];
    let queryRes = await fetch(
      `${SUPABASE_URL}/rest/v1/students?or=(${orFilters.join(",")})&select=student_code,alt_numeric_code,full_name,grade_id,phone,parent_phone,secondary_parent_phone,avatar_url,approval_status,is_active&limit=20`,
      { headers: buildSupabaseServerHeaders(), cache: "no-store" }
    );

    if (queryRes.status === 400) {
      const legacyOr = [`parent_phone.eq.${safePhone}`, `phone.eq.${safePhone}`];
      queryRes = await fetch(
        `${SUPABASE_URL}/rest/v1/students?or=(${legacyOr.join(",")})&select=student_code,alt_numeric_code,full_name,grade_id,phone,parent_phone,avatar_url,approval_status,is_active&limit=20`,
        { headers: buildSupabaseServerHeaders(), cache: "no-store" }
      );
    }

    if (!queryRes.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر التحقق من البيانات في قاعدة البيانات حالياً." },
        { status: 502 }
      );
    }

    const rows = (await queryRes.json()) as ResetCandidateRow[];
    const matched = (Array.isArray(rows) ? rows : []).find((row) => {
      if (
        row.approval_status === "rejected" ||
        row.approval_status === "pending" ||
        row.is_active === false
      ) {
        return false;
      }
      if (row.grade_id !== gradeId) return false;
      const sim = computeCrossScriptNameSimilarity(fullNameAr, row.full_name);
      const tokenCount = row.full_name.trim().split(/\s+/).filter(Boolean).length;
      if (sim.fullSim >= 0.72 || sim.isTokenSubset || sim.isCrossScriptMatch) return true;
      return tokenCount < 2 && sim.firstTokenSim >= 0.85;
    });

    if (!matched) {
      return NextResponse.json(
        {
          success: false,
          error:
            "لم نجد حساباً يطابق (الاسم + رقم ولي الأمر + الصف الدراسي). تأكد من البيانات أو أرسل طلباً للمعلم.",
        },
        { status: 404 }
      );
    }

    const tempPin = "000000";
    const digest = await hashStudentPinPbkdf2(tempPin);
    const nowIso = new Date().toISOString();

    let patchRes = await fetch(
      `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(matched.student_code)}`,
      {
        method: "PATCH",
        headers: buildSupabaseServerHeaders("return=minimal"),
        body: JSON.stringify({
          pin_hash: digest.pinHash,
          pin_salt: digest.pinSalt,
          pin_code: null,
          must_rotate_pin: true,
          updated_at: nowIso,
        }),
      }
    );

    if (patchRes.status === 400) {
      patchRes = await fetch(
        `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(matched.student_code)}`,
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
        { success: false, error: "تعذر إعادة تعيين الرمز السري حالياً." },
        { status: 502 }
      );
    }

    const altNumericCode =
      matched.alt_numeric_code || matched.student_code.replace(/^MATH-/i, "");

    // Always store an approved reset record so student-login enforces rotation
    // even before the `must_rotate_pin` column migration is applied.
    await upsertStudentPinResetRequestServer({
      studentCode: matched.student_code,
      altNumericCode,
      fullNameAr: matched.full_name,
      phone: matched.parent_phone || matched.phone || phone,
      gradeId: matched.grade_id,
      status: "approved",
      requestedAtIso: nowIso,
      approvedAtIso: nowIso,
    });

    if (matched.approval_status !== "pending") {
      await mirrorApprovedMathStudentToNexus({
        studentCode: matched.student_code,
        fullNameAr: matched.full_name,
        gradeId: matched.grade_id,
        phone: matched.phone,
        parentPhone: matched.parent_phone || matched.phone,
        pinHash: digest.pinHash,
        pinSalt: digest.pinSalt,
        avatarUrl: matched.avatar_url,
        mustRotatePin: true,
        isActive: true,
      }).catch(() => {});
    }

    const resetToken = await createPinResetToken(matched.student_code);
    return NextResponse.json({
      success: true,
      tempPin,
      resetToken,
      student: {
        studentCode: matched.student_code,
        altNumericCode,
        fullNameAr: matched.full_name,
        gradeId: matched.grade_id,
      },
      message:
        "تم إعادة تعيين كلمة السر مؤقتاً إلى (000000). سجّل الدخول بها الآن وسيُطلب منك اختيار رقم سري قوي جديد فوراً.",
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع أثناء إعادة تعيين كلمة السر." },
      { status: 500 }
    );
  }
}
