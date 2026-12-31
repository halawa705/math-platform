"use client";

/**
 * @file published-exams-list-tab.tsx
 * @description تبويب الاختبارات الإلكترونية المنشورة والأرشيف: فلترة (النشطة / الأرشيف / الكل)،
 * نسخ رابط المشاركة للطلاب، تجربة الحل كطالب، تعديل الوقت والمدة والأسئلة، وإعادة التفعيل من الأرشيف.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 220 سطراً).
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import CalmEmptyStateCard from "@/components/global-ui/calm-empty-state-card";
import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  getMathDifficultyLabelArSSOT,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import {
  PUBLISHED_EXAMS_UPDATED_EVENT,
  archiveOnlineExamSSOT,
  buildStudentExamShareUrlSSOT,
  deleteOnlineExamSSOT,
  loadAllPublishedExamsSSOT,
  refreshPublishedExamsFromSupabaseSSOT,
  resolveExamTermNumber,
  updateOnlineExamSettingsSSOT,
  type PublishedOnlineExam,
} from "./published-online-exams-store";
import ExamExpiryCountdownPill from "./exam-expiry-countdown-pill";
import {
  EXAM_SUBMISSIONS_UPDATED_EVENT,
  loadAllExamSubmissionsSSOT,
  markExamSubmissionsReviewedSSOT,
  refreshExamSubmissionsFromSupabaseSSOT,
  type OnlineExamSubmissionRecord,
} from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";
import { subscribeToSupabaseRealtimeTables } from "@/core/supabase/supabase-realtime-submissions-channel";
import ExamSubmissionsDetailDrawer from "./exam-submissions-detail-drawer";
import PublishedExamSettingsEditorModal from "./published-exam-settings-editor-modal";

export const MODULE_ID_PUBLISHED_EXAMS_LIST_TAB = "published_exams_list_tab" as const;

type ExamFilterStatus = "active" | "archived" | "all";

const EXAM_DIFFICULTY_BADGE_CLASSES: Readonly<Record<MathDifficultyLevel, string>> = {
  easy: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300/60",
  medium: "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-300/60",
  above_medium: "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-300/60",
  hard: "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300/60",
  gifted: "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-300/60",
};

export default function PublishedExamsListTab() {
  const [exams, setExams] = useState<readonly PublishedOnlineExam[]>([]);
  const [subs, setSubs] = useState<readonly OnlineExamSubmissionRecord[]>([]);
  const [filter, setFilter] = useState<ExamFilterStatus>("all");
  const [termFilter, setTermFilter] = useState<"all" | 1 | 2>("all");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [openExamId, setOpenExamId] = useState<string | null>(null);
  const [editingExam, setEditingExam] = useState<PublishedOnlineExam | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const refresh = () => {
    setExams(loadAllPublishedExamsSSOT());
    setSubs(loadAllExamSubmissionsSSOT());
  };

  useEffect(() => {
    refresh();
    const pullLatest = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void refreshPublishedExamsFromSupabaseSSOT();
      void refreshExamSubmissionsFromSupabaseSSOT({ includeDetails: true });
    };
    pullLatest();
    const intervalId = window.setInterval(pullLatest, 45_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") pullLatest();
    };
    const unsubscribeRealtime = subscribeToSupabaseRealtimeTables({
      onExamSubmissionsChanged: () =>
        void refreshExamSubmissionsFromSupabaseSSOT({ includeDetails: true }),
      onPublishedExamsChanged: () => void refreshPublishedExamsFromSupabaseSSOT(),
    });
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, refresh);
    window.addEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, refresh);
    return () => {
      unsubscribeRealtime();
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, refresh);
      window.removeEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, refresh);
    };
  }, []);

  if (exams.length === 0) {
    return (
      <CalmEmptyStateCard
        icon="target"
        titleAr="لم تنشر أي اختبار إلكتروني بعد"
        hintAr="من الاستوديو: ولّد أسئلة الاختبار، عاينها، ثم اضغط «نشر كاختبار إلكتروني للطلاب»."
        actionHref="/studio"
        actionLabelAr="الذهاب إلى الاستوديو"
      />
    );
  }

  const termFilteredExams = exams.filter((e) => (termFilter === "all" ? true : resolveExamTermNumber(e) === termFilter));
  const gradeOrder = new Map(EGYPTIAN_MATH_GRADES_SSOT.map((g, i) => [g.nameArabic, i]));
  const availableGrades = [...new Set(termFilteredExams.map((e) => e.gradeNameArabic || "صفوف عامة"))].sort(
    (a, b) => (gradeOrder.get(a) ?? 99) - (gradeOrder.get(b) ?? 99)
  );
  const effectiveGrade = gradeFilter === "all" || availableGrades.includes(gradeFilter) ? gradeFilter : "all";
  const gradeFilteredExams = effectiveGrade === "all" ? termFilteredExams : termFilteredExams.filter((e) => (e.gradeNameArabic || "صفوف عامة") === effectiveGrade);
  const activeCount = gradeFilteredExams.filter((e) => e.status === "active").length;
  const archivedCount = gradeFilteredExams.filter((e) => e.status === "archived").length;
  const visibleExams = gradeFilteredExams.filter((e) => (filter === "all" ? true : e.status === filter));

  const copyShareUrl = (exam: PublishedOnlineExam) => {
    if (typeof navigator === "undefined") return;
    void navigator.clipboard.writeText(buildStudentExamShareUrlSSOT(exam));
    setCopiedId(exam.examId);
    setTimeout(() => setCopiedId(null), 3000);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-2xl platform-card">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {([
            { id: "all", label: `📋 الكل (${gradeFilteredExams.length})` },
            { id: "active", label: `🟢 النشطة حالياً (${activeCount})` },
            { id: "archived", label: `🗄️ أرشيف المنتهية (${archivedCount})` },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]"
                  : "bg-[var(--bg-surface-muted)] text-slate-600 dark:text-slate-300"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {([{ id: "all", label: "كل الترمين" }, { id: 1, label: "ترم ١" }, { id: 2, label: "ترم ٢" }] as const).map((tf) => (
            <button key={String(tf.id)} type="button" onClick={() => setTermFilter(tf.id)} className={`min-h-[36px] px-2.5 rounded-xl text-[11px] font-black cursor-pointer ${termFilter === tf.id ? "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)]" : "bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]"}`}>
              {tf.label}
            </button>
          ))}
          <Link href="/studio" className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-black flex items-center gap-1">
            <span>➕</span><span>إنشاء اختبار جديد</span>
          </Link>
        </div>
      </div>
      {availableGrades.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap py-0.5">
          <span className="text-[11px] font-black text-slate-500 px-1 shrink-0">الصف:</span>
          <button type="button" onClick={() => setGradeFilter("all")} className={`min-h-[34px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${effectiveGrade === "all" ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]" : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"}`}>
            الكل ({termFilteredExams.length})
          </button>
          {availableGrades.map((gName) => {
            const cnt = termFilteredExams.filter((e) => (e.gradeNameArabic || "صفوف عامة") === gName).length;
            return (
              <button key={gName} type="button" onClick={() => setGradeFilter(gName)} className={`min-h-[34px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${effectiveGrade === gName ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]" : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"}`}>
                {gName} ({cnt})
              </button>
            );
          })}
        </div>
      )}

      {visibleExams.length === 0 ? (
        <div className="p-8 rounded-2xl platform-card text-center text-xs font-black text-[var(--text-secondary)]">
          {filter === "archived"
            ? "لا توجد اختبارات في الأرشيف حالياً. عندما ينتهي مؤقت عرض أي اختبار ينتقل إلى هنا تلقائياً."
            : "لا توجد اختبارات نشطة حالياً. يمكنك إعادة تفعيل أي اختبار من تبويب الأرشيف أو نشر اختبار جديد."}
        </div>
      ) : (
        visibleExams.map((exam) => {
          const examSubs = subs.filter((s) => s.examId === exam.examId);
          const avg =
            examSubs.length > 0
              ? Math.round(examSubs.reduce((a, s) => a + s.percentageScore, 0) / examSubs.length)
              : null;
          const pending = examSubs.filter((s) => !s.isReviewedByTeacher).length;
          const isActive = exam.status === "active";

          return (
            <article
              key={exam.examId}
              className="p-4 rounded-2xl platform-card space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-sm font-black truncate">{exam.titleAr}</h3>
                    {exam.difficultyLevel && (
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black border shrink-0 ${EXAM_DIFFICULTY_BADGE_CLASSES[exam.difficultyLevel]}`}
                      >
                        مستوى: {getMathDifficultyLabelArSSOT(exam.difficultyLevel)}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-bold text-slate-500">
                    {exam.gradeNameArabic} • {resolveExamTermNumber(exam) === 2 ? "ترم ٢" : "ترم ١"} • {exam.questions.length} أسئلة
                  </p>
                </div>
                <span
                  className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                    isActive
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "bg-[var(--bg-surface-muted)] text-slate-500"
                  }`}
                >
                  {isActive ? "🟢 نشط للطلاب" : "🗄️ في الأرشيف"}
                </span>
              </div>

              <ExamExpiryCountdownPill
                durationMinutes={exam.durationMinutes || 60}
                expiresAtIso={exam.expiresAtIso}
                isArchived={!isActive}
              />

              <div className="flex items-center justify-between text-xs font-black pt-2 border-t border-[var(--border-hairline)]">
                <span>التسليمات: {examSubs.length}</span>
                <span className="text-slate-500">متوسط الدرجات: {avg === null ? "—" : `${avg}٪`}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => copyShareUrl(exam)} className="min-h-[42px] px-3.5 rounded-xl bg-[var(--hero-bg)] text-[var(--hero-fg)] text-xs font-black cursor-pointer">
                  {copiedId === exam.examId ? "✓ تم نسخ رابط الطلاب" : "🔗 نسخ رابط الاختبار للطلاب"}
                </button>
                <Link href={`/student?tab=live_exam&gradeId=${encodeURIComponent(exam.gradeId)}&examId=${encodeURIComponent(exam.examId)}`} className="min-h-[42px] px-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-black flex items-center gap-1">
                  <span>🧑‍🎓</span><span>تجربة ومعاينة كطالب</span>
                </Link>
                <button type="button" onClick={() => setEditingExam(exam)} className="min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-surface-muted)] text-xs font-black cursor-pointer">⚙️ تعديل الوقت / المدة / الأسئلة</button>
                <button type="button" onClick={() => setOpenExamId((prev) => (prev === exam.examId ? null : exam.examId))} className="min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-surface-muted)] text-xs font-black cursor-pointer">📋 التسليمات ({examSubs.length})</button>
                {pending > 0 && (
                  <button type="button" onClick={() => markExamSubmissionsReviewedSSOT(exam.examId)} className="min-h-[42px] px-3.5 rounded-xl border border-[var(--border-hairline)] text-xs font-black cursor-pointer">✓ اعتماد مراجعة {pending} تسليم</button>
                )}
                {isActive ? (
                  <button type="button" onClick={() => archiveOnlineExamSSOT(exam.examId)} className="min-h-[42px] px-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-xs font-black text-rose-600 dark:text-rose-300 cursor-pointer">🗄️ نقل للأرشيف</button>
                ) : (
                  <>
                    <button type="button" onClick={() => { updateOnlineExamSettingsSSOT({ examId: exam.examId, availabilityDays: 7, status: "active" }); refresh(); }} className="min-h-[42px] px-3.5 rounded-xl bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] text-xs font-black cursor-pointer">🔄 إعادة فتح وتفعيل (٧ أيام)</button>
                    <button type="button" onClick={() => { deleteOnlineExamSSOT(exam.examId); refresh(); }} className="min-h-[42px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-xs font-black text-rose-600 cursor-pointer">🗑️ حذف</button>
                  </>
                )}
              </div>

              {openExamId === exam.examId && (
                <ExamSubmissionsDetailDrawer exam={exam} submissions={examSubs} />
              )}
            </article>
          );
        })
      )}

      {editingExam && (
        <PublishedExamSettingsEditorModal
          exam={editingExam}
          onClose={() => setEditingExam(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}
