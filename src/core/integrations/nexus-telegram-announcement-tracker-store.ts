/**
 * @file nexus-telegram-announcement-tracker-store.ts
 * @description سجل الخادم لتتبع الاختبارات المنتهية التي أُرسلت تهنئتها عبر بوت تليجرام لمنع تكرار الإرسال لنفس الاختبار.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import { sbSelect } from "@/core/auth/exam-server-supabase-helper";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";
import type { NexusGradeHonorRollPayload } from "./nexus-honor-roll-sync-calculator";

export const MODULE_ID_NEXUS_TELEGRAM_ANNOUNCEMENT_TRACKER_STORE =
  "nexus_telegram_announcement_tracker_store" as const;

const ANNOUNCED_EXAMS_STATE_ID = "nexus_telegram_announced_exams_v1" as const;

export interface TelegramAnnouncedExamRecord {
  readonly announcedAtIso: string;
  readonly gradeId?: string;
}

export type AnnotatedNexusGradeHonorRollPayload = NexusGradeHonorRollPayload & {
  readonly telegramAlreadyAnnounced: boolean;
  readonly telegramAnnouncedAtIso: string | null;
};

let memoryAnnouncedMap: Record<string, TelegramAnnouncedExamRecord> = {};

export function annotateAndFilterTelegramAnnouncements(
  honorRollByGrade: readonly NexusGradeHonorRollPayload[],
  announcedMap: Readonly<Record<string, TelegramAnnouncedExamRecord>>
): {
  readonly annotatedHonorRoll: readonly AnnotatedNexusGradeHonorRollPayload[];
  readonly pendingTelegramAnnouncements: readonly AnnotatedNexusGradeHonorRollPayload[];
} {
  const annotatedHonorRoll = honorRollByGrade.map((item) => {
    const rec = announcedMap[item.examCode];
    return {
      ...item,
      telegramAlreadyAnnounced: Boolean(rec),
      telegramAnnouncedAtIso: rec?.announcedAtIso ?? null,
    };
  });
  const pendingTelegramAnnouncements = annotatedHonorRoll.filter(
    (item) => !item.telegramAlreadyAnnounced
  );
  return { annotatedHonorRoll, pendingTelegramAnnouncements };
}

export async function loadAnnouncedTelegramExamsServer(): Promise<
  Record<string, TelegramAnnouncedExamRecord>
> {
  const rows = await sbSelect<{
    identity_json?: { announced?: Record<string, TelegramAnnouncedExamRecord> };
  }>(
    `platform_ssot_state?id=eq.${ANNOUNCED_EXAMS_STATE_ID}&select=identity_json`
  );
  const cloudMap = rows?.[0]?.identity_json?.announced;
  if (cloudMap && typeof cloudMap === "object") {
    memoryAnnouncedMap = { ...cloudMap };
  }
  return { ...memoryAnnouncedMap };
}

export async function markExamTelegramAnnouncedServer(
  examCode: string,
  gradeId?: string
): Promise<{
  readonly recorded: boolean;
  readonly alreadyAnnounced: boolean;
  readonly announcedAtIso: string;
}> {
  const cleanCode = examCode.trim();
  const current = await loadAnnouncedTelegramExamsServer();
  const existing = current[cleanCode];
  if (existing) {
    return {
      recorded: true,
      alreadyAnnounced: true,
      announcedAtIso: existing.announcedAtIso,
    };
  }

  const announcedAtIso = new Date().toISOString();
  const next: Record<string, TelegramAnnouncedExamRecord> = {
    ...current,
    [cleanCode]: {
      announcedAtIso,
      ...(gradeId?.trim() ? { gradeId: gradeId.trim() } : {}),
    },
  };
  memoryAnnouncedMap = next;

  try {
    await fetch(`${SUPABASE_URL}/rest/v1/platform_ssot_state?on_conflict=id`, {
      method: "POST",
      headers: buildSupabaseServerHeaders("resolution=merge-duplicates,return=minimal"),
      body: JSON.stringify({
        id: ANNOUNCED_EXAMS_STATE_ID,
        identity_json: { announced: next },
        updated_at: announcedAtIso,
      }),
    });
  } catch {
    // memory cache retains deduplication state if offline
  }

  return { recorded: true, alreadyAnnounced: false, announcedAtIso };
}
