"use client";

/**
 * @file studio-quality-gate-answer-fix-row.tsx
 * @description شريط ذري يعرض للمعلم الفرق بين الإجابة الحالية والمقترحة بالمعادلات الرياضية قبل التعديل،
 * مع زر «تصحيح تلقائي» لتطبيق التعديل عند الموافقة فقط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import type { EssayAnswerStepsMismatchSuggestion } from "@math-pdf-core/ingestion/essay-answer-steps-reconciler";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";

export const MODULE_ID_STUDIO_QUALITY_GATE_ANSWER_FIX_ROW =
  "studio_quality_gate_answer_fix_row" as const;

export interface StudioQualityGateAnswerFixRowProps {
  readonly suggestion: EssayAnswerStepsMismatchSuggestion;
  readonly onApplyFix: () => void;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
}

export default function StudioQualityGateAnswerFixRow({
  suggestion,
  onApplyFix,
  numeralMode = "western",
  notationLanguage = "english",
}: StudioQualityGateAnswerFixRowProps) {
  return (
    <div className="mt-1.5 p-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-700/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        <span className="font-black text-rose-700 dark:text-rose-300">الحالي:</span>
        <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-slate-900 dark:text-slate-100">
          <SafeKaTeXBiDiMathRenderer text={suggestion.currentExprAr} numeralMode={numeralMode} notationLanguage={notationLanguage} />
        </span>
        <span className="font-black text-slate-500">←</span>
        <span className="font-black text-emerald-700 dark:text-emerald-300">المقترح:</span>
        <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-slate-100">
          <SafeKaTeXBiDiMathRenderer text={suggestion.suggestedExprAr} numeralMode={numeralMode} notationLanguage={notationLanguage} />
        </span>
      </div>
      <button
        type="button"
        onClick={onApplyFix}
        className="min-h-[44px] sm:min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black shrink-0 cursor-pointer shadow-xs"
      >
        ✨ تصحيح تلقائي
      </button>
    </div>
  );
}
