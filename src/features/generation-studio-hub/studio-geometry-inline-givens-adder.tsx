"use client";

/**
 * @file studio-geometry-inline-givens-adder.tsx
 * @description وحدة ذرية لإضافة ضلع/معطى أو زاوية جديدة مباشرة داخل تبويبي الأضلاع والزوايا
 * في محرر الأشكال الهندسية السريع بنقرة واحدة (مع زر ؟ للمجهول وشارات التساوي والتوازي).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import { useState } from "react";
import type { CanonicalGeometryFigureIR } from "@math-pdf-core/ssot/geometry-archetype-ssot";
import type { VisualConstructionAction } from "@math-pdf-core/structured-figures/geometry-ir-visual-construction-mutator";

export const MODULE_ID_STUDIO_GEOMETRY_INLINE_GIVENS_ADDER =
  "studio_geometry_inline_givens_adder" as const;

export interface StudioGeometryInlineGivensAdderProps {
  readonly mode: "segment" | "angle";
  readonly geometryFigure: CanonicalGeometryFigureIR;
  readonly isLocked?: boolean;
  readonly onDispatchAction: (action: VisualConstructionAction) => void;
}

export default function StudioGeometryInlineGivensAdder({
  mode,
  geometryFigure,
  isLocked = false,
  onDispatchAction,
}: StudioGeometryInlineGivensAdderProps) {
  const verts = geometryFigure.vertices;
  const pickAt = (idx: number) => verts[Math.min(idx, Math.max(0, verts.length - 1))]?.id ?? "";
  const resolveId = (chosen: string, fallbackIdx: number) =>
    verts.some((v) => v.id === chosen) ? chosen : pickAt(fallbackIdx);

  const [p1Raw, setP1Raw] = useState<string>(() => pickAt(0));
  const [p2Raw, setP2Raw] = useState<string>(() => pickAt(1));
  const [p3Raw, setP3Raw] = useState<string>(() => pickAt(2));
  const [labelText, setLabelText] = useState<string>("");
  const [ticks, setTicks] = useState<0 | 1 | 2>(0);
  const [parallel, setParallel] = useState<0 | 1 | 2>(0);
  const [isRight, setIsRight] = useState<boolean>(false);

  if (verts.length < (mode === "angle" ? 3 : 2)) return null;

  const p1 = resolveId(p1Raw, 0);
  const p2 = resolveId(p2Raw, 1);
  const p3 = resolveId(p3Raw, 2);

  const renderSelect = (lbl: string, val: string, onChange: (v: string) => void) => (
    <label className="inline-flex items-center gap-1 text-[11px] font-bold">
      <span className="text-slate-500">{lbl}:</span>
      <select
        disabled={isLocked}
        value={val}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[36px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-black text-xs disabled:opacity-50"
      >
        {verts.map((v) => (
          <option key={v.id} value={v.id}>
            {v.label || v.id}
          </option>
        ))}
      </select>
    </label>
  );

  if (mode === "segment") {
    const canAddSeg = !isLocked && p1 !== p2;
    return (
      <div className="p-2 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-slate-900 border border-[var(--brand-gold)]/45 dark:border-slate-700 space-y-2">
        <div className="text-[11px] font-black text-[var(--brand-primary)]">
          ➕ إضافة ضلع أو قطعة جديدة مع الطول والمعطيات:
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {renderSelect("من", p1, setP1Raw)}
          {renderSelect("إلى", p2, setP2Raw)}
          <input
            type="text"
            disabled={isLocked}
            value={labelText}
            onChange={(e) => setLabelText(e.target.value)}
            placeholder="الطول (مثال: 6 سم)"
            className="w-28 min-h-[36px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold disabled:opacity-50"
          />
          <button
            type="button"
            disabled={isLocked}
            title="وضع علامة المطلوب ؟"
            onClick={() => setLabelText("؟")}
            className="min-h-[36px] px-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 text-xs font-black cursor-pointer disabled:opacity-45"
          >
            ؟
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => setTicks((t) => (t === 0 ? 1 : t === 1 ? 2 : 0))}
            className="min-h-[36px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-[10px] font-black cursor-pointer disabled:opacity-45"
          >
            تساوي: {ticks === 0 ? "بلا" : "|".repeat(ticks)}
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => setParallel((p) => (p === 0 ? 1 : p === 1 ? 2 : 0))}
            className="min-h-[36px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-[10px] font-black cursor-pointer disabled:opacity-45"
          >
            توازٍ: {parallel === 0 ? "بلا" : ">".repeat(parallel)}
          </button>
          <button
            type="button"
            disabled={!canAddSeg}
            onClick={() => {
              onDispatchAction({
                kind: "add_segment",
                fromId: p1,
                toId: p2,
                label: labelText,
                ticks: ticks === 0 ? undefined : ticks,
                parallel: parallel === 0 ? undefined : parallel,
              });
              setLabelText("");
              setTicks(0);
              setParallel(0);
            }}
            className="min-h-[38px] px-3 rounded-lg bg-[var(--hero-bg)] hover:bg-[var(--hero-bg)] text-white text-[11px] font-black cursor-pointer disabled:opacity-45"
          >
            ➕ إضافة
          </button>
        </div>
      </div>
    );
  }

  const canAddAngle = !isLocked && new Set([p1, p2, p3]).size === 3;
  return (
    <div className="p-2 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-slate-900 border border-[var(--brand-gold)]/45 dark:border-slate-700 space-y-2">
      <div className="text-[11px] font-black text-[var(--brand-primary)]">
        ➕ إضافة قياس زاوية جديدة أو علامة زاوية قائمة:
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {renderSelect("الرأس", p2, setP2Raw)}
        {renderSelect("ضلع ١", p1, setP1Raw)}
        {renderSelect("ضلع ٢", p3, setP3Raw)}
        <input
          type="text"
          disabled={isLocked || isRight}
          value={isRight ? "90°" : labelText}
          onChange={(e) => setLabelText(e.target.value)}
          placeholder="القياس (مثال: 60°)"
          className="w-28 min-h-[36px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold disabled:opacity-45"
        />
        <button
          type="button"
          disabled={isLocked || isRight}
          title="وضع علامة المطلوب ؟"
          onClick={() => setLabelText("؟")}
          className="min-h-[36px] px-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 text-xs font-black cursor-pointer disabled:opacity-45"
        >
          ؟
        </button>
        <label className="inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer px-1">
          <input
            type="checkbox"
            disabled={isLocked}
            checked={isRight}
            onChange={(e) => setIsRight(e.target.checked)}
          />
          <span>قائمة 90°</span>
        </label>
        <button
          type="button"
          disabled={!canAddAngle}
          onClick={() => {
            onDispatchAction({
              kind: "add_angle",
              vertexId: p2,
              arm1Id: p1,
              arm2Id: p3,
              label: isRight ? undefined : labelText,
              isRight,
            });
            setLabelText("");
            setIsRight(false);
          }}
          className="min-h-[38px] px-3 rounded-lg bg-[var(--hero-bg)] hover:bg-[var(--hero-bg)] text-white text-[11px] font-black cursor-pointer disabled:opacity-45"
        >
          ➕ إضافة
        </button>
      </div>
    </div>
  );
}
