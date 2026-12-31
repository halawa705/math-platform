"use client";

/**
 * @file archived-electronic-exams-library-tab.tsx
 * @description تبويب «أرشيف الاختبارات الإلكترونية» داخل مركز مستكشف المنهج والأرشيف:
 * يعرض الاختبارات الإلكترونية المنتهية أو المؤرشفة، مع فلترة بالصف الدراسي والترم،
 * وأزرار سريعة لإعادة النشر وفتح الاختبار للطلاب لأيام إضافية (+3 / +7 / +14 / مخصصة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import CalmEmptyStateCard from "@/components/global-ui/calm-empty-state-card";
import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  PUBLISHED_EXAMS_UPDATED_EVENT,
  buildStudentExamShareUrlSSOT,
  deleteOnlineExamSSOT,
  loadAllPublishedExamsSSOT,
  refreshPublishedExamsFromSupabaseSSOT,
  resolveExamTermNumber,
  updateOnlineExamSettingsSSOT,
  type PublishedOnlineExam,
} from "@/features/electronic-exams-hub/published-online-exams-store";
import {
  EXAM_SUBMISSIONS_UPDATED_EVENT,
  loadAllExamSubmissionsSSOT,
  refreshExamSubmissionsFromSupabaseSSOT,
  type OnlineExamSubmissionRecord,
} from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";
import PublishedExamSettingsEditorModal from "@/features/electronic-exams-hub/published-exam-settings-editor-modal";
import ArchivedExamCloneDialog, { type ArchivedExamCloneSuccessInfo } from "./archived-exam-clone-dialog";

export const MODULE_ID_ARCHIVED_ELECTRONIC_EXAMS_LIBRARY_TAB =
  "archived_electronic_exams_library_tab" as const;

export default function ArchivedElectronicExamsLibraryTab() {
  const [exams, setExams] = useState<readonly PublishedOnlineExam[]>([]);
  const [subs, setSubs] = useState<readonly OnlineExamSubmissionRecord[]>([]);
  const [termFilter, setTermFilter] = useState<"all" | 1 | 2>("all");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [editingExam, setEditingExam] = useState<PublishedOnlineExam | null>(null);
  const [cloningExamId, setCloningExamId] = useState<string | null>(null);
  const [clonedBanner, setClonedBanner] = useState<ArchivedExamCloneSuccessInfo | null>(null);
  const [copiedClonedUrl, setCopiedClonedUrl] = useState(false);
  const [customDaysById, setCustomDaysById] = useState<Record<string, number>>({});
  const [reopenedToastId, setReopenedToastId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const refresh = () => {
    setExams(loadAllPublishedExamsSSOT());
    setSubs(loadAllExamSubmissionsSSOT());
  };

  useEffect(() => {
    refresh();
    void refreshPublishedExamsFromSupabaseSSOT();
    void refreshExamSubmissionsFromSupabaseSSOT();
    window.addEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, refresh);
    window.addEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, refresh);
    return () => {
      window.removeEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, refresh);
      window.removeEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, refresh);
    };
  }, []);

  const archivedTermFiltered = useMemo(
    () => exams.filter((e) => e.status === "archived" && (termFilter === "all" || resolveExamTermNumber(e) === termFilter)),
    [exams, termFilter]
  );

  const availableGrades = useMemo(() => {
    const order = new Map(EGYPTIAN_MATH_GRADES_SSOT.map((g, i) => [g.nameArabic, i]));
    return [...new Set(archivedTermFiltered.map((e) => e.gradeNameArabic || "صفوف عامة"))].sort(
      (a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99)
    );
  }, [archivedTermFiltered]);

  const effectiveGrade = gradeFilter === "all" || availableGrades.includes(gradeFilter) ? gradeFilter : "all";
  const visibleArchived = useMemo(
    () =>
      effectiveGrade === "all"
        ? archivedTermFiltered
        : archivedTermFiltered.filter((e) => (e.gradeNameArabic || "صفوف عامة") === effectiveGrade),
    [archivedTermFiltered, effectiveGrade]
  );

  const handleReopenExam = (examId: string, days: number) => {
    const safeDays = Math.max(1, Math.min(365, Math.round(days)));
    updateOnlineExamSettingsSSOT({ examId, availabilityDays: safeDays, status: "active" });
    setReopenedToastId(examId);
    setTimeout(() => setReopenedToastId((p) => (p === examId ? null : p)), 3000);
    refresh();
  };

  const handleCopyShareUrl = (exam: PublishedOnlineExam) => {
    if (typeof navigator === "undefined") return;
    void navigator.clipboard.writeText(buildStudentExamShareUrlSSOT(exam));
    setCopiedId(exam.examId);
    setTimeout(() => setCopiedId((p) => (p === exam.examId ? null : p)), 2500);
  };

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-2xl platform-card flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
            🗄️ أرشيف الاختبارات الإلكترونية المنتهية والمؤرشفة
          </h2>
          <p className="text-[11px] font-bold text-slate-500">
            أعد فتح أي اختبار للطلاب لأيام إضافية بضغطة واحدة أو عدّل وقته ومدته • {archivedTermFiltered.length} اختبار في الأرشيف
          </p>
        </div>
        <Link href="/assessments" className="min-h-[38px] px-3 rounded-xl bg-[var(--hero-bg)] text-white text-xs font-black flex items-center gap-1">
          <span>🎯</span>
          <span>كل الاختبارات النشطة</span>
        </Link>
      </div>

      {clonedBanner && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/45 border border-emerald-300 dark:border-emerald-700 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-black text-emerald-900 dark:text-emerald-200">
            ✅ تم إنشاء ونشر النسخة المستقلة: «{clonedBanner.clonedExam.titleAr}» (تسليمات ودرجات منفصلة عن القديم)
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== "undefined") void navigator.clipboard.writeText(clonedBanner.shareUrl);
                setCopiedClonedUrl(true);
                setTimeout(() => setCopiedClonedUrl(false), 2500);
              }}
              className="min-h-[36px] px-3 rounded-xl bg-emerald-600 text-white font-black cursor-pointer"
            >
              {copiedClonedUrl ? "✓ تم نسخ رابط النسخة الجديدة" : "🔗 نسخ رابط الطلاب للنسخة الجديدة"}
            </button>
            <Link href="/assessments" className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-400 font-black flex items-center">
              🎯 عرض في الاختبارات النشطة
            </Link>
          </div>
        </div>
      )}

      {/* فلاتر الترم والصف الدراسي */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap py-0.5">
        {([
          { id: "all", label: "كل الترمين" },
          { id: 1, label: "الترم ١" },
          { id: 2, label: "الترم ٢" },
        ] as const).map((tf) => (
          <button
            key={String(tf.id)}
            type="button"
            onClick={() => setTermFilter(tf.id)}
            className={`min-h-[36px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${
              termFilter === tf.id ? "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)]" : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
            }`}
          >
            {tf.label}
          </button>
        ))}
        <span className="text-slate-300 px-1">|</span>
        <button
          type="button"
          onClick={() => setGradeFilter("all")}
          className={`min-h-[36px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${
            effectiveGrade === "all" ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]" : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
          }`}
        >
          كل الصفوف ({archivedTermFiltered.length})
        </button>
        {availableGrades.map((gradeName) => {
          const cnt = archivedTermFiltered.filter((e) => (e.gradeNameArabic || "صفوف عامة") === gradeName).length;
          return (
            <button
              key={gradeName}
              type="button"
              onClick={() => setGradeFilter(gradeName)}
              className={`min-h-[36px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${
                effectiveGrade === gradeName ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]" : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
              }`}
            >
              {gradeName} ({cnt})
            </button>
          );
        })}
      </div>

      {visibleArchived.length === 0 ? (
        <CalmEmptyStateCard
          icon="archive"
          titleAr="لا توجد اختبارات إلكترونية مؤرشفة حالياً"
          hintAr="عند انتهاء مدة أي اختبار إلكتروني أو عند نقله للأرشيف سيظهر هنا لإعادة فتحه للطلاب في أي وقت."
        />
      ) : (
        <div className="space-y-3">
          {visibleArchived.map((exam) => {
            const examSubs = subs.filter((s) => s.examId === exam.examId);
            const customDays = customDaysById[exam.examId] ?? 5;
            const expiryText = exam.expiresAtIso ? new Date(exam.expiresAtIso).toLocaleDateString("ar-EG") : "—";
            return (
              <article key={exam.examId} className="p-4 rounded-2xl platform-card space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">{exam.titleAr}</h3>
                    <p className="text-[11px] font-bold text-slate-500">
                      {exam.gradeNameArabic} • {resolveExamTermNumber(exam) === 2 ? "ترم ٢" : "ترم ١"} • {exam.questions.length} أسئلة • التسليمات: {examSubs.length} • انتهى في: {expiryText}
                    </p>
                  </div>
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[10px] font-black text-slate-600 dark:text-slate-300">
                    🗄️ مؤرشف
                  </span>
                </div>

                {/* إعادة نشر وفتح فوري لأيام إضافية */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-hairline)]">
                  <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 ml-1">إعادة فتح للطلاب:</span>
                  {([3, 7, 14] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => handleReopenExam(exam.examId, days)}
                      className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                    >
                      🔄 +{days} أيام
                    </button>
                  ))}
                  <div className="inline-flex items-center gap-1 bg-[var(--bg-surface-muted)] rounded-xl p-1">
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={customDays}
                      onChange={(e) => setCustomDaysById((prev) => ({ ...prev, [exam.examId]: Number(e.target.value) || 1 }))}
                      className="w-12 h-7 px-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-center text-xs font-black"
                    />
                    <button
                      type="button"
                      onClick={() => handleReopenExam(exam.examId, customDays)}
                      className="h-7 px-2.5 rounded-lg bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] text-[11px] font-black cursor-pointer"
                    >
                      فتح مخصص
                    </button>
                  </div>
                  {reopenedToastId === exam.examId && (
                    <span className="text-[11px] font-black text-emerald-600">✓ تمت إعادة النشر للطلاب</span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setCloningExamId((p) => (p === exam.examId ? null : exam.examId))} className="min-h-[38px] px-3 rounded-xl bg-[var(--hero-bg)] text-white text-xs font-black cursor-pointer">
                    📋 نسخ كاختبار جديد (دفعة مستقلة)
                  </button>
                  <button type="button" onClick={() => setEditingExam(exam)} className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface-muted)] text-xs font-black cursor-pointer">
                    ⚙️ تعديل الإعدادات والأسئلة
                  </button>
                  <button type="button" onClick={() => handleCopyShareUrl(exam)} className="min-h-[38px] px-3 rounded-xl border border-[var(--border-hairline)] text-xs font-black cursor-pointer">
                    {copiedId === exam.examId ? "✓ تم نسخ رابط الطلاب" : "🔗 نسخ رابط الطلاب"}
                  </button>
                  <button type="button" onClick={() => { if (window.confirm(`حذف الاختبار «${exam.titleAr}» نهائياً؟`)) { deleteOnlineExamSSOT(exam.examId); refresh(); } }} className="min-h-[38px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-black cursor-pointer">
                    🗑️ حذف نهائي
                  </button>
                </div>

                {cloningExamId === exam.examId && (
                  <ArchivedExamCloneDialog
                    exam={exam}
                    onClose={() => setCloningExamId(null)}
                    onClonedSuccess={(info) => {
                      setCloningExamId(null);
                      setClonedBanner(info);
                      setCopiedClonedUrl(false);
                      refresh();
                    }}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}

      {editingExam && (
        <PublishedExamSettingsEditorModal exam={editingExam} onClose={() => setEditingExam(null)} onSaved={refresh} />
      )}
    </div>
  );
}
