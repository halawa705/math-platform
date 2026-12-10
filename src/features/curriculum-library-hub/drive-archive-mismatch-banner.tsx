"use client";

/**
 * @file drive-archive-mismatch-banner.tsx
 * @description شريط تنبيه وتصحيح تعارض الإجابة النهائية داخل عارض محفوظات المكتبة للمعلم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 75 سطراً).
 */

import { useState } from "react";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { QualityGateFlaggedItem } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";

export default function DriveArchiveMismatchBanner({
  mismatches,
  savedFixFeedback,
  numeralMode,
  notationLanguage,
  onApplyFixes,
}: {
  readonly mismatches: readonly QualityGateFlaggedItem[];
  readonly savedFixFeedback: string | null;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
  readonly onApplyFixes: (fixes: ReadonlyArray<{ readonly questionId: string; readonly suggestedAnswerAr: string }>) => void;
}) {
  const [showDetails, setShowDetails] = useState(false);
  if (mismatches.length === 0 && !savedFixFeedback) return null;

  return (
    <div className="mx-3 sm:mx-5 mt-3 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {mismatches.length > 0 ? (
          <span className="font-black text-amber-950 dark:text-amber-100">
            ⚠️ تنبيه مراجعة: يوجد تعارض في الإجابة النهائية لـ ({mismatches.length}) سؤال — راجع قبل إعادة الطباعة
          </span>
        ) : (
          <span className="font-black text-emerald-700 dark:text-emerald-300">{savedFixFeedback}</span>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          {savedFixFeedback && mismatches.length > 0 && (
            <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-black">{savedFixFeedback}</span>
          )}
          {mismatches.length >= 2 && (
            <button
              type="button"
              onClick={() => onApplyFixes(mismatches.map((i) => ({ questionId: i.questionId, suggestedAnswerAr: i.answerFixSuggestion!.suggestedAnswerAr })))}
              className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] cursor-pointer"
            >
              ✨ تصحيح الكل وحفظ ({mismatches.length})
            </button>
          )}
          {mismatches.length > 0 && (
            <button type="button" onClick={() => setShowDetails((v) => !v)} className="min-h-[34px] px-2.5 rounded-lg bg-white/80 dark:bg-slate-900/70 font-black text-[11px] cursor-pointer">
              {showDetails ? "إخفاء الفروق" : "عرض الفروق"}
            </button>
          )}
        </div>
      </div>
      {showDetails && mismatches.length > 0 && (
        <div className="space-y-1">
          {mismatches.map((item) => (
            <div key={item.questionId} className="p-1.5 rounded-lg bg-white/85 dark:bg-slate-900/75 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-black">سؤال {item.questionNumber}:</span>
                <span className="text-rose-700 dark:text-rose-300">الحالي:</span>
                <SafeKaTeXBiDiMathRenderer text={item.answerFixSuggestion!.currentExprAr} numeralMode={numeralMode} notationLanguage={notationLanguage} />
                <span>←</span>
                <span className="text-emerald-700 dark:text-emerald-300">المقترح:</span>
                <SafeKaTeXBiDiMathRenderer text={item.answerFixSuggestion!.suggestedExprAr} numeralMode={numeralMode} notationLanguage={notationLanguage} />
              </div>
              <button
                type="button"
                onClick={() => onApplyFixes([{ questionId: item.questionId, suggestedAnswerAr: item.answerFixSuggestion!.suggestedAnswerAr }])}
                className="min-h-[32px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black shrink-0 cursor-pointer"
              >
                ✨ تصحيح وحفظ
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
