"use client";

/**
 * @file student-numbered-solution-steps-list.tsx
 * @description مكون ذري موحد لعرض خطوات الحل النموذجي المرقمة («خطوة 1»، «خطوة 2»، «الناتج النهائي»)
 * في مراجعة الاختبار الإلكتروني وحلّال الواجب التفاعلي بما يطابق شكل المذكرة المطبوعة ويدعم الهاتف (Light/Dark).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "@math-pdf-core/ssot/numeral-and-unit-ssot";

export const MODULE_ID_STUDENT_NUMBERED_SOLUTION_STEPS_LIST =
  "student_numbered_solution_steps_list" as const;

export interface StudentNumberedSolutionStepsListProps {
  readonly steps: readonly string[];
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
}

function stripRedundantStepPrefix(raw: string): string {
  return raw
    .replace(/(\$)\s*\.\s*$/, "$1")
    .replace(/^(?:الناتج[_\s]النهائي|الإجابة[_\s]النهائية)\s*[:：]\s*/i, "")
    .replace(/^(?:خطوات\s*الحل(?:\s*والشرح(?:\s*بالتفصيل)?)?|الحل|البرهان)\s*[:：]\s*/i, "")
    .replace(/^(?:ال)?خطوة\s*[0-9٠-٩]+\s*[:：\-–]?\s*/i, "")
    .replace(/^[0-9٠-٩]+[\.\-–)]\s*/, "")
    .replace(/^(?:[-•*–—]\s+)+/, "")
    .trim();
}

export default function StudentNumberedSolutionStepsList({
  steps,
  numeralMode = "western",
  notationLanguage = "arabic",
}: StudentNumberedSolutionStepsListProps) {
  const cleanSteps = steps.filter((s) => s && s.trim().length > 0);
  if (cleanSteps.length === 0) return null;

  return (
    <div className="space-y-1.5">
      {cleanSteps.map((stepText, idx) => {
        const isExplicitFinal = /^(?:الناتج[_\s]النهائي|الإجابة[_\s]النهائية)\s*[:：]/i.test(stepText.trim());
        const isLast = (idx === cleanSteps.length - 1 && cleanSteps.length > 1) || isExplicitFinal;
        const body = stripRedundantStepPrefix(stepText);
        const badgeLabel = isLast
          ? "الناتج النهائي"
          : `خطوة ${formatNumeralsByModeSSOT(idx + 1, numeralMode)}`;

        return (
          <div
            key={idx}
            className={`px-2.5 py-1.5 rounded-xl border flex items-start gap-2 text-xs leading-relaxed ${
              isLast
                ? "bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-700 font-black text-emerald-950 dark:text-emerald-100"
                : "bg-white/90 dark:bg-slate-950/60 border-slate-200 dark:border-slate-700/80 font-bold text-slate-700 dark:text-slate-200"
            }`}
          >
            <span
              className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-black border whitespace-nowrap mt-0.5 select-none ${
                isLast
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] text-[var(--brand-primary)]  border-[var(--brand-gold)]/45 dark:border-[var(--brand-gold)]/45"
              }`}
            >
              {badgeLabel}
            </span>
            <div className="min-w-0 flex-1 break-words">
              <SafeKaTeXBiDiMathRenderer
                text={body}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
