"use client";

/**
 * @file archived-exam-clone-dialog.tsx
 * @description نافذة/نموذج مدمج لنسخ اختبار إلكتروني مؤرشف كاختبار جديد مستقل للدفعة الجديدة
 * (العنوان الجديد، مدة الحل، وعدد أيام الإتاحة) بدون التأثير على تسليمات ودرجات الاختبار القديم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { useState } from "react";
import type { PublishedOnlineExam } from "@/features/electronic-exams-hub/published-online-exams-store";
import {
  buildDefaultClonedExamTitleAr,
  cloneArchivedExamAsNewSSOT,
} from "./clone-archived-exam-client-helper";

export const MODULE_ID_ARCHIVED_EXAM_CLONE_DIALOG =
  "archived_exam_clone_dialog" as const;

export interface ArchivedExamCloneSuccessInfo {
  readonly clonedExam: PublishedOnlineExam;
  readonly shareUrl: string;
}

export default function ArchivedExamCloneDialog({
  exam,
  onClose,
  onClonedSuccess,
}: {
  readonly exam: PublishedOnlineExam;
  readonly onClose: () => void;
  readonly onClonedSuccess: (info: ArchivedExamCloneSuccessInfo) => void;
}) {
  const [titleAr, setTitleAr] = useState(() => buildDefaultClonedExamTitleAr(exam.titleAr));
  const [durationMinutes, setDurationMinutes] = useState<number>(exam.durationMinutes || 60);
  const [availabilityDays, setAvailabilityDays] = useState<number>(7);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirmClone = async () => {
    setSubmitting(true);
    setError(null);
    const res = await cloneArchivedExamAsNewSSOT({
      exam,
      newTitleAr: titleAr,
      durationMinutes,
      availabilityDays,
    });
    setSubmitting(false);
    if (!res.ok || !res.clonedExam) {
      setError(res.error || "تعذر نسخ الاختبار.");
      return;
    }
    onClonedSuccess({
      clonedExam: res.clonedExam,
      shareUrl: res.shareUrl || "",
    });
  };

  return (
    <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/45 space-y-2.5 text-xs">
      <div className="font-black text-slate-900 dark:text-white flex items-center justify-between gap-2">
        <span>📋 نسخ كاختبار جديد مستقل (لن يختلط بدرجات الدفعة القديمة)</span>
        <button type="button" onClick={onClose} className="text-[11px] font-black text-slate-500 cursor-pointer">
          ✕ إلغاء
        </button>
      </div>

      <label className="block space-y-1">
        <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">اسم الاختبار للدفعة الجديدة</span>
        <input
          type="text"
          value={titleAr}
          onChange={(e) => setTitleAr(e.target.value)}
          className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-bold text-slate-900 dark:text-white"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">مدة الحل (دقيقة)</span>
          <input
            type="number"
            min={5}
            max={180}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Math.max(5, Math.min(180, Number(e.target.value) || 60)))}
            className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-black text-center"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">متاح للطلاب (أيام)</span>
          <input
            type="number"
            min={1}
            max={365}
            value={availabilityDays}
            onChange={(e) => setAvailabilityDays(Math.max(1, Math.min(365, Number(e.target.value) || 7)))}
            className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-black text-center"
          />
        </label>
      </div>

      {error && <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-black text-[11px]">{error}</div>}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleConfirmClone()}
          className="min-h-[38px] px-4 rounded-xl bg-[var(--hero-bg)] text-white font-black cursor-pointer disabled:opacity-50"
        >
          {submitting ? "⏳ جارٍ النسخ والنشر..." : "🚀 إنشاء ونشر كاختبار جديد"}
        </button>
      </div>
    </div>
  );
}
