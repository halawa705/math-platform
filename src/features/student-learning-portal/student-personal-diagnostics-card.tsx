"use client";

/**
 * @file student-personal-diagnostics-card.tsx
 * @description بطاقة تشخيص نقاط القوة والدروس التي يحتاج الطالب لمراجعتها شخصياً من واقع اختباراته
 * مع عرض أوراق المراجعة المنشورة لصفه بالهوية الموحدة والأيقونات الخطية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type { StudentPersonalDiagnosticSummary } from "@/core/exam-grading/student-personal-diagnostics-calculator";
import StudentPublishedRemedialWorksheetsCard from "./student-published-remedial-worksheets-card";

export const MODULE_ID_STUDENT_PERSONAL_DIAGNOSTICS_CARD =
  "student_personal_diagnostics_card" as const;

export interface StudentPersonalDiagnosticsCardProps {
  readonly summary: StudentPersonalDiagnosticSummary;
  readonly gradeId?: string;
  readonly onOpenBooklets?: () => void;
}

const TREND_BADGE: Record<
  StudentPersonalDiagnosticSummary["trendStatus"],
  { readonly label: string; readonly cls: string }
> = {
  improving: {
    label: "مستوى متصاعد",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  stable: {
    label: "أداء مستقر",
    cls: "bg-[var(--bg-surface-muted)] text-[var(--brand-primary)] border border-[var(--border-hairline)]",
  },
  declining: {
    label: "يحتاج انتباهاً",
    cls: "bg-rose-500/15 text-rose-700 dark:text-rose-200",
  },
  single: {
    label: "بداية المشوار",
    cls: "bg-[var(--brand-gold)]/15 text-[var(--brand-gold)]",
  },
};

export default function StudentPersonalDiagnosticsCard({
  summary,
  gradeId,
  onOpenBooklets,
}: StudentPersonalDiagnosticsCardProps) {
  if (summary.totalExamsTaken === 0) {
    return (
      <section className="p-5 sm:p-6 rounded-3xl platform-card space-y-4">
        <StudentPublishedRemedialWorksheetsCard gradeId={gradeId} />
      </section>
    );
  }

  const badge = TREND_BADGE[summary.trendStatus];

  return (
    <section className="p-5 sm:p-6 rounded-3xl platform-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-[var(--text-primary)] flex items-center gap-2">
            <PlatformVectorIcon name="compass" className="w-5 h-5 text-[var(--brand-gold)]" />
            <span>خطة مراجعتي الشخصية: ما أتقنته وما أحتاج لمراجعته</span>
          </h2>
          <p className="text-xs font-bold text-[var(--text-secondary)] mt-0.5">
            متوسطك العام عبر {summary.totalExamsTaken} اختبارات: {summary.personalAveragePct}٪
          </p>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-black ${badge.cls}`}>
          {badge.label}
        </span>
      </div>

      {summary.branchMasteries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {summary.branchMasteries.map((b) => (
            <div key={b.branchId} className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] space-y-1.5">
              <div className="flex items-center justify-between text-xs font-black text-[var(--text-primary)]">
                <span>
                  <span className="font-mono text-[var(--brand-gold)] ml-1">{b.symbolBadge}</span>
                  {b.branchNameAr}
                </span>
                <span className="font-mono">{b.masteryPct}٪</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    b.tone === "strong" ? "bg-emerald-600" : b.tone === "moderate" ? "bg-amber-500" : "bg-rose-600"
                  }`}
                  style={{ width: `${b.masteryPct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="p-3.5 rounded-2xl bg-emerald-500/[0.06] border border-emerald-500/25 space-y-2">
          <div className="font-black text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
            <PlatformVectorIcon name="check" className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>دروس أتقنتها جيداً (≥ ٨٠٪)</span>
          </div>
          {summary.strengthLessons.length === 0 ? (
            <p className="font-bold text-[var(--text-secondary)]">واصل الحل لتصل لدروس فوق ٨٠٪ إتقان.</p>
          ) : (
            summary.strengthLessons.map((l) => (
              <div key={l.lessonKey} className="p-2 rounded-xl bg-[var(--bg-surface)] border border-emerald-500/20 flex items-center justify-between gap-2 font-bold">
                <span className="truncate text-[var(--text-primary)]">{l.lessonTitleAr}</span>
                <span className="font-mono text-emerald-700 dark:text-emerald-300 shrink-0">{l.masteryPct}٪</span>
              </div>
            ))
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-rose-500/[0.06] border border-rose-500/25 space-y-2">
          <div className="font-black text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
            <PlatformVectorIcon name="book" className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span>دروس تحتاج لمراجعتها شخصياً</span>
          </div>
          {summary.weaknessLessons.length === 0 ? (
            <p className="font-bold text-emerald-700 dark:text-emerald-300">ممتاز! كل دروسك حالياً في مستوى جيد جداً.</p>
          ) : (
            <div className="space-y-1.5">
              {summary.weaknessLessons.map((l) => (
                <div key={l.lessonKey} className="p-2 rounded-xl bg-[var(--bg-surface)] border border-rose-500/20 space-y-1">
                  <div className="flex items-center justify-between gap-2 font-black text-[var(--text-primary)]">
                    <span className="truncate">{l.lessonTitleAr}</span>
                    <span className="font-mono text-rose-600 dark:text-rose-300 shrink-0">
                      أخطأت {l.wrongCount}/{l.totalCount}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                    <div className="h-full rounded-full bg-rose-500" style={{ width: `${Math.max(8, l.masteryPct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/45 flex flex-wrap items-center justify-between gap-2 text-xs font-black text-[var(--text-primary)]">
        <span className="flex items-center gap-1.5">
          <PlatformVectorIcon name="lightbulb" className="w-4 h-4 text-[var(--brand-gold)] shrink-0" />
          <span>خطوتك القادمة: {summary.nextFocusTipAr}</span>
        </span>
        {onOpenBooklets && (
          <button
            type="button"
            onClick={onOpenBooklets}
            className="min-h-[36px] px-3 py-1 rounded-xl bg-[var(--hero-bg)] text-[var(--hero-fg)] text-[11px] font-black cursor-pointer shrink-0"
          >
            فتح المذكرات وأوراق المراجعة
          </button>
        )}
      </div>

      <StudentPublishedRemedialWorksheetsCard gradeId={gradeId} compactIfEmpty />
    </section>
  );
}
