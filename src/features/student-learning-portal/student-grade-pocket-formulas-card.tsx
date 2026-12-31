"use client";

/**
 * @file student-grade-pocket-formulas-card.tsx
 * @description ورقة الجيب السريعة لقوانين الصف الدراسي داخل تبويب المذكرات (قابلة للطي والفتح بلمسة واحدة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 100 سطراً).
 */

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import { getPocketFormulasForGradeSSOT } from "@/core/ssot/egyptian-math-pocket-formulas-ssot";

export const MODULE_ID_STUDENT_GRADE_POCKET_FORMULAS_CARD =
  "student_grade_pocket_formulas_card" as const;

export default function StudentGradePocketFormulasCard({
  gradeId,
}: {
  readonly gradeId?: string;
}) {
  const [open, setOpen] = useState(false);
  const formulas = getPocketFormulasForGradeSSOT(gradeId);
  const useArabicNotation = gradeId === "prim-3";

  return (
    <section className="platform-card rounded-3xl p-4 sm:p-5 space-y-3 border-[var(--brand-gold)]/45">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-right cursor-pointer"
      >
        <div className="space-y-0.5">
          <h3 className="text-sm font-black text-[var(--text-primary)] flex items-center gap-2">
            <span>📐</span>
            <span>ملخص قوانين صفّي (ورقة جيب سريعة)</span>
          </h3>
          <p className="text-[11px] font-bold text-[var(--text-secondary)]">
            أهم القوانين والعلاقات الأساسية للمراجعة في ثوانٍ قبل دخول الاختبار
          </p>
        </div>
        <span className="w-9 h-9 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-hairline)]">
          {formulas.map((f, idx) => (
            <div
              key={idx}
              className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] space-y-1"
            >
              <div className="text-[11px] font-black text-[var(--brand-gold)]">
                {f.titleAr}
              </div>
              <div className="text-xs font-bold text-[var(--text-primary)] leading-relaxed">
                <SafeKaTeXBiDiMathRenderer
                  text={f.formulaText}
                  numeralMode={useArabicNotation ? "eastern" : "western"}
                  notationLanguage={useArabicNotation ? "arabic" : "english"}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
