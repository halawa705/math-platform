/**
 * @file route.ts
 * @description نقطة رفع صورة الطالب الآمنة إلى مخزن Supabase الموحد (`student-avatars`) من تطبيقي الطالب والإدارة:
 * تتحقق أولاً من صلاحية `sessionToken` عبر `nexus_validate_session_token` ثم ترفع الصورة وتحدّث رابطها في التطبيق والموقع معاً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 140 سطراً).
 */

import { NextResponse } from "next/server";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import {
  buildSupabaseServerHeaders,
  resolveSupabaseServerKey,
} from "@/core/supabase/supabase-server-auth-headers";

const MAX_AVATAR_BYTES = 524288; // 512 KB

interface ValidatedSessionResult {
  readonly valid?: boolean;
  readonly academyId?: string;
  readonly role?: string;
  readonly entityId?: string;
  readonly siblingIds?: readonly string[];
}

function sanitizePathSegment(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80) || "item";
}

function buildStorageUploadHeaders(contentType: string): Record<string, string> {
  const key = resolveSupabaseServerKey();
  const isNewSecretKey = key.startsWith("sb_secret_");
  return {
    apikey: key,
    ...(isNewSecretKey ? {} : { Authorization: `Bearer ${key}` }),
    "Content-Type": contentType,
    "x-upsert": "true",
  };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      sessionToken?: string;
      academyId?: string;
      studentId?: string;
      studentCode?: string;
      imageBase64?: string;
      mimeType?: string;
    };

    const sessionToken = (body.sessionToken || "").trim();
    const academyId = (body.academyId || "").trim();
    const studentId = (body.studentId || "").trim();
    const studentCode = (body.studentCode || "").trim();
    const rawBase64 = (body.imageBase64 || "").replace(/^data:image\/\w+;base64,/, "").trim();

    if (!sessionToken || !academyId || !studentId || !rawBase64) {
      return NextResponse.json(
        { success: false, error: "بيانات رفع الصورة غير مكتملة." },
        { status: 400 }
      );
    }

    const validateRes = await fetch(
      `${SUPABASE_URL}/rest/v1/rpc/nexus_validate_session_token`,
      {
        method: "POST",
        headers: buildSupabaseServerHeaders(),
        body: JSON.stringify({ p_session_token: sessionToken }),
        cache: "no-store",
      }
    );
    if (!validateRes.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر التحقق من جلسة المستخدم." },
        { status: 502 }
      );
    }
    const sess = (await validateRes.json()) as ValidatedSessionResult;
    if (!sess.valid || sess.academyId !== academyId) {
      return NextResponse.json(
        { success: false, error: "جلسة غير صالحة أو منتهية." },
        { status: 401 }
      );
    }

    const siblings = Array.isArray(sess.siblingIds) ? sess.siblingIds : [];
    const allowed =
      sess.role === "admin" ||
      sess.role === "accountant" ||
      (sess.role === "student" &&
        (sess.entityId === studentId || siblings.includes(studentId)));
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: "غير مصرح بتغيير صورة هذا الطالب." },
        { status: 403 }
      );
    }

    const bytes = Buffer.from(rawBase64, "base64");
    if (bytes.length === 0 || bytes.length > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { success: false, error: "حجم الصورة يجب ألا يتجاوز 512 كيلوبايت." },
        { status: 400 }
      );
    }

    const allowedMimes = new Set(["image/jpeg", "image/png", "image/webp"]);
    const contentType =
      body.mimeType && allowedMimes.has(body.mimeType) ? body.mimeType : "image/jpeg";
    const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
    const fileName = sanitizePathSegment(studentCode || studentId);
    const objectPath = `${sanitizePathSegment(academyId)}/${fileName}.${ext}`;

    const uploadRes = await fetch(
      `${SUPABASE_URL}/storage/v1/object/student-avatars/${objectPath}`,
      {
        method: "POST",
        headers: buildStorageUploadHeaders(contentType),
        body: bytes,
      }
    );
    if (!uploadRes.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر رفع الصورة إلى المخزن السحابي." },
        { status: 502 }
      );
    }

    const publicAvatarUrl = `${SUPABASE_URL}/storage/v1/object/public/student-avatars/${objectPath}?v=${Date.now()}`;
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/nexus_update_student_avatar_url`, {
      method: "POST",
      headers: buildSupabaseServerHeaders(),
      body: JSON.stringify({
        p_academy_id: academyId,
        p_student_id: studentId,
        p_student_code: studentCode || studentId,
        p_avatar_url: publicAvatarUrl,
        p_session_token: sessionToken,
      }),
    });

    return NextResponse.json({ success: true, avatarUrl: publicAvatarUrl });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ أثناء تحديث صورة الطالب." },
      { status: 500 }
    );
  }
}
