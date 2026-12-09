"use client";

/**
 * @file teacher-pin-reset-requests-banner.tsx
 * @description شريط موافقة المعلم المالك على طلبات استعادة الرقم السري أو كود الطالب.
 * لا يظهر إلا عند وجود طلبات قيد الانتظار أو تمت الموافقة عليها ولم يُكمل الطالب التعيين بعد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import { useEffect, useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type { StudentPinResetRequest } from "@/core/auth/student-pin-reset-server-store";
import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";

export const MODULE_ID_TEACHER_PIN_RESET_REQUESTS_BANNER =
  "teacher_pin_reset_requests_banner" as const;

export interface TeacherPinResetRequestsBannerProps {
  readonly refreshTick: number;
}

export default function TeacherPinResetRequestsBanner({
  refreshTick,
}: TeacherPinResetRequestsBannerProps) {
  const [requests, setRequests] = useState<readonly StudentPinResetRequest[]>([]);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/teacher-reset-requests", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { success?: boolean; requests?: StudentPinResetRequest[] } | null) => {
        if (active && data?.success && Array.isArray(data.requests)) {
          setRequests(data.requests);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [refreshTick]);

  if (requests.length === 0) return null;

  const handleAction = async (studentCode: string, action: "approve" | "reject") => {
    setBusyCode(studentCode);
    try {
      const res = await fetch("/api/auth/teacher-reset-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentCode, action }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        requests?: StudentPinResetRequest[];
      };
      if (res.ok && data.success && Array.isArray(data.requests)) {
        setRequests(data.requests);
      }
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <section className="platform-card rounded-3xl p-4 sm:p-5 border-[var(--brand-gold)]/65 bg-[var(--podium-first-bg)] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-black text-[var(--text-primary)] flex items-center gap-2">
          <PlatformVectorIcon name="key" className="w-4 h-4 text-[var(--brand-gold)]" />
          <span>طلبات استعادة كود أو رقم سري ({requests.length})</span>
        </h2>
        <span className="text-[11px] font-bold text-[var(--text-secondary)]">
          تُفعَّل للطالب فور موافقتك
        </span>
      </div>

      <div className="space-y-2.5">
        {requests.map((req) => {
          const gradeName =
            EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === req.gradeId)?.nameArabic || req.gradeId;
          const isApproved = req.status === "approved";
          return (
            <div
              key={req.studentCode}
              className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs sm:text-sm font-black text-[var(--text-primary)]">
                  {req.fullNameAr}
                </div>
                <div className="text-[11px] font-bold text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
                  <span>{gradeName}</span>
                  <span>•</span>
                  <span className="font-mono">{req.phone}</span>
                  <span>•</span>
                  <span className="font-mono text-[var(--brand-primary)]">
                    كود سريع: {req.altNumericCode} ({req.studentCode})
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isApproved ? (
                  <span className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/45 text-[11px] font-black text-[var(--brand-gold)]">
                    بانتظار كتابة الطالب للرقم الجديد
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busyCode === req.studentCode}
                    onClick={() => void handleAction(req.studentCode, "approve")}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-fg)] text-xs font-black cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    موافقة على تعيين رقم سري جديد
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyCode === req.studentCode}
                  onClick={() => void handleAction(req.studentCode, "reject")}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-secondary)] hover:text-rose-600 cursor-pointer disabled:opacity-50"
                >
                  حذف
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
