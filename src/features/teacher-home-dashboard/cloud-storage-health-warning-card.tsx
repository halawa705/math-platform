"use client";

/**
 * @file cloud-storage-health-warning-card.tsx
 * @description بطاقة مراقبة استهلاك مساحة التخزين السحابي المجانية (500 ميجا) مع تفريغ ملفات الترم الأول وتنظيف صور الحلول والمسودات القديمة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 215 سطراً).
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import type { CloudStorageHealthReport } from "@/core/supabase/cloud-storage-health-calculator";
import {
  OVERMATH_DRIVE_UPDATED_EVENT,
  deleteAllDocumentsFromOvermathDriveVault,
  loadOvermathDriveArchive,
} from "@/features/curriculum-library-hub/overmath-google-drive-vault";
import VaultDoubleConfirmDeleteModal from "@/features/curriculum-library-hub/vault-double-confirm-delete-modal";

export const MODULE_ID_CLOUD_STORAGE_HEALTH_WARNING_CARD =
  "cloud_storage_health_warning_card" as const;

const CACHE_KEY = "math_platform_storage_health_cache_v1" as const;
const CACHE_TTL_MS = 5 * 60 * 1000;

type CleanupTargetKind = "term1_vault" | "submissions" | null;

export default function CloudStorageHealthWarningCard({
  compactWarningOnly = false,
}: {
  readonly compactWarningOnly?: boolean;
}) {
  const [report, setReport] = useState<CloudStorageHealthReport | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [cleaningSubmissions, setCleaningSubmissions] = useState<boolean>(false);
  const [cleanupFeedback, setCleanupFeedback] = useState<string | null>(null);
  const [term1VaultCount, setTerm1VaultCount] = useState<number>(0);
  const [cleanupKind, setCleanupKind] = useState<CleanupTargetKind>(null);

  const fetchReport = async (forceRefresh = false) => {
    if (!forceRefresh && typeof window !== "undefined") {
      try {
        const raw = window.sessionStorage.getItem(CACHE_KEY);
        if (raw) {
          const cached = JSON.parse(raw) as { savedAt: number; report: CloudStorageHealthReport };
          if (Date.now() - cached.savedAt < CACHE_TTL_MS && cached.report) {
            setReport(cached.report);
            return;
          }
        }
      } catch {
        // ignore cache error
      }
    }
    setLoading(true);
    try {
      const res = await fetch("/api/teacher/storage-health", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { success?: boolean; report?: CloudStorageHealthReport };
      if (data.success && data.report) {
        setReport(data.report);
        try {
          window.sessionStorage.setItem(
            CACHE_KEY,
            JSON.stringify({ savedAt: Date.now(), report: data.report })
          );
        } catch {
          // ignore
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const syncTerm1Count = () => {
      const count = loadOvermathDriveArchive().filter((r) => (r.termNumber ?? 1) === 1).length;
      setTerm1VaultCount(count);
    };
    syncTerm1Count();
    void fetchReport(false);
    window.addEventListener(OVERMATH_DRIVE_UPDATED_EVENT, syncTerm1Count);
    window.addEventListener("storage", syncTerm1Count);
    return () => {
      window.removeEventListener(OVERMATH_DRIVE_UPDATED_EVENT, syncTerm1Count);
      window.removeEventListener("storage", syncTerm1Count);
    };
  }, []);

  const clearCacheAndRefresh = () => {
    try {
      window.sessionStorage.removeItem(CACHE_KEY);
    } catch {
      // ignore
    }
    window.setTimeout(() => void fetchReport(true), 600);
  };

  const handleConfirmCleanup = async () => {
    if (cleanupKind === "term1_vault") {
      deleteAllDocumentsFromOvermathDriveVault({ termNumber: 1 });
      setCleanupKind(null);
      setTerm1VaultCount(0);
      setCleanupFeedback("✓ تم تفريغ ملفات الترم الأول من الخزينة بنجاح.");
      clearCacheAndRefresh();
      return;
    }

    if (cleanupKind === "submissions") {
      setCleanupKind(null);
      setCleaningSubmissions(true);
      try {
        const res = await fetch("/api/teacher/cleanup-submissions", { method: "POST" });
        const data = (await res.json()) as {
          success?: boolean;
          wipedPhotosCount?: number;
          deletedDraftsCount?: number;
        };
        if (res.ok && data.success) {
          setCleanupFeedback(
            `✓ تم تنظيف ${data.wipedPhotosCount ?? 0} صورة حل و ${data.deletedDraftsCount ?? 0} مسودة قديمة مع حفظ جميع الدرجات.`
          );
          clearCacheAndRefresh();
        }
      } finally {
        setCleaningSubmissions(false);
      }
    }
  };

  if (!report) return null;
  if (compactWarningOnly && report.status === "safe") return null;

  const palette =
    report.status === "critical"
      ? {
          wrap: "bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800",
          badge: "bg-rose-600 text-white",
          bar: "bg-rose-600",
          label: "تحذير عاجل — قرب امتلاء المساحة",
        }
      : report.status === "warning"
      ? {
          wrap: "bg-amber-50 dark:bg-amber-950/35 border-amber-300 dark:border-amber-800",
          badge: "bg-amber-600 text-white",
          bar: "bg-amber-500",
          label: "تحذير مبكر — ينصح بالتفريغ",
        }
      : {
          wrap: "platform-card border-[var(--border-hairline)]",
          badge: "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300",
          bar: "bg-emerald-600",
          label: "المساحة السحابية آمنة",
        };

  return (
    <section className={`rounded-2xl border p-4 space-y-3 ${palette.wrap}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${palette.badge}`}>
            {palette.label}
          </span>
          <span className="text-xs font-black text-[var(--text-primary)]">
            {report.estimatedDbMb} ميجا / {report.limitMb} ميجا ({report.usagePct}٪)
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {!compactWarningOnly && term1VaultCount > 0 && (
            <button
              type="button"
              onClick={() => setCleanupKind("term1_vault")}
              className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-black text-rose-700 dark:text-rose-300 hover:bg-rose-50 cursor-pointer"
            >
              🧹 تفريغ الترم ١ ({term1VaultCount})
            </button>
          )}
          {!compactWarningOnly && (
            <button
              type="button"
              onClick={() => setCleanupKind("submissions")}
              disabled={cleaningSubmissions}
              className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-black text-[var(--brand-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer disabled:opacity-50"
            >
              {cleaningSubmissions ? "جارٍ التنظيف..." : "🧽 تنظيف صور الحلول والمسودات"}
            </button>
          )}
          <button
            type="button"
            onClick={() => void fetchReport(true)}
            disabled={loading}
            className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-black text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
          >
            {loading ? "جارٍ الفحص..." : "تحديث القياس"}
          </button>
        </div>
      </div>

      <div className="h-2.5 rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
        <div
          style={{ width: `${Math.min(100, Math.max(2, report.usagePct))}%` }}
          className={`h-full rounded-full transition-all ${palette.bar}`}
        />
      </div>

      {cleanupFeedback && (
        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-xs font-black text-emerald-800 dark:text-emerald-200">
          {cleanupFeedback}
        </div>
      )}

      {report.status !== "safe" && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
          <span className="text-rose-900 dark:text-rose-200">
            ⚠️ أكبر مستهلك حالياً: {report.topConsumerAr}. فرّغ الملفات أو صور الحلول القديمة للبقاء في الخطة المجانية.
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {term1VaultCount > 0 && (
              <button
                type="button"
                onClick={() => setCleanupKind("term1_vault")}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer shrink-0"
              >
                🧹 تفريغ ملفات الترم الأول ({term1VaultCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => setCleanupKind("submissions")}
              disabled={cleaningSubmissions}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer shrink-0 disabled:opacity-50"
            >
              🧽 تنظيف صور الحلول والمسودات
            </button>
            <Link
              href="/library?tab=archive"
              className="px-3 py-1.5 rounded-xl bg-[var(--hero-bg)] text-[var(--hero-fg)] text-xs font-black shrink-0"
            >
              فتح الخزينة للتفريغ ←
            </Link>
          </div>
        </div>
      )}

      {!compactWarningOnly && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
          {report.categories.map((c) => (
            <div
              key={c.id}
              className="px-2.5 py-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[11px]"
            >
              <div className="font-bold text-[var(--text-secondary)] truncate">{c.labelAr}</div>
              <div className="font-black text-[var(--text-primary)] mt-0.5">{c.mb} ميجا</div>
            </div>
          ))}
        </div>
      )}

      <VaultDoubleConfirmDeleteModal
        isOpen={cleanupKind !== null}
        targetCount={cleanupKind === "term1_vault" ? term1VaultCount : 1}
        scopeLabelAr={
          cleanupKind === "submissions"
            ? "صور حلول الطلاب المصححة ومسودات الاختبارات القديمة مع الاحتفاظ التام بجميع الدرجات"
            : "جميع ملفات الترم الأول في الخزينة"
        }
        onCancel={() => setCleanupKind(null)}
        onConfirmFinalDelete={() => void handleConfirmCleanup()}
      />
    </section>
  );
}
