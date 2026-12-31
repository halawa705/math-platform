/**
 * @file studio-exam-flow-choice-banner.tsx
 * @description بطاقة ذرية تتيح للمعلم الاختيار بين مسار تصيير الـ PDF ومسار نشر الاختبار أونلاين بعد استخراج الأسئلة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 70 سطراً).
 */

"use client";

import React from "react";

export interface StudioExamFlowChoiceBannerProps {
  readonly questionsCount: number;
  readonly onRenderPdf: () => void;
  readonly targetAnchorId?: string;
}

export default function StudioExamFlowChoiceBanner({
  questionsCount,
  onRenderPdf,
  targetAnchorId = "online-publish-section",
}: StudioExamFlowChoiceBannerProps) {
  if (questionsCount <= 0) return null;

  return (
    <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] dark:bg-slate-800/95 border border-[var(--brand-gold)]/45 shadow-sm space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs font-black text-[var(--brand-primary)]">
        <span>✨ تم استخراج {questionsCount} أسئلة بنجاح! اختر نوع ومسار الاختبار:</span>
        <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
          {questionsCount} سؤال
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onRenderPdf}
          className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[var(--hero-bg)] hover:bg-[var(--hero-bg)] text-white text-xs font-black shadow-sm cursor-pointer transition-colors"
        >
          <span>📄 تصيير كـ PDF ومعاينة ورقة الاختبار</span>
        </button>
        <a
          href={`#${targetAnchorId}`}
          className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] text-xs font-black shadow-sm cursor-pointer transition-colors text-center"
        >
          <span>⚡ نشر كاختبار أونلاين للطلاب</span>
        </a>
      </div>
    </div>
  );
}
