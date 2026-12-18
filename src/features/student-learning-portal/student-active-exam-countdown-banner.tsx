"use client";

/**
 * @file student-active-exam-countdown-banner.tsx
 * @description بطاقة عدّاد تنازلي أنيق لأقرب اختبار مفتوح لم يحله الطالب بعد مع زر بدء فوري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import { useEffect, useState } from "react";
import type { PublishedOnlineExam } from "@/features/electronic-exams-hub/published-online-exams-store";
import { formatExamCountdownParts } from "@/features/electronic-exams-hub/exam-expiry-countdown-pill";
import { formatNumeralsByModeSSOT } from "@math-pdf-core/ssot/numeral-and-unit-ssot";

export const MODULE_ID_STUDENT_ACTIVE_EXAM_COUNTDOWN_BANNER =
  "student_active_exam_countdown_banner" as const;

export default function StudentActiveExamCountdownBanner({
  unsolvedExams,
  onStartExam,
}: {
  readonly unsolvedExams: readonly PublishedOnlineExam[];
  readonly onStartExam: (examId: string) => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  if (unsolvedExams.length === 0) return null;

  const nearest = [...unsolvedExams].sort(
    (a, b) => Date.parse(a.expiresAtIso) - Date.parse(b.expiresAtIso)
  )[0];
  const countdown = formatExamCountdownParts(nearest.expiresAtIso, nowMs);
  if (countdown.isExpired) return null;

  const durationAr = formatNumeralsByModeSSOT(
    String(nearest.durationMinutes || 60),
    "eastern"
  );

  return (
    <section className="p-4 sm:p-5 rounded-3xl platform-card border-[var(--brand-gold)]/55 flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-black">
          <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300">
            🎯 اختبار مفتوح بانتظارك
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-[var(--brand-gold)]/15 text-[var(--text-primary)]">
            ⏳ {countdown.labelAr}
          </span>
        </div>
        <h3 className="text-sm sm:text-base font-black text-[var(--text-primary)] truncate">
          {nearest.titleAr}
        </h3>
        <p className="text-[11px] font-bold text-[var(--text-secondary)]">
          ⏱️ مدة الاختبار: {durationAr} دقيقة •{" "}
          {formatNumeralsByModeSSOT(String(nearest.questions.length), "eastern")} أسئلة
        </p>
      </div>

      <button
        type="button"
        onClick={() => onStartExam(nearest.examId)}
        className="min-h-[44px] px-5 rounded-2xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-fg)] text-xs font-black shadow-sm cursor-pointer shrink-0 transition-transform active:scale-[0.98]"
      >
        ابدأ الاختبار الآن ⬅
      </button>
    </section>
  );
}
