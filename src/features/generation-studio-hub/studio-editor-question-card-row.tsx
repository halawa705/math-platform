"use client";

/**
 * @file studio-editor-question-card-row.tsx
 * @description بطاقة عرض/تحرير السؤال الواحد داخل محرر أسئلة الاستوديو مع شارة الجودة وأزرار النقل والحذف.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { QualityGateFlaggedItem } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import StudioPrintableQuestionPreviewCard from "./studio-printable-question-preview-card";
import StudioSingleQuestionNoLatexEditor from "./studio-single-question-no-latex-editor";
import StudioMeterTapeQuickUpgradeButton from "./studio-meter-tape-quick-upgrade-button";

export const MODULE_ID_STUDIO_EDITOR_QUESTION_CARD_ROW =
  "studio_editor_question_card_row" as const;

export default function StudioEditorQuestionCardRow({
  question: q,
  displayNum,
  totalCount,
  isEditing,
  flag,
  notationLanguage,
  numeralMode,
  onToggleEdit,
  onSave,
  onDelete,
  onMove,
  onZoomFigure,
}: {
  readonly question: PrintableMathQuestionItem;
  readonly displayNum: number;
  readonly totalCount: number;
  readonly isEditing: boolean;
  readonly flag?: QualityGateFlaggedItem;
  readonly notationLanguage: MathNotationLanguage;
  readonly numeralMode: NumeralDisplayMode;
  readonly onToggleEdit: () => void;
  readonly onSave: (updated: PrintableMathQuestionItem) => void;
  readonly onDelete: () => void;
  readonly onMove: (direction: "up" | "down") => void;
  readonly onZoomFigure: (question: PrintableMathQuestionItem, displayNum: number) => void;
}) {
  return (
    <div
      id={`studio-question-card-${q.id}`}
      className={`p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-xs space-y-2.5 ${isEditing ? "ring-2 ring-[var(--brand-gold)]/55 border-[var(--brand-gold)]/45" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-xl bg-[var(--hero-bg)] dark:bg-[var(--brand-gold)] text-[var(--hero-fg)] dark:text-[var(--brand-gold-fg)] text-xs font-black">س{displayNum}</span>
          <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-surface-muted)] text-slate-700 dark:text-slate-300 text-[11px] font-black">
            {q.kind === "mcq" ? "اختر" : q.isWorkedExample ? "مثال محلول" : "مقالي"}
          </span>
          {q.isFigureLocked && (
            <span className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 text-[10px] font-black">
              🔒 مقفول
            </span>
          )}
          {flag && (
            <span
              title={flag.reasonsAr.join(" • ")}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                flag.status === "red"
                  ? "bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200"
                  : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200"
              }`}
            >
              {flag.status === "red" ? "🔴" : "🟡"} {flag.reasonsAr[0]}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {totalCount > 1 && (
            <>
              <button type="button" disabled={displayNum === 1} onClick={() => onMove("up")} title="نقل السؤال لأعلى" className="min-h-[40px] min-w-[38px] px-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-black cursor-pointer disabled:opacity-35">
                ⬆
              </button>
              <button type="button" disabled={displayNum === totalCount} onClick={() => onMove("down")} title="نقل السؤال لأسفل" className="min-h-[40px] min-w-[38px] px-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-black cursor-pointer disabled:opacity-35">
                ⬇
              </button>
            </>
          )}
          <button type="button" onClick={onToggleEdit} className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] border border-[var(--brand-gold)]/45 text-[var(--brand-primary)] text-xs font-black cursor-pointer">
            {isEditing ? "✕ إغلاق" : "✏️ تعديل"}
          </button>
          {totalCount > 1 && (
            <button type="button" onClick={onDelete} className="min-h-[40px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-black cursor-pointer">
              🗑️ حذف
            </button>
          )}
        </div>
      </div>

      {isEditing ? (
        <StudioSingleQuestionNoLatexEditor question={q} displayNumber={displayNum} notationLanguage={notationLanguage} numeralMode={numeralMode} onSave={onSave} onCancel={onToggleEdit} />
      ) : (
        <>
          <StudioPrintableQuestionPreviewCard question={q} displayNumber={displayNum} numeralMode={numeralMode} notationLanguage={notationLanguage} onZoomFigure={onZoomFigure} />
          <StudioMeterTapeQuickUpgradeButton question={q} numeralMode={numeralMode} onUpgrade={onSave} />
        </>
      )}
    </div>
  );
}
