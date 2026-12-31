/**
 * @file route.ts
 * @description نقطة حفظ حالة المنصة السحابية للمعلم المالك فقط (`/api/teacher/ssot-state`):
 * تستبدل الكتابة المباشرة من المتصفح بمفتاح `anon` وتتحقق من جلسة المعلم الموقّعة قبل الحفظ.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import { readCookieFromRequest } from "@/core/auth/exam-server-supabase-helper";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

const WRITABLE_TEACHER_KEYS = new Set([
  "owner_ssot",
  "vault_archive_v2",
  "curriculum_units_ssot",
  "published_remedial_worksheets_v1",
  "remedial_lesson_review_state_v1",
  "weakness_remediation_badges_v1",
  "saved_figures_library_v1",
]);

export async function POST(req: Request) {
  try {
    const isTeacher = await verifyTeacherSessionToken(
      readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME)
    );
    if (!isTeacher) {
      return NextResponse.json(
        { success: false, error: "غير مصرح بتعديل إعدادات المنصة إلا للمعلم المالك." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      key?: string;
      payload?: unknown;
    };
    const key = (body.key || "").trim();
    if (!key || !WRITABLE_TEACHER_KEYS.has(key)) {
      return NextResponse.json(
        { success: false, error: "مفتاح الحفظ غير مسموح به." },
        { status: 403 }
      );
    }
    if (body.payload === undefined || body.payload === null || typeof body.payload !== "object") {
      return NextResponse.json(
        { success: false, error: "بيانات الحفظ غير صالحة." },
        { status: 400 }
      );
    }

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?on_conflict=id`,
      {
        method: "POST",
        headers: buildSupabaseServerHeaders("resolution=merge-duplicates,return=minimal"),
        body: JSON.stringify({
          id: key,
          identity_json: body.payload,
          updated_at: new Date().toISOString(),
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر حفظ البيانات في قاعدة البيانات حالياً." },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع أثناء الحفظ." },
      { status: 500 }
    );
  }
}
