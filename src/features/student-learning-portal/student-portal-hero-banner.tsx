"use client";

/**
 * @file student-portal-hero-banner.tsx
 * @description ترويسة بوابة الطالب العلمية الهادئة بالترحيب حسب توقيت اليوم ونصيحة المذاكرة الرياضية اليومية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 75 سطراً).
 */

import type { CurriculumGradeNode } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  resolveDailyMathMotivationTipAr,
  resolveSmartStudentGreetingAr,
} from "./student-smart-greeting-helper";

export const MODULE_ID_STUDENT_PORTAL_HERO_BANNER =
  "student_portal_hero_banner" as const;

export default function StudentPortalHeroBanner({
  isTeacherPreview,
  studentName,
  studentCode,
  avatarUrl,
  studentGradeId,
  gradeName,
  enabledGrades,
  onChangePreviewGrade,
}: {
  readonly isTeacherPreview: boolean;
  readonly studentName: string;
  readonly studentCode?: string;
  readonly avatarUrl?: string;
  readonly studentGradeId: string;
  readonly gradeName: string;
  readonly enabledGrades: readonly CurriculumGradeNode[];
  readonly onChangePreviewGrade: (gradeId: string) => void;
}) {
  const greeting = isTeacherPreview
    ? "معاينة شاشة الطالب"
    : resolveSmartStudentGreetingAr(studentName);
  const dailyTip = resolveDailyMathMotivationTipAr();

  return (
    <section className="platform-hero-banner rounded-3xl p-5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {!isTeacherPreview && avatarUrl ? (
            <img
              src={avatarUrl}
              alt={studentName}
              className="w-12 h-12 rounded-full object-cover border-2 border-[var(--brand-gold)] shrink-0 shadow-xs"
            />
          ) : null}
          <div className="space-y-1 min-w-0">
            <h1 className="text-lg sm:text-xl font-black">{greeting}</h1>
            <div className="text-xs font-bold text-[var(--hero-muted)] flex flex-wrap items-center gap-2">
              <span>{gradeName}</span>
              {studentCode && !isTeacherPreview && (
                <span className="px-2.5 py-0.5 rounded-full bg-white/12 border border-white/15 font-mono text-[11px] text-[var(--hero-fg)]">
                  كودك: {studentCode.replace(/^MATH-/i, "")}
                </span>
              )}
            </div>
          </div>
        </div>

        {isTeacherPreview && (
          <select
            aria-label="اختر الصف الدراسي"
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
          💡 نصيحة رياضية: {dailyTip}
        </p>
      )}
    </section>
  );
}
