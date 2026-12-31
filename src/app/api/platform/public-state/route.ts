/**
 * @file route.ts
 * @description نقطة قراءة آمنة ومُصفّاة لحالة المنصة المشتركة (`/api/platform/public-state`):
 * - تمنع كشف المفاتيح السرية أو أكواد الدخول الخفية أو رابط Drive لغير المعلم.
 * - تخفي الامتحانات والنماذج المحفوظة في الخزينة عن متصفح الطالب بالكامل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطراً).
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

const ALLOWED_KEYS = new Set([
  "owner_ssot",
  "vault_archive_v2",
  "curriculum_units_ssot",
  "published_remedial_worksheets_v1",
  "remedial_lesson_review_state_v1",
  "weakness_remediation_badges_v1",
  "saved_figures_library_v1",
]);

const TEACHER_ONLY_READ_KEYS = new Set([
  "saved_figures_library_v1",
  "remedial_lesson_review_state_v1",
  "weakness_remediation_badges_v1",
]);

function stripOwnerSecretsForPublic(raw: Record<string, unknown>): Record<string, unknown> {
  const {
    customSecretLoginCode: _a,
    stealthTriggerCodes: _b,
    registrationInviteCode: _c,
    googleDriveWebhookUrl: _d,
    notebookLmUrlsByGrade: _e,
    notebookLmUrlsByGradeTerm2: _f,
    ...safeIdentity
  } = raw;
  return safeIdentity;
}

function stripTeacherDocsFromVault(raw: Record<string, unknown>): Record<string, unknown> {
  const records = Array.isArray(raw.records) ? raw.records : [];
  const filtered = records
    .filter((item): item is Record<string, unknown> => {
      if (!item || typeof item !== "object") return false;
      const docKind = (item as Record<string, unknown>).docKind;
      return docKind !== "exam" && docKind !== "exam_forms";
    })
    .map((rec) => {
      const { externalDriveFileId: _fileId, ...safeRec } = rec;
      return safeRec;
    });
  return { ...raw, records: filtered };
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const key = (url.searchParams.get("key") || "").trim();
    if (!key || !ALLOWED_KEYS.has(key)) {
      return NextResponse.json(
        { success: false, error: "مفتاح الحالة غير مسموح به." },
        { status: 403 }
      );
    }

    const isTeacher = await verifyTeacherSessionToken(
      readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME)
    );

    if (TEACHER_ONLY_READ_KEYS.has(key) && !isTeacher) {
      return NextResponse.json(
        { success: false, error: "مخصص للمعلم المالك فقط." },
        { status: 401 }
      );
    }

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.${encodeURIComponent(key)}&select=identity_json`,
      {
        method: "GET",
        headers: buildSupabaseServerHeaders(),
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر جلب البيانات من السحابة حالياً." },
        { status: 502 }
      );
    }

    const rows = (await res.json()) as Array<{ identity_json?: unknown }>;
    const rawPayload = rows[0]?.identity_json;
    if (!rawPayload || typeof rawPayload !== "object") {
      return NextResponse.json({ success: true, data: null });
    }

    let payload = rawPayload as Record<string, unknown>;
    if (!isTeacher) {
      if (key === "owner_ssot") {
        payload = stripOwnerSecretsForPublic(payload);
      } else if (key === "vault_archive_v2") {
        payload = stripTeacherDocsFromVault(payload);
      }
    }

    return NextResponse.json({ success: true, data: payload });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع أثناء قراءة البيانات." },
      { status: 500 }
    );
  }
}
