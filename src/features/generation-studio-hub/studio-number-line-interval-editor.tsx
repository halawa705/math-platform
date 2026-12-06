"use client";

/**
 * @file studio-number-line-interval-editor.tsx
 * @description محرر بصري ذري لخط الأعداد والفترات المصرية (`[ ]` و `] [` والأشعة الممتدة لما لا نهاية)
 * يتيح ضبط البداية والنهاية، مغلق/مفتوح/لا نهاية، فترة ثانية للاتحاد والتقاطع، والنقاط المنفردة بلمسة واحدة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import { useMemo, useState } from "react";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { NumberLineFigureSpec } from "@math-pdf-core/structured-figures/structured-figure-spec-ssot";
import {
  formatEgyptianIntervalLabel,
  parseNumberLineSpecFromSvg,
  serializeNumberLineSpecToSvg,
  shouldHighlightNumberLineEditorForPrompt,
  type NumberLineIntervalInput,
} from "@math-pdf-core/structured-figures/studio-number-line-interval-serializer";

export const MODULE_ID_STUDIO_NUMBER_LINE_INTERVAL_EDITOR =
  "studio_number_line_interval_editor" as const;

interface EditableIntervalRow {
  readonly fromMode: "closed" | "open" | "neg_inf";
  readonly fromVal: string;
  readonly toMode: "closed" | "open" | "pos_inf";
  readonly toVal: string;
}

interface EditablePointRow {
  readonly value: string;
  readonly style: "solid" | "hollow";
  readonly label: string;
}

export interface StudioNumberLineIntervalEditorProps {
  readonly questionSvg?: string;
  readonly solutionSvg?: string;
  readonly promptAr: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly isLocked?: boolean;
  readonly onChangeSvg: (nextSvg: string, target: "question" | "solution") => void;
}

function toEditableInterval(iv: NumberLineIntervalInput): EditableIntervalRow {
  return {
    fromMode: iv.from === undefined ? "neg_inf" : iv.fromClosed !== false ? "closed" : "open",
    fromVal: iv.from !== undefined ? String(iv.from) : "-2",
    toMode: iv.to === undefined ? "pos_inf" : iv.toClosed !== false ? "closed" : "open",
    toVal: iv.to !== undefined ? String(iv.to) : "3",
  };
}

function toSpecInterval(row: EditableIntervalRow): NumberLineIntervalInput {
  const fromNum = Number(row.fromVal);
  const toNum = Number(row.toVal);
  return {
    ...(row.fromMode === "neg_inf" ? {} : { from: Number.isFinite(fromNum) ? fromNum : 0, fromClosed: row.fromMode === "closed" }),
    ...(row.toMode === "pos_inf" ? {} : { to: Number.isFinite(toNum) ? toNum : 4, toClosed: row.toMode === "closed" }),
  };
}

const PRESETS: readonly { readonly label: string; readonly min: number; readonly max: number; readonly step: number }[] = [
  { label: "-5 إلى 5", min: -5, max: 5, step: 1 },
  { label: "-10 إلى 10", min: -10, max: 10, step: 2 },
  { label: "0 إلى 10", min: 0, max: 10, step: 1 },
];

export default function StudioNumberLineIntervalEditor(props: StudioNumberLineIntervalEditorProps) {
  const initialFromSvg = useMemo(
    () => parseNumberLineSpecFromSvg(props.questionSvg) ?? parseNumberLineSpecFromSvg(props.solutionSvg),
    [props.questionSvg, props.solutionSvg]
  );
  const hasIntervalPrompt = shouldHighlightNumberLineEditorForPrompt(props.promptAr);
  const [open, setOpen] = useState<boolean>(Boolean(initialFromSvg));
  const [target, setTarget] = useState<"question" | "solution">(parseNumberLineSpecFromSvg(props.solutionSvg) ? "solution" : "question");
  const [minStr, setMinStr] = useState<string>(() => String(initialFromSvg?.min ?? -5));
  const [maxStr, setMaxStr] = useState<string>(() => String(initialFromSvg?.max ?? 5));
  const [stepStr, setStepStr] = useState<string>(() => String(initialFromSvg?.step ?? 1));
  const [intervals, setIntervals] = useState<EditableIntervalRow[]>(() =>
    initialFromSvg?.intervals?.length ? initialFromSvg.intervals.map(toEditableInterval) : [{ fromMode: "closed", fromVal: "-2", toMode: "open", toVal: "3" }]
  );
  const [points, setPoints] = useState<EditablePointRow[]>(() =>
    (initialFromSvg?.points ?? []).map((p) => ({ value: String(p.value), style: p.style ?? "solid", label: p.label ?? "" }))
  );

  const spec: NumberLineFigureSpec = useMemo(() => {
    const parsedMin = Number(minStr);
    const parsedMax = Number(maxStr);
    const parsedStep = Number(stepStr);
    const safeMin = Number.isFinite(parsedMin) ? parsedMin : -5;
    const safeMax = Number.isFinite(parsedMax) && parsedMax > safeMin ? parsedMax : safeMin + 10;
    return {
      template: "number_line",
      min: safeMin,
      max: safeMax,
      ...(Number.isFinite(parsedStep) && parsedStep > 0 ? { step: parsedStep } : {}),
      intervals: intervals.map(toSpecInterval),
      points: points
        .filter((p) => Number.isFinite(Number(p.value)) && p.value.trim() !== "")
        .map((p) => ({ value: Number(p.value), style: p.style, ...(p.label.trim() ? { label: p.label.trim() } : {}) })),
    };
  }, [minStr, maxStr, stepStr, intervals, points]);

  const liveSvg = useMemo(
    () => serializeNumberLineSpecToSvg(spec, props.numeralMode, props.notationLanguage),
    [spec, props.numeralMode, props.notationLanguage]
  );

  return (
    <div className="rounded-xl border border-sky-200 dark:border-sky-800/70 bg-white/95 dark:bg-slate-950 p-2.5 space-y-2.5 overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => setOpen((v) => !v)} className="min-h-[44px] flex-1 flex items-center justify-between gap-2 px-3 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-xs font-black text-sky-950 dark:text-sky-200 cursor-pointer">
          <span>📏 محرر خط الأعداد والفترات ([] و ][)</span>
          <span className="text-[11px]">{open ? "إخفاء ▲" : hasIntervalPrompt ? "مناسب للسؤال ▼" : "فتح ▼"}</span>
        </button>
      </div>

      {open && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap">
            {(["question", "solution"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTarget(t)} className={`min-h-[40px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${target === t ? "bg-sky-700 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"}`}>
                {t === "question" ? "📄 رسم السؤال" : "✅ رسم الحل النموذجي"}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => (
              <button key={p.label} type="button" onClick={() => { setMinStr(String(p.min)); setMaxStr(String(p.max)); setStepStr(String(p.step)); }} className="min-h-[36px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-black cursor-pointer">
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {([["البداية", minStr, setMinStr], ["النهاية", maxStr, setMaxStr], ["الخطوة", stepStr, setStepStr]] as const).map(([lbl, val, setter]) => (
              <label key={lbl} className="space-y-0.5 text-[10px] font-black text-slate-600 dark:text-slate-300">
                <span>{lbl}</span>
                <input type="text" dir="ltr" value={val} onChange={(e) => setter(e.target.value)} className="w-full min-h-[40px] px-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-center" />
              </label>
            ))}
          </div>

          {intervals.map((row, idx) => (
            <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-slate-800 dark:text-slate-200">{idx === 0 ? "🔵 الفترة الأولى:" : "🟢 الفترة الثانية:"}</span>
                <div className="flex items-center gap-2">
                  <span dir="ltr" className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-black text-sky-800 dark:text-sky-300">
                    {formatEgyptianIntervalLabel(toSpecInterval(row))}
                  </span>
                  {intervals.length > 1 && (
                    <button type="button" onClick={() => setIntervals((prev) => prev.filter((_, i) => i !== idx))} className="min-h-[32px] px-2 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-black cursor-pointer">حذف</button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-500">الطرف الأيسر (البداية):</span>
                  <div className="flex items-center gap-1">
                    {([["closed", "● مغلق ["], ["open", "○ مفتوح ]"], ["neg_inf", "← −∞"]] as const).map(([m, txt]) => (
                      <button key={m} type="button" onClick={() => setIntervals((p) => p.map((r, i) => (i === idx ? { ...r, fromMode: m } : r)))} className={`flex-1 min-h-[36px] px-1.5 rounded-lg text-[10px] font-black cursor-pointer ${row.fromMode === m ? "bg-sky-700 text-white" : "bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700"}`}>{txt}</button>
                    ))}
                  </div>
                  {row.fromMode !== "neg_inf" && <input type="text" dir="ltr" value={row.fromVal} onChange={(e) => setIntervals((p) => p.map((r, i) => (i === idx ? { ...r, fromVal: e.target.value } : r)))} className="w-full min-h-[38px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold text-center" />}
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-500">الطرف الأيمن (النهاية):</span>
                  <div className="flex items-center gap-1">
                    {([["closed", "● مغلق ]"], ["open", "○ مفتوح ["], ["pos_inf", "+∞ →"]] as const).map(([m, txt]) => (
                      <button key={m} type="button" onClick={() => setIntervals((p) => p.map((r, i) => (i === idx ? { ...r, toMode: m } : r)))} className={`flex-1 min-h-[36px] px-1.5 rounded-lg text-[10px] font-black cursor-pointer ${row.toMode === m ? "bg-sky-700 text-white" : "bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700"}`}>{txt}</button>
                    ))}
                  </div>
                  {row.toMode !== "pos_inf" && <input type="text" dir="ltr" value={row.toVal} onChange={(e) => setIntervals((p) => p.map((r, i) => (i === idx ? { ...r, toVal: e.target.value } : r)))} className="w-full min-h-[38px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold text-center" />}
                </div>
              </div>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2">
            {intervals.length < 2 && (
              <button type="button" onClick={() => setIntervals((prev) => [...prev, { fromMode: "closed", fromVal: "1", toMode: "pos_inf", toVal: "5" }])} className="min-h-[38px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-[11px] font-black text-emerald-800 dark:text-emerald-200 cursor-pointer">
                + فترة ثانية (للاتحاد / التقاطع)
              </button>
            )}
            <button type="button" onClick={() => setPoints((prev) => [...prev, { value: "0", style: "solid", label: "" }])} className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[11px] font-black cursor-pointer">
              + إضافة نقطة منفردة
            </button>
          </div>

          {points.map((pt, pIdx) => (
            <div key={pIdx} className="flex items-center gap-1.5">
              <input type="text" dir="ltr" placeholder="القيمة" value={pt.value} onChange={(e) => setPoints((p) => p.map((r, i) => (i === pIdx ? { ...r, value: e.target.value } : r)))} className="w-20 min-h-[38px] px-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-center" />
              <button type="button" onClick={() => setPoints((p) => p.map((r, i) => (i === pIdx ? { ...r, style: r.style === "solid" ? "hollow" : "solid" } : r)))} className="min-h-[38px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 text-[11px] font-black cursor-pointer">{pt.style === "solid" ? "● مغلقة" : "○ مفتوحة"}</button>
              <input type="text" placeholder="تسمية" value={pt.label} onChange={(e) => setPoints((p) => p.map((r, i) => (i === pIdx ? { ...r, label: e.target.value } : r)))} className="flex-1 min-h-[38px] px-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold" />
              <button type="button" onClick={() => setPoints((p) => p.filter((_, i) => i !== pIdx))} className="min-h-[38px] px-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-black cursor-pointer">✕</button>
            </div>
          ))}

          <div className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white overflow-hidden" dangerouslySetInnerHTML={{ __html: liveSvg }} />

          <button type="button" disabled={props.isLocked} onClick={() => props.onChangeSvg(liveSvg, target)} className="w-full min-h-[44px] rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-black cursor-pointer">
            ✅ اعتماد خط الأعداد في {target === "question" ? "السؤال" : "الحل النموذجي"}
          </button>
        </div>
      )}
    </div>
  );
}
