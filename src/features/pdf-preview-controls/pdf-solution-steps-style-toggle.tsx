"use client";

/**
 * @file pdf-solution-steps-style-toggle.tsx
 * @description خاصية ذرية مستقلة (Micro-Feature): التبديل بين شارات خطوات الحل المرقمة («خطوة 1، 2...»)
 * والترقيم النقطي المختصر («▪») لتكثيف صفحات المراجعة النهائية حسب رغبة المعلم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import type { SolutionStepsDisplayStyle } from "@math-pdf-core/ssot/pdf-print-settings-ssot";

export const MODULE_ID_PDF_SOLUTION_STEPS_STYLE_TOGGLE =
  "pdf_solution_steps_style_toggle" as const;

export interface PDFSolutionStepsStyleToggleProps {
  readonly currentStyle: SolutionStepsDisplayStyle;
  readonly onChangeStyle: (style: SolutionStepsDisplayStyle) => void;
}

const STEP_STYLE_OPTIONS: readonly {
  readonly id: SolutionStepsDisplayStyle;
  readonly labelAr: string;
}[] = [
  { id: "numbered_badges", labelAr: "شارات مرقمة (خطوة 1، 2...)" },
  { id: "compact_bullets", labelAr: "نقاط مختصرة (توفير مساحة)" },
];

export default function PDFSolutionStepsStyleToggle({
  currentStyle,
  onChangeStyle,
}: PDFSolutionStepsStyleToggleProps) {
  return (
    <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {STEP_STYLE_OPTIONS.map((opt) => {
        const isActive = currentStyle === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChangeStyle(opt.id)}
            className={`min-h-[36px] px-3 rounded-xl border text-xs font-black transition-all cursor-pointer ${
              isActive
                ? "bg-[var(--hero-bg)] text-white border-[var(--brand-gold)]/45 shadow-2xs"
                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            {opt.labelAr}
          </button>
        );
      })}
    </div>
  );
}
