"use client";

/**
 * @file studio-essay-answer-lines-stepper.tsx
 * @description مكون ذري مستقل للتحكم في عدد سطور مساحة إجابة أسئلة المقالي والبرهان
 * عبر عداد حر مفتوح (+ / - أو كتابة مباشرة) دون خيارات مسبقة حاصرة (MCQ = صفر تلقائياً).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 90 سطراً).
 */

import React from "react";

export const MODULE_ID_STUDIO_ESSAY_ANSWER_LINES_STEPPER =
  "studio_essay_answer_lines_stepper" as const;

export interface StudioEssayAnswerLinesStepperProps {
  readonly value: number;
  readonly onChange: (count: number) => void;
  readonly labelAr?: string;
  readonly compact?: boolean;
  readonly isAutoMode?: boolean;
  readonly onResetAuto?: () => void;
}

export default function StudioEssayAnswerLinesStepper({
  value,
  onChange,
  labelAr = "سطور إجابة المقالي",
  compact = false,
  isAutoMode = true,
  onResetAuto,
}: StudioEssayAnswerLinesStepperProps) {
  const safeCount = Math.max(0, value ?? 3);

  const handleStep = (delta: number) => {
    onChange(Math.max(0, safeCount + delta));
  };

  const badgeText =
    safeCount === 0
      ? "بدون أسطر"
      : safeCount === 1
        ? "سطر واحد"
        : safeCount === 2
          ? "سطران"
          : `${safeCount} أسطر`;

  return (
    <div className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 ${compact ? "p-2 space-y-1.5" : "p-2.5 space-y-2"}`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs">📝</span>
          <span className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
            {labelAr}:
          </span>
          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
            safeCount === 0
              ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
              : "bg-[var(--bg-surface-muted)] text-[var(--brand-gold)]  "
          }`}>
            {badgeText}
          </span>
        </div>

        {/* أزرار الزيادة والنقصان والكتابة المباشرة */}
        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden shadow-2xs">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            disabled={safeCount <= 0}
            className="w-8 h-8 flex items-center justify-center font-black text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
            title="إنقاص سطر"
          >
            -
          </button>
          <input
            type="number"
            min={0}
            max={100}
            value={safeCount}
            onChange={(e) => onChange(Math.max(0, parseInt(e.target.value || "0", 10)))}
            className="w-12 h-8 text-center font-black text-xs bg-transparent border-x border-slate-200 dark:border-slate-700 focus:outline-none"
            title="اكتب عدد السطور بحرية (0 أو أكثر)"
          />
          <button
            type="button"
            onClick={() => handleStep(1)}
            className="w-8 h-8 flex items-center justify-center font-black text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            title="زيادة سطر"
          >
            +
          </button>
        </div>

        {onResetAuto && (
          <button
            type="button"
            onClick={onResetAuto}
            className={`px-2.5 h-8 rounded-lg text-[10px] font-black cursor-pointer border transition-all ${
              isAutoMode
                ? "bg-[var(--hero-bg)] text-white border-[var(--brand-gold)]/45"
                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700"
            }`}
            title="ترك محرك الصفحتين يضبط السطور تلقائياً"
          >
            {isAutoMode ? "✓ تلقائي (صفحتين)" : "إعادة للتلقائي"}
          </button>
        )}
      </div>

      <div className="flex items-center justify-between text-[9.5px] font-bold text-slate-400 dark:text-slate-500 pt-0.5">
        <span>تحكم حر مفتوح بالسطور (+ / - أو كتابة مباشرة)</span>
        <span>🔒 للمقالي فقط (اختر = 0)</span>
      </div>
    </div>
  );
}
