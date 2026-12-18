"use client";

/**
 * @file student-portal-hero-banner.tsx
 * @description ترويسة بوابة الطالب الذكية بالترحيب حسب توقيت اليوم، نصيحة رياضية يومية، شارة التفوق، وزر بطاقة الهوية الرقمية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { useState } from "react";
import { IdCard } from "lucide-react";
import type { CurriculumGradeNode } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import type { StudentExamHistoryItem } from "@/features/teacher-home-dashboard/grade-honor-roll-calculator";
import {
  resolveDailyMathMotivationTipAr,
  resolveSmartStudentGreetingAr,
} from "./student-smart-greeting-helper";
import StudentExamStreakBadge from "./student-exam-streak-badge";
import StudentDigitalIdentityCardModal from "./student-digital-identity-card-modal";

export const MODULE_ID_STUDENT_PORTAL_HERO_BANNER =
  "student_portal_hero_banner" as const;

export default function StudentPortalHeroBanner({
  isTeacherPreview,
  studentName,
  studentCode,
  studentGradeId,
  gradeName,
  enabledGrades,
  history,
  onChangePreviewGrade,
}: {
  readonly isTeacherPreview: boolean;
  readonly studentName: string;
  readonly studentCode?: string;
  readonly studentGradeId: string;
  readonly gradeName: string;
  readonly enabledGrades: readonly CurriculumGradeNode[];
  readonly history: readonly StudentExamHistoryItem[];
  readonly onChangePreviewGrade: (gradeId: string) => void;
}) {
  const [idCardOpen, setIdCardOpen] = useState(false);
  const greeting = isTeacherPreview
    ? "معاينة شاشة الطالب"
    : resolveSmartStudentGreetingAr(studentName);
  const dailyTip = resolveDailyMathMotivationTipAr();

  return (
    <>
      <section className="platform-hero-banner rounded-3xl p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h1 className="text-lg sm:text-xl font-black">{greeting}</h1>
            <div className="text-xs font-bold text-[var(--hero-muted)] flex flex-wrap items-center gap-2">
              <span>{gradeName}</span>
              {studentCode && !isTeacherPreview && (
                <button
                  type="button"
                  onClick={() => setIdCardOpen(true)}
                  className="px-2.5 py-0.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 font-mono text-[11px] text-[var(--hero-fg)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <IdCard className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
                  <span>بطاقتي ({studentCode.replace(/^MATH-/i, "")})</span>
                </button>
              )}
              {!isTeacherPreview && <StudentExamStreakBadge history={history} />}
            </div>
          </div>

          {isTeacherPreview && (
            <select
              value={studentGradeId}
              onChange={(e) => onChangePreviewGrade(e.target.value)}
              className="px-3 py-2 rounded-xl border border-white/20 bg-white/12 text-[var(--hero-fg)] text-xs font-black outline-none"
            >
              {enabledGrades.map((g) => (
                <option key={g.id} value={g.id} className="text-slate-900">
                  {g.nameArabic}
                </option>
              ))}
            </select>
          )}
        </div>

        {!isTeacherPreview && (
          <p className="text-[11px] font-bold text-[var(--hero-muted)]/95 bg-white/8 border border-white/12 rounded-xl px-3 py-1.5">
            💡 نصيحة اليوم: {dailyTip}
          </p>
        )}
      </section>

      {idCardOpen && studentCode && !isTeacherPreview && (
        <StudentDigitalIdentityCardModal
          studentNameAr={studentName}
          studentCode={studentCode}
          gradeNameAr={gradeName}
          onClose={() => setIdCardOpen(false)}
        />
      )}
    </>
  );
}
