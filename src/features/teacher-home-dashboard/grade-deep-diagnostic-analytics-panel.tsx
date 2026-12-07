"use client";

/**
 * @file grade-deep-diagnostic-analytics-panel.tsx
 * @description لوحة تشخيص نقاط القوة والضعف للصف الدراسي (تحليل آخر اختبار + التحليل التراكمي لجميع الاختبارات)
 * بالهوية الموحدة والأيقونات الخطية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 215 سطراً).
 */

import { useState, useMemo } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { analyzeGradeLatestAndCumulativeDiagnostics } from "./exam-strengths-weaknesses-analyzer";
import GradeDiagnosticBranchesAndTiersCard from "./grade-diagnostic-branches-and-tiers-card";
import GradeDiagnosticPsychometricAndRemediationCard from "./grade-diagnostic-psychometric-and-remediation-card";

export const MODULE_ID_GRADE_DEEP_DIAGNOSTIC_ANALYTICS_PANEL = "grade_deep_diagnostic_analytics_panel" as const;

export interface GradeDeepDiagnosticAnalyticsPanelProps {
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly refreshTick: number;
}

export default function GradeDeepDiagnosticAnalyticsPanel({
  gradeId,
  gradeNameAr,
  refreshTick,
}: GradeDeepDiagnosticAnalyticsPanelProps) {
  const [scope, setScope] = useState<"latest" | "cumulative">("latest");

  const { latestExamReport, cumulativeReport } = useMemo(() => {
    void refreshTick;
    return analyzeGradeLatestAndCumulativeDiagnostics(gradeId);
  }, [gradeId, refreshTick]);

  const strengths = scope === "latest" ? latestExamReport?.strengthQuestions ?? [] : cumulativeReport.topStrengthsAcrossExams;
  const weaknesses = scope === "latest" ? latestExamReport?.weaknessQuestions ?? [] : cumulativeReport.topWeaknessesAcrossExams;
  const activeProfessional =
    scope === "latest" ? latestExamReport?.professional ?? null : cumulativeReport.professional;

  return (
    <section className="p-6 rounded-3xl platform-card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-[var(--text-primary)] flex items-center gap-2">
            <PlatformVectorIcon name="brain" className="w-5 h-5 text-[var(--brand-gold)]" />
            <span>تشخيص نقاط القوة والضعف — {gradeNameAr}</span>
          </h2>
          <p className="text-xs font-bold text-[var(--text-secondary)]">
            تحليل ذري لإجابات الطلاب في كل سؤال لتحديد المفاهيم المتقنة والأسئلة التي تحتاج مراجعة
          </p>
        </div>

        <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
          {([
            { id: "latest", label: "آخر اختبار", icon: "target" },
            { id: "cumulative", label: `جميع اختبارات الصف (${cumulativeReport.totalExamsCount})`, icon: "trending" },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                scope === tab.id
                  ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] border border-[var(--border-hairline)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <PlatformVectorIcon name={tab.icon} className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {scope === "latest" ? (
        !latestExamReport || latestExamReport.questionStats.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)] text-center text-xs font-bold text-[var(--text-secondary)]">
            سيظهر التشخيص التفصيلي للأسئلة فور قيام طلاب {gradeNameAr} بتسليم أحدث اختبار إلكتروني.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black text-[var(--text-primary)]">
              <span className="flex items-center gap-1.5">
                <PlatformVectorIcon name="pin" className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
                <span>{latestExamReport.examTitleAr}</span>
              </span>
              <span className="text-[var(--text-secondary)]">
                {latestExamReport.submissionsCount} طالب سلّم • متوسط الاختبار:{" "}
                <strong className="text-[var(--brand-gold)]">{latestExamReport.averageScorePct}٪</strong>
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-extrabold text-[var(--text-secondary)] flex items-center gap-1.5">
                <PlatformVectorIcon name="dashboard" className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                <span>نسبة الإجابة الصحيحة لكل سؤال في الاختبار:</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                {latestExamReport.questionStats.map((q) => {
                  const tone = q.masteryPct >= 80
                    ? "border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200"
                    : q.errorPct >= 40
                      ? "border-rose-300 bg-rose-50/60 dark:border-rose-800 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200"
                      : "border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200";
                  const barTone = q.masteryPct >= 80 ? "bg-emerald-600" : q.errorPct >= 40 ? "bg-rose-600" : "bg-amber-500";
                  return (
                    <div key={q.questionId} className={`p-2.5 rounded-2xl border ${tone} space-y-1`}>
                      <div className="flex items-center justify-between text-xs font-black">
                        <span>سؤال {q.displayOrderNumber}</span>
                        <span className="font-mono">{q.masteryPct}٪ صح</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                        <div className={`h-full ${barTone}`} style={{ width: `${q.masteryPct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )
      ) : cumulativeReport.examTrendSeries.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)] text-center text-xs font-bold text-[var(--text-secondary)]">
          لا توجد بيانات تراكمية بعد لطلاب {gradeNameAr}.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-xs font-black text-[var(--text-primary)] flex items-center gap-1.5">
            <PlatformVectorIcon name="trending" className="w-4 h-4 text-[var(--brand-gold)]" />
            <span>
              تطور متوسط درجات {gradeNameAr} عبر الاختبارات ({cumulativeReport.totalSubmissionsCount} تسليم إجمالي • المتوسط العام {cumulativeReport.overallAveragePct}٪):
            </span>
          </div>
          <div className="h-40 flex items-end justify-around gap-3 pt-4 border-b border-[var(--border-hairline)]">
            {cumulativeReport.examTrendSeries.map((ex) => (
              <div key={ex.examId} className="flex-1 max-w-[96px] h-full flex flex-col justify-end items-center gap-1">
                <span className="text-[11px] font-black font-mono text-[var(--brand-gold)]">{ex.averagePct}٪</span>
                <div
                  style={{ height: `${Math.max(8, (ex.averagePct / 100) * 80)}%` }}
                  className="w-full rounded-t-xl bg-gradient-to-t from-[var(--brand-primary)] to-[var(--brand-gold)]"
                />
                <span className="text-[10px] font-bold text-[var(--text-secondary)] truncate max-w-full">
                  {ex.examTitleAr.replace(/^اختبار\s*—\s*/, "")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {(strengths.length > 0 || weaknesses.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 space-y-2.5">
            <h3 className="text-xs font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <PlatformVectorIcon name="check" className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>نقاط قوة الطلاب (أسئلة متقنة بلا أخطاء تذكر)</span>
            </h3>
            {strengths.length === 0 ? (
              <p className="text-xs font-bold text-emerald-800/70 dark:text-emerald-300/70">لم يتجاوز أي سؤال نسبة إتقان ٨٠٪ حتى الآن.</p>
            ) : (
              <ul className="space-y-2 text-xs font-bold text-emerald-950 dark:text-emerald-100">
                {strengths.map((q) => (
                  <li key={q.questionId} className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-emerald-200/80 dark:border-emerald-800/60">
                    <div className="flex items-center justify-between font-black">
                      <span>سؤال {q.displayOrderNumber} ({q.lessonTitleAr})</span>
                      <span className="text-emerald-700 dark:text-emerald-400">{q.masteryPct}٪ إتقان</span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{q.promptSnippetAr}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-800/70 space-y-2.5">
            <h3 className="text-xs font-black text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
              <PlatformVectorIcon name="alert" className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>نقاط ضعف الطلاب (أسئلة أخطأ فيها معظم الطلاب)</span>
            </h3>
            {weaknesses.length === 0 ? (
              <p className="text-xs font-bold text-rose-800/70 dark:text-rose-300/70">ممتاز! لا توجد أسئلة تجاوزت نسبة الخطأ فيها ٤٠٪.</p>
            ) : (
              <ul className="space-y-2 text-xs font-bold text-rose-950 dark:text-rose-100">
                {weaknesses.map((q) => (
                  <li key={q.questionId} className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-rose-200/80 dark:border-rose-800/60">
                    <div className="flex items-center justify-between font-black">
                      <span>سؤال {q.displayOrderNumber} ({q.lessonTitleAr})</span>
                      <span className="text-rose-600 dark:text-rose-400">{q.errorPct}٪ أخطأوا</span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{q.promptSnippetAr}</p>
                    {q.topWrongChoiceLabelAr && (
                      <p className="text-[11px] font-black text-[var(--brand-gold)] mt-1">الخطأ الشائع: {q.topWrongChoiceLabelAr}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {activeProfessional && (
        <>
          <GradeDiagnosticBranchesAndTiersCard
            branchStats={activeProfessional.branchStats}
            studentTiers={activeProfessional.studentTiers}
          />
          <GradeDiagnosticPsychometricAndRemediationCard
            gradeId={gradeId}
            psychometricQuestions={activeProfessional.psychometricQuestions}
            remediationPlan={activeProfessional.remediationPlan}
          />
        </>
      )}
    </section>
  );
}
