"use client";

/**
 * @file studio-single-question-editor-symbols-bar.tsx
 * @description شريط الرموز الرياضية الجاهزة باللمس داخل محرر السؤال المبسط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 50 سطراً).
 */

import { TEACHER_MATH_QUICK_SYMBOLS } from "@math-pdf-core/math-text/human-readable-math-latex-bridge";

export const MODULE_ID_STUDIO_SINGLE_QUESTION_EDITOR_SYMBOLS_BAR =
  "studio_single_question_editor_symbols_bar" as const;

export interface StudioSingleQuestionEditorSymbolsBarProps {
  readonly onInsertSymbol: (token: string) => void;
}

export default function StudioSingleQuestionEditorSymbolsBar({
  onInsertSymbol,
}: StudioSingleQuestionEditorSymbolsBarProps) {
  return (
    <div className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5">
      <div className="text-[10px] font-bold text-slate-500">
        اضغط أي رمز لإضافته مكان التعديل النشط (للكسور اكتب مثل 3/5، وللجذر √12، وللأسس x²):
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {TEACHER_MATH_QUICK_SYMBOLS.map((sym) => (
          <button
            key={sym.label}
            type="button"
            title={sym.hintAr}
            onClick={() => onInsertSymbol(sym.insert)}
            className="min-h-[38px] min-w-[38px] px-2 rounded-lg bg-[var(--bg-surface-muted)] hover:bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-black text-[var(--brand-primary)] shrink-0 cursor-pointer"
          >
            {sym.label}
          </button>
        ))}
      </div>
    </div>
  );
}
