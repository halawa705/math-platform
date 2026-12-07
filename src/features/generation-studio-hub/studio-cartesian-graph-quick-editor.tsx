"use client";

/**
 * @file studio-cartesian-graph-quick-editor.tsx
 * @description محرر بصري سريع للمستوى الإحداثي والدوال: يتيح تعديل حدود المحورين ومعاملات الدوال والنقاط
 * وإضافة أو حذف نقاط مع معاينة فورية بالخلفية البيضاء.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 190 سطراً).
 */

import type { CartesianGraphSpec, GraphFunctionKind } from "@math-pdf-core/ssot/cartesian-graph-spec-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";

export const MODULE_ID_STUDIO_CARTESIAN_GRAPH_QUICK_EDITOR =
  "studio_cartesian_graph_quick_editor" as const;

export interface StudioCartesianGraphQuickEditorProps {
  readonly graphSpec: CartesianGraphSpec;
  readonly isLocked?: boolean;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly onChangeGraphSpec: (nextSpec: CartesianGraphSpec) => void;
}

const FN_KIND_OPTIONS: readonly { readonly id: GraphFunctionKind; readonly labelAr: string }[] = [
  { id: "linear", labelAr: "خطية (ax + b)" },
  { id: "quadratic", labelAr: "تربيعية (ax² + bx + c)" },
  { id: "absolute", labelAr: "مقياس (a|x - b| + c)" },
  { id: "horizontal_line", labelAr: "خط أفقي (y = a)" },
  { id: "vertical_line", labelAr: "خط رأسي (x = a)" },
];

export default function StudioCartesianGraphQuickEditor({
  graphSpec,
  isLocked = false,
  numeralMode,
  notationLanguage,
  onChangeGraphSpec,
}: StudioCartesianGraphQuickEditorProps) {
  const previewSvg = renderQuestionFigureSvg(
    { graphSpec },
    {
      widthPx: 260,
      heightPx: 185,
      backgroundColorHex: "#FFFFFF",
      numeralMode,
      notationLanguage,
    }
  );

  const updateBound = (key: "xMin" | "xMax" | "yMin" | "yMax", raw: string) => {
    if (isLocked) return;
    const val = Number(raw);
    if (!Number.isFinite(val)) return;
    const next = { ...graphSpec, [key]: val };
    if (next.xMin >= next.xMax || next.yMin >= next.yMax) return;
    onChangeGraphSpec(next);
  };

  const updateFn = (
    idx: number,
    patch: Partial<{ kind: GraphFunctionKind; a: number; b: number; c: number; label: string }>
  ) => {
    if (isLocked) return;
    onChangeGraphSpec({
      ...graphSpec,
      functions: graphSpec.functions.map((fn, i) => (i === idx ? { ...fn, ...patch } : fn)),
    });
  };

  const updatePoint = (idx: number, patch: Partial<{ x: number; y: number; label: string }>) => {
    if (isLocked) return;
    onChangeGraphSpec({
      ...graphSpec,
      points: graphSpec.points.map((pt, i) => (i === idx ? { ...pt, ...patch } : pt)),
    });
  };

  const addPoint = () => {
    if (isLocked) return;
    onChangeGraphSpec({
      ...graphSpec,
      points: [...graphSpec.points, { x: 0, y: 0, label: `P${graphSpec.points.length + 1}`, style: "solid" }],
    });
  };

  const removePoint = (idx: number) => {
    if (isLocked) return;
    onChangeGraphSpec({
      ...graphSpec,
      points: graphSpec.points.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
      {previewSvg && (
        <div
          className="max-w-[270px] mx-auto rounded-xl bg-white p-1.5 border border-slate-200 flex justify-center"
          dangerouslySetInnerHTML={{ __html: previewSvg }}
        />
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-bold">
        {([
          ["xMin", "بداية X"],
          ["xMax", "نهاية X"],
          ["yMin", "بداية Y"],
          ["yMax", "نهاية Y"],
        ] as const).map(([key, lbl]) => (
          <label key={key} className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <span className="text-slate-500">{lbl}:</span>
            <input
              type="number"
              disabled={isLocked}
              value={graphSpec[key]}
              onChange={(e) => updateBound(key, e.target.value)}
              className="w-12 text-center bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1 py-0.5 disabled:opacity-50"
            />
          </label>
        ))}
      </div>

      {graphSpec.functions.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] font-black text-slate-500">الدوال المرسومة:</div>
          {graphSpec.functions.map((fn, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
              <select
                disabled={isLocked}
                value={fn.kind}
                onChange={(e) => updateFn(idx, { kind: e.target.value as GraphFunctionKind })}
                className="min-h-[32px] px-2 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-bold disabled:opacity-50"
              >
                {FN_KIND_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.labelAr}</option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1">
                <span>a:</span>
                <input type="number" step={0.5} disabled={isLocked} value={fn.a} onChange={(e) => updateFn(idx, { a: Number(e.target.value) })} className="w-12 text-center bg-white dark:bg-slate-950 border border-slate-300 rounded py-0.5" />
              </label>
              <label className="inline-flex items-center gap-1">
                <span>b:</span>
                <input type="number" step={0.5} disabled={isLocked} value={fn.b} onChange={(e) => updateFn(idx, { b: Number(e.target.value) })} className="w-12 text-center bg-white dark:bg-slate-950 border border-slate-300 rounded py-0.5" />
              </label>
              <label className="inline-flex items-center gap-1">
                <span>c:</span>
                <input type="number" step={0.5} disabled={isLocked} value={fn.c} onChange={(e) => updateFn(idx, { c: Number(e.target.value) })} className="w-12 text-center bg-white dark:bg-slate-950 border border-slate-300 rounded py-0.5" />
              </label>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black text-slate-500">النقاط ({graphSpec.points.length}):</span>
          <button
            type="button"
            disabled={isLocked}
            onClick={addPoint}
            className="min-h-[30px] px-2.5 rounded-lg bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] border border-[var(--brand-gold)]/45 text-[10px] font-black text-[var(--brand-primary)] cursor-pointer disabled:opacity-50"
          >
            ➕ إضافة نقطة
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {graphSpec.points.map((pt, idx) => (
            <div key={idx} className="flex items-center gap-1 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
              <input type="text" maxLength={6} disabled={isLocked} value={pt.label ?? ""} placeholder="اسم" onChange={(e) => updatePoint(idx, { label: e.target.value })} className="w-11 text-center bg-white dark:bg-slate-950 border border-slate-300 rounded py-0.5" />
              <span>(</span>
              <input type="number" step={0.5} disabled={isLocked} value={pt.x} onChange={(e) => updatePoint(idx, { x: Number(e.target.value) })} className="w-12 text-center bg-white dark:bg-slate-950 border border-slate-300 rounded py-0.5" />
              <span>,</span>
              <input type="number" step={0.5} disabled={isLocked} value={pt.y} onChange={(e) => updatePoint(idx, { y: Number(e.target.value) })} className="w-12 text-center bg-white dark:bg-slate-950 border border-slate-300 rounded py-0.5" />
              <span>)</span>
              <button type="button" disabled={isLocked} onClick={() => removePoint(idx)} className="px-1.5 py-0.5 rounded text-rose-600 font-black cursor-pointer disabled:opacity-40">✕</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
