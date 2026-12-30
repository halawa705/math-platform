"use client";

/**
 * @file studio-question-figure-controls-panel.tsx
 * @description أداة ذرية داخل محرر السؤال للتحكم في إظهار/إخفاء الشكل الهندسي أو تعديل أسماء رؤوسه مع معاينة فورية بيضاء.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "@math-pdf-core/ssot/geometry-archetype-ssot";
import type { CartesianGraphSpec } from "@math-pdf-core/ssot/cartesian-graph-spec-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { SavedFigureLibraryRecord } from "@/core/ssot/saved-figures-library-ssot";
import StudioGeometryVisualQuickEditor from "./studio-geometry-visual-quick-editor";
import StudioCartesianGraphQuickEditor from "./studio-cartesian-graph-quick-editor";
import StudioSavedFiguresLibraryDrawer from "./studio-saved-figures-library-drawer";

export const MODULE_ID_STUDIO_QUESTION_FIGURE_CONTROLS_PANEL =
  "studio_question_figure_controls_panel" as const;

export interface StudioQuestionFigureControlsPanelProps {
  readonly geometryFigure?: CanonicalGeometryFigureIR;
  readonly graphSpec?: CartesianGraphSpec;
  readonly rawSvgMarkup?: string;
  readonly defaultFigureTitleAr?: string;
  readonly hasAnyFigure: boolean;
  readonly isFigureHidden: boolean;
  readonly isFigureLocked?: boolean;
  readonly hasRawSvgOverride?: boolean;
  readonly figureScaleOverride?: number;
  readonly figureDiagnosticsAr?: readonly string[];
  readonly onRetryGenerateFigure?: () => void;
  readonly retryFeedbackAr?: string | null;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly onToggleHideFigure: () => void;
  readonly onToggleLockFigure?: () => void;
  readonly onChangeGeometryFigure: (nextFigure: CanonicalGeometryFigureIR) => void;
  readonly onChangeGraphSpec?: (nextSpec: CartesianGraphSpec) => void;
  readonly onInsertSavedFigure?: (record: SavedFigureLibraryRecord) => void;
  readonly onChangeFigureScaleOverride?: (scale: number | undefined) => void;
}

export default function StudioQuestionFigureControlsPanel({
  geometryFigure,
  graphSpec,
  rawSvgMarkup,
  defaultFigureTitleAr,
  hasAnyFigure,
  isFigureHidden,
  isFigureLocked = false,
  hasRawSvgOverride = false,
  figureScaleOverride,
  figureDiagnosticsAr,
  onRetryGenerateFigure,
  retryFeedbackAr,
  numeralMode,
  notationLanguage,
  onToggleHideFigure,
  onToggleLockFigure,
  onChangeGeometryFigure,
  onChangeGraphSpec,
  onInsertSavedFigure,
  onChangeFigureScaleOverride,
}: StudioQuestionFigureControlsPanelProps) {
  const showGeometryQuickEditor =
    !isFigureHidden &&
    !hasRawSvgOverride &&
    Boolean(geometryFigure && geometryFigure.vertices.length > 0);
  const showGraphQuickEditor = !isFigureHidden && Boolean(graphSpec);

  return (
    <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-black text-[var(--brand-primary)]">
          📐 إعدادات وتعديل الشكل المرفق:
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {onRetryGenerateFigure && (
            <button
              type="button"
              disabled={isFigureLocked}
              onClick={onRetryGenerateFigure}
              className="min-h-[36px] px-3 rounded-xl text-[11px] font-black cursor-pointer border transition bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900 dark:bg-sky-950/40 dark:border-sky-700 dark:text-sky-200 disabled:opacity-45"
            >
              🔄 إعادة محاولة توليد الرسم
            </button>
          )}
          {hasAnyFigure && onToggleLockFigure && (
            <button
              type="button"
              onClick={onToggleLockFigure}
              className={`min-h-[36px] px-3 rounded-xl text-[11px] font-black cursor-pointer border transition ${
                isFigureLocked
                  ? "bg-emerald-600 border-emerald-700 text-white"
                  : "bg-[var(--bg-surface-muted)] border-[var(--border-strong)] text-slate-800 dark:text-slate-200"
              }`}
            >
              {isFigureLocked ? "🔒 مقفول ومعتمد (فك القفل)" : "🔓 قفل الرسم المعتمد"}
            </button>
          )}
          {(hasAnyFigure || isFigureHidden) && (
            <button
              type="button"
              disabled={isFigureLocked}
              onClick={onToggleHideFigure}
              className={`min-h-[36px] px-3 rounded-xl text-[11px] font-black cursor-pointer border transition disabled:opacity-45 ${
                isFigureHidden
                  ? "bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-200"
                  : "bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-200"
              }`}
            >
              {isFigureHidden ? "👁️ استعادة الرسم لهذا السؤال" : "🙈 إخفاء الرسم من هذا السؤال"}
            </button>
          )}
        </div>
      </div>

      {isFigureLocked && (
        <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-black text-emerald-900 dark:text-emerald-200">
          🔒 هذا الرسم مقفول ومعتمد — محمي من الإخفاء أو التعديل العرضي.
        </div>
      )}

      {isFigureHidden && (
        <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
          سيُطبع هذا السؤال نصياً فقط بدون رسم عند الحفظ (يمكنك استعادته قبل الحفظ أو عبر استعادة الأصل).
        </p>
      )}

      {!isFigureHidden && hasAnyFigure && onChangeFigureScaleOverride && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)]">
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
                  disabled={isFigureLocked}
                  onClick={() => onChangeFigureScaleOverride(val)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-black border cursor-pointer transition disabled:opacity-45 ${
                    isSelected
                      ? "bg-[var(--hero-bg)] border-[var(--brand-gold)]/45 text-white"
                      : "bg-[var(--bg-surface-muted)] border-[var(--border-hairline)] text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {retryFeedbackAr && (
        <div
          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-black ${
            retryFeedbackAr.startsWith("✅")
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
              : "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200"
          }`}
        >
          {retryFeedbackAr}
        </div>
      )}

      {figureDiagnosticsAr &&
        figureDiagnosticsAr.length > 0 &&
        !showGeometryQuickEditor &&
        !showGraphQuickEditor &&
        !isFigureHidden && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-300 dark:border-rose-800 space-y-1.5 text-[11px]">
            <div className="font-black text-rose-800 dark:text-rose-200">
              ⚠️ تم إخفاء الرسم تلقائياً بسبب خطأ هندسي:
            </div>
            <ul className="list-disc pr-4 space-y-0.5 font-bold text-rose-700 dark:text-rose-300">
              {figureDiagnosticsAr.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
            <p className="text-[10px] font-bold text-slate-700 dark:text-slate-300 pt-0.5">
              لتصحيحه: عدّل القيمة أو الزاوية في نص السؤال بالأعلى ثم اضغط زر إعادة توليد الرسم، أو اختر رسماً جاهزاً من «مكتبة الرسومات المحفوظة» بالأسفل.
            </p>
            {onRetryGenerateFigure && (
              <button
                type="button"
                disabled={isFigureLocked}
                onClick={onRetryGenerateFigure}
                className="min-h-[40px] w-full px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer disabled:opacity-45"
              >
                🔄 إعادة محاولة توليد الرسم بعد التعديل
              </button>
            )}
          </div>
        )}

      {showGeometryQuickEditor && geometryFigure && (
        <StudioGeometryVisualQuickEditor
          geometryFigure={geometryFigure}
          isLocked={isFigureLocked}
          initialTab={figureDiagnosticsAr?.some((d) => /زاوية/.test(d)) ? "angles" : undefined}
          numeralMode={numeralMode}
          notationLanguage={notationLanguage}
          onChangeFigure={onChangeGeometryFigure}
        />
      )}

      {showGraphQuickEditor && graphSpec && onChangeGraphSpec && (
        <StudioCartesianGraphQuickEditor
          graphSpec={graphSpec}
          isLocked={isFigureLocked}
          numeralMode={numeralMode}
          notationLanguage={notationLanguage}
          onChangeGraphSpec={onChangeGraphSpec}
        />
      )}

      {onInsertSavedFigure && (
        <StudioSavedFiguresLibraryDrawer
          currentFigurePayload={
            !isFigureHidden && hasAnyFigure
              ? { geometryFigure, graphSpec, rawSvgMarkup, defaultTitleAr: defaultFigureTitleAr }
              : undefined
          }
          isLocked={isFigureLocked}
          numeralMode={numeralMode}
          notationLanguage={notationLanguage}
          onInsertFigure={onInsertSavedFigure}
        />
      )}
    </div>
  );
}
