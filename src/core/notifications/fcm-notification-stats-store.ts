/**
 * @file fcm-notification-stats-store.ts
 * @description مخزن خادم لتتبع إحصائيات إشعارات Firebase المرسلة بنجاح (العدد الإجمالي وآخر إشعار)
 * داخل `platform_ssot_state` مع ذاكرة احتياطية فورية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 90 سطراً).
 */

import { sbInsert, sbSelect } from "@/core/auth/exam-server-supabase-helper";

export const MODULE_ID_FCM_NOTIFICATION_STATS_STORE =
  "fcm_notification_stats_store" as const;

const FCM_STATS_STATE_ID = "fcm_notifications_stats_v1" as const;

export interface FcmNotificationStats {
  readonly totalSentCount: number;
  readonly lastSentAtIso?: string;
  readonly lastTopic?: string;
  readonly lastTitleAr?: string;
}

let memoryStats: FcmNotificationStats = { totalSentCount: 0 };

export async function loadFcmNotificationStatsServer(): Promise<FcmNotificationStats> {
  try {
    const rows = await sbSelect<{ identity_json?: Partial<FcmNotificationStats> }>(
      `platform_ssot_state?id=eq.${FCM_STATS_STATE_ID}&select=identity_json`
    );
    const candidate = rows?.[0]?.identity_json;
    if (candidate && typeof candidate.totalSentCount === "number") {
      memoryStats = {
        totalSentCount: candidate.totalSentCount,
        ...(candidate.lastSentAtIso ? { lastSentAtIso: candidate.lastSentAtIso } : {}),
        ...(candidate.lastTopic ? { lastTopic: candidate.lastTopic } : {}),
        ...(candidate.lastTitleAr ? { lastTitleAr: candidate.lastTitleAr } : {}),
      };
    }
  } catch {
    // keep memory fallback
  }
  return memoryStats;
}

export async function recordFcmNotificationSentServer(params: {
  readonly topic: string;
  readonly titleAr: string;
}): Promise<FcmNotificationStats> {
  const current = await loadFcmNotificationStatsServer();
  const next: FcmNotificationStats = {
    totalSentCount: current.totalSentCount + 1,
    lastSentAtIso: new Date().toISOString(),
    lastTopic: params.topic,
    lastTitleAr: params.titleAr,
  };
  memoryStats = next;
  try {
    await sbInsert(
      "platform_ssot_state",
      {
        id: FCM_STATS_STATE_ID,
        identity_json: next,
        updated_at: next.lastSentAtIso,
      },
      "id"
    );
  } catch {
    // ignore storage errors
  }
  return next;
}
