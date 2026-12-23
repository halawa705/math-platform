/**
 * @file route.ts
 * @description نقطة عامة آمنة لجلب روابط صور الطلاب فقط (`student_code -> avatar_url`) لقاعة المتميزين والبوابة
 * عبر الدالة المحمية `get_student_public_avatars` بدون كشف أي بيانات شخصية (Zero PII).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 65 سطراً).
 */

import { NextResponse } from "next/server";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const rawCodes = (url.searchParams.get("codes") || "").trim();
    if (!rawCodes) {
      return NextResponse.json({ success: true, avatars: {} });
    }
    const codes = Array.from(
      new Set(
        rawCodes
          .split(",")
          .map((c) => c.trim())
          .filter((c) => c.length > 0 && c.length <= 64)
          .slice(0, 60)
      )
    );
    if (codes.length === 0) {
      return NextResponse.json({ success: true, avatars: {} });
    }

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/rpc/get_student_public_avatars`,
      {
        method: "POST",
        headers: buildSupabaseServerHeaders(),
        body: JSON.stringify({ p_student_codes: codes }),
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return NextResponse.json({ success: true, avatars: {} });
    }

    const rows = (await res.json()) as Array<{
      student_code?: string;
      avatar_url?: string;
    }>;
    const avatars: Record<string, string> = {};
    if (Array.isArray(rows)) {
      for (const r of rows) {
        if (r.student_code && r.avatar_url) {
          avatars[r.student_code.toUpperCase()] = r.avatar_url;
        }
      }
    }
    return NextResponse.json({ success: true, avatars });
  } catch {
    return NextResponse.json({ success: true, avatars: {} });
  }
}
