"use client";

/**
 * @file studio-geometry-visual-quick-editor.tsx
 * @description محرر بصري سريع للأشكال الهندسية: يتيح تعديل أسماء النقاط ومواضعها (X, Y) وأطوال الأضلاع
 * وعلامات التساوي والتوازي والزوايا القائمة والقياسات مع معاينة فورية بالخلفية البيضاء.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطراً).
 */

import { useState } from "react";
import type { CanonicalGeometryFigureIR } from "@/core/ssot/geometry-archetype-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "@/core/ssot/numeral-and-unit-ssot";
import { renderQuestionFigureSvg } from "@/core/pdf-layout-engine/question-figure-svg-renderer";

export const MODULE_ID_STUDIO_GEOMETRY_VISUAL_QUICK_EDITOR =
  "studio_geometry_visual_quick_editor" as const;

export interface StudioGeometryVisualQuickEditorProps {
  readonly geometryFigure: CanonicalGeometryFigureIR;
  readonly isLocked?: boolean;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly onChangeFigure: (nextFigure: CanonicalGeometryFigureIR) => void;
}

type EditorTabId = "points" | "segments" | "angles";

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
  const vertexLabelById = new Map(geometryFigure.vertices.map((v) => [v.id, v.label || v.id]));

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

  const updateVertex = (idx: number, patch: { label?: string; x?: number; y?: number }) => {
    if (isLocked) return;
    onChangeFigure({
      ...geometryFigure,
      vertices: geometryFigure.vertices.map((v, i) =>
        i !== idx
          ? v
          : {
              ...v,
              label: patch.label ?? v.label,
              position: {
                x: patch.x !== undefined && Number.isFinite(patch.x) ? patch.x : v.position.x,
                y: patch.y !== undefined && Number.isFinite(patch.y) ? patch.y : v.position.y,
              },
            }
      ),
    });
  };

  const updateSegment = (
    idx: number,
    patch: { labelValue?: string; tickMarks?: 1 | 2 | 3 | undefined; parallelArrows?: 1 | 2 | undefined }
  ) => {
    if (isLocked) return;
    onChangeFigure({
      ...geometryFigure,
      segments: geometryFigure.segments.map((s, i) => {
        if (i !== idx) return s;
        const nextLabel =
          patch.labelValue === undefined
            ? s.lengthLabel
            : patch.labelValue.trim()
              ? {
                  value: patch.labelValue.trim(),
                  unit: s.lengthLabel?.unit ?? (patch.labelValue.trim() === "؟" ? undefined : "سم"),
                  labelKind: patch.labelValue.trim() === "؟" ? ("unknown" as const) : ("given" as const),
                }
              : undefined;
        return {
          ...s,
          lengthLabel: nextLabel,
          tickMarks: "tickMarks" in patch ? patch.tickMarks : s.tickMarks,
          parallelArrows: "parallelArrows" in patch ? patch.parallelArrows : s.parallelArrows,
        };
      }),
    });
  };

  const updateAngle = (idx: number, patch: { degreesLabel?: string; isRightAngle?: boolean }) => {
    if (isLocked) return;
    onChangeFigure({
      ...geometryFigure,
      angles: geometryFigure.angles.map((a, i) => {
        if (i !== idx) return a;
        const cleanDeg = patch.degreesLabel?.replace(/°/g, "").trim();
        const numericDeg = cleanDeg && /^\d+(?:\.\d+)?$/.test(cleanDeg) ? Number(cleanDeg) : a.degrees;
        return {
          ...a,
          isRightAngle: patch.isRightAngle ?? a.isRightAngle,
          degrees: patch.isRightAngle ? 90 : numericDeg,
          degreesLabel:
            patch.degreesLabel !== undefined
              ? patch.degreesLabel
              : patch.isRightAngle
                ? undefined
                : a.degreesLabel,
          labelKind: patch.degreesLabel === "؟" ? "unknown" : "given",
        };
      }),
    });
  };

  return (
    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
      {previewSvg && (
        <div
          className="max-w-[270px] mx-auto rounded-xl bg-white p-1.5 border border-slate-200 flex justify-center"
          dangerouslySetInnerHTML={{ __html: previewSvg }}
        />
      )}

      <div className="text-[10px] font-bold text-slate-500">
        تعديل أسماء النقاط ومواضعها أو أبعاد وزوايا الشكل الهندسي:
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {([
          ["segments", `📏 الأضلاع (${geometryFigure.segments.length})`],
          ["points", `📍 النقاط (${geometryFigure.vertices.length})`],
          ["angles", `📐 الزوايا (${geometryFigure.angles.length})`],
        ] as const).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`min-h-[34px] px-3 rounded-lg text-[11px] font-black cursor-pointer border ${
              activeTab === id
                ? "bg-indigo-900 border-indigo-900 text-white"
                : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {activeTab === "points" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {geometryFigure.vertices.slice(0, 10).map((v, idx) => (
            <div key={v.id} className="flex items-center gap-1.5 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
              <input
                type="text"
                maxLength={6}
                disabled={isLocked}
                value={v.label}
                onChange={(e) => updateVertex(idx, { label: e.target.value })}
                className="w-11 text-center font-black bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1 py-1 disabled:opacity-50"
              />
              <span className="text-slate-400">س:</span>
              <input
                type="number"
                step={0.5}
                disabled={isLocked}
                value={Number(v.position.x.toFixed(2))}
                onChange={(e) => updateVertex(idx, { x: Number(e.target.value) })}
                className="w-14 text-center bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1 py-1 disabled:opacity-50"
              />
              <span className="text-slate-400">ص:</span>
              <input
                type="number"
                step={0.5}
                disabled={isLocked}
                value={Number(v.position.y.toFixed(2))}
                onChange={(e) => updateVertex(idx, { y: Number(e.target.value) })}
                className="w-14 text-center bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1 py-1 disabled:opacity-50"
              />
            </div>
          ))}
        </div>
      )}

      {activeTab === "segments" && (
        <div className="space-y-1.5">
          {geometryFigure.segments.slice(0, 12).map((seg, idx) => {
            const name = `${vertexLabelById.get(seg.fromVertexId) ?? seg.fromVertexId}${vertexLabelById.get(seg.toVertexId) ?? seg.toVertexId}`;
            const curTick = seg.tickMarks ?? 0;
            const curPar = seg.parallelArrows ?? 0;
            return (
              <div key={seg.id} className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-900 dark:text-teal-300 font-black">{name}</span>
                <input
                  type="text"
                  disabled={isLocked}
                  placeholder="الطول (أو ؟)"
                  value={seg.lengthLabel?.value !== undefined ? String(seg.lengthLabel.value) : ""}
                  onChange={(e) => updateSegment(idx, { labelValue: e.target.value })}
                  className="w-24 min-h-[32px] px-2 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => updateSegment(idx, { tickMarks: curTick === 0 ? 1 : curTick === 1 ? 2 : undefined })}
                  className="min-h-[32px] px-2 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-[10px] font-black cursor-pointer disabled:opacity-50"
                >
                  تساوي: {curTick === 0 ? "بلا" : "|".repeat(curTick)}
                </button>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => updateSegment(idx, { parallelArrows: curPar === 0 ? 1 : curPar === 1 ? 2 : undefined })}
                  className="min-h-[32px] px-2 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-[10px] font-black cursor-pointer disabled:opacity-50"
                >
                  توازٍ: {curPar === 0 ? "بلا" : ">".repeat(curPar)}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === "angles" && (
        <div className="space-y-1.5">
          {geometryFigure.angles.length === 0 && (
            <p className="text-[11px] font-bold text-slate-500">لا توجد زوايا معنونة مضافة على هذا الشكل.</p>
          )}
          {geometryFigure.angles.map((ang, idx) => (
            <div key={ang.id} className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
              <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-900 dark:text-teal-300 font-black">
                ∠{vertexLabelById.get(ang.vertexId) ?? ang.vertexId}
              </span>
              <input
                type="text"
                disabled={isLocked}
                placeholder="القياس (مثال: 60° أو ؟)"
                value={ang.degreesLabel ?? (ang.degrees !== undefined ? `${ang.degrees}°` : "")}
                onChange={(e) => updateAngle(idx, { degreesLabel: e.target.value, isRightAngle: false })}
                className="w-28 min-h-[32px] px-2 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold disabled:opacity-50"
              />
              <button
                type="button"
                disabled={isLocked}
                onClick={() => updateAngle(idx, { isRightAngle: !ang.isRightAngle })}
                className={`min-h-[32px] px-2.5 rounded border text-[10px] font-black cursor-pointer disabled:opacity-50 ${
                  ang.isRightAngle ? "bg-emerald-600 border-emerald-600 text-white" : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700"
                }`}
              >
                {ang.isRightAngle ? "✓ قائمة 90°" : "تعيين كقائمة"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
