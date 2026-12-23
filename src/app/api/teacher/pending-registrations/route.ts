/**
 * @file route.ts
 * @description نقطة إدارة طلبات تسجيل الطلاب المعلقة على موقع الرياضيات (`/api/teacher/pending-registrations`):
 * مخصصة للمعلم المالك فقط؛ عند القبول يُفعّل الطالب في الموقع ويُنسخ تلقائياً إلى تطبيقي الإدارة والطالب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 140 سطراً).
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
  readonly pin_hash?: string | null;
  readonly pin_salt?: string | null;
  readonly avatar_url?: string | null;
  readonly created_at: string;
}

async function fetchPendingStudents(): Promise<PendingStudentDbRow[]> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/students?approval_status=eq.pending&select=student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,created_at&order=created_at.desc&limit=100`,
    { headers: buildSupabaseServerHeaders(), cache: "no-store" }
  );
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
      const pendingRes = await fetch(
        `${SUPABASE_URL}/rest/v1/students?approval_status=eq.pending&select=student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,parent_phone,pin_hash,pin_salt,avatar_url,created_at&limit=100`,
        { headers: buildSupabaseServerHeaders(), cache: "no-store" }
      );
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

    const rowRes = await fetch(
      `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(studentCode)}&select=student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,phone,parent_phone,pin_hash,pin_salt,avatar_url,created_at&limit=1`,
      { headers: buildSupabaseServerHeaders(), cache: "no-store" }
    );
    const matched = rowRes.ok ? ((await rowRes.json()) as PendingStudentDbRow[]) : [];
    const target = matched[0];
    if (!target) {
      return NextResponse.json(
        { success: false, error: "الطالب غير موجود." },
        { status: 404 }
      );
    }

    const nextStatus = action === "approve" ? "approved" : "rejected";
    const patchRes = await fetch(
      `${SUPABASE_URL}/rest/v1/students?student_code=eq.${encodeURIComponent(studentCode)}`,
      {
        method: "PATCH",
        headers: buildSupabaseServerHeaders("return=minimal"),
        body: JSON.stringify({
          approval_status: nextStatus,
          is_active: action === "approve",
          updated_at: new Date().toISOString(),
        }),
      }
    );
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
        fullNameAr: target.full_name,
        gradeId: target.grade_id,
        phone: target.phone,
        parentPhone: target.parent_phone,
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
