"use client";

/**
 * @file studio-mcq-explanation-checkbox-control.tsx
 * @description عنصر تحكم ذري (Checkbox) يُوضع بجوار «سطور إجابة المقالي» في تبويب أعداد الأسئلة والصعوبة:
 * يضيف توجيه شرح وخطوات حل الاختيار من متعدد داخل برومبت NotebookLM ويعرضه تلقائياً عند وجوده.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import React from "react";

export const MODULE_ID_STUDIO_MCQ_EXPLANATION_CHECKBOX_CONTROL =
  "studio_mcq_explanation_checkbox_control" as const;

export interface StudioMcqExplanationCheckboxControlProps {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly compact?: boolean;
}

export default function StudioMcqExplanationCheckboxControl({
  checked,
  onChange,
  compact = false,
}: StudioMcqExplanationCheckboxControlProps) {
  return (
    <label
      className={`min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 flex items-center gap-2.5 cursor-pointer select-none transition-colors hover:border-[var(--brand-gold)]/55 ${
        compact ? "p-2" : "p-2.5"
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 rounded shrink-0 accent-[var(--brand-primary)] cursor-pointer"
      />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-xs font-black text-slate-800 dark:text-slate-100">
          إضافة شرح وخطوات حل للاختيار من متعدد
        </span>
        <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
          يُدرج في البرومبت ويظهر تلقائياً في كراسة الإجابات عند وجوده
        </span>
      </span>
    </label>
  );
}
