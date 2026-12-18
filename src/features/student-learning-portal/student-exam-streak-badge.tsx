"use client";

/**
 * @file student-exam-streak-badge.tsx
 * @description شارة سلسلة الالتزام والتفوق للطالب بناءً على اختباراته المتتالية الفعلية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import { MIN_HONOR_ROLL_PERCENTAGE_SSOT } from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";
import type { StudentExamHistoryItem } from "@/features/teacher-home-dashboard/grade-honor-roll-calculator";

export const MODULE_ID_STUDENT_EXAM_STREAK_BADGE =
  "student_exam_streak_badge" as const;

export interface StudentHonorStreakStats {
  readonly totalCompleted: number;
  readonly consecutiveHonor: number;
}

export function computeStudentHonorStreak(
  history: readonly StudentExamHistoryItem[]
): StudentHonorStreakStats {
  if (history.length === 0) return { totalCompleted: 0, consecutiveHonor: 0 };
  const sorted = [...history].sort((a, b) =>
    (b.submittedAtIso || "").localeCompare(a.submittedAtIso || "")
  );
  let consecutiveHonor = 0;
  for (const item of sorted) {
    if (item.studentPercentage >= MIN_HONOR_ROLL_PERCENTAGE_SSOT) {
      consecutiveHonor += 1;
    } else {
      break;
    }
  }
  return { totalCompleted: sorted.length, consecutiveHonor };
}

export default function StudentExamStreakBadge({
  history,
}: {
  readonly history: readonly StudentExamHistoryItem[];
}) {
  const stats = computeStudentHonorStreak(history);
  if (stats.totalCompleted === 0) return null;

  const isHotStreak = stats.consecutiveHonor >= 2;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black border ${
        isHotStreak
          ? "bg-[var(--brand-gold)]/20 border-[var(--brand-gold)]/60 text-[var(--hero-fg)]"
          : "bg-white/12 border-white/20 text-[var(--hero-fg)]"
      }`}
    >
      <span>{isHotStreak ? "🔥" : "⭐"}</span>
      <span>
        {isHotStreak
          ? `سلسلة تفوق: ${stats.consecutiveHonor} اختبارات متتالية`
          : `أتممت ${stats.totalCompleted} ${stats.totalCompleted === 1 ? "اختبار" : "اختبارات"}`}
      </span>
    </span>
  );
}
