"use client";

/**
 * @file grade-lesson-mastery-breakdown-card.tsx
 * @description عرض الدروس مجمعة حسب الأداء في الاختبارات الإلكترونية:
 * - دروس يخطئ فيها الطلاب بكثرة (مع زر وسم «تمت المراجعة» وزر «مسح الوسم» ومؤشر التحسّن).
 * - دروس يتقنها الطلاب جيداً (مع نسبة الإتقان ومؤشر التحسّن).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 235 سطراً).
 */

import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type { LessonMasteryDiagnosticItem } from "@/core/exam-grading/lesson-mastery-and-trend-aggregator";
import {
  clearAllReviewedLessonsForGradeSSOT,
  markLessonsAsReviewedForGradeSSOT,
  unmarkReviewedLessonForGradeSSOT,
  type ReviewedLessonTagRecord,
} from "@/core/ssot/remedial-lesson-review-state-ssot";

export const MODULE_ID_GRADE_LESSON_MASTERY_BREAKDOWN_CARD =
  "grade_lesson_mastery_breakdown_card" as const;

export interface GradeLessonMasteryBreakdownCardProps {
  readonly gradeId: string;
  readonly weakLessons: readonly LessonMasteryDiagnosticItem[];
  readonly masteredLessons: readonly LessonMasteryDiagnosticItem[];
  readonly reviewedMap: Readonly<Record<string, ReviewedLessonTagRecord>>;
  readonly errorThresholdPct: number;
}

function ImprovementDeltaBadge({ delta }: { readonly delta: number | null }) {
  if (delta === null || delta === 0) return null;
  const improved = delta > 0;
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
        improved
          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
      }`}
    >
      {improved ? `تحسّن +${delta}٪` : `تراجع ${delta}٪`}
    </span>
  );
}

export default function GradeLessonMasteryBreakdownCard({
  gradeId,
  weakLessons,
  masteredLessons,
  reviewedMap,
  errorThresholdPct,
}: GradeLessonMasteryBreakdownCardProps) {
  if (weakLessons.length === 0 && masteredLessons.length === 0) return null;

  const reviewedKeysCount = weakLessons.filter((l) => Boolean(reviewedMap[l.lessonKey])).length;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
      {/* عمود ١: دروس يخطئ فيها الطلاب بكثرة */}
      <div className="p-4 rounded-2xl bg-rose-500/[0.06] border border-rose-500/25 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-black text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
            <PlatformVectorIcon name="alert" className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span>دروس تحتاج مراجعة (خطأ ≥ {errorThresholdPct}٪)</span>
          </h3>
          {reviewedKeysCount > 0 && (
            <button
              type="button"
              onClick={() => clearAllReviewedLessonsForGradeSSOT(gradeId)}
              className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[10px] font-black text-[var(--text-primary)] hover:border-rose-400 cursor-pointer"
            >
              مسح كل الوسوم ({reviewedKeysCount})
            </button>
          )}
        </div>

        {weakLessons.length === 0 ? (
          <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
            ممتاز! لا توجد دروس تجاوزت نسبة الخطأ فيها {errorThresholdPct}٪.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {weakLessons.map((lesson) => {
              const reviewedTag = reviewedMap[lesson.lessonKey];
              return (
                <li
                  key={lesson.lessonKey}
                  className={`p-3 rounded-xl border space-y-2 transition-colors ${
                    reviewedTag
                      ? "bg-[var(--bg-surface-muted)]/80 border-emerald-500/35"
                      : "bg-[var(--bg-surface)] border-rose-500/25"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[var(--text-primary)] flex flex-wrap items-center gap-1.5">
                        <span>{lesson.lessonTitleAr}</span>
                        <ImprovementDeltaBadge delta={lesson.improvementDeltaPct} />
                      </div>
                      <div className="text-[11px] font-bold text-[var(--text-secondary)] mt-0.5">
                        {lesson.branchNameAr} • أخطأ {lesson.uniqueWrongExamineesCount} من أصل{" "}
                        {lesson.uniqueExamineesCount} ممتحن
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[11px] font-black font-mono shrink-0">
                      {lesson.examineeErrorPct}٪ خطأ
                    </span>
                  </div>

                  {lesson.topCommonMistakeAr && (
                    <p className="text-[11px] font-bold text-[var(--brand-gold)]">
                      {lesson.topCommonMistakeAr}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)]">
                    {reviewedTag ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-700 dark:text-emerald-300">
                          <PlatformVectorIcon name="check" className="w-3.5 h-3.5" />
                          <span>تمت المراجعة (مستبعد من البرومبت)</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => unmarkReviewedLessonForGradeSSOT(gradeId, lesson.lessonKey)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-black text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                        >
                          مسح الوسم
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-[10px] font-bold text-[var(--text-secondary)]">
                          سيُدرج تلقائياً في برومبت ورقة العمل القادمة
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            markLessonsAsReviewedForGradeSSOT(gradeId, [
                              {
                                lessonKey: lesson.lessonKey,
                                lessonTitleAr: lesson.lessonTitleAr,
                                errorPctAtReview: lesson.examineeErrorPct,
                              },
                            ])
                          }
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[11px] font-black text-[var(--brand-primary)] hover:border-[var(--brand-primary)] cursor-pointer"
                        >
                          وسم: تمت المراجعة ✓
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* عمود ٢: دروس يتقنها الطلاب جيداً */}
      <div className="p-4 rounded-2xl bg-emerald-500/[0.06] border border-emerald-500/25 space-y-3">
        <h3 className="text-xs font-black text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
          <PlatformVectorIcon name="check" className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>دروس يتقنها الطلاب جيداً (إتقان ≥ ٨٠٪)</span>
        </h3>

        {masteredLessons.length === 0 ? (
          <p className="text-xs font-bold text-[var(--text-secondary)]">
            لم يتجاوز أي درس نسبة إتقان ٨٠٪ في هذا النطاق حتى الآن.
          </p>
        ) : (
          <ul className="space-y-2">
            {masteredLessons.map((lesson) => (
              <li
                key={lesson.lessonKey}
                className="p-3 rounded-xl bg-[var(--bg-surface)] border border-emerald-500/25 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-black text-[var(--text-primary)] flex flex-wrap items-center gap-1.5">
                    <span>{lesson.lessonTitleAr}</span>
                    <ImprovementDeltaBadge delta={lesson.improvementDeltaPct} />
                  </div>
                  <div className="text-[11px] font-bold text-[var(--text-secondary)] mt-0.5">
                    {lesson.branchNameAr} • {lesson.uniqueExamineesCount} ممتحن ({lesson.questionsCount} سؤال)
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-black font-mono shrink-0">
                  {lesson.masteryPct}٪ إتقان
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
