/**
 * @file student-pin-reset-server-store.ts
 * @description مخزن الخادم الموحد لطلبات استعادة الرقم السري وكود الطالب (يُحفظ في `platform_ssot_state` مع ذاكرة احتياطية).
 * ممنوع استيراده من مكونات العميل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";

export const MODULE_ID_STUDENT_PIN_RESET_SERVER_STORE =
  "student_pin_reset_server_store" as const;

const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || SUPABASE_PUBLIC_KEY;
const STATE_RECORD_ID = "student_pin_reset_requests_v1" as const;

export interface StudentPinResetRequest {
  readonly studentCode: string;
  readonly altNumericCode: string;
  readonly fullNameAr: string;
  readonly phone: string;
  readonly gradeId: string;
  readonly status: "pending" | "approved";
  readonly requestedAtIso: string;
  readonly approvedAtIso?: string;
}

let memoryRequestsCache: StudentPinResetRequest[] = [];

function sbHeaders(prefer?: string): Record<string, string> {
  return {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    "Content-Type": "application/json",
    ...(prefer ? { Prefer: prefer } : {}),
  };
}

export async function loadAllStudentPinResetRequestsServer(): Promise<readonly StudentPinResetRequest[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.${encodeURIComponent(STATE_RECORD_ID)}&select=identity_json`,
      { headers: sbHeaders(), cache: "no-store" }
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<{ identity_json?: { requests?: StudentPinResetRequest[] } }>;
      const list = rows[0]?.identity_json?.requests;
      if (Array.isArray(list)) {
        memoryRequestsCache = list;
        return list;
      }
      return memoryRequestsCache;
    }
  } catch {
    // fallback to memory cache
  }
  return memoryRequestsCache;
}

async function persistResetRequestsServer(list: readonly StudentPinResetRequest[]): Promise<void> {
  memoryRequestsCache = [...list];
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/platform_ssot_state?on_conflict=id`, {
      method: "POST",
      headers: sbHeaders("resolution=merge-duplicates,return=minimal"),
      body: JSON.stringify({
        id: STATE_RECORD_ID,
        identity_json: { requests: list },
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {
    // memory cache preserves state when offline
  }
}

export async function findStudentPinResetRequestServer(
  studentCode: string
): Promise<StudentPinResetRequest | null> {
  const clean = studentCode.trim().toUpperCase();
  const list = await loadAllStudentPinResetRequestsServer();
  return list.find((r) => r.studentCode.toUpperCase() === clean) ?? null;
}

export async function upsertStudentPinResetRequestServer(
  req: StudentPinResetRequest
): Promise<void> {
  const clean = req.studentCode.trim().toUpperCase();
  const current = await loadAllStudentPinResetRequestsServer();
  const filtered = current.filter((r) => r.studentCode.toUpperCase() !== clean);
  await persistResetRequestsServer([req, ...filtered]);
}

export async function updateStudentPinResetStatusServer(
  studentCode: string,
  action: "approve" | "reject"
): Promise<readonly StudentPinResetRequest[]> {
  const clean = studentCode.trim().toUpperCase();
  const current = await loadAllStudentPinResetRequestsServer();
  const next: StudentPinResetRequest[] =
    action === "reject"
      ? current.filter((r) => r.studentCode.toUpperCase() !== clean)
      : current.map((r) =>
          r.studentCode.toUpperCase() === clean
            ? { ...r, status: "approved", approvedAtIso: new Date().toISOString() }
            : r
        );
  await persistResetRequestsServer(next);
  return next;
}

export async function clearStudentPinResetRequestServer(studentCode: string): Promise<void> {
  const clean = studentCode.trim().toUpperCase();
  const current = await loadAllStudentPinResetRequestsServer();
  const filtered = current.filter((r) => r.studentCode.toUpperCase() !== clean);
  if (filtered.length !== current.length) {
    await persistResetRequestsServer(filtered);
  }
}
