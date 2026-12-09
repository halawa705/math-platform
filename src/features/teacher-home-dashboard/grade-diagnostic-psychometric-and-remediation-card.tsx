"use client";

/**
 * @file grade-diagnostic-psychometric-and-remediation-card.tsx
 * @description بطاقة التحليل السيكومتري (معامل الصعوبة والتمييز والمشتتات) وخطة التوصيات التدريسية للمعلم
 * بالهوية الموحدة والأيقونات الخطية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطراً).
 */

import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type {
  PsychometricQuestionDiagnostic,
  RemediationRecommendationItem,
} from "@/core/exam-grading/exam-diagnostic-metrics-calculator";

export const MODULE_ID_GRADE_DIAGNOSTIC_PSYCHOMETRIC_AND_REMEDIATION_CARD =
  "grade_diagnostic_psychometric_and_remediation_card" as const;

export interface GradeDiagnosticPsychometricAndRemediationCardProps {
  readonly psychometricQuestions: readonly PsychometricQuestionDiagnostic[];
  readonly remediationPlan: readonly RemediationRecommendationItem[];
}

export default function GradeDiagnosticPsychometricAndRemediationCard({
  psychometricQuestions,
  remediationPlan,
}: GradeDiagnosticPsychometricAndRemediationCardProps) {
  if (psychometricQuestions.length === 0 && remediationPlan.length === 0) return null;

  const hardestOrFlagged = [...psychometricQuestions]
    .sort((a, b) => Number(b.isFlaggedAmbiguous) - Number(a.isFlaggedAmbiguous) || b.errorPct - a.errorPct)
    .slice(0, 6);

  return (
    <div className="space-y-4 pt-2 border-t border-[var(--border-hairline)]">
      {remediationPlan.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-black text-[var(--text-primary)] flex items-center gap-1.5">
            <PlatformVectorIcon name="lightbulb" className="w-4 h-4 text-[var(--brand-gold)]" />
            <span>خطة التوصيات التدريسية المقترحة للمعلم</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {remediationPlan.map((rec, idx) => {
              const cardCls =
                rec.priority === "high"
                  ? "bg-rose-500/[0.06] border-rose-500/25 text-rose-950 dark:text-rose-100"
                  : rec.priority === "medium"
                    ? "bg-amber-500/[0.06] border-amber-500/25 text-amber-950 dark:text-amber-100"
                    : "bg-emerald-500/[0.06] border-emerald-500/25 text-emerald-950 dark:text-emerald-100";
              return (
                <div key={idx} className={`p-3 rounded-2xl border space-y-1 text-xs ${cardCls}`}>
                  <div className="font-black">{rec.titleAr}</div>
                  <p className="text-[11px] font-bold opacity-85 leading-relaxed">{rec.actionAr}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {hardestOrFlagged.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-black text-[var(--text-primary)] flex items-center gap-1.5">
            <PlatformVectorIcon name="target" className="w-4 h-4 text-[var(--brand-gold)]" />
            <span>جودة الأسئلة التفصيلية (معامل الصعوبة والتمييز والمشتتات)</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {hardestOrFlagged.map((q) => (
              <div
                key={`${q.examId}-${q.questionId}`}
                className={`p-3 rounded-2xl border space-y-1.5 text-[11px] ${
                  q.isFlaggedAmbiguous
                    ? "bg-amber-500/[0.07] border-amber-500/35"
                    : "bg-[var(--bg-surface-muted)]/55 border-[var(--border-hairline)]"
                }`}
              >
                <div className="flex items-center justify-between font-black text-[var(--text-primary)]">
                  <span>س{q.displayOrderNumber} • {q.branchNameAr}</span>
                  <span className="font-mono text-[var(--brand-gold)]">{q.masteryPct}٪ إتقان</span>
                </div>
                <p className="text-[var(--text-secondary)] font-bold truncate">{q.promptSnippetAr}</p>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black">
                  <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                    صعوبة {q.difficultyIndex}: {q.difficultyLabelAr}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-lg border ${
                      q.isFlaggedAmbiguous
                        ? "bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-200"
                        : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--brand-gold)]"
                    }`}
                  >
                    تمييز {q.discriminationIndex ?? "—"} • {q.qualityFlagAr}
                  </span>
                </div>
                {q.distractorBreakdown.length > 0 && (
                  <div className="text-[10px] font-bold text-[var(--text-secondary)] flex items-center gap-1">
                    <PlatformVectorIcon name="eye" className="w-3 h-3 text-[var(--brand-gold)] shrink-0" />
                    <span className="truncate">
                      المشتتات:{" "}
                      {q.distractorBreakdown
                        .slice(0, 2)
                        .map((d) => `${d.choiceLetterAr} ${d.shareOfErrorsPct}٪`)
                        .join(" • ")}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
