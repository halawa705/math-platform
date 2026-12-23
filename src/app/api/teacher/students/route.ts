/**
 * @file route.ts
 * @description نقطة قراءة سجل الطلاب المسجلين على الخادم للمعلم المالك فقط (`/api/teacher/students`):
 * تتيح إغلاق قراءة جدول `students` نهائياً من المتصفح بالمفتاح العام دون تعطيل لوحة المعلم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 75 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import { readCookieFromRequest } from "@/core/auth/exam-server-supabase-helper";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

export const dynamic = "force-dynamic";

interface StudentDbRow {
  readonly id: string;
  readonly student_code: string;
  readonly alt_numeric_code?: string | null;
  readonly full_name: string;
  readonly grade_id: string;
  readonly grade_name_ar?: string | null;
  readonly avatar_url?: string | null;
  readonly approval_status?: string | null;
  readonly created_at: string;
}

export async function GET(req: Request) {
  try {
    const isTeacher = await verifyTeacherSessionToken(
      readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME)
    );
    if (!isTeacher) {
      return NextResponse.json(
        { success: false, error: "مخصص للمعلم المالك فقط." },
        { status: 401 }
      );
    }

    const url = new URL(req.url);
    const gradeId = (url.searchParams.get("gradeId") || "").trim();
    const gradeFilter = gradeId ? `grade_id=eq.${encodeURIComponent(gradeId)}&` : "";

    const [studentsRes, siblingRes] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/students?${gradeFilter}approval_status=eq.approved&select=id,student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,avatar_url,approval_status,created_at&order=created_at.asc`,
        { method: "GET", headers: buildSupabaseServerHeaders(), cache: "no-store" }
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.student_sibling_tags_v1&select=identity_json`,
        { method: "GET", headers: buildSupabaseServerHeaders(), cache: "no-store" }
      ),
    ]);

    if (!studentsRes.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر سحب سجل الطلاب من السحابة." },
        { status: 502 }
      );
    }

    const rows = (await studentsRes.json()) as StudentDbRow[];
    let siblingCodes: Record<string, boolean> = {};
    if (siblingRes.ok) {
      const sibRows = (await siblingRes.json()) as Array<{
        identity_json?: { siblingCodes?: Record<string, boolean> };
      }>;
      siblingCodes = sibRows[0]?.identity_json?.siblingCodes ?? {};
    }

    const students = (Array.isArray(rows) ? rows : [])
      .filter((r) => r.full_name && !r.full_name.includes("تجريبي"))
      .map((r) => ({
        id: r.id || `student-${r.student_code}`,
        studentCode: r.student_code,
        altNumericCode: r.alt_numeric_code || r.student_code.replace(/^MATH-/i, ""),
        fullNameAr: r.full_name,
        studentPhone: "",
        passwordPin: "",
        gradeId: r.grade_id,
        gradeNameAr: r.grade_name_ar || "",
        avatarUrl: r.avatar_url || "",
        approvalStatus: (r.approval_status as "pending" | "approved" | "rejected") || "approved",
        isSibling: Boolean(siblingCodes[r.student_code.toUpperCase()]),
        createdAtIso: r.created_at || new Date().toISOString(),
      }));

    return NextResponse.json({ success: true, students });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع أثناء سحب سجل الطلاب." },
      { status: 500 }
    );
  }
}
