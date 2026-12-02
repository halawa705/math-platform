"use client";

/**
 * @file studio-question-figure-controls-panel.tsx
 * @description أداة ذرية داخل محرر السؤال للتحكم في إظهار/إخفاء الشكل الهندسي أو تعديل أسماء رؤوسه مع معاينة فورية بيضاء.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "@/core/ssot/geometry-archetype-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "@/core/ssot/numeral-and-unit-ssot";
import { renderQuestionFigureSvg } from "@/core/pdf-layout-engine/question-figure-svg-renderer";

export const MODULE_ID_STUDIO_QUESTION_FIGURE_CONTROLS_PANEL =
  "studio_question_figure_controls_panel" as const;

export interface StudioQuestionFigureControlsPanelProps {
  readonly geometryFigure?: CanonicalGeometryFigureIR;
  readonly hasAnyFigure: boolean;
  readonly isFigureHidden: boolean;
  readonly hasRawSvgOverride?: boolean;
  readonly figureScaleOverride?: number;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly onToggleHideFigure: () => void;
  readonly onChangeGeometryFigure: (nextFigure: CanonicalGeometryFigureIR) => void;
  readonly onChangeFigureScaleOverride?: (scale: number | undefined) => void;
}

export default function StudioQuestionFigureControlsPanel({
  geometryFigure,
  hasAnyFigure,
  isFigureHidden,
  hasRawSvgOverride = false,
  figureScaleOverride,
  numeralMode,
  notationLanguage,
  onToggleHideFigure,
  onChangeGeometryFigure,
  onChangeFigureScaleOverride,
}: StudioQuestionFigureControlsPanelProps) {
  if (!hasAnyFigure && !isFigureHidden) return null;

  const showVertexInputs =
    !isFigureHidden &&
    !hasRawSvgOverride &&
    Boolean(geometryFigure && geometryFigure.vertices.length > 0 && geometryFigure.vertices.length <= 10);

  const previewSvg = showVertexInputs
    ? renderQuestionFigureSvg(
        { geometryFigure },
        {
          widthPx: 220,
          heightPx: 145,
          strokeColorHex: "#0F172A",
          accentColorHex: "#C81E1E",
          backgroundColorHex: "#FFFFFF",
          numeralMode,
          notationLanguage,
        }
      )
    : null;

  const renameVertex = (idx: number, nextLabel: string) => {
    if (!geometryFigure) return;
    onChangeGeometryFigure({
      ...geometryFigure,
      vertices: geometryFigure.vertices.map((v, i) => (i === idx ? { ...v, label: nextLabel } : v)),
    });
  };

  return (
    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-black text-indigo-950 dark:text-teal-300">
          📐 إعدادات الشكل المرفق مع السؤال:
        </span>
        <button
          type="button"
          onClick={onToggleHideFigure}
          className={`min-h-[36px] px-3 rounded-xl text-[11px] font-black cursor-pointer border transition ${
            isFigureHidden
              ? "bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-200"
              : "bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-200"
          }`}
        >
          {isFigureHidden ? "👁️ استعادة الرسم لهذا السؤال" : "🙈 إخفاء الرسم من هذا السؤال"}
        </button>
      </div>

      {isFigureHidden && (
        <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
          سيُطبع هذا السؤال نصياً فقط بدون رسم عند الحفظ (يمكنك استعادته قبل الحفظ أو عبر استعادة الأصل).
        </p>
      )}

      {!isFigureHidden && onChangeFigureScaleOverride && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">مقاس الرسم في الورقة:</span>
          <div className="flex items-center gap-1">
            {([
              [0.78, "صغير"],
              [undefined, "متوسط"],
              [1.25, "كبير"],
            ] as const).map(([val, lbl]) => {
              const isSelected = val === undefined ? figureScaleOverride === undefined || figureScaleOverride === 1 : figureScaleOverride === val;
              return (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => onChangeFigureScaleOverride(val)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-black border cursor-pointer transition ${
                    isSelected
                      ? "bg-indigo-900 border-indigo-900 text-white"
                      : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showVertexInputs && geometryFigure && (
        <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[10px] font-bold text-slate-500">
            تعديل أسماء النقاط/الرؤوس على الشكل الهندسي:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {geometryFigure.vertices.map((v, idx) => (
              <label key={v.id} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold text-slate-400">نقطة {idx + 1}:</span>
                <input
                  type="text"
                  maxLength={6}
                  value={v.label}
                  onChange={(e) => renameVertex(idx, e.target.value)}
                  className="w-12 text-center text-xs font-black bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1 py-0.5"
                />
              </label>
            ))}
          </div>
          {previewSvg && (
            <div className="max-w-[230px] mx-auto rounded-xl bg-white p-1.5 border border-slate-200 flex justify-center" dangerouslySetInnerHTML={{ __html: previewSvg }} />
          )}
        </div>
      )}
    </div>
  );
}
