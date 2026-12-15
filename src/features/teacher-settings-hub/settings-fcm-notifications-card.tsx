"use client";

/**
 * @file settings-fcm-notifications-card.tsx
 * @description بطاقة مراقبة واختبار إشعارات تطبيق الطالب (Firebase Cloud Messaging) داخل إعدادات المعلم:
 * تعرض حالة الربط، عدد الإشعارات المرسلة، آخر تنبيه، وزر إرسال إشعار تجريبي لصف محدد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import { useEffect, useState } from "react";
import { loadEnabledGradesSSOT } from "@/core/ssot/teacher-identity-ssot";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";

export const MODULE_ID_SETTINGS_FCM_NOTIFICATIONS_CARD =
  "settings_fcm_notifications_card" as const;

interface FcmStatusPayload {
  readonly success?: boolean;
  readonly configured?: boolean;
  readonly projectId?: string | null;
  readonly stats?: {
    readonly totalSentCount: number;
    readonly lastSentAtIso?: string;
    readonly lastTopic?: string;
    readonly lastTitleAr?: string;
  };
}

export default function SettingsFcmNotificationsCard() {
  const [grades] = useState(() => loadEnabledGradesSSOT());
  const [selectedGradeId, setSelectedGradeId] = useState<string>(() => loadEnabledGradesSSOT()[0]?.id || "prep-3");
  const [loading, setLoading] = useState<boolean>(true);
  const [sendingTest, setSendingTest] = useState<boolean>(false);
  const [status, setStatus] = useState<FcmStatusPayload | null>(null);
  const [testNotice, setTestNotice] = useState<string | null>(null);

  const fetchStatus = async () => {
    try {
      const res = await fetch("/api/notifications/fcm-status-and-test", { cache: "no-store" });
      if (res.ok) setStatus((await res.json()) as FcmStatusPayload);
    } catch {
      // ignore fetch error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchStatus();
  }, []);

  const handleSendTest = async () => {
    setSendingTest(true);
    setTestNotice(null);
    try {
      const res = await fetch("/api/notifications/fcm-status-and-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gradeId: selectedGradeId }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        outcome?: { topic?: string; skippedReason?: string; status?: number };
        stats?: FcmStatusPayload["stats"];
      };
      if (data.stats) {
        setStatus((prev) => (prev ? { ...prev, stats: data.stats } : { configured: true, stats: data.stats }));
      }
      if (data.success) {
        setTestNotice(`✓ تم إرسال إشعار تجريبي بنجاح إلى طلاب الصف (${data.outcome?.topic || selectedGradeId}).`);
      } else {
        const reason = data.outcome?.skippedReason === "missing_credentials"
          ? "مفتاح Firebase غير مضاف بعد في إعدادات الاستضافة."
          : `تعذر الإرسال (${data.outcome?.skippedReason || "خطأ اتصال"}${data.outcome?.status ? ` - ${data.outcome.status}` : ""}).`;
        setTestNotice(`⚠️ ${reason}`);
      }
    } catch {
      setTestNotice("⚠️ تعذر الاتصال بالخادم لإرسال الإشعار التجريبي.");
    } finally {
      setSendingTest(false);
    }
  };

  const configured = Boolean(status?.configured);
  const totalSent = status?.stats?.totalSentCount ?? 0;

  return (
    <div className="space-y-3 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
        <div className="space-y-0.5">
          <div className="text-xs font-black text-[var(--text-primary)]">
            {loading ? "جاري فحص اتصال الإشعارات..." : configured ? `✓ متصل بمشروع Firebase (${status?.projectId || "apps-academy-47843"})` : "⚠️ الإشعارات غير مفعلة بعد على الخادم"}
          </div>
          <div className="text-[11px] font-bold text-[var(--text-secondary)]">
            إجمالي الإشعارات المرسلة للموبايل: {totalSent}
            {status?.stats?.lastTitleAr ? ` • آخر إشعار: ${status.stats.lastTitleAr}` : ""}
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-[11px] font-black ${configured ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"}`}>
          {configured ? "نشط" : "بانتظار التفعيل"}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={selectedGradeId}
          onChange={(e) => setSelectedGradeId(e.target.value)}
          className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs font-black"
        >
          {grades.map((g) => (
            <option key={g.id} value={g.id}>{g.nameArabic}</option>
          ))}
        </select>
        <button
          type="button"
          disabled={sendingTest}
          onClick={handleSendTest}
          className={`${PLATFORM_UI_SSOT.goldButton} min-h-[44px] px-4 text-xs font-black cursor-pointer disabled:opacity-60`}
        >
          {sendingTest ? "جاري الإرسال..." : "🔔 إرسال إشعار تجريبي الآن"}
        </button>
      </div>

      {testNotice && (
        <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-primary)]">
          {testNotice}
        </div>
      )}
    </div>
  );
}
