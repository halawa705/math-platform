/**
 * @file supabase-unified-notification-publisher.ts
 * @description ناشر الإشعارات الموحدة عبر Supabase (`public.math_platform_notifications`) بديلاً عن Firebase FCM
 * بحيث تصل تنبيهات الاختبارات والمذكرات والمراجعات والواجبات وإعلانات الأوائل فوراً إلى تطبيقي الطالب والمعلم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 115 سطراً).
 */

import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

export const MODULE_ID_SUPABASE_UNIFIED_NOTIFICATION_PUBLISHER =
  "supabase_unified_notification_publisher" as const;

export type MathPlatformUnifiedNotificationKind =
  | "exam"
  | "homework"
  | "booklet"
  | "review"
  | "video"
  | "honor_roll"
  | "announcement";

export interface PublishGradeNotificationInput {
  readonly gradeId: string;
  readonly kind: MathPlatformUnifiedNotificationKind;
  readonly titleAr: string;
  readonly bodyAr?: string;
  readonly lessonTitleAr?: string;
  readonly unitTitleAr?: string;
  readonly externalItemId: string;
  readonly deepLinkTab?: string;
}

export interface PublishGradeNotificationOutcome {
  readonly sent: boolean;
  readonly provider: "supabase";
  readonly status?: number;
  readonly error?: string;
}

export interface UnifiedNotificationStatsSummary {
  readonly totalSentCount: number;
  readonly lastSentAtIso?: string;
  readonly lastGradeId?: string;
  readonly lastTitleAr?: string;
}

export async function publishSupabaseGradeNotification(
  input: PublishGradeNotificationInput
): Promise<PublishGradeNotificationOutcome> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/math_platform_notifications?on_conflict=kind,grade_id,external_item_id`,
      {
        method: "POST",
        headers: buildSupabaseServerHeaders("resolution=merge-duplicates,return=minimal"),
        body: JSON.stringify({
          grade_id: input.gradeId.trim(),
          kind: input.kind,
          title_ar: input.titleAr.trim(),
          body_ar: (input.bodyAr || "").trim(),
          lesson_title_ar: (input.lessonTitleAr || "").trim(),
          unit_title_ar: (input.unitTitleAr || "").trim(),
          external_item_id: input.externalItemId.trim(),
          deep_link_tab: (input.deepLinkTab || "overview").trim(),
        }),
      }
    );
    if (!res.ok) {
      return { sent: false, provider: "supabase", status: res.status, error: "insert_failed" };
    }
    return { sent: true, provider: "supabase", status: res.status };
  } catch {
    return { sent: false, provider: "supabase", error: "network_error" };
  }
}

export async function loadUnifiedNotificationStatsServer(): Promise<UnifiedNotificationStatsSummary> {
  try {
    const [countRes, latestRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/math_platform_notifications?select=id`, {
        headers: { ...buildSupabaseServerHeaders(), Prefer: "count=exact", Range: "0-0" },
        cache: "no-store",
      }),
      fetch(
        `${SUPABASE_URL}/rest/v1/math_platform_notifications?select=grade_id,title_ar,created_at&order=created_at.desc&limit=1`,
        { headers: buildSupabaseServerHeaders(), cache: "no-store" }
      ),
    ]);

    const rangeHeader = countRes.headers.get("content-range") || "";
    const totalMatch = rangeHeader.match(/\/(\d+)$/);
    const totalSentCount = totalMatch ? Number(totalMatch[1]) : 0;

    let latest: { grade_id?: string; title_ar?: string; created_at?: string } | undefined;
    if (latestRes.ok) {
      const rows = (await latestRes.json()) as Array<{
        grade_id?: string;
        title_ar?: string;
        created_at?: string;
      }>;
      latest = rows[0];
    }

    return {
      totalSentCount,
      lastSentAtIso: latest?.created_at,
      lastGradeId: latest?.grade_id,
      lastTitleAr: latest?.title_ar,
    };
  } catch {
    return { totalSentCount: 0 };
  }
}
