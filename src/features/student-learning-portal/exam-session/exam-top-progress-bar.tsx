"use client";

/**
 * @file exam-top-progress-bar.tsx
 * @description شريط التقدم العلوي الثابت للاختبار الإلكتروني بالهوية الموحدة: يعرض «س ٣ من ١٠» وشريط التقدم والمؤقت التنازلي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 95 سطراً).
 */

import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { formatNumeralsByModeSSOT } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import ExamExpiryCountdownPill from "@/features/electronic-exams-hub/exam-expiry-countdown-pill";
import StudentExamFontScaleControl from "./student-exam-font-scale-control";
import StudentSoundEffectsToggleButton from "./student-sound-effects-toggle-button";

export const MODULE_ID_EXAM_TOP_PROGRESS_BAR =
  "exam_top_progress_bar" as const;

export interface ExamTopProgressBarProps {
  readonly examTitleAr: string;
  readonly currentIndex: number;
  readonly totalQuestions: number;
  readonly answeredCount: number;
  readonly remainingSeconds: number;
  readonly isSubmitted: boolean;
  readonly durationMinutes?: number;
  readonly expiresAtIso?: string;
  readonly isEphemeralPractice?: boolean;
}

export default function ExamTopProgressBar({
  examTitleAr,
  currentIndex,
  totalQuestions,
  answeredCount,
  remainingSeconds,
  isSubmitted,
  durationMinutes,
  expiresAtIso,
  isEphemeralPractice = false,
}: ExamTopProgressBarProps) {
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const formattedTime = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const isUrgent = remainingSeconds <= 180 && !isSubmitted;
  const progressPct =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  return (
    <div className="sticky top-[68px] z-20 p-3.5 rounded-3xl bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-black text-[var(--text-primary)] truncate">
            {examTitleAr}
          </h3>
          <p className="text-[11px] font-extrabold text-[var(--brand-gold)]">
            س {formatNumeralsByModeSSOT(currentIndex + 1, "eastern")} من{" "}
            {formatNumeralsByModeSSOT(totalQuestions, "eastern")} • أجبت على{" "}
            {formatNumeralsByModeSSOT(answeredCount, "eastern")}
          </p>
        </div>

        {!isSubmitted && !isEphemeralPractice && (
          <div
            className={`px-3 py-1.5 rounded-2xl border text-xs font-black flex items-center gap-1.5 ${
              isUrgent
                ? "bg-rose-600 border-rose-500 text-white animate-pulse"
                : "bg-[var(--hero-bg)] border-[var(--brand-gold)]/40 text-[var(--hero-fg)]"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isUrgent ? "bg-white" : "bg-[var(--brand-gold)]"}`} />
            <PlatformVectorIcon
              name="clock"
              className={`w-3.5 h-3.5 ${isUrgent ? "text-white" : "text-[var(--brand-gold)]"}`}
            />
            <span className="font-mono tracking-wider">
              {formatNumeralsByModeSSOT(formattedTime, "eastern")}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {durationMinutes && expiresAtIso ? (
          <ExamExpiryCountdownPill
            durationMinutes={durationMinutes}
            expiresAtIso={expiresAtIso}
          />
        ) : (
          <span />
        )}
        <div className="flex items-center gap-1.5">
          <StudentExamFontScaleControl />
          <StudentSoundEffectsToggleButton />
        </div>
      </div>

      <div className="w-full h-2 rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
        <div
          className="h-full bg-gradient-to-l from-[var(--brand-gold)] to-[var(--brand-primary)] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}
