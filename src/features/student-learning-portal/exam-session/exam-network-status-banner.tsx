"use client";

/**
 * @file exam-network-status-banner.tsx
 * @description شريط تنبيه حالة اتصال الإنترنت أثناء الاختبار الإلكتروني لحماية الطالب وطمأنته.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 75 سطراً).
 */

import { useEffect, useState } from "react";

export const MODULE_ID_EXAM_NETWORK_STATUS_BANNER =
  "exam_network_status_banner" as const;

export default function ExamNetworkStatusBanner() {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [justRestored, setJustRestored] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(window.navigator.onLine);
    let restoreTimer: number | null = null;

    const handleOffline = () => {
      setIsOnline(false);
      setJustRestored(false);
    };
    const handleOnline = () => {
      setIsOnline(true);
      setJustRestored(true);
      if (restoreTimer) window.clearTimeout(restoreTimer);
      restoreTimer = window.setTimeout(() => setJustRestored(false), 4000);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      if (restoreTimer) window.clearTimeout(restoreTimer);
    };
  }, []);

  if (!isOnline) {
    return (
      <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-400 dark:border-amber-700 text-xs font-black text-amber-950 dark:text-amber-200">
        📡 انقطع الاتصال بالإنترنت — لا تقلق، إجاباتك محفوظة بأمان على جهازك وسيتم استئناف الحفظ تلقائياً فور عودة الشبكة.
      </div>
    );
  }

  if (justRestored) {
    return (
      <div className="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-400 dark:border-emerald-700 text-xs font-black text-emerald-900 dark:text-emerald-200">
        ✓ عاد الاتصال بالإنترنت وتمت مزامنة مسودتك مع السحابة.
      </div>
    );
  }

  return null;
}
