"use client";

/**
 * @file studio-geometry-visual-quick-editor.tsx
 * @description محرر بصري سريع للأشكال الهندسية: يتيح تعديل أسماء النقاط ومواضعها (X, Y) وأطوال الأضلاع
 * وعلامات التساوي والتوازي والزوايا القائمة والقياسات مع معاينة فورية بالخلفية البيضاء.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطراً).
 */

import { useState } from "react";
import type { CanonicalGeometryFigureIR } from "@math-pdf-core/ssot/geometry-archetype-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import { applyVisualConstructionToFigureIR } from "@math-pdf-core/structured-figures/geometry-ir-visual-construction-mutator";
import {
  canTransformGeometryFigureOrientation,
  transformGeometryFigureOrientation,
} from "@math-pdf-core/geometry-engine/geometry-figure-orientation-transformer";
import StudioGeometryConstructionsVisualPanel from "./studio-geometry-constructions-visual-panel";
import StudioGeometryInlineGivensAdder from "./studio-geometry-inline-givens-adder";

export const MODULE_ID_STUDIO_GEOMETRY_VISUAL_QUICK_EDITOR =
  "studio_geometry_visual_quick_editor" as const;

export interface StudioGeometryVisualQuickEditorProps {
  readonly geometryFigure: CanonicalGeometryFigureIR;
  readonly isLocked?: boolean;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly onChangeFigure: (nextFigure: CanonicalGeometryFigureIR) => void;
}

type EditorTabId = "points" | "segments" | "angles" | "constructions";

export default function StudioGeometryVisualQuickEditor({
  geometryFigure,
  isLocked = false,
  numeralMode,
  notationLanguage,
  onChangeFigure,
}: StudioGeometryVisualQuickEditorProps) {
  const [activeTab, setActiveTab] = useState<EditorTabId>(
    geometryFigure.segments.length > 0 ? "segments" : "points"
  );
  const [history, setHistory] = useState<CanonicalGeometryFigureIR[]>([]);
  const vertexLabelById = new Map(geometryFigure.vertices.map((v) => [v.id, v.label || v.id]));

  const commitFigure = (next: CanonicalGeometryFigureIR) => {
    setHistory((prev) => [...prev.slice(-14), geometryFigure]);
    onChangeFigure(next);
  };

  const handleUndo = () => {
    if (isLocked || history.length === 0) return;
    const prevFig = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    onChangeFigure(prevFig);
  };

  const previewSvg = renderQuestionFigureSvg(
    { geometryFigure },
    {
      widthPx: 260,
      heightPx: 170,
      strokeColorHex: "#0F172A",
      accentColorHex: "#C81E1E",
      backgroundColorHex: "#FFFFFF",
      numeralMode,
      notationLanguage,
    }
  );

  const dispatchAction = (action: Parameters<typeof applyVisualConstructionToFigureIR>[1]) => {
    if (isLocked) return;
    const res = applyVisualConstructionToFigureIR(geometryFigure, action);
    if (res.figure) commitFigure(res.figure);
  };

  return (
    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
      {previewSvg && (
        <div
          className="max-w-[270px] mx-auto rounded-xl bg-white p-1.5 border border-slate-200 flex justify-center"
          dangerouslySetInnerHTML={{ __html: previewSvg }}
        />
      )}

      {canTransformGeometryFigureOrientation(geometryFigure) && !isLocked && (
        <div className="flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap">
          {([
            ["rotate_cw", "↻ تدوير 90° يمين"],
            ["rotate_ccw", "↺ تدوير 90° يسار"],
            ["flip_h", "⇄ عكس الاتجاه"],
          ] as const).map(([act, lbl]) => (
            <button
              key={act}
              type="button"
              onClick={() => commitFigure(transformGeometryFigureOrientation(geometryFigure, act))}
              className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 hover:bg-[var(--bg-surface-muted)] dark:bg-slate-800 dark:hover:bg-[var(--hero-bg)] border border-slate-300 dark:border-slate-700 text-[11px] font-black text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
            >
              {lbl}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[10px] font-bold text-slate-500">تعديل أسماء النقاط ومواضعها أو أبعاد وزوايا وإنشاءات الشكل:</span>
        {history.length > 0 && !isLocked && (
          <button type="button" onClick={handleUndo} className="min-h-[32px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[10px] font-black cursor-pointer">
            ↶ تراجع
          </button>
        )}
      </div>
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap pb-0.5">
        {([
          ["segments", `📏 الأضلاع (${geometryFigure.segments.length})`],
          ["points", `📍 النقاط (${geometryFigure.vertices.length})`],
          ["angles", `📐 الزوايا (${geometryFigure.angles.length})`],
          ["constructions", "✨ إنشاءات وتظليل"],
        ] as const).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`min-h-[36px] px-3 rounded-lg text-[11px] font-black cursor-pointer border shrink-0 ${
              activeTab === id
                ? "bg-[var(--hero-bg)] border-[var(--brand-gold)]/45 text-white"
                : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {activeTab === "points" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {geometryFigure.vertices.map((v, idx) => (
            <div key={v.id} className="flex items-center gap-1.5 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
              <input
                type="text"
                maxLength={6}
                disabled={isLocked}
                value={v.label}
                onChange={(e) => dispatchAction({ kind: "update_vertex", index: idx, label: e.target.value })}
                className="w-11 text-center font-black bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1 py-1 disabled:opacity-50"
              />
              <span className="text-slate-400">س:</span>
              <input
                type="number"
                step={0.5}
                disabled={isLocked}
                value={Number(v.position.x.toFixed(2))}
                onChange={(e) => dispatchAction({ kind: "update_vertex", index: idx, x: Number(e.target.value) })}
                className="w-14 text-center bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1 py-1 disabled:opacity-50"
              />
              <span className="text-slate-400">ص:</span>
              <input
                type="number"
                step={0.5}
                disabled={isLocked}
                value={Number(v.position.y.toFixed(2))}
                onChange={(e) => dispatchAction({ kind: "update_vertex", index: idx, y: Number(e.target.value) })}
                className="w-14 text-center bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1 py-1 disabled:opacity-50"
              />
            </div>
          ))}
        </div>
      )}

      {activeTab === "segments" && (
        <div className="space-y-1.5">
          <StudioGeometryInlineGivensAdder
            mode="segment"
            geometryFigure={geometryFigure}
            isLocked={isLocked}
            onDispatchAction={dispatchAction}
          />
          {geometryFigure.segments.map((seg, idx) => {
            const name = `${vertexLabelById.get(seg.fromVertexId) ?? seg.fromVertexId}${vertexLabelById.get(seg.toVertexId) ?? seg.toVertexId}`;
            const curTick = seg.tickMarks ?? 0;
            const curPar = seg.parallelArrows ?? 0;
            return (
              <div key={seg.id} className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                <span className="px-2 py-0.5 rounded bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] text-[var(--brand-primary)] font-black">{name}</span>
                <input
                  type="text"
                  disabled={isLocked}
                  placeholder="الطول (أو ؟)"
                  value={seg.lengthLabel?.value !== undefined ? String(seg.lengthLabel.value) : ""}
                  onChange={(e) => dispatchAction({ kind: "update_segment", index: idx, labelValue: e.target.value })}
                  className="w-24 min-h-[32px] px-2 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={isLocked}
                  title="وضع علامة المطلوب ؟"
                  onClick={() => dispatchAction({ kind: "update_segment", index: idx, labelValue: "؟" })}
                  className="min-h-[32px] px-2 rounded bg-amber-50 border border-amber-300 text-amber-800 text-[10px] font-black cursor-pointer disabled:opacity-50"
                >
                  ؟
                </button>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => dispatchAction({ kind: "update_segment", index: idx, hasTickPatch: true, tickMarks: curTick === 0 ? 1 : curTick === 1 ? 2 : curTick === 2 ? 3 : undefined })}
                  className="min-h-[32px] px-2 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-[10px] font-black cursor-pointer disabled:opacity-50"
                >
                  تساوي: {curTick === 0 ? "بلا" : "|".repeat(curTick)}
                </button>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => dispatchAction({ kind: "update_segment", index: idx, hasParallelPatch: true, parallelArrows: curPar === 0 ? 1 : curPar === 1 ? 2 : undefined })}
                  className="min-h-[32px] px-2 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-[10px] font-black cursor-pointer disabled:opacity-50"
                >
                  توازٍ: {curPar === 0 ? "بلا" : ">".repeat(curPar)}
                </button>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => dispatchAction({ kind: "update_segment", index: idx, strokeStyle: seg.strokeStyle === "dashed" ? "solid" : "dashed" })}
                  className="min-h-[32px] px-2 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-[10px] font-black cursor-pointer disabled:opacity-50"
                >
                  {seg.strokeStyle === "dashed" ? "متقطع" : "متصل"}
                </button>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => dispatchAction({ kind: "delete_segment", index: idx })}
                  className="min-h-[32px] px-2 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-[10px] font-black cursor-pointer disabled:opacity-50"
                >
                  🗑️
                </button>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === "angles" && (
        <div className="space-y-1.5">
          <StudioGeometryInlineGivensAdder
            mode="angle"
            geometryFigure={geometryFigure}
            isLocked={isLocked}
            onDispatchAction={dispatchAction}
          />
          {geometryFigure.angles.length === 0 && (
            <p className="text-[11px] font-bold text-slate-500">لا توجد زوايا معنونة مضافة على هذا الشكل بعد — يمكنك إضافتها بالأعلى.</p>
          )}
          {geometryFigure.angles.map((ang, idx) => (
            <div key={ang.id} className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
              <span className="px-2 py-0.5 rounded bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] text-[var(--brand-primary)] font-black">
                ∠{vertexLabelById.get(ang.vertexId) ?? ang.vertexId}
              </span>
              <input
                type="text"
                disabled={isLocked}
                placeholder="القياس (مثال: 60° أو ؟)"
                value={ang.degreesLabel ?? (ang.degrees !== undefined ? `${ang.degrees}°` : "")}
                onChange={(e) => dispatchAction({ kind: "update_angle", index: idx, degreesLabel: e.target.value, isRightAngle: false })}
                className="w-28 min-h-[32px] px-2 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold disabled:opacity-50"
              />
              <button
                type="button"
                disabled={isLocked}
                title="وضع علامة المطلوب ؟"
                onClick={() => dispatchAction({ kind: "update_angle", index: idx, degreesLabel: "؟", isRightAngle: false })}
                className="min-h-[32px] px-2 rounded bg-amber-50 border border-amber-300 text-amber-800 text-[10px] font-black cursor-pointer disabled:opacity-50"
              >
                ؟
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => dispatchAction({ kind: "update_angle", index: idx, isRightAngle: !ang.isRightAngle })}
                className={`min-h-[32px] px-2.5 rounded border text-[10px] font-black cursor-pointer disabled:opacity-50 ${
                  ang.isRightAngle ? "bg-emerald-600 border-emerald-600 text-white" : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700"
                }`}
              >
                {ang.isRightAngle ? "✓ قائمة 90°" : "تعيين كقائمة"}
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => dispatchAction({ kind: "delete_angle", index: idx })}
                className="min-h-[32px] px-2 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-[10px] font-black cursor-pointer disabled:opacity-50"
              >
                🗑️
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === "constructions" && (
        <StudioGeometryConstructionsVisualPanel
          geometryFigure={geometryFigure}
          isLocked={isLocked}
          onApplyNextFigure={commitFigure}
        />
      )}
    </div>
  );
}
