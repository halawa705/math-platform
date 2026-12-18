"use client";

/**
 * @file student-teacher-announcement-banner.tsx
 * @description شريط رسالة المعلم اليومية أو التنبيه العاجل أعلى بوابة الطالب مع إمكانية الإخفاء المؤقت للرسالة الحالية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import { useEffect, useState } from "react";
import { X } from "lucide-react";

export const MODULE_ID_STUDENT_TEACHER_ANNOUNCEMENT_BANNER =
  "student_teacher_announcement_banner" as const;

const DISMISS_KEY = "math_platform_dismissed_announcement_v1" as const;

export default function StudentTeacherAnnouncementBanner({
  announcementText,
}: {
  readonly announcementText?: string;
}) {
  const clean = (announcementText || "").trim();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!clean || typeof window === "undefined") {
      setDismissed(false);
      return;
    }
    try {
      setDismissed(window.sessionStorage.getItem(DISMISS_KEY) === clean);
    } catch {
      setDismissed(false);
    }
  }, [clean]);

  if (!clean || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, clean);
    } catch {
      // ignore storage error
    }
  };

  return (
    <div
      role="status"
      className="p-3.5 sm:p-4 rounded-2xl bg-[var(--podium-first-bg)] border border-[var(--podium-first-border)]/60 flex items-start justify-between gap-3 shadow-2xs"
    >
      <div className="space-y-0.5 min-w-0">
        <div className="text-[11px] font-black text-[var(--brand-gold)]">
          📢 رسالة من معلمك
        </div>
        <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)] leading-relaxed break-words">
          {clean}
        </p>
      </div>
      <button
        type="button"
        aria-label="إخفاء الرسالة"
        onClick={handleDismiss}
        className="w-8 h-8 rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
