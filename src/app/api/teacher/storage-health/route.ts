/**
 * @file route.ts
 * @description نقطة فحص استهلاك مساحة التخزين السحابي المجانية للمعلم (`/api/teacher/storage-health`):
 * تحسب حجم البيانات الفعلي في الجداول السحابية وتصدر تحذيراً مبكراً قبل الوصول لسقف 500 ميجا.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 115 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import { readCookieFromRequest } from "@/core/auth/exam-server-supabase-helper";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildCloudStorageHealthReport } from "@/core/supabase/cloud-storage-health-calculator";

const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || SUPABASE_PUBLIC_KEY;

function sbHeaders(): Record<string, string> {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
  };
}

async function measureTableByteLength(pathAndQuery: string): Promise<number> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
      method: "GET",
      headers: sbHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return 0;
    const buf = await res.arrayBuffer();
    return buf.byteLength;
  } catch {
    return 0;
  }
}

async function measureSsotStateBreakdown(): Promise<{
  readonly vaultBytes: number;
  readonly attemptDraftBytes: number;
  readonly otherSsotBytes: number;
}> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?select=id,identity_json`,
      { method: "GET", headers: sbHeaders(), cache: "no-store" }
    );
    if (!res.ok) return { vaultBytes: 0, attemptDraftBytes: 0, otherSsotBytes: 0 };
    const rows = (await res.json()) as Array<{ id?: string; identity_json?: unknown }>;
    if (!Array.isArray(rows)) return { vaultBytes: 0, attemptDraftBytes: 0, otherSsotBytes: 0 };

    const encoder = new TextEncoder();
    let vaultBytes = 0;
    let attemptDraftBytes = 0;
    let otherSsotBytes = 0;

    for (const row of rows) {
      const id = String(row.id || "");
      const size = encoder.encode(JSON.stringify(row)).byteLength;
      if (id === "vault_archive_v2") vaultBytes += size;
      else if (id.startsWith("exam_attempt_")) attemptDraftBytes += size;
      else otherSsotBytes += size;
    }
    return { vaultBytes, attemptDraftBytes, otherSsotBytes };
  } catch {
    return { vaultBytes: 0, attemptDraftBytes: 0, otherSsotBytes: 0 };
  }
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

    const [ssotSizes, examsMainBytes, examKeysBytes, submissionsTableBytes, studentsBytes] =
      await Promise.all([
        measureSsotStateBreakdown(),
        measureTableByteLength("electronic_exams?select=*"),
        measureTableByteLength("exam_answer_keys?select=*"),
        measureTableByteLength("exam_submissions?select=*"),
        measureTableByteLength("students?select=*"),
      ]);

    const report = buildCloudStorageHealthReport({
      vaultBytes: ssotSizes.vaultBytes,
      examsBytes: examsMainBytes + examKeysBytes,
      submissionsBytes: submissionsTableBytes + ssotSizes.attemptDraftBytes,
      curriculumAndUsersBytes: studentsBytes + ssotSizes.otherSsotBytes,
    });

    return NextResponse.json({ success: true, report });
  } catch {
    return NextResponse.json(
      { success: false, error: "تعذر فحص مساحة التخزين السحابي حالياً." },
      { status: 500 }
    );
  }
}
