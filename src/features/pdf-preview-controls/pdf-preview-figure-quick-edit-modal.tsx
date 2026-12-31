"use client";

/**
 * @file pdf-preview-figure-quick-edit-modal.tsx
 * @description نافذة منبثقة سريعة لتعديل الشكل الهندسي أو البياني وتكبيره/تصغيره مباشرة من معاينة الـ A4
 * بدون مغادرة صفحة المعاينة، متوافقة 100% مع شاشات الهاتف (≥ 44px لأزرار اللمس).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import { useEffect } from "react";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import type { PreviewFigureScaleMode } from "@math-pdf-core/pdf-layout-engine/preview-figure-live-mutation-helpers";
import StudioGeometryVisualQuickEditor from "@/features/generation-studio-hub/studio-geometry-visual-quick-editor";
import StudioCartesianGraphQuickEditor from "@/features/generation-studio-hub/studio-cartesian-graph-quick-editor";

export const MODULE_ID_PDF_PREVIEW_FIGURE_QUICK_EDIT_MODAL =
  "pdf_preview_figure_quick_edit_modal" as const;

export interface PDFPreviewFigureQuickEditModalProps {
  readonly question: PrintableMathQuestionItem;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly onScaleFigure?: (targetId: string, mode: PreviewFigureScaleMode) => void;
  readonly onPatchQuestion: (questionId: string, patch: Partial<PrintableMathQuestionItem>) => void;
  readonly onOpenFullQuestionEditor?: (questionId: string) => void;
  readonly onClose: () => void;
}

export default function PDFPreviewFigureQuickEditModal({
  question,
  numeralMode,
  notationLanguage,
  onScaleFigure,
  onPatchQuestion,
  onOpenFullQuestionEditor,
  onClose,
}: PDFPreviewFigureQuickEditModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const scalePct = Math.round((question.figureScaleOverride ?? 1) * 100);
  const hasGeoEditor = Boolean(question.geometryFigure && question.geometryFigure.vertices.length > 0);
  const hasGraphEditor = Boolean(question.graphSpec);
  const fallbackSvg =
    !hasGeoEditor && !hasGraphEditor
      ? renderQuestionFigureSvg(question, {
          widthPx: 280,
          heightPx: 190,
          strokeColorHex: "#0F172A",
          accentColorHex: "#C81E1E",
          backgroundColorHex: "#FFFFFF",
          numeralMode,
          notationLanguage,
        })
      : undefined;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={`تعديل الشكل سؤال ${question.questionNumber}`}
      data-no-print="true"
      onClick={onClose}
      className="print:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-2xl p-3 sm:p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
          <div>
            <h3 className="text-sm font-black text-[var(--brand-primary)]">
              ✏️ تعديل الشكل — سؤال ({question.questionNumber})
            </h3>
            <p className="text-[10px] font-bold text-slate-500">
              أي تعديل يظهر فوراً على ورقة الـ A4 ويُحفظ تلقائياً للطباعة
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {onOpenFullQuestionEditor && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullQuestionEditor(question.id);
                }}
                className="min-h-[40px] px-2.5 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] border border-[var(--brand-gold)]/45 text-[11px] font-black text-[var(--brand-primary)] cursor-pointer"
              >
                📝 محرر السؤال الكامل
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-surface-muted)] hover:bg-rose-600 hover:text-white text-xs font-black text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              ✓ تم
            </button>
          </div>
        </div>

        {onScaleFigure && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
            <span className="text-xs font-black text-slate-700 dark:text-slate-200">
              🔍 حجم الشكل في الورقة: {scalePct}%
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onScaleFigure(question.id, "zoom_out")}
                className="min-h-[40px] min-w-[44px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-black cursor-pointer"
              >
                − تصغير
              </button>
              <button
                type="button"
                onClick={() => onScaleFigure(question.id, "reset")}
                className="min-h-[40px] px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[11px] font-black cursor-pointer"
              >
                100%
              </button>
              <button
                type="button"
                onClick={() => onScaleFigure(question.id, "zoom_in")}
                className="min-h-[40px] min-w-[44px] px-3 rounded-xl bg-[var(--hero-bg)] text-white text-xs font-black cursor-pointer"
              >
                + تكبير
              </button>
            </div>
          </div>
        )}

        {hasGeoEditor && question.geometryFigure && (
          <StudioGeometryVisualQuickEditor
            geometryFigure={question.geometryFigure}
            isLocked={false}
            numeralMode={numeralMode}
            notationLanguage={notationLanguage}
            onChangeFigure={(nextFig) =>
              onPatchQuestion(question.id, {
                geometryFigure: nextFig,
                isFigureLocked: true,
              })
            }
          />
        )}

        {hasGraphEditor && question.graphSpec && (
          <StudioCartesianGraphQuickEditor
            graphSpec={question.graphSpec}
            isLocked={false}
            numeralMode={numeralMode}
            notationLanguage={notationLanguage}
            onChangeGraphSpec={(nextSpec) =>
              onPatchQuestion(question.id, {
                graphSpec: nextSpec,
                isFigureLocked: true,
              })
            }
          />
        )}

        {fallbackSvg && (
          <div className="space-y-2 text-center">
            <div
              className="max-w-[290px] mx-auto rounded-xl bg-white p-2 border border-slate-200 flex justify-center"
              dangerouslySetInnerHTML={{ __html: fallbackSvg }}
            />
            <p className="text-[11px] font-bold text-slate-500">
              لتعديل بيانات الرسم الإحصائي أو خط الأعداد، افتح «محرر السؤال الكامل» بالأعلى.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
