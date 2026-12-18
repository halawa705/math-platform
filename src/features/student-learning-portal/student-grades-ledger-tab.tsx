"use client";

/**
 * @file student-grades-ledger-tab.tsx
 * @description تبويب سجل درجات الطالب العمودي الدائم: يعرض كل الاختبارات المؤداة (النشطة والمؤرشفة)
 * بتاريخ التأدية والدرجة، وفي نهايته بطاقة «مجموع درجاتك حتى الآن».
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطر).
 */

import { useMemo, useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import {
  computeStudentCumulativeGradesSSOT,
  type StudentExamHistoryItem,
} from "@/features/teacher-home-dashboard/grade-honor-roll-calculator";
import { resolveExamTermNumber } from "@/features/electronic-exams-hub/published-online-exams-store";
import {
  buildStudentGradesWhatsAppUrl,
  exportStudentGradesLedgerReportPdf,
} from "./student-grades-report-print-exporter";
import StudentPersonalMistakesNotebook from "./student-personal-mistakes-notebook";

export const MODULE_ID_STUDENT_GRADES_LEDGER_TAB =
  "student_grades_ledger_tab" as const;

export interface StudentGradesLedgerTabProps {
  readonly history: readonly StudentExamHistoryItem[];
  readonly studentNameAr?: string;
  readonly studentCode?: string;
  readonly gradeNameAr?: string;
  readonly isTeacherPreview?: boolean;
  readonly onOpenExamReview?: (examId: string) => void;
}

export default function StudentGradesLedgerTab({
  history,
  studentNameAr = "",
  studentCode,
  gradeNameAr = "",
  isTeacherPreview = false,
  onOpenExamReview,
}: StudentGradesLedgerTabProps) {
  const [termFilter, setTermFilter] = useState<"all" | 1 | 2>("all");

  const filteredHistory = useMemo(
    () =>
      termFilter === "all"
        ? history
        : history.filter((item) => resolveExamTermNumber({ examId: item.examId }) === termFilter),
    [history, termFilter]
  );

  const summary = computeStudentCumulativeGradesSSOT(filteredHistory);

  if (history.length === 0) {
    return (
      <div className="platform-card rounded-3xl p-8 text-center space-y-2 border border-dashed border-[var(--border-strong)]">
        <div className="w-11 h-11 mx-auto rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--brand-gold)]">
          <PlatformVectorIcon name="award" className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-black text-[var(--text-primary)]">
          سجل الدرجات التراكمي
        </h3>
        <p className="text-xs font-bold text-[var(--text-secondary)] max-w-sm mx-auto">
          {isTeacherPreview
            ? "تظهر هنا درجات الطالب الفعلية مرتبة عمودياً بالتاريخ ومجموع الدرجات بعد تسليم أول اختبار."
            : "لم تؤدِّ أي اختبار إلكتروني بعد. ستُحفظ درجاتك هنا دائماً حتى بعد أرشفة الاختبار."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="platform-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-black text-[var(--text-primary)] flex items-center gap-2">
            <PlatformVectorIcon name="award" className="w-5 h-5 text-[var(--brand-gold)]" />
            <span>سجل درجاتي الكامل</span>
          </h2>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-full bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[11px] font-black text-[var(--text-secondary)]">
              {summary.examsCount} {summary.examsCount === 1 ? "اختبار" : "اختبارات"}
            </span>
            <a
              href={buildStudentGradesWhatsAppUrl({
                studentNameAr: studentNameAr || (isTeacherPreview ? "معاينة طالب" : "طالب المنصة"),
                studentCode,
                gradeNameAr,
                history: filteredHistory,
                summary,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-fg)] text-[11px] font-black flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <PlatformVectorIcon name="share" className="w-3.5 h-3.5" />
              <span>مشاركة واتساب</span>
            </a>
            <button
              type="button"
              onClick={() =>
                exportStudentGradesLedgerReportPdf({
                  studentNameAr: studentNameAr || (isTeacherPreview ? "معاينة طالب" : "طالب المنصة"),
                  studentCode,
                  gradeNameAr,
                  history: filteredHistory,
                  summary,
                })
              }
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[var(--hero-bg)] hover:bg-[var(--brand-primary-hover)] text-[var(--hero-fg)] text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
            >
              <PlatformVectorIcon name="printer" className="w-3.5 h-3.5" />
              <span>تصدير / طباعة PDF</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {([
            { id: "all", label: "كل الترمين" },
            { id: 1, label: "الترم الأول" },
            { id: 2, label: "الترم الثاني" },
          ] as const).map((tf) => (
            <button
              key={String(tf.id)}
              type="button"
              onClick={() => setTermFilter(tf.id)}
              className={`min-h-[34px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 transition-colors ${
                termFilter === tf.id
                  ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]"
                  : "bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {filteredHistory.length === 0 ? (
            <p className="py-6 text-center text-xs font-bold text-[var(--text-secondary)]">
              لا توجد اختبارات مسجلة في هذا الفصل الدراسي بعد.
            </p>
          ) : (
            filteredHistory.map((item) => {
            const dateLabel = item.submittedAtIso
              ? new Date(item.submittedAtIso).toLocaleDateString("ar-EG", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })
              : "";
            return (
              <article
                key={item.examId}
                className="p-4 rounded-2xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)] space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xs sm:text-sm font-black text-[var(--text-primary)]">
                        {item.examTitleAr}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[10px] font-black text-[var(--brand-primary)]">
                        {resolveExamTermNumber({ examId: item.examId }) === 2 ? "ترم ٢" : "ترم ١"}
                      </span>
                      {item.isArchived && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[10px] font-black text-[var(--text-secondary)]">
                          مؤرشف
                        </span>
                      )}
                      {item.hasPendingEssay && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-black">
                          بانتظار تصحيح المقالي
                        </span>
                      )}
                    </div>
                    {dateLabel && (
                      <div className="text-[11px] font-bold text-[var(--text-secondary)] flex items-center gap-1">
                        <PlatformVectorIcon name="clock" className="w-3 h-3 text-[var(--brand-gold)]" />
                        <span>تاريخ التأدية: {dateLabel}</span>
                      </div>
                    )}
                  </div>

                  <div className="text-left shrink-0 space-y-0.5">
                    <div className="text-sm sm:text-base font-black text-[var(--brand-primary)] font-mono">
                      {item.earnedMarks} / {item.allocatedMarks}
                    </div>
                    <div className="text-[11px] font-black text-[var(--brand-gold)]">
                      {item.studentPercentage}٪ (متوسط الصف {item.classAveragePercentage}٪)
                    </div>
                  </div>
                </div>

                <div className="relative h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, Math.max(0, item.studentPercentage))}%` }}
                    className="absolute inset-y-0 right-0 rounded-full bg-[var(--brand-gold)]"
                  />
                  <div
                    style={{ right: `${Math.min(99, Math.max(1, item.classAveragePercentage))}%` }}
                    className="absolute inset-y-0 w-0.5 bg-[var(--brand-primary)]"
                    title={`متوسط الصف: ${item.classAveragePercentage}٪`}
                  />
                </div>
              </article>
            );
          })
          )}
        </div>
      </div>

      {/* بطاقة المجموع التراكمي في نهاية التبويب */}
      <section className="platform-hero-banner rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold text-[var(--hero-muted)]">
            مجموع درجاتك حتى الآن ({summary.examsCount} {summary.examsCount === 1 ? "اختبار" : "اختبارات"})
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight">
            {summary.totalEarnedMarks} / {summary.totalAllocatedMarks}
          </div>
        </div>
        <div className="px-4 py-2.5 rounded-2xl bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] text-center shadow-xs">
          <div className="text-[10px] font-black opacity-90">النسبة التراكمية</div>
          <div className="text-xl font-black leading-tight">{summary.cumulativePercentage}٪</div>
        </div>
      </section>

      {!isTeacherPreview && (
        <StudentPersonalMistakesNotebook
          studentCode={studentCode}
          onOpenExamReview={onOpenExamReview}
        />
      )}
    </div>
  );
}
