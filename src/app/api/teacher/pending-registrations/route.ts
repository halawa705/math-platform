/**
 * @file route.ts
 * @description نقطة إدارة طلبات تسجيل الطلاب المعلقة على موقع الرياضيات (`/api/teacher/pending-registrations`):
 * تُعيد كامل بيانات الطالب، وعند الموافقة تُكمل بياناته المالية والمجموعات وتنسخه تلقائياً إلى تطبيقي الإدارة والطالب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 280 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import { readCookieFromRequest } from "@/core/auth/exam-server-supabase-helper";
import { mirrorApprovedMathStudentToNexus } from "@/core/integrations/nexus-owner-student-mirror-helper";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

export const dynamic = "force-dynamic";

interface PendingStudentDbRow {
  readonly student_code: string;
  readonly alt_numeric_code?: string | null;
  readonly full_name: string;
  readonly grade_id: string;
  readonly grade_name_ar?: string | null;
  readonly phone?: string | null;
  readonly parent_phone?: string | null;
  readonly secondary_parent_phone?: string | null;
  readonly is_female?: boolean | null;
  readonly preferred_group_id?: string | null;
  readonly preferred_group_name_ar?: string | null;
  readonly notes_ar?: string | null;
  readonly pin_hash?: string | null;
  readonly pin_salt?: string | null;
  readonly avatar_url?: string | null;
  readonly created_at: string;
}

interface ApprovalCompletionInput {
  readonly fullNameAr?: string;
  readonly gradeId?: string;
  readonly isFemale?: boolean;
  readonly parentPhone?: string;
  readonly secondaryParentPhone?: string;
  readonly studentPhone?: string;
  readonly enrolledGroupIds?: string[];
  readonly pricingModeName?: string;
  readonly customDiscountPiastres?: number;
  readonly discountBearerName?: string;
  readonly missedSessionsAtJoin?: number;
  readonly monthlyPackageCapacity?: number;
  readonly monthlyPackageRemainingSessions?: number;
  readonly notesAr?: string;
}

async function fetchPendingStudents(): Promise<PendingStudentDbRow[]> {
  let res = await fetch(
    `${SUPABASE_URL}/rest/v1/students?approval_status=eq.pending&select=student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,parent_phone,secondary_parent_phone,is_female,preferred_group_id,preferred_group_name_ar,notes_ar,created_at&order=created_at.desc&limit=100`,
    { headers: buildSupabaseServerHeaders(), cache: "no-store" }
  );
  if (res.status === 400) {
    res = await fetch(
      `${SUPABASE_URL}/rest/v1/students?approval_status=eq.pending&select=student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,parent_phone,created_at&order=created_at.desc&limit=100`,
      { headers: buildSupabaseServerHeaders(), cache: "no-store" }
    );
  }
  if (!res.ok) return [];
  const rows = (await res.json()) as PendingStudentDbRow[];
  return Array.isArray(rows) ? rows : [];
}

function mapPublicPending(rows: readonly PendingStudentDbRow[]) {
  return rows.map((r) => ({
    studentCode: r.student_code,
    altNumericCode: r.alt_numeric_code || r.student_code.replace(/^MATH-/i, ""),
    fullNameAr: r.full_name,
    gradeId: r.grade_id,
    gradeNameAr: r.grade_name_ar || r.grade_id,
    phone: r.phone || "",
    studentPhone: r.phone || "",
    parentPhone: r.parent_phone || r.phone || "",
    secondaryParentPhone: r.secondary_parent_phone || "",
    isFemale: Boolean(r.is_female),
    preferredGroupId: r.preferred_group_id || "",
    preferredGroupNameAr: r.preferred_group_name_ar || "",
    notesAr: r.notes_ar || "",
    createdAtIso: r.created_at,
  }));
}

async function isAuthorizedTeacher(req: Request): Promise<boolean> {
  return verifyTeacherSessionToken(
    readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME)
  );
}

export async function GET(req: Request) {
  if (!(await isAuthorizedTeacher(req))) {
    return NextResponse.json(
      { success: false, error: "مخصص للمعلم المالك فقط." },
      { status: 401 }
    );
  }
  const rows = await fetchPendingStudents();
  return NextResponse.json({ success: true, requests: mapPublicPending(rows) });
}

export async function POST(req: Request) {
  if (!(await isAuthorizedTeacher(req))) {
    return NextResponse.json(
      { success: false, error: "مخصص للمعلم المالك فقط." },
      { status: 401 }
    );
  }
  try {
    const body = (await req.json()) as {
      studentCode?: string;
      action?: "approve" | "reject" | "approve_all";
      completion?: ApprovalCompletionInput;
    };
    const studentCode = (body.studentCode || "").trim();
    const action = body.action;
    if (
      action !== "approve_all" &&
      (!studentCode || (action !== "approve" && action !== "reject"))
    ) {
      return NextResponse.json(
        { success: false, error: "بيانات الطلب غير مكتملة." },
        { status: 400 }
      );
    }

    if (action === "approve_all") {
      let pendingRes = await fetch(
        `${SUPABASE_URL}/rest/v1/students?approval_status=eq.pending&select=student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,parent_phone,secondary_parent_phone,is_female,preferred_group_id,preferred_group_name_ar,notes_ar,pin_hash,pin_salt,avatar_url,created_at&limit=100`,
        { headers: buildSupabaseServerHeaders(), cache: "no-store" }
      );
      if (pendingRes.status === 400) {
        pendingRes = await fetch(
          `${SUPABASE_URL}/rest/v1/students?approval_status=eq.pending&select=student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,parent_phone,pin_hash,pin_salt,avatar_url,created_at&limit=100`,
          { headers: buildSupabaseServerHeaders(), cache: "no-store" }
        );
      }
      const pendingRows = pendingRes.ok
        ? ((await pendingRes.json()) as PendingStudentDbRow[])
        : [];
      if (pendingRows.length === 0) {
        return NextResponse.json({
          success: true,
          action,
          approvedCount: 0,
          mirroredCount: 0,
          requests: [],
        });
      }
      const patchAllRes = await fetch(
        `${SUPABASE_URL}/rest/v1/students?approval_status=eq.pending`,
        {
          method: "PATCH",
          headers: buildSupabaseServerHeaders("return=minimal"),
          body: JSON.stringify({
            approval_status: "approved",
            is_active: true,
            updated_at: new Date().toISOString(),
          }),
        }
      );
      if (!patchAllRes.ok) {
        return NextResponse.json(
          { success: false, error: "تعذر اعتماد الطلبات في السحابة." },
          { status: 502 }
        );
      }
      let mirroredCount = 0;
      for (const target of pendingRows) {
        const mirror = await mirrorApprovedMathStudentToNexus({
          studentCode: target.student_code,
          fullNameAr: target.full_name,
          gradeId: target.grade_id,
          phone: target.phone,
          parentPhone: target.parent_phone,
          secondaryParentPhone: target.secondary_parent_phone,
          isFemale: Boolean(target.is_female),
          enrolledGroupIds: target.preferred_group_id ? [target.preferred_group_id] : [],
          notesAr: target.notes_ar || undefined,
          pinHash: target.pin_hash,
          pinSalt: target.pin_salt,
          avatarUrl: target.avatar_url,
          isActive: true,
        });
        if (mirror.mirrored) mirroredCount += 1;
      }
      const remaining = await fetchPendingStudents();
      return NextResponse.json({
        success: true,
        action,
        approvedCount: pendingRows.length,
        mirroredCount,
        requests: mapPublicPending(remaining),
      });
    }

    let rowRes = await fetch(
      `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(studentCode)}&select=student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,parent_phone,secondary_parent_phone,is_female,preferred_group_id,preferred_group_name_ar,notes_ar,pin_hash,pin_salt,avatar_url,created_at&limit=1`,
      { headers: buildSupabaseServerHeaders(), cache: "no-store" }
    );
    if (rowRes.status === 400) {
      rowRes = await fetch(
        `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(studentCode)}&select=student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,parent_phone,pin_hash,pin_salt,avatar_url,created_at&limit=1`,
        { headers: buildSupabaseServerHeaders(), cache: "no-store" }
      );
    }
    const matched = rowRes.ok ? ((await rowRes.json()) as PendingStudentDbRow[]) : [];
    const target = matched[0];
    if (!target) {
      return NextResponse.json(
        { success: false, error: "الطالب غير موجود." },
        { status: 404 }
      );
    }

    const c = body.completion;
    const nextName = (c?.fullNameAr || target.full_name).trim();
    const nextGrade = (c?.gradeId || target.grade_id).trim();
    const nextIsFemale = c?.isFemale ?? Boolean(target.is_female);
    const nextParent = (c?.parentPhone || target.parent_phone || target.phone || "").trim();
    const nextSec = (c?.secondaryParentPhone ?? target.secondary_parent_phone ?? "").trim();
    const nextStuPhone = (c?.studentPhone ?? target.phone ?? "").trim();
    const nextGroupIds =
      Array.isArray(c?.enrolledGroupIds) && c.enrolledGroupIds.length > 0
        ? c.enrolledGroupIds
        : target.preferred_group_id
          ? [target.preferred_group_id]
          : [];
    const nextPricingMode = c?.pricingModeName || "perSession";
    const nextDiscountPiastres = Math.max(0, c?.customDiscountPiastres ?? 0);
    const nextDiscountBearer = c?.discountBearerName || "proportionalBoth";
    const nextPkgCap = Math.max(1, Math.min(30, c?.monthlyPackageCapacity ?? 8));
    const nextPkgRem = Math.max(0, c?.monthlyPackageRemainingSessions ?? 0);
    const nextMissed = Math.max(0, c?.missedSessionsAtJoin ?? 0);
    const nextNotes = c?.notesAr ?? target.notes_ar ?? "";
    const nowIso = new Date().toISOString();

    const nextStatus = action === "approve" ? "approved" : "rejected";
    let patchRes = await fetch(
      `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(studentCode)}`,
      {
        method: "PATCH",
        headers: buildSupabaseServerHeaders("return=minimal"),
        body: JSON.stringify(
          action === "approve"
            ? {
                full_name: nextName,
                grade_id: nextGrade,
                is_female: nextIsFemale,
                parent_phone: nextParent,
                secondary_parent_phone: nextSec,
                phone: nextStuPhone || nextParent,
                pricing_mode_name: nextPricingMode,
                custom_discount_piastres: nextDiscountPiastres,
                discount_bearer_name: nextDiscountBearer,
                monthly_package_capacity: nextPkgCap,
                monthly_package_remaining_sessions: nextPkgRem,
                missed_sessions_at_join: nextMissed,
                notes_ar: nextNotes,
                approval_status: nextStatus,
                is_active: true,
                updated_at: nowIso,
              }
            : {
                approval_status: nextStatus,
                is_active: false,
                updated_at: nowIso,
              }
        ),
      }
    );

    if (patchRes.status === 400) {
      patchRes = await fetch(
        `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(studentCode)}`,
        {
          method: "PATCH",
          headers: buildSupabaseServerHeaders("return=minimal"),
          body: JSON.stringify({
            approval_status: nextStatus,
            is_active: action === "approve",
            updated_at: nowIso,
          }),
        }
      );
    }

    if (!patchRes.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر تحديث حالة الطالب في السحابة." },
        { status: 502 }
      );
    }

    let mirroredToApp = false;
    if (action === "approve") {
      const mirror = await mirrorApprovedMathStudentToNexus({
        studentCode: target.student_code,
        fullNameAr: nextName,
        gradeId: nextGrade,
        phone: nextStuPhone || nextParent,
        parentPhone: nextParent,
        secondaryParentPhone: nextSec,
        isFemale: nextIsFemale,
        enrolledGroupIds: nextGroupIds,
        pricingModeName: nextPricingMode,
        customDiscountPiastres: nextDiscountPiastres,
        discountBearerName: nextDiscountBearer,
        monthlyPackageCapacity: nextPkgCap,
        monthlyPackageRemainingSessions: nextPkgRem,
        notesAr: nextNotes,
        pinHash: target.pin_hash,
        pinSalt: target.pin_salt,
        avatarUrl: target.avatar_url,
        isActive: true,
      });
      mirroredToApp = mirror.mirrored;
    }

    const remaining = await fetchPendingStudents();
    return NextResponse.json({
      success: true,
      action,
      mirroredToApp,
      requests: mapPublicPending(remaining),
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع أثناء معالجة الطلب." },
      { status: 500 }
    );
  }
}
