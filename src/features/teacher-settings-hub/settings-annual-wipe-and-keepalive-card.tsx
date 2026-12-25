"use client";

/**
 * @file settings-annual-wipe-and-keepalive-card.tsx
 * @description بطاقة إدارة بوت تنشيط Supabase اليومي والتنظيف السنوي التلقائي الكامل للطلاب يوم 31 يوليو.
 * - تعرض آخر زيارة فعلية للبوت وتتيح اختباره الآن.
 * - تتيح تفعيل أو إيقاف المسح التلقائي ليوم 31 يوليو (مفعّل افتراضياً).
 * - تتيح مسح بيانات الطلاب يدوياً بتأكيد مزدوج (كتابة كلمة «مسح») مع حماية 100% لمذكرات واختبارات المعلم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 أسطر).
 */

import { useCallback, useEffect, useState } from "react";
import type { OwnerTeacherIdentity } from "@/core/ssot/teacher-identity-ssot";

export const MODULE_ID_SETTINGS_ANNUAL_WIPE_AND_KEEPALIVE_CARD =
  "settings_annual_wipe_and_keepalive_card" as const;

interface StatusPayload {
  readonly heartbeat: {
    readonly lastPingAtIso: string;
    readonly lastPingCairoDate: string;
    readonly httpStatus: number;
    readonly ok: boolean;
  } | null;
  readonly lastWipeLog: {
    readonly lastWipedYear: number;
    readonly lastWipedAtIso: string;
    readonly trigger: string;
  } | null;
  readonly studentsCount: number | null;
  readonly submissionsCount: number | null;
}

export interface SettingsAnnualWipeAndKeepaliveCardProps {
  readonly identity: OwnerTeacherIdentity;
  readonly onChange: (next: OwnerTeacherIdentity) => void;
}

function formatArabicDateTime(iso: string | undefined): string {
  if (!iso) return "لم يُسجل بعد";
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Cairo",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function SettingsAnnualWipeAndKeepaliveCard({
  identity,
  onChange,
}: SettingsAnnualWipeAndKeepaliveCardProps) {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPinging, setIsPinging] = useState(false);
  const [isWiping, setIsWiping] = useState(false);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [showManualWipe, setShowManualWipe] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/teacher/annual-student-wipe", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { success?: boolean; status?: StatusPayload };
      if (data.success && data.status) setStatus(data.status);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleTestPing = async () => {
    setIsPinging(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/teacher/annual-student-wipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ping" }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      setFeedback(
        data.success
          ? "✓ تم تنشيط قاعدة بيانات Supabase بنجاح الآن."
          : data.error || "تعذر الاتصال بقاعدة البيانات."
      );
      await loadStatus();
    } finally {
      setIsPinging(false);
    }
  };

  const handleManualWipe = async () => {
    setIsWiping(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/teacher/annual-student-wipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "wipe_now", confirmPhrase }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      if (data.success) {
        setConfirmPhrase("");
        setShowManualWipe(false);
        setFeedback("✓ تم تنظيف جميع بيانات الطلاب وسجلاتهم بنجاح مع الإبقاء التام على مذكراتك واختباراتك.");
        await loadStatus();
      } else {
        setFeedback(data.error || "فشل تنظيف بيانات الطلاب.");
      }
    } finally {
      setIsWiping(false);
    }
  };

  const autoEnabled = identity.autoAnnualStudentWipeEnabled !== false;

  return (
    <div className="space-y-3 pt-2 text-xs">
      <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-300/70 dark:border-emerald-800/60 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-black text-emerald-950 dark:text-emerald-100">
            🤖 بوت تنشيط قاعدة البيانات اليومي (10:00 ص بتوقيت القاهرة)
          </span>
          <button
            type="button"
            disabled={isPinging}
            onClick={() => void handleTestPing()}
            className="min-h-[36px] px-3 rounded-lg bg-emerald-700 text-white font-black cursor-pointer disabled:opacity-50"
          >
            {isPinging ? "جارٍ الفحص..." : "اختبار التنشيط الآن"}
          </button>
        </div>
        <div className="text-[11px] font-bold text-emerald-900/90 dark:text-emerald-200">
          {isLoading && !status
            ? "جارٍ قراءة الحالة..."
            : `آخر زيارة فعلية: ${formatArabicDateTime(status?.heartbeat?.lastPingAtIso)} ${status?.heartbeat?.ok ? "✅" : ""}`}
        </div>
      </div>

      <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] cursor-pointer">
        <input
          type="checkbox"
          checked={autoEnabled}
          onChange={(e) =>
            onChange({ ...identity, autoAnnualStudentWipeEnabled: e.target.checked })
          }
          className="mt-0.5 w-4 h-4 accent-[var(--brand-primary)]"
        />
        <div className="space-y-0.5">
          <div className="font-black text-[var(--text-primary)]">
            تنظيف تلقائي كامل لجميع الطلاب يوم 31 يوليو من كل عام
          </div>
          <p className="text-[11px] font-bold text-[var(--text-secondary)] leading-relaxed">
            يمسح حسابات الطلاب، تسليمات ودرجات وصور الاختبارات والواجبات، وطلبات استعادة الأرقام السرية فقط.
            تظل جميع مذكراتك ونماذجك واختباراتك الإلكترونية والمنهج والإعدادات محفوظة بنسبة 100%.
          </p>
        </div>
      </label>

      <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
        <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          الطلاب المسجلون: <strong className="font-black">{status?.studentsCount ?? "—"}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          تسليمات الاختبارات: <strong className="font-black">{status?.submissionsCount ?? "—"}</strong>
        </div>
      </div>

      {status?.lastWipeLog && (
        <div className="text-[11px] font-bold text-[var(--text-secondary)]">
          آخر تنظيف شامل: {formatArabicDateTime(status.lastWipeLog.lastWipedAtIso)} (عام {status.lastWipeLog.lastWipedYear})
        </div>
      )}

      {!showManualWipe ? (
        <button
          type="button"
          onClick={() => setShowManualWipe(true)}
          className="w-full min-h-[42px] px-3 rounded-xl border border-rose-400/70 text-rose-700 dark:text-rose-300 bg-rose-50/50 dark:bg-rose-950/20 font-black cursor-pointer"
        >
          🧹 تنظيف كامل للطلاب الآن (يدوياً)
        </button>
      ) : (
        <div className="p-3 rounded-xl border border-rose-400 bg-rose-50/80 dark:bg-rose-950/30 space-y-2">
          <div className="font-black text-rose-900 dark:text-rose-100">
            تأكيد نهائي: سيتم مسح جميع بيانات الطلاب وسجلات الاختبارات (وتظل الاختبارات والمذكرات محفوظة). اكتب كلمة «مسح»:
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={confirmPhrase}
              onChange={(e) => setConfirmPhrase(e.target.value)}
              placeholder="مسح"
              className="flex-1 min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 font-black text-center"
            />
            <button
              type="button"
              disabled={isWiping || confirmPhrase.trim() !== "مسح"}
              onClick={() => void handleManualWipe()}
              className="min-h-[40px] px-4 rounded-lg bg-rose-600 text-white font-black cursor-pointer disabled:opacity-45"
            >
              {isWiping ? "جارٍ المسح..." : "تنفيذ"}
            </button>
            <button
              type="button"
              onClick={() => { setShowManualWipe(false); setConfirmPhrase(""); }}
              className="min-h-[40px] px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-bold cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] font-bold text-[var(--text-primary)]">
          {feedback}
        </div>
      )}
    </div>
  );
}
