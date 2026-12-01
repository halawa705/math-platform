"use client";

/**
 * @file studio-stats-chart-quick-editor.tsx
 * @description محرر بصري مبسط لأرقام مخطط الصندوق والطرفين ومخطط النقاط داخل بطاقة تعديل السؤال،
 * مع معاينة فورية للرسم المتجهي دون أي رموز برمجية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import { useState } from "react";
import type { NumeralDisplayMode } from "@/core/ssot/numeral-and-unit-ssot";
import { buildGrade6BoxPlotSvgMarkup } from "@/core/statistics-engine/primary-grade6-box-plot-svg-builder";
import { buildGrade6DotPlotSvgMarkup } from "@/core/statistics-engine/primary-grade6-dot-plot-svg-builder";

export const MODULE_ID_STUDIO_STATS_CHART_QUICK_EDITOR =
  "studio_stats_chart_quick_editor" as const;

type EditableStatsTarget = "question" | "solution";

interface BoxValuesState {
  readonly minVal: number;
  readonly q1Val: number;
  readonly medianVal: number;
  readonly q3Val: number;
  readonly maxVal: number;
}

function parseBoxValuesFromSvg(svg: string): BoxValuesState | null {
  if (!svg || !svg.includes("<rect") || /circle[^>]+data-given-values/.test(svg)) return null;
  const m = svg.match(/<rect[^>]*data-given-values="(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)"/);
  if (!m) return null;
  return {
    minVal: Number(m[1]),
    q1Val: Number(m[2]),
    medianVal: Number(m[3]),
    q3Val: Number(m[4]),
    maxVal: Number(m[5]),
  };
}

function parseDotValuesFromSvg(svg: string): number[] | null {
  if (!svg || !svg.includes("<circle")) return null;
  const values: number[] = [];
  for (const m of svg.matchAll(/<circle[^>]*data-given-values="(-?\d+(?:\.\d+)?),(\d+)"/g)) {
    const val = Number(m[1]);
    const count = Math.min(20, Math.max(1, Number(m[2])));
    for (let i = 0; i < count; i++) values.push(val);
  }
  return values.length >= 2 ? values : null;
}

function renderBoxSvgFromState(v: BoxValuesState, numeralMode: NumeralDisplayMode): string | null {
  if (!(v.minVal <= v.q1Val && v.q1Val <= v.medianVal && v.medianVal <= v.q3Val && v.q3Val <= v.maxVal && v.minVal < v.maxVal)) {
    return null;
  }
  const span = Math.max(v.maxVal - v.minVal, 1);
  const axisStep = span > 25 ? 5 : span > 14 ? 2 : 1;
  return buildGrade6BoxPlotSvgMarkup(
    {
      titleArabic: "مخطط الصندوق والطرفين",
      ...v,
      axisMin: Math.floor(v.minVal / axisStep) * axisStep,
      axisMax: Math.ceil(v.maxVal / axisStep) * axisStep,
      axisStep,
      xLabelArabic: "القيم العددية والربيعيات",
    },
    { numeralMode }
  );
}

function renderDotSvgFromText(rawText: string, numeralMode: NumeralDisplayMode): string | null {
  const nums = (rawText.replace(/،/g, ",").match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter(Number.isFinite);
  if (nums.length < 2) return null;
  const freq = new Map<number, number>();
  for (const n of nums) freq.set(n, (freq.get(n) ?? 0) + 1);
  const points = [...freq.entries()].sort((a, b) => a[0] - b[0]).map(([value, count]) => ({ value, count }));
  const unique = points.map((p) => p.value);
  const minVal = unique[0];
  const maxVal = unique[unique.length - 1];
  const diffs: number[] = [];
  for (let i = 1; i < unique.length; i++) diffs.push(unique[i] - unique[i - 1]);
  const minDiff = diffs.length > 0 ? Math.min(...diffs) : 1;
  let step = minDiff >= 10 ? 10 : minDiff >= 5 ? 5 : minDiff >= 2 && maxVal - minVal >= 14 ? 2 : 1;
  if ((maxVal - minVal) / step > 14) step = Math.ceil((maxVal - minVal) / 10);
  return buildGrade6DotPlotSvgMarkup(
    { titleArabic: "مخطط التمثيل بالنقاط", xLabelArabic: "القيم", minVal, maxVal, step, points },
    { numeralMode }
  );
}

export interface StudioStatsChartQuickEditorProps {
  readonly questionSvg?: string;
  readonly solutionSvg?: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly onChangeSvg: (nextSvg: string, target: EditableStatsTarget) => void;
}

export default function StudioStatsChartQuickEditor({
  questionSvg,
  solutionSvg,
  numeralMode,
  onChangeSvg,
}: StudioStatsChartQuickEditorProps) {
  const target: EditableStatsTarget = solutionSvg && (parseBoxValuesFromSvg(solutionSvg) || parseDotValuesFromSvg(solutionSvg))
    ? "solution"
    : "question";
  const baseSvg = target === "solution" ? (solutionSvg ?? "") : (questionSvg ?? "");
  const initialBox = parseBoxValuesFromSvg(baseSvg);
  const initialDot = !initialBox ? parseDotValuesFromSvg(baseSvg) : null;

  const [boxState, setBoxState] = useState<BoxValuesState | null>(initialBox);
  const [dotText, setDotText] = useState<string>(() => (initialDot ? initialDot.join(", ") : ""));
  const [liveSvg, setLiveSvg] = useState<string>(baseSvg);

  if (!initialBox && !initialDot) return null;

  const updateBoxField = (key: keyof BoxValuesState, raw: string) => {
    const parsed = Number(raw);
    if (!boxState || !Number.isFinite(parsed)) return;
    const next = { ...boxState, [key]: parsed };
    setBoxState(next);
    const svg = renderBoxSvgFromState(next, numeralMode);
    if (svg) {
      setLiveSvg(svg);
      onChangeSvg(svg, target);
    }
  };

  const updateDotText = (val: string) => {
    setDotText(val);
    const svg = renderDotSvgFromText(val, numeralMode);
    if (svg) {
      setLiveSvg(svg);
      onChangeSvg(svg, target);
    }
  };

  return (
    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-teal-300 dark:border-teal-800 space-y-2">
      <div className="text-[11px] font-black text-teal-800 dark:text-teal-300">
        📊 تعديل أرقام {initialBox ? "مخطط الصندوق" : "مخطط النقاط"} مباشرة ({target === "solution" ? "رسم الحل النموذجي" : "رسم السؤال"}):
      </div>
      {boxState ? (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {(
            [
              ["minVal", "الأدنى"],
              ["q1Val", "الربيع ١"],
              ["medianVal", "الوسيط"],
              ["q3Val", "الربيع ٣"],
              ["maxVal", "الأقصى"],
            ] as const
          ).map(([field, label]) => (
            <label key={field} className="block space-y-0.5">
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400 block">{label}</span>
              <input
                type="number"
                step="any"
                value={boxState[field]}
                onChange={(e) => updateBoxField(field, e.target.value)}
                className="w-full min-h-[36px] px-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-black text-center"
              />
            </label>
          ))}
        </div>
      ) : (
        <label className="block space-y-1">
          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400 block">
            اكتب القيم مفصولة بفاصلة (تُجمع النقاط المكررة تلقائياً مثل: 10, 20, 20, 30):
          </span>
          <input
            type="text"
            dir="ltr"
            value={dotText}
            onChange={(e) => updateDotText(e.target.value)}
            className="w-full min-h-[38px] px-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold"
          />
        </label>
      )}
      {liveSvg && (
        <div className="max-w-[280px] mx-auto rounded-lg border border-slate-200 bg-white p-1" dangerouslySetInnerHTML={{ __html: liveSvg }} />
      )}
    </div>
  );
}
