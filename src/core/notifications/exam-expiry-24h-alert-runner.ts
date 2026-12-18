/**
 * @file exam-expiry-24h-alert-runner.ts
 * @description فاحص الخادم التلقائي للاختبارات التي تبقى على إغلاقها أقل من ٢٤ ساعة لإرسال إشعار FCM فوري للطلاب دون تكرار.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { sbSelect } from "@/core/auth/exam-server-supabase-helper";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { sendGradeTopicFcmNotification } from "./firebase-fcm-v1-topic-dispatcher";

export const MODULE_ID_EXAM_EXPIRY_24H_ALERT_RUNNER =
  "exam_expiry_24h_alert_runner" as const;

const ALERTED_STATE_ID = "exam_expiry_alerted_v1" as const;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || SUPABASE_PUBLIC_KEY;

export interface ExpiringExamCandidateRow {
  readonly exam_code: string;
  readonly grade_id: string;
  readonly title_ar: string;
  readonly expires_at?: string | null;
  readonly status?: string | null;
  readonly is_published?: boolean | null;
}

export function isExamExpiringUnder24Hours(
  exam: Pick<ExpiringExamCandidateRow, "status" | "is_published" | "expires_at">,
  nowMs: number = Date.now()
): { readonly expiringSoon: boolean; readonly hoursLeft: number } {
  if (exam.status === "archived" || exam.is_published === false || !exam.expires_at) {
    return { expiringSoon: false, hoursLeft: 0 };
  }
  const diffMs = Date.parse(exam.expires_at) - nowMs;
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return { expiringSoon: false, hoursLeft: 0 };
  }
  const hoursLeft = Math.max(1, Math.ceil(diffMs / 3_600_000));
  return { expiringSoon: diffMs <= 24 * 3_600_000, hoursLeft };
}

async function loadAlertedCodes(): Promise<Record<string, string>> {
  const rows = await sbSelect<{ identity_json?: { alerted?: Record<string, string> } }>(
    `platform_ssot_state?id=eq.${ALERTED_STATE_ID}&select=identity_json`
  );
  const map = rows?.[0]?.identity_json?.alerted;
  return map && typeof map === "object" ? { ...map } : {};
}

async function saveAlertedCodes(alerted: Record<string, string>): Promise<void> {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/platform_ssot_state?on_conflict=id`, {
      method: "POST",
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        id: ALERTED_STATE_ID,
        identity_json: { alerted },
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {
    // ignore storage fallback error
  }
}

export async function dispatchExpiringExamsAlertsServer(): Promise<{
  readonly checked: number;
  readonly alertedCount: number;
}> {
  const exams =
    (await sbSelect<ExpiringExamCandidateRow>(
      "electronic_exams?status=eq.active&is_published=eq.true&select=exam_code,grade_id,title_ar,expires_at,status,is_published"
    )) ?? [];

  if (exams.length === 0) return { checked: 0, alertedCount: 0 };

  const alerted = await loadAlertedCodes();
  const nowMs = Date.now();
  let alertedCount = 0;

  for (const exam of exams) {
    if (alerted[exam.exam_code]) continue;
    const { expiringSoon, hoursLeft } = isExamExpiringUnder24Hours(exam, nowMs);
    if (!expiringSoon) continue;

    const outcome = await sendGradeTopicFcmNotification({
      gradeId: exam.grade_id,
      contentType: "exam_expiring_soon",
      titleAr: exam.title_ar,
      lessonTitleAr: `متبقي حوالي ${hoursLeft} ساعة قبل الأرشفة`,
      examId: exam.exam_code,
      tab: "live_exam",
    });
    if (outcome.sent) {
      alerted[exam.exam_code] = new Date(nowMs).toISOString();
      alertedCount += 1;
    }
  }

  if (alertedCount > 0) {
    await saveAlertedCodes(alerted);
  }
  return { checked: exams.length, alertedCount };
}
