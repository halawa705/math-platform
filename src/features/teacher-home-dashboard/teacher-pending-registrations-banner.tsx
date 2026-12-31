"use client";

/**
 * @file teacher-pending-registrations-banner.tsx
 * @description شريط موافقة المعلم المالك على طلبات التسجيل الجديدة في الموقع.
 * عند الضغط على «نعم — تكميل التسجيل»، تُفتح نافذة استكمال المجموعة والبيانات المالية ثم التفعيل الفوري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطراً).
 */

import { useEffect, useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import TeacherRegistrationCompletionModal, {
  type CompletedRegistrationPayload,
  type PendingRegForCompletion,
} from "./teacher-registration-completion-modal";

export const MODULE_ID_TEACHER_PENDING_REGISTRATIONS_BANNER =
  "teacher_pending_registrations_banner" as const;

interface PendingRegistrationItem extends PendingRegForCompletion {
  readonly createdAtIso: string;
}

export default function TeacherPendingRegistrationsBanner({
  refreshTick,
}: {
  readonly refreshTick: number;
}) {
  const [requests, setRequests] = useState<readonly PendingRegistrationItem[]>([]);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [completingItem, setCompletingItem] = useState<PendingRegistrationItem | null>(null);
  const [feedbackAr, setFeedbackAr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/teacher/pending-registrations", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { success?: boolean; requests?: PendingRegistrationItem[] } | null) => {
        if (active && data?.success && Array.isArray(data.requests)) {
          setRequests(data.requests);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [refreshTick]);

  if (requests.length === 0 && !feedbackAr) return null;

  const handleAction = async (
    studentCode: string,
    action: "approve" | "reject",
    completion?: CompletedRegistrationPayload
  ) => {
    setBusyCode(studentCode);
    setFeedbackAr(null);
    try {
      const res = await fetch("/api/teacher/pending-registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentCode, action, completion }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        mirroredToApp?: boolean;
        requests?: PendingRegistrationItem[];
      };
      if (res.ok && data.success && Array.isArray(data.requests)) {
        setRequests(data.requests);
        setCompletingItem(null);
        setFeedbackAr(
          action === "approve"
            ? data.mirroredToApp
              ? "✓ تم تكميل بيانات الطالب وتفعيله في الموقع وتطبيقي الإدارة والطالب معاً."
              : "✓ تم قبول الطالب وتفعيله في الموقع (وسيصل للتطبيق بمجرد ربط السنتر)."
            : "تم رفض طلب التسجيل."
        );
      }
    } finally {
      setBusyCode(null);
    }
  };

  const handleApproveAll = async () => {
    setBusyCode("__ALL__");
    setFeedbackAr(null);
    try {
      const res = await fetch("/api/teacher/pending-registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve_all" }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        approvedCount?: number;
        requests?: PendingRegistrationItem[];
      };
      if (res.ok && data.success && Array.isArray(data.requests)) {
        setRequests(data.requests);
        setFeedbackAr(
          `✓ تم قبول ${data.approvedCount ?? 0} طالب وتفعيلهم في الموقع وتطبيقي الإدارة والطالب معاً.`
        );
      }
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <>
      <section className="platform-card rounded-3xl p-4 sm:p-5 border-[var(--brand-gold)]/70 bg-[var(--podium-first-bg)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-black text-[var(--text-primary)] flex items-center gap-2">
            <PlatformVectorIcon name="user-plus" className="w-4 h-4 text-[var(--brand-gold)]" />
            <span>طلبات تسجيل طلاب جدد بانتظار موافقتك ({requests.length})</span>
          </h2>
          <div className="flex items-center gap-2">
            {requests.length >= 2 && (
              <button
                type="button"
                disabled={busyCode !== null}
                onClick={() => void handleApproveAll()}
                className="min-h-[38px] px-3.5 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-fg)] text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {busyCode === "__ALL__" ? "جارٍ القبول..." : `قبول الكل سريعاً (${requests.length})`}
              </button>
            )}
          </div>
        </div>

        {feedbackAr && (
          <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300">
            {feedbackAr}
          </div>
        )}

        <div className="space-y-2.5">
          {requests.map((req) => (
            <div
              key={req.studentCode}
              className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs sm:text-sm font-black text-[var(--text-primary)]">
                  {req.fullNameAr} ({req.isFemale ? "طالبة" : "طالب"})
                </div>
                <div className="text-[11px] font-bold text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
                  <span>{req.gradeNameAr}</span>
                  {req.preferredGroupNameAr && (
                    <>
                      <span>•</span>
                      <span className="text-[var(--brand-gold)]">{req.preferredGroupNameAr}</span>
                    </>
                  )}
                  <span>•</span>
                  <span className="font-mono">ولي الأمر: {req.parentPhone || req.phone}</span>
                  <span>•</span>
                  <span className="font-mono text-[var(--brand-primary)]">{req.altNumericCode}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyCode === req.studentCode}
                  onClick={() => setCompletingItem(req)}
                  className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-fg)] text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  نعم — تكميل التسجيل وتفعيله
                </button>
                <button
                  type="button"
                  disabled={busyCode === req.studentCode}
                  onClick={() => void handleAction(req.studentCode, "reject")}
                  className="min-h-[44px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  رفض
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {completingItem && (
        <TeacherRegistrationCompletionModal
          item={completingItem}
          busy={busyCode === completingItem.studentCode}
          onCancel={() => setCompletingItem(null)}
          onConfirm={(payload) =>
            void handleAction(completingItem.studentCode, "approve", payload)
          }
        />
      )}
    </>
  );
}
