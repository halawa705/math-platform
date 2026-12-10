"use client";

/**
 * @file pdf-exam-essay-autofill-toggle.tsx
 * @description مفتاح تحكم ذري مستقل لتفعيل أو إيقاف التوزيع التلقائي لفراغ الصفحة على أسطر الأسئلة المقالية في الامتحانات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 60 سطراً).
 */

import React from "react";

export const MODULE_ID_PDF_EXAM_ESSAY_AUTOFILL_TOGGLE =
  "pdf_exam_essay_autofill_toggle" as const;

export interface PDFExamEssayAutoFillToggleProps {
  readonly enabled: boolean;
  readonly onToggle: (enabled: boolean) => void;
}

export default function PDFExamEssayAutoFillToggle({
  enabled,
  onToggle,
}: PDFExamEssayAutoFillToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => onToggle(!enabled)}
      className={`w-full min-h-[44px] px-3 py-2 rounded-xl border text-right flex items-center justify-between gap-2 cursor-pointer transition-all ${
        enabled
          ? "bg-[var(--brand-primary-soft)] border-[var(--brand-primary)]/40 text-slate-900 dark:text-slate-100"
          : "bg-[var(--bg-surface-muted)]/60 border-[var(--border-hairline)] text-slate-600 dark:text-slate-300"
      }`}
    >
      <div className="min-w-0">
        <div className="text-xs font-black leading-tight">
          توزيع فراغ الصفحة تلقائياً على المقالي
        </div>
        <div className="text-[10.5px] font-bold opacity-80 leading-tight mt-0.5">
          {enabled
            ? "مفعّل — يملأ الصفحة الثانية تلقائياً"
            : "مغلق — السطور الأصلية الثابتة"}
        </div>
      </div>
      <span
        className={`shrink-0 inline-flex items-center w-10 h-6 rounded-full p-0.5 transition-colors ${
          enabled ? "bg-[var(--brand-primary)] justify-end" : "bg-slate-400/70 justify-start"
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
      </span>
    </button>
  );
}
