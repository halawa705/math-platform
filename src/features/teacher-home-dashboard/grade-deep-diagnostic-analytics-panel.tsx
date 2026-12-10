"use client";

/**
 * @file grade-deep-diagnostic-analytics-panel.tsx
 * @description لوحة تشخيص نقاط القوة والضعف للصف الدراسي (حسب الدروس + الفروع + اختيار اختبار محدد + طباعة A4)
 * مع كارت صناعة برومبت ورقة العمل العلاجية المرن القابل للطي والفتح ووسم الدروس المراجَعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 295 سطراً).
 */

import { useEffect, useMemo, useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import {
  loadRemedialPrefsForGradeSSOT,
  loadReviewedLessonsMapForGradeSSOT,
  refreshRemedialReviewStateFromSupabaseSSOT,
  REMEDIAL_REVIEW_STATE_UPDATED_EVENT,
  type RemedialPromptGradePrefs,
  type ReviewedLessonTagRecord,
} from "@/core/ssot/remedial-lesson-review-state-ssot";
import {
  analyzeGradeLatestAndCumulativeDiagnostics,
  buildSingleExamDiagnosticReport,
} from "./exam-strengths-weaknesses-analyzer";
import GradeRemedialPromptCollapsibleCard from "./grade-remedial-prompt-collapsible-card";
import GradeLessonMasteryBreakdownCard from "./grade-lesson-mastery-breakdown-card";
import GradeDiagnosticBranchesAndTiersCard from "./grade-diagnostic-branches-and-tiers-card";
import GradeDiagnosticPsychometricAndRemediationCard from "./grade-diagnostic-psychometric-and-remediation-card";
import { printGradeDiagnosticReportA4 } from "./grade-diagnostic-pdf-report-exporter";

export const MODULE_ID_GRADE_DEEP_DIAGNOSTIC_ANALYTICS_PANEL =
  "grade_deep_diagnostic_analytics_panel" as const;

export interface GradeDeepDiagnosticAnalyticsPanelProps {
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly refreshTick: number;
  readonly termFilter?: "all" | 1 | 2;
}

export default function GradeDeepDiagnosticAnalyticsPanel({
  gradeId,
  gradeNameAr,
  refreshTick,
  termFilter,
}: GradeDeepDiagnosticAnalyticsPanelProps) {
  const [scopeMode, setScopeMode] = useState<"latest" | "cumulative" | "specific">("latest");
  const [specificExamId, setSpecificExamId] = useState<string>("");
  const [prefs, setPrefs] = useState<RemedialPromptGradePrefs>(() =>
    loadRemedialPrefsForGradeSSOT(gradeId)
  );
  const [reviewedMap, setReviewedMap] = useState<Readonly<Record<string, ReviewedLessonTagRecord>>>(
    () => loadReviewedLessonsMapForGradeSSOT(gradeId)
  );

  useEffect(() => {
    const syncReviewState = () => {
      setPrefs(loadRemedialPrefsForGradeSSOT(gradeId));
      setReviewedMap(loadReviewedLessonsMapForGradeSSOT(gradeId));
    };
    syncReviewState();
    void refreshRemedialReviewStateFromSupabaseSSOT();
    window.addEventListener(REMEDIAL_REVIEW_STATE_UPDATED_EVENT, syncReviewState);
    return () => {
      window.removeEventListener(REMEDIAL_REVIEW_STATE_UPDATED_EVENT, syncReviewState);
    };
  }, [gradeId]);

  const { latestExamReport, cumulativeReport } = useMemo(() => {
    void refreshTick;
    return analyzeGradeLatestAndCumulativeDiagnostics(gradeId, prefs.errorThresholdPct, termFilter);
  }, [gradeId, refreshTick, prefs.errorThresholdPct, termFilter]);

  const specificReport = useMemo(() => {
    void refreshTick;
    if (scopeMode !== "specific" || !specificExamId) return null;
    return buildSingleExamDiagnosticReport({
      examId: specificExamId,
      gradeId,
      errorThresholdPct: prefs.errorThresholdPct,
    });
  }, [scopeMode, specificExamId, gradeId, refreshTick, prefs.errorThresholdPct]);

  const activeSingleReport =
    scopeMode === "specific" ? specificReport : scopeMode === "latest" ? latestExamReport : null;

  const activeLessonMastery =
    scopeMode === "cumulative"
      ? cumulativeReport.lessonMastery
      : activeSingleReport?.lessonMastery ?? { allLessons: [], weakLessons: [], masteredLessons: [] };

  const activeProfessional =
    scopeMode === "cumulative"
      ? cumulativeReport.professional
      : activeSingleReport?.professional ?? null;

  const pendingWeakLessons = useMemo(
    () => activeLessonMastery.weakLessons.filter((l) => !reviewedMap[l.lessonKey]),
    [activeLessonMastery.weakLessons, reviewedMap]
  );

  const reviewedWeakCount = activeLessonMastery.weakLessons.length - pendingWeakLessons.length;

  const activeScopeLabelAr =
    scopeMode === "cumulative"
      ? `جميع اختبارات الصف (${cumulativeReport.totalExamsCount})`
      : activeSingleReport?.examTitleAr || "آخر اختبار";

  return (
    <section className="p-4 sm:p-6 rounded-3xl platform-card space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-[var(--text-primary)] flex items-center gap-2">
            <PlatformVectorIcon name="brain" className="w-5 h-5 text-[var(--brand-gold)]" />
            <span>تشخيص الدروس والأخطاء — {gradeNameAr}</span>
          </h2>
          <p className="text-xs font-bold text-[var(--text-secondary)]">
            تحديد الدروس المتقنة والدروس التي يخطئ فيها الطلاب مع صناعة برومبت ورقة العمل العلاجية
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
            {([
              { id: "latest", label: "آخر اختبار", icon: "target" },
              { id: "cumulative", label: `كل الاختبارات (${cumulativeReport.totalExamsCount})`, icon: "trending" },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScopeMode(tab.id)}
                className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  scopeMode === tab.id
                    ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] border border-[var(--border-hairline)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <PlatformVectorIcon name={tab.icon} className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {cumulativeReport.examOptions.length > 0 && (
            <select
              aria-label="اختيار اختبار محدد للتحليل"
              value={scopeMode === "specific" ? specificExamId : ""}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  setScopeMode("latest");
                  setSpecificExamId("");
                } else {
                  setSpecificExamId(val);
                  setScopeMode("specific");
                }
              }}
              className="min-h-[40px] max-w-[210px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-black text-[var(--text-primary)] cursor-pointer"
            >
              <option value="">اختر اختباراً محدداً...</option>
              {cumulativeReport.examOptions.map((opt) => (
                <option key={opt.examId} value={opt.examId}>
                  {opt.titleAr} ({opt.submissionsCount} تسليم){opt.isArchived ? " [مؤرشف]" : ""}
                </option>
              ))}
            </select>
          )}

          {activeLessonMastery.allLessons.length > 0 && (
            <button
              type="button"
              onClick={() =>
                printGradeDiagnosticReportA4({
                  gradeNameAr,
                  scopeLabelAr: activeScopeLabelAr,
                  errorThresholdPct: prefs.errorThresholdPct,
                  weakLessons: activeLessonMastery.weakLessons,
                  masteredLessons: activeLessonMastery.masteredLessons,
                  reviewedMap,
                  branchStats: activeProfessional?.branchStats ?? [],
                  atRiskStudents: activeProfessional?.studentTiers.atRiskStudents ?? [],
                })
              }
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-black text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer hover:border-[var(--brand-gold)]"
            >
              <PlatformVectorIcon name="printer" className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
              <span>تقرير A4</span>
            </button>
          )}
        </div>
      </div>

      <GradeRemedialPromptCollapsibleCard
        gradeId={gradeId}
        gradeNameAr={gradeNameAr}
        prefs={prefs}
        pendingWeakLessons={pendingWeakLessons}
        reviewedWeakLessonsCount={reviewedWeakCount}
        onPrefsChanged={setPrefs}
      />

      {scopeMode !== "cumulative" ? (
        !activeSingleReport || activeSingleReport.questionStats.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)] text-center text-xs font-bold text-[var(--text-secondary)]">
            سيظهر تشخيص الدروس والأسئلة فور قيام طلاب {gradeNameAr} بتسليم هذا الاختبار.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black text-[var(--text-primary)]">
              <span className="flex items-center gap-1.5">
                <PlatformVectorIcon name="pin" className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
                <span>{activeSingleReport.examTitleAr}</span>
              </span>
              <span className="text-[var(--text-secondary)]">
                {activeSingleReport.submissionsCount} طالب سلّم • متوسط الاختبار:{" "}
                <strong className="text-[var(--brand-gold)]">{activeSingleReport.averageScorePct}٪</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {activeSingleReport.questionStats.map((q) => {
                const tone =
                  q.masteryPct >= 80
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                    : q.errorPct >= 40
                      ? "border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                      : "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200";
                const barTone =
                  q.masteryPct >= 80 ? "bg-emerald-600" : q.errorPct >= 40 ? "bg-rose-600" : "bg-amber-500";
                return (
                  <div key={q.questionId} className={`p-2.5 rounded-2xl border ${tone} space-y-1`}>
                    <div className="flex items-center justify-between text-xs font-black">
                      <span>سؤال {q.displayOrderNumber}</span>
                      <span className="font-mono">{q.masteryPct}٪ صح</span>
                    </div>
                    <div className="text-[10px] font-bold opacity-80 truncate">{q.lessonTitleAr}</div>
                    <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                      <div className={`h-full ${barTone}`} style={{ width: `${q.masteryPct}%` }} />
                    </div>
                  </div>
                );
              })}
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
              تطور متوسط درجات {gradeNameAr} عبر الاختبارات ({cumulativeReport.totalSubmissionsCount} تسليم إجمالي • المتوسط العام{" "}
              {cumulativeReport.overallAveragePct}٪):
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

      <GradeLessonMasteryBreakdownCard
        gradeId={gradeId}
        weakLessons={activeLessonMastery.weakLessons}
        masteredLessons={activeLessonMastery.masteredLessons}
        reviewedMap={reviewedMap}
        errorThresholdPct={prefs.errorThresholdPct}
      />

      {activeProfessional && (
        <>
          <GradeDiagnosticBranchesAndTiersCard
            branchStats={activeProfessional.branchStats}
            studentTiers={activeProfessional.studentTiers}
            gradeNameAr={gradeNameAr}
          />
          <GradeDiagnosticPsychometricAndRemediationCard
            psychometricQuestions={activeProfessional.psychometricQuestions}
            remediationPlan={activeProfessional.remediationPlan}
          />
        </>
      )}
    </section>
  );
}
