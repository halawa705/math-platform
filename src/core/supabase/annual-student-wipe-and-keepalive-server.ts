/**
 * @file annual-student-wipe-and-keepalive-server.ts
 * @description محرك الخادم الموحّد لإبقاء Supabase نشطاً يومياً + التنظيف السنوي الكامل لبيانات الطلاب يوم 31 يوليو.
 * - ينفذ قراءة وكتابة فعلية خفيفة في قاعدة البيانات كل يوم حتى لا تتوقف القاعدة نهائياً.
 * - يحافظ 100% على كل ملفات ومذكرات ونماذج واختبارات وإعدادات المعلم، ويمسح بيانات الطلاب وسجلاتهم وصورهم فقط.
 * - ممنوع استيراده من مكونات المتصفح.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 280 سطراً).
 */

import { SUPABASE_URL } from "./supabase-config-ssot";
import { buildSupabaseServerHeaders } from "./supabase-server-auth-headers";

export const MODULE_ID_ANNUAL_STUDENT_WIPE_AND_KEEPALIVE_SERVER =
  "annual_student_wipe_and_keepalive_server" as const;

const HEARTBEAT_STATE_ID = "system_keepalive_heartbeat_v1" as const;
const WIPE_LOG_STATE_ID = "system_annual_student_wipe_log_v1" as const;
const OWNER_SSOT_STATE_ID = "owner_ssot" as const;

export interface CairoDateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly dateKey: string;
}

export interface KeepaliveHeartbeatRecord {
  readonly lastPingAtIso: string;
  readonly lastPingCairoDate: string;
  readonly httpStatus: number;
  readonly ok: boolean;
}

export interface AnnualWipeSummary {
  readonly studentsCleared: boolean;
  readonly examSubmissionsCleared: boolean;
  readonly homeworkSubmissionsCleared: boolean;
  readonly examAttemptsCleared: boolean;
  readonly attemptDraftsCleared: boolean;
  readonly studentStateKeysCleared: boolean;
  readonly avatarsDeletedCount: number;
}

export interface AnnualWipeLogRecord {
  readonly lastWipedYear: number;
  readonly lastWipedAtIso: string;
  readonly trigger: "scheduled_july_31" | "manual_teacher";
  readonly summary: AnnualWipeSummary;
}

export function getCairoDateParts(date: Date = new Date()): CairoDateParts {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = fmt.formatToParts(date);
    const yStr = parts.find((p) => p.type === "year")?.value ?? String(date.getUTCFullYear());
    const mStr = parts.find((p) => p.type === "month")?.value ?? String(date.getUTCMonth() + 1).padStart(2, "0");
    const dStr = parts.find((p) => p.type === "day")?.value ?? String(date.getUTCDate()).padStart(2, "0");
    return { year: parseInt(yStr, 10), month: parseInt(mStr, 10), day: parseInt(dStr, 10), dateKey: `${yStr}-${mStr}-${dStr}` };
  } catch {
    const iso = date.toISOString().slice(0, 10);
    const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
    return { year: y, month: m, day: d, dateKey: iso };
  }
}

export function shouldRunScheduledAnnualStudentWipe(params: {
  readonly dateParts: CairoDateParts;
  readonly enabled: boolean;
  readonly lastWipedYear: number | null;
}): boolean {
  const { dateParts, enabled, lastWipedYear } = params;
  if (!enabled) return false;
  if (dateParts.month !== 7 || dateParts.day !== 31) return false;
  return lastWipedYear !== dateParts.year;
}

function baseUrl(): string {
  return SUPABASE_URL.replace(/\/$/, "");
}

async function readSsotRecord<T>(id: string): Promise<T | null> {
  try {
    const res = await fetch(
      `${baseUrl()}/rest/v1/platform_ssot_state?id=eq.${encodeURIComponent(id)}&select=identity_json`,
      { method: "GET", headers: buildSupabaseServerHeaders(), cache: "no-store" }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ identity_json?: T }>;
    return rows[0]?.identity_json ?? null;
  } catch {
    return null;
  }
}

async function upsertSsotRecord(id: string, payload: unknown): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl()}/rest/v1/platform_ssot_state?on_conflict=id`, {
      method: "POST",
      headers: buildSupabaseServerHeaders("resolution=merge-duplicates"),
      body: JSON.stringify({ id, identity_json: payload, updated_at: new Date().toISOString() }),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function countTableRows(table: string): Promise<number | null> {
  try {
    const res = await fetch(`${baseUrl()}/rest/v1/${table}?select=id&limit=1`, {
      method: "HEAD",
      headers: { ...buildSupabaseServerHeaders(), Prefer: "count=exact" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const range = res.headers.get("content-range") ?? "";
    const totalStr = range.split("/")[1];
    const total = parseInt(totalStr, 10);
    return Number.isFinite(total) ? total : null;
  } catch {
    return null;
  }
}

async function safeRestDelete(pathAndQuery: string): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl()}/rest/v1/${pathAndQuery}`, {
      method: "DELETE",
      headers: buildSupabaseServerHeaders("return=minimal"),
      cache: "no-store",
    });
    if (res.status === 404) return true;
    return res.ok;
  } catch {
    return false;
  }
}

async function emptyStudentAvatarsBucket(): Promise<number> {
  let totalDeleted = 0;
  try {
    for (let round = 0; round < 10; round++) {
      const listRes = await fetch(`${baseUrl()}/storage/v1/object/list/student-avatars`, {
        method: "POST",
        headers: buildSupabaseServerHeaders(),
        body: JSON.stringify({ prefix: "", limit: 500, offset: 0 }),
        cache: "no-store",
      });
      if (!listRes.ok) break;
      const items = (await listRes.json()) as Array<{ name?: string; id?: string | null }>;
      const fileNames = (Array.isArray(items) ? items : [])
        .filter((it) => Boolean(it?.name && it.id !== null))
        .map((it) => it.name as string);
      if (fileNames.length === 0) break;

      const delRes = await fetch(`${baseUrl()}/storage/v1/object/student-avatars`, {
        method: "DELETE",
        headers: buildSupabaseServerHeaders(),
        body: JSON.stringify({ prefixes: fileNames }),
        cache: "no-store",
      });
      if (!delRes.ok) break;
      totalDeleted += fileNames.length;
      if (fileNames.length < 500) break;
    }
  } catch {
    // non-fatal if bucket is empty or unreachable
  }
  return totalDeleted;
}

export async function executeSupabaseRealKeepaliveHeartbeatServer(): Promise<KeepaliveHeartbeatRecord> {
  const cairo = getCairoDateParts();
  let httpStatus = 0;
  let readOk = false;
  try {
    const readRes = await fetch(
      `${baseUrl()}/rest/v1/platform_ssot_state?select=id&limit=1`,
      { method: "GET", headers: buildSupabaseServerHeaders(), cache: "no-store" }
    );
    httpStatus = readRes.status;
    readOk = readRes.ok;
  } catch {
    readOk = false;
  }

  const record: KeepaliveHeartbeatRecord = {
    lastPingAtIso: new Date().toISOString(),
    lastPingCairoDate: cairo.dateKey,
    httpStatus,
    ok: readOk,
  };
  await upsertSsotRecord(HEARTBEAT_STATE_ID, record);
  return record;
}

export async function isAutoAnnualStudentWipeEnabledServer(): Promise<boolean> {
  const owner = await readSsotRecord<{ autoAnnualStudentWipeEnabled?: boolean }>(OWNER_SSOT_STATE_ID);
  return owner?.autoAnnualStudentWipeEnabled !== false;
}

export async function readLastAnnualWipeLogServer(): Promise<AnnualWipeLogRecord | null> {
  return readSsotRecord<AnnualWipeLogRecord>(WIPE_LOG_STATE_ID);
}

export async function readAnnualWipeAndKeepaliveStatusServer(): Promise<{
  readonly heartbeat: KeepaliveHeartbeatRecord | null;
  readonly lastWipeLog: AnnualWipeLogRecord | null;
  readonly autoEnabled: boolean;
  readonly cairoToday: string;
  readonly studentsCount: number | null;
  readonly submissionsCount: number | null;
}> {
  const [heartbeat, lastWipeLog, autoEnabled, studentsCount, submissionsCount] = await Promise.all([
    readSsotRecord<KeepaliveHeartbeatRecord>(HEARTBEAT_STATE_ID),
    readLastAnnualWipeLogServer(),
    isAutoAnnualStudentWipeEnabledServer(),
    countTableRows("students"),
    countTableRows("exam_submissions"),
  ]);
  return {
    heartbeat,
    lastWipeLog,
    autoEnabled,
    cairoToday: getCairoDateParts().dateKey,
    studentsCount,
    submissionsCount,
  };
}

export async function executeFullStudentDataWipeServer(params: {
  readonly trigger: "scheduled_july_31" | "manual_teacher";
  readonly year?: number;
}): Promise<AnnualWipeLogRecord> {
  const year = params.year ?? getCairoDateParts().year;

  const [
    studentsCleared,
    examSubmissionsCleared,
    homeworkSubmissionsCleared,
    examAttemptsCleared,
    attemptDraftsCleared,
    studentStateKeysCleared,
    avatarsDeletedCount,
  ] = await Promise.all([
    safeRestDelete("students?id=not.is.null"),
    safeRestDelete("exam_submissions?id=not.is.null"),
    safeRestDelete("homework_submissions?id=not.is.null"),
    safeRestDelete("exam_attempts?exam_code=not.is.null"),
    safeRestDelete("platform_ssot_state?id=like.exam_attempt_*"),
    safeRestDelete(
      "platform_ssot_state?id=in.(student_sibling_tags_v1,student_pin_reset_requests_v1,remedial_lesson_review_state_v1,weakness_remediation_badges_v1)"
    ),
    emptyStudentAvatarsBucket(),
  ]);

  const log: AnnualWipeLogRecord = {
    lastWipedYear: year,
    lastWipedAtIso: new Date().toISOString(),
    trigger: params.trigger,
    summary: {
      studentsCleared,
      examSubmissionsCleared,
      homeworkSubmissionsCleared,
      examAttemptsCleared,
      attemptDraftsCleared,
      studentStateKeysCleared,
      avatarsDeletedCount,
    },
  };

  await upsertSsotRecord(WIPE_LOG_STATE_ID, log);
  return log;
}
