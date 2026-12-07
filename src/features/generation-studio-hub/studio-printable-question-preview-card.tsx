"use client";

/**
 * @file studio-printable-question-preview-card.tsx
 * @description بطاقة عرض سؤال واحد للقراءة والمعاينة البصرية داخل محرر الأسئلة قبل التعديل أو الطباعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import { EmbeddedGeometrySVGDocker } from "@math-pdf-core/pdf-layout-engine/embedded-geometry-svg-docker";
import { SolutionCartesianGraphBox } from "@math-pdf-core/pdf-layout-engine/solution-cartesian-graph-box";

export const MODULE_ID_STUDIO_PRINTABLE_QUESTION_PREVIEW_CARD =
  "studio_printable_question_preview_card" as const;

const CHOICE_LETTERS_AR = ["أ", "ب", "جـ", "د"] as const;

export interface StudioPrintableQuestionPreviewCardProps {
  readonly question: PrintableMathQuestionItem;
  readonly displayNumber: number;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly onZoomFigure: (question: PrintableMathQuestionItem, displayNumber: number) => void;
}

export default function StudioPrintableQuestionPreviewCard({
  question: q,
  displayNumber,
  numeralMode,
  notationLanguage,
  onZoomFigure,
}: StudioPrintableQuestionPreviewCardProps) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-relaxed">
        <SafeKaTeXBiDiMathRenderer text={q.promptAr} numeralMode={numeralMode} notationLanguage={notationLanguage} />
      </div>
      {(q.geometryFigure || q.graphSpec || q.rawSvgMarkup) && (
        <div className="flex flex-col items-center gap-1 py-1">
          <button type="button" onClick={() => onZoomFigure(q, displayNumber)} title="انقر لتكبير الشكل" className="rounded-2xl bg-white p-2 border border-slate-200 dark:border-slate-700 shadow-xs inline-flex items-center justify-center cursor-pointer hover:border-[var(--brand-gold)]/45 transition">
            <EmbeddedGeometrySVGDocker geometryFigure={q.geometryFigure} graphSpec={q.graphSpec} rawSvgMarkup={q.rawSvgMarkup} borderHex="#CBD5E1" softSurfaceHex="#FFFFFF" primaryHex="#0F172A" accentHex="#C81E1E" numeralMode={numeralMode} notationLanguage={notationLanguage} columnsCount={1} />
          </button>
          <button type="button" onClick={() => onZoomFigure(q, displayNumber)} className="text-[11px] font-black text-[var(--brand-primary)] cursor-pointer hover:underline">
            🔍 تكبير الشكل
          </button>
        </div>
      )}
      {q.mcqChoicesAr && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {q.mcqChoicesAr.map((ch, cIdx) => {
            const isCorrect = q.correctMcqIndex === cIdx;
            return (
              <div key={cIdx} className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${isCorrect ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-950 dark:text-emerald-200 font-black" : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"}`}>
                <span className="font-black">({CHOICE_LETTERS_AR[cIdx]})</span>
                <span className="min-w-0 flex-1"><SafeKaTeXBiDiMathRenderer text={ch} numeralMode={numeralMode} notationLanguage={notationLanguage} /></span>
                {isCorrect && <span className="text-emerald-600 font-black">✓</span>}
              </div>
            );
          })}
        </div>
      )}
      {(q.solutionStepsAr?.length || q.modelAnswerAr || q.solutionRawSvgMarkup) && (
        <div className="px-3 py-2 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-slate-800/70 border border-[var(--brand-gold)]/45 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 space-y-1.5">
          <span className="text-[11px] font-black text-[var(--brand-gold)] block">الإجابة / خطوات الحل:</span>
          {(q.modelAnswerAr || q.solutionStepsAr?.length) && (
            <SafeKaTeXBiDiMathRenderer text={q.modelAnswerAr || q.solutionStepsAr?.join(" ⇐ ") || ""} numeralMode={numeralMode} notationLanguage={notationLanguage} />
          )}
          {q.solutionRawSvgMarkup && (
            <div className="pt-1 flex justify-center">
              <SolutionCartesianGraphBox solutionRawSvgMarkup={q.solutionRawSvgMarkup} numeralMode={numeralMode} notationLanguage={notationLanguage} widthPx={235} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
