"use client";

/**
 * @file grade-remedial-prompt-collapsible-card.tsx
 * @description كارت صناعة برومبت ورقة العمل العلاجية بجانب تحليلات كل صف دراسي:
 * ينطوي ويفتح، يحفظ اختيارات أعداد الأسئلة (اختر/مقالي) ونسبة الخطأ، وينسخ البرومبت ويفتح نوت بوك وصفحة ورقة العمل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 235 سطراً).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type { LessonMasteryDiagnosticItem } from "@/core/exam-grading/lesson-mastery-and-trend-aggregator";
import {
  markLessonsAsReviewedForGradeSSOT,
  saveRemedialPrefsForGradeSSOT,
  type RemedialPromptGradePrefs,
} from "@/core/ssot/remedial-lesson-review-state-ssot";
import { launchRemedialWorksheetWorkflow } from "./remedial-worksheet-studio-launcher";

export const MODULE_ID_GRADE_REMEDIAL_PROMPT_COLLAPSIBLE_CARD =
  "grade_remedial_prompt_collapsible_card" as const;

const THRESHOLD_OPTIONS = [40, 50, 60, 70] as const;

export interface GradeRemedialPromptCollapsibleCardProps {
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly prefs: RemedialPromptGradePrefs;
  readonly pendingWeakLessons: readonly LessonMasteryDiagnosticItem[];
  readonly reviewedWeakLessonsCount: number;
  readonly onPrefsChanged: (next: RemedialPromptGradePrefs) => void;
}

export default function GradeRemedialPromptCollapsibleCard({
  gradeId,
  gradeNameAr,
  prefs,
  pendingWeakLessons,
  reviewedWeakLessonsCount,
  onPrefsChanged,
}: GradeRemedialPromptCollapsibleCardProps) {
  const router = useRouter();
  const [isExpanded, setIsExpanded] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [fallbackNotebookUrl, setFallbackNotebookUrl] = useState<string | null>(null);

  const patchPrefs = (patch: Partial<RemedialPromptGradePrefs>) => {
    const next = saveRemedialPrefsForGradeSSOT(gradeId, patch);
    onPrefsChanged(next);
  };

  const hasTargets = pendingWeakLessons.length > 0;
  const totalSelectedQuestions =
    (prefs.mcqEnabled ? prefs.mcqCount : 0) + (prefs.essayEnabled ? prefs.essayCount : 0);

  const handleCopyAndLaunch = async (openNotebookAndStudio: boolean) => {
    if (!hasTargets) {
      setStatusMessage("لا توجد دروس متعثرة غير موسومة حالياً للمراجعة.");
      return;
    }
    const res = await launchRemedialWorksheetWorkflow({
      gradeId,
      gradeNameAr,
      weakLessons: pendingWeakLessons,
      prefs,
      openNotebook: openNotebookAndStudio,
    });
    if (prefs.autoMarkReviewedOnLaunch) {
      markLessonsAsReviewedForGradeSSOT(
        gradeId,
        pendingWeakLessons.map((l) => ({
          lessonKey: l.lessonKey,
          lessonTitleAr: l.lessonTitleAr,
          errorPctAtReview: l.examineeErrorPct,
        }))
      );
    }
    setFallbackNotebookUrl(res.gradeNotebookUrl);
    if (!openNotebookAndStudio) {
      setStatusMessage(
        res.copied
          ? "تم نسخ برومبت ورقة العمل العلاجية بنجاح."
          : "تم تجهيز البرومبت — انسخه يدوياً إن لزم."
      );
      return;
    }
    router.push("/studio");
  };

  return (
    <div className="rounded-2xl border border-[var(--brand-gold)]/45 bg-[var(--bg-surface-muted)]/75 overflow-hidden transition-colors">
      <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          className="flex-1 min-w-[200px] text-right flex items-center gap-2.5 cursor-pointer group"
        >
          <span className="w-9 h-9 rounded-xl bg-[var(--brand-gold)]/18 text-[var(--brand-gold)] flex items-center justify-center shrink-0">
            <PlatformVectorIcon name="zap" className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-black text-[var(--text-primary)] flex flex-wrap items-center gap-2">
              <span>صناعة برومبت ورقة عمل علاجية — {gradeNameAr}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  hasTargets
                    ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {hasTargets ? `${pendingWeakLessons.length} درس للمراجعة` : "كل الدروس متقنة أو موسومة"}
              </span>
              {reviewedWeakLessonsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[10px] font-bold text-[var(--text-secondary)]">
                  تمت مراجعة {reviewedWeakLessonsCount}
                </span>
              )}
            </div>
            <p className="text-[11px] font-bold text-[var(--text-secondary)] mt-0.5 truncate">
              الإعداد المحفوظ: {prefs.mcqEnabled ? `${prefs.mcqCount} اختر` : "بدون اختر"} +{" "}
              {prefs.essayEnabled ? `${prefs.essayCount} مقالي` : "بدون مقالي"} • نسبة الخطأ ≥ {prefs.errorThresholdPct}٪
            </p>
          </div>
          <span className="w-8 h-8 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
            <PlatformVectorIcon
              name="chevron-down"
              className={`w-4 h-4 text-[var(--text-secondary)] transition-transform ${isExpanded ? "rotate-180" : ""}`}
            />
          </span>
        </button>

        {hasTargets && !isExpanded && (
          <button
            type="button"
            onClick={() => void handleCopyAndLaunch(true)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--hero-bg)] hover:opacity-95 text-[var(--hero-fg)] text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
          >
            <PlatformVectorIcon name="rocket" className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
            <span>نسخ البرومبت وفتح نوت بوك + ورقة العمل</span>
          </button>
        )}
      </div>

      {isExpanded && (
        <div className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-[var(--border-hairline)] space-y-3.5 bg-[var(--bg-surface)]/80">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-black text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.mcqEnabled}
                  onChange={(e) => patchPrefs({ mcqEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[var(--brand-primary)]"
                />
                <span>أسئلة اختيار من متعدد</span>
              </label>
              <input
                type="number"
                min={0}
                max={40}
                disabled={!prefs.mcqEnabled}
                value={prefs.mcqCount}
                onChange={(e) => patchPrefs({ mcqCount: Number(e.target.value) || 0 })}
                className="w-16 min-h-[38px] px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center text-xs font-black font-mono text-[var(--text-primary)] disabled:opacity-40"
              />
            </div>

            <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-black text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.essayEnabled}
                  onChange={(e) => patchPrefs({ essayEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[var(--brand-primary)]"
                />
                <span>أسئلة مقالية / برهان</span>
              </label>
              <input
                type="number"
                min={0}
                max={25}
                disabled={!prefs.essayEnabled}
                value={prefs.essayCount}
                onChange={(e) => patchPrefs({ essayCount: Number(e.target.value) || 0 })}
                className="w-16 min-h-[38px] px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center text-xs font-black font-mono text-[var(--text-primary)] disabled:opacity-40"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-black text-[var(--text-secondary)]">
              اعتبر الدرس محتاجاً للمراجعة إذا أخطأ فيه على الأقل:
            </span>
            <div className="flex items-center gap-1.5">
              {THRESHOLD_OPTIONS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => patchPrefs({ errorThresholdPct: pct })}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-black cursor-pointer transition ${
                    prefs.errorThresholdPct === pct
                      ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]"
                      : "bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {pct}٪
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-[11px] font-bold text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.autoMarkReviewedOnLaunch}
              onChange={(e) => patchPrefs({ autoMarkReviewedOnLaunch: e.target.checked })}
              className="w-4 h-4 accent-[var(--brand-primary)]"
            />
            <span>وسم هذه الدروس تلقائياً بـ «تمت المراجعة» عند نسخ البرومبت حتى لا تتكرر</span>
          </label>

          {hasTargets ? (
            <div className="flex flex-wrap gap-1.5">
              {pendingWeakLessons.map((l) => (
                <span
                  key={l.lessonKey}
                  className="px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/25 text-[11px] font-black text-rose-700 dark:text-rose-300"
                >
                  {l.lessonTitleAr} ({l.examineeErrorPct}٪ خطأ)
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              لا توجد دروس غير موسومة تتجاوز نسبة الخطأ {prefs.errorThresholdPct}٪. يمكنك مسح وسم أي درس من القائمة أدناه لإعادة إدراجه.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!hasTargets || totalSelectedQuestions === 0}
              onClick={() => void handleCopyAndLaunch(true)}
              className="min-h-[44px] flex-1 px-4 py-2 rounded-xl bg-[var(--hero-bg)] hover:opacity-95 text-[var(--hero-fg)] text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
            >
              <PlatformVectorIcon name="rocket" className="w-4 h-4 text-[var(--brand-gold)]" />
              <span>نسخ البرومبت ← فتح نوت بوك الصف + صفحة ورقة العمل</span>
            </button>

            <button
              type="button"
              disabled={!hasTargets || totalSelectedQuestions === 0}
              onClick={() => void handleCopyAndLaunch(false)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-black text-[var(--text-primary)] cursor-pointer disabled:opacity-45"
            >
              نسخ البرومبت فقط
            </button>
          </div>

          {statusMessage && (
            <div className="text-[11px] font-bold text-[var(--brand-primary)] flex flex-wrap items-center gap-2">
              <span>{statusMessage}</span>
              {fallbackNotebookUrl && (
                <a
                  href={fallbackNotebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[var(--brand-gold)] font-black"
                >
                  افتح نوت بوك الصف مباشرة ↗
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
