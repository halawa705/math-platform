/**
 * @file route.ts
 * @description نقطة تسجيل طالب جديد على الخادم (`/api/auth/student-register`):
 * - تطبّق نفس حقول التسجيل الكاملة في `academy_nexus` (الاسم، النوع، الصف، المجموعة المطلوبة، هاتف ولي الأمر، هاتف إضافي، هاتف الطالب، الرقم السري).
 * - تمنع التكرار عبر الفلتر القوي (عربي عميق + إنجليزي/صوتي + أرقام الهواتف) مع حفظ دعم الإخوة والتوائم.
 * - تصدر كوكي `HttpOnly` محمياً لمدة ٩٠ يوماً عند التفعيل الفوري بكود الدعوة.
 */

import { NextResponse } from "next/server";
import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  createStudentSessionToken,
  STUDENT_AUTH_COOKIE_MAX_AGE,
  STUDENT_AUTH_COOKIE_NAME,
} from "@/core/auth/student-auth-server-ssot";
import { markStudentsAsSiblingsServer } from "@/core/auth/exam-attempt-state-server-store";
import {
  evaluateStudentDuplicateMatch,
  isValidEgyptianMobileNumber,
  MAX_SIBLINGS_PER_PARENT_PHONE,
  normalizeDeepArabicName,
  normalizeEgyptianPhoneStrict,
  toCrossScriptPhoneticSkeleton,
  type ExistingStudentForDedup,
} from "@/core/auth/student-strong-deduplication-filter";
import { sanitizePostgrestFilterValue } from "@/core/auth/postgrest-filter-value-sanitizer";
import {
  checkAuthRateLimit,
  extractRequestClientIp,
} from "@/core/auth/simple-auth-rate-limiter";
import { hashStudentPinPbkdf2 } from "@/core/auth/pbkdf2-student-pin-codec";
import { mirrorApprovedMathStudentToNexus } from "@/core/integrations/nexus-owner-student-mirror-helper";
import { sendOwnerTelegramPendingRegistrationAlert } from "@/core/notifications/owner-telegram-registration-alert-sender";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

function sbHeaders(prefer?: string): Record<string, string> {
  return buildSupabaseServerHeaders(prefer);
}

async function generateUniqueSixDigitCode(): Promise<{
  readonly altNumericCode: string;
  readonly studentCode: string;
}> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const num = Math.floor(100000 + Math.random() * 900000);
    const altNumericCode = String(num);
    const studentCode = `MATH-${altNumericCode}`;
    try {
      const checkRes = await fetch(
        `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(studentCode)}&select=student_code&limit=1`,
        { headers: sbHeaders(), cache: "no-store" }
      );
      if (checkRes.ok) {
        const rows = (await checkRes.json()) as Array<{ student_code: string }>;
        if (!Array.isArray(rows) || rows.length === 0) {
          return { altNumericCode, studentCode };
        }
      } else {
        return { altNumericCode, studentCode };
      }
    } catch {
      return { altNumericCode, studentCode };
    }
  }
  const fallbackNum = String(Date.now()).slice(-6);
  return { altNumericCode: fallbackNum, studentCode: `MATH-${fallbackNum}` };
}

async function fetchExistingStudentsForDedup(
  phones: readonly string[],
  gradeId: string
): Promise<ExistingStudentForDedup[]> {
  const filters: string[] = [`grade_id.eq.${sanitizePostgrestFilterValue(gradeId)}`];
  for (const p of phones) {
    const sp = sanitizePostgrestFilterValue(p);
    if (!sp) continue;
    filters.push(`phone.eq.${sp}`);
    filters.push(`parent_phone.eq.${sp}`);
    filters.push(`secondary_parent_phone.eq.${sp}`);
  }
  const fullRes = await fetch(
    `${SUPABASE_URL}/rest/v1/students?or=(${filters.join(",")})&select=student_code,alt_numeric_code,full_name,grade_id,phone,parent_phone,secondary_parent_phone,approval_status&limit=500`,
    { headers: sbHeaders(), cache: "no-store" }
  );
  if (fullRes.ok) {
    const rows = (await fullRes.json()) as ExistingStudentForDedup[];
    return Array.isArray(rows) ? rows : [];
  }

  // Fallback before SQL migration adds secondary_parent_phone
  const legacyFilters = [`grade_id.eq.${sanitizePostgrestFilterValue(gradeId)}`];
  for (const p of phones) {
    const sp = sanitizePostgrestFilterValue(p);
    if (!sp) continue;
    legacyFilters.push(`phone.eq.${sp}`);
    legacyFilters.push(`parent_phone.eq.${sp}`);
  }
  const legRes = await fetch(
    `${SUPABASE_URL}/rest/v1/students?or=(${legacyFilters.join(",")})&select=student_code,alt_numeric_code,full_name,grade_id,phone,parent_phone,approval_status&limit=500`,
    { headers: sbHeaders(), cache: "no-store" }
  );
  if (!legRes.ok) return [];
  const rows = (await legRes.json()) as ExistingStudentForDedup[];
  return Array.isArray(rows) ? rows : [];
}

export async function POST(request: Request) {
  try {
    const ip = extractRequestClientIp(request);
    const limit = checkAuthRateLimit({
      bucketKey: `student-register:${ip}`,
      maxAttempts: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: "تم إرسال عدة طلبات تسجيل. انتظر قليلاً ثم حاول مجدداً." },
        { status: 429 }
      );
    }
    const body = (await request.json()) as {
      fullNameAr?: string;
      isFemale?: boolean;
      parentPhone?: string;
      secondaryParentPhone?: string;
      studentPhone?: string;
      preferredGroupId?: string;
      preferredGroupNameAr?: string;
      passwordPin?: string;
      gradeId?: string;
      inviteCode?: string;
      isSiblingAccount?: boolean;
    };

    const fullName = (body.fullNameAr || "").trim();
    const isFemale = Boolean(body.isFemale);
    const gradeId = (body.gradeId || "prep-3").trim();
    const preferredGroupId = (body.preferredGroupId || "").trim();
    const preferredGroupNameAr = (body.preferredGroupNameAr || "").trim();
    const rawParent = (body.parentPhone || body.studentPhone || "").trim();
    const parentPhone = normalizeEgyptianPhoneStrict(rawParent);
    const rawSec = (body.secondaryParentPhone || "").trim();
    const secondaryParentPhone = rawSec ? normalizeEgyptianPhoneStrict(rawSec) : "";
    const rawStu = (body.studentPhone || "").trim();
    const studentPhone = rawStu ? normalizeEgyptianPhoneStrict(rawStu) : "";
    const pin = (body.passwordPin || "").trim();

    if (fullName.length < 5) {
      return NextResponse.json(
        { success: false, error: "يرجى كتابة اسم الطالب ثلاثياً بوضوح." },
        { status: 400 }
      );
    }
    if (!isValidEgyptianMobileNumber(parentPhone)) {
      return NextResponse.json(
        { success: false, error: "يرجى إدخال رقم هاتف ولي الأمر بشكل صحيح (11 رقم مصري يبدأ بـ 01)." },
        { status: 400 }
      );
    }
    if (secondaryParentPhone && !isValidEgyptianMobileNumber(secondaryParentPhone)) {
      return NextResponse.json(
        { success: false, error: "رقم هاتف ولي الأمر الإضافي غير صحيح (11 رقم مصري)." },
        { status: 400 }
      );
    }
    if (studentPhone && !isValidEgyptianMobileNumber(studentPhone)) {
      return NextResponse.json(
        { success: false, error: "رقم هاتف الطالب غير صحيح (11 رقم مصري)." },
        { status: 400 }
      );
    }
    if (!/^[0-9]{4,6}$/.test(pin)) {
      return NextResponse.json(
        { success: false, error: "يرجى اختيار رقم سري مكون من 4 إلى 6 أرقام." },
        { status: 400 }
      );
    }

    const phonesToCheck = [...new Set([parentPhone, secondaryParentPhone, studentPhone].filter(Boolean))];
    const existingRows = await fetchExistingStudentsForDedup(phonesToCheck, gradeId);
    const dedup = evaluateStudentDuplicateMatch(
      {
        fullNameAr: fullName,
        gradeId,
        parentPhone,
        secondaryParentPhone,
        studentPhone,
        isSiblingAccount: Boolean(body.isSiblingAccount),
      },
      existingRows
    );

    if (dedup.kind === "duplicate_person") {
      return NextResponse.json(
        {
          success: false,
          code: "ALREADY_REGISTERED_DUPLICATE",
          error: `${dedup.reasonAr} يمكنك تسجيل الدخول بحسابك الموجود أو إعادة تعيين كلمة السر مؤقتاً إلى (000000).`,
        },
        { status: 409 }
      );
    }
    if (dedup.kind === "needs_sibling_flag") {
      return NextResponse.json(
        {
          success: false,
          code: "DUPLICATE_PHONE_NEEDS_SIBLING_FLAG",
          existingCount: dedup.existingCount,
          error:
            "رقم هاتف ولي الأمر مسجل لطالب آخر بالفعل. إذا كنتما إخوة أو توأم، فعّل خيار «تسجيل أخ / أخت على نفس الرقم» واكتب اسمك الثلاثي المختلف.",
        },
        { status: 409 }
      );
    }
    if (dedup.kind === "max_siblings_exceeded") {
      return NextResponse.json(
        {
          success: false,
          error: `تم الوصول للحد الأقصى لحسابات الإخوة على نفس رقم ولي الأمر (${MAX_SIBLINGS_PER_PARENT_PHONE} إخوة).`,
        },
        { status: 409 }
      );
    }

    const isSibling = dedup.kind === "allowed_sibling";
    const { altNumericCode, studentCode } = await generateUniqueSixDigitCode();
    const gradeObj = EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === gradeId);
    const gradeNameAr = gradeObj?.nameArabic || "الصف الثالث الإعدادي";
    const nowIso = new Date().toISOString();
    const digest = await hashStudentPinPbkdf2(pin);
    const primaryPhoneStored = studentPhone || parentPhone;

    let configuredInviteCode = "";
    try {
      const cfgRes = await fetch(
        `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.owner_ssot&select=identity_json&limit=1`,
        { headers: sbHeaders(), cache: "no-store" }
      );
      if (cfgRes.ok) {
        const cfgRows = (await cfgRes.json()) as Array<{
          identity_json?: { registrationInviteCode?: string };
        }>;
        configuredInviteCode = (
          cfgRows[0]?.identity_json?.registrationInviteCode || ""
        )
          .trim()
          .toUpperCase();
      }
    } catch {
      configuredInviteCode = "";
    }

    const suppliedInvite = (body.inviteCode || "").trim().toUpperCase();
    const autoApproved =
      configuredInviteCode.length > 0 && suppliedInvite === configuredInviteCode;
    const approvalStatus: "approved" | "pending" = autoApproved
      ? "approved"
      : "pending";
    const registrationSource: "invite_code" | "website" = autoApproved
      ? "invite_code"
      : "website";

    let insertRes = await fetch(`${SUPABASE_URL}/rest/v1/students`, {
      method: "POST",
      headers: sbHeaders("return=minimal"),
      body: JSON.stringify({
        student_code: studentCode,
        alt_numeric_code: altNumericCode,
        full_name: fullName,
        normalized_name_ar: normalizeDeepArabicName(fullName),
        phonetic_name_key: toCrossScriptPhoneticSkeleton(fullName),
        is_female: isFemale,
        grade_id: gradeId,
        grade_name_ar: gradeNameAr,
        phone: primaryPhoneStored,
        parent_phone: parentPhone,
        secondary_parent_phone: secondaryParentPhone,
        preferred_group_id: preferredGroupId,
        preferred_group_name_ar: preferredGroupNameAr,
        pin_hash: digest.pinHash,
        pin_salt: digest.pinSalt,
        must_rotate_pin: false,
        approval_status: approvalStatus,
        registration_source: registrationSource,
        is_active: autoApproved,
        created_at: nowIso,
        updated_at: nowIso,
      }),
    });

    if (insertRes.status === 400) {
      // Backwards-compatible fallback before SQL migration runs in Supabase.
      insertRes = await fetch(`${SUPABASE_URL}/rest/v1/students`, {
        method: "POST",
        headers: sbHeaders("return=minimal"),
        body: JSON.stringify({
          student_code: studentCode,
          alt_numeric_code: altNumericCode,
          full_name: fullName,
          grade_id: gradeId,
          grade_name_ar: gradeNameAr,
          phone: primaryPhoneStored,
          parent_phone: parentPhone,
          pin_hash: digest.pinHash,
          pin_salt: digest.pinSalt,
          approval_status: approvalStatus,
          registration_source: registrationSource,
          is_active: autoApproved,
          created_at: nowIso,
          updated_at: nowIso,
        }),
      });
    }

    if (!insertRes.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر تسجيل الطالب في السحابة حالياً." },
        { status: 502 }
      );
    }

    if (isSibling) {
      await markStudentsAsSiblingsServer([
        studentCode,
        ...dedup.existingSiblingCodes,
      ]);
    }

    if (autoApproved) {
      await mirrorApprovedMathStudentToNexus({
        studentCode,
        fullNameAr: fullName,
        gradeId,
        phone: primaryPhoneStored,
        parentPhone,
        secondaryParentPhone,
        isFemale,
        enrolledGroupIds: preferredGroupId ? [preferredGroupId] : [],
        pinHash: digest.pinHash,
        pinSalt: digest.pinSalt,
        isActive: true,
      });
    }

    const createdStudent = {
      id: `student-${Date.now()}`,
      studentCode,
      altNumericCode,
      fullNameAr: fullName,
      studentPhone: primaryPhoneStored,
      parentPhone,
      passwordPin: "",
      gradeId,
      gradeNameAr,
      approvalStatus,
      isSibling,
      createdAtIso: nowIso,
    };

    if (!autoApproved) {
      await sendOwnerTelegramPendingRegistrationAlert({
        fullNameAr: fullName,
        gradeNameAr,
        phone: parentPhone,
        studentPhone,
        isFemale,
        preferredGroupNameAr,
        altNumericCode,
        isSibling,
      }).catch(() => false);
      return NextResponse.json(
        {
          success: true,
          pendingApproval: true,
          message:
            "تم إرسال طلب تسجيلك بنجاح! سيُفعَّل حسابك في الموقع والتطبيق فور موافقة أ/ إسلام حلاوة واستكمال بيانات المجموعة.",
          student: createdStudent,
        },
        { status: 201 }
      );
    }

    const token = await createStudentSessionToken(
      createdStudent.studentCode,
      createdStudent.gradeId,
      { fullNameAr: fullName, isSibling }
    );

    const response = NextResponse.json({
      success: true,
      pendingApproval: false,
      student: createdStudent,
    });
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
      { success: false, error: "حدث خطأ غير متوقع أثناء تسجيل الطالب." },
      { status: 500 }
    );
  }
}
