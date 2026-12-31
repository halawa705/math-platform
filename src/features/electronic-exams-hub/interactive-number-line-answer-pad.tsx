"use client";

/**
 * @file interactive-number-line-answer-pad.tsx
 * @description لوحة خط الأعداد التفاعلي للطالب (Mobile-First 360px+):
 * تدعم تعيين النقاط والترتيب التصاعدي أو تحديد الفترات والمتباينات (مغلقة/مفتوحة/لانهاية) وإدراجها في الإجابة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 250 سطراً).
 */

import { useState, type MouseEvent } from "react";
import {
  formatNumeralsByModeSSOT,
  type NumeralDisplayMode,
} from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { inferNumberLineConfigFromPrompt } from "./number-line-prompt-range-inferrer";

export const MODULE_ID_INTERACTIVE_NUMBER_LINE_ANSWER_PAD =
  "interactive_number_line_answer_pad" as const;

export interface InteractiveNumberLineAnswerPadProps {
  readonly promptArabic?: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly onInsertAnswerText: (formattedAnswer: string) => void;
}

export default function InteractiveNumberLineAnswerPad({
  promptArabic = "",
  numeralMode = "western",
  onInsertAnswerText,
}: InteractiveNumberLineAnswerPadProps) {
  const initial = inferNumberLineConfigFromPrompt(promptArabic);
  const [mode, setMode] = useState<"points" | "interval">(initial.defaultMode);
  const [range, setRange] = useState<{ min: number; max: number }>({
    min: initial.min,
    max: initial.max,
  });
  const [step, setStep] = useState<1 | 0.5>(initial.step);
  const [points, setPoints] = useState<number[]>([]);
  const [intervalStart, setIntervalStart] = useState<number | null>(null);
  const [intervalEnd, setIntervalEnd] = useState<number | null>(null);
  const [startClosed, setStartClosed] = useState(true);
  const [endClosed, setEndClosed] = useState(true);
  const [rayDir, setRayDir] = useState<"none" | "pos_inf" | "neg_inf">("none");

  const svgW = 320;
  const svgH = 96;
  const padX = 24;
  const lineY = 52;
  const innerW = svgW - 2 * padX;
  const span = Math.max(1, range.max - range.min);
  const toX = (val: number) =>
    Number((padX + ((val - range.min) / span) * innerW).toFixed(1));

  const ticks: number[] = [];
  const totalSteps = Math.round(span / step);
  for (let i = 0; i <= totalSteps; i++) {
    ticks.push(Number((range.min + i * step).toFixed(2)));
  }
  const intCount = range.max - range.min;
  const labelStride = intCount > 18 ? 2 : 1;

  const handleSvgClick = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = ((e.clientX - rect.left) / rect.width) * svgW;
    const rawVal = range.min + ((relX - padX) / innerW) * span;
    const snapped = Number((Math.round(rawVal / step) * step).toFixed(2));
    const clamped = Math.max(range.min, Math.min(range.max, snapped));

    if (mode === "points") {
      setPoints((prev) =>
        prev.includes(clamped) ? prev.filter((v) => v !== clamped) : [...prev, clamped]
      );
      return;
    }

    if (rayDir === "neg_inf" && intervalStart !== null && clamped === intervalStart) {
      setEndClosed((c) => !c);
      return;
    }
    if (rayDir === "pos_inf" && intervalStart !== null && clamped === intervalStart) {
      setStartClosed((c) => !c);
      return;
    }
    setRayDir("none");
    if (intervalStart === null || (intervalStart !== null && intervalEnd !== null)) {
      setIntervalStart(clamped);
      setIntervalEnd(null);
    } else if (clamped === intervalStart) {
      setStartClosed((c) => !c);
    } else if (clamped < intervalStart) {
      setIntervalEnd(intervalStart);
      setIntervalStart(clamped);
    } else {
      setIntervalEnd(clamped);
    }
  };

  const applyPreset = (min: number, max: number) => {
    setRange({ min, max });
    setPoints((prev) => prev.filter((v) => v >= min && v <= max));
    setIntervalStart(null);
    setIntervalEnd(null);
    setRayDir("none");
  };

  const clearAll = () => {
    setPoints([]);
    setIntervalStart(null);
    setIntervalEnd(null);
    setRayDir("none");
  };

  const sortedPoints = [...points].sort((a, b) => a - b);
  const formattedPoints = points
    .map((v) => formatNumeralsByModeSSOT(v, numeralMode))
    .join("، ");
  const formattedSortedPoints = sortedPoints
    .map((v) => formatNumeralsByModeSSOT(v, numeralMode))
    .join("، ");

  const formatIntervalText = (): string => {
    if (intervalStart === null) return "";
    if (rayDir === "pos_inf") {
      const lb = startClosed ? "[" : "(";
      return `${lb}${formatNumeralsByModeSSOT(intervalStart, numeralMode)}, ∞)`;
    }
    if (rayDir === "neg_inf") {
      const rb = endClosed ? "]" : ")";
      return `(−∞, ${formatNumeralsByModeSSOT(intervalStart, numeralMode)}${rb}`;
    }
    if (intervalEnd === null) {
      return `{${formatNumeralsByModeSSOT(intervalStart, numeralMode)}}`;
    }
    const lb = startClosed ? "[" : "(";
    const rb = endClosed ? "]" : ")";
    return `${lb}${formatNumeralsByModeSSOT(intervalStart, numeralMode)}, ${formatNumeralsByModeSSOT(intervalEnd, numeralMode)}${rb}`;
  };

  const intervalText = formatIntervalText();
  const btnCls = "min-h-[44px] px-3 rounded-xl text-xs font-black border cursor-pointer shrink-0 transition";
  const neutralBtn = `${btnCls} bg-[var(--bg-surface)] border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200`;
  const activeBtn = `${btnCls} bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] border-[var(--brand-primary)]`;

  return (
    <div className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setMode("points")} className={`flex-1 ${mode === "points" ? activeBtn : neutralBtn}`}>
          📍 تعيين نقاط
        </button>
        <button type="button" onClick={() => setMode("interval")} className={`flex-1 ${mode === "interval" ? activeBtn : neutralBtn}`}>
          ↔️ فترة / متباينة
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap pb-0.5">
        <button type="button" onClick={() => applyPreset(-6, 6)} className={neutralBtn} dir="ltr">-6 .. 6</button>
        <button type="button" onClick={() => applyPreset(-10, 10)} className={neutralBtn} dir="ltr">-10 .. 10</button>
        <button type="button" onClick={() => applyPreset(0, 12)} className={neutralBtn} dir="ltr">0 .. 12</button>
        <button type="button" onClick={() => setStep((s) => (s === 0.5 ? 1 : 0.5))} className={step === 0.5 ? `${btnCls} bg-teal-600 text-white border-teal-600` : neutralBtn}>
          خطوة {formatNumeralsByModeSSOT("0.5", numeralMode)}
        </button>
      </div>

      <div className="flex justify-center" dir="ltr">
        <svg xmlns="http://www.w3.org/2000/svg" style={{ direction: "ltr" }} viewBox={`0 0 ${svgW} ${svgH}`} onClick={handleSvgClick} className="w-full max-w-[340px] h-auto bg-white rounded-xl border border-slate-200 cursor-pointer select-none touch-manipulation">
          <line x1={padX - 10} y1={lineY} x2={svgW - padX + 10} y2={lineY} stroke="#334155" strokeWidth="2.2" />
          <polygon points={`${padX - 14},${lineY} ${padX - 6},${lineY - 4} ${padX - 6},${lineY + 4}`} fill="#334155" />
          <polygon points={`${svgW - padX + 14},${lineY} ${svgW - padX + 6},${lineY - 4} ${svgW - padX + 6},${lineY + 4}`} fill="#334155" />

          {ticks.map((val) => {
            const x = toX(val);
            const isInt = Math.abs(val - Math.round(val)) < 1e-6;
            const showLabel = isInt && (Math.abs(Math.round(val)) % labelStride === 0 || val === 0);
            return (
              <g key={val}>
                <line x1={x} y1={lineY - (isInt ? 6 : 3.5)} x2={x} y2={lineY + (isInt ? 6 : 3.5)} stroke={val === 0 ? "#0F172A" : "#64748B"} strokeWidth={val === 0 ? "2" : "1.2"} />
                {showLabel && (
                  <text data-furniture="1" x={x} y={lineY + 21} textAnchor="middle" fontSize="11" fontWeight="800" fill={val === 0 ? "#0F172A" : "#475569"}>
                    {formatNumeralsByModeSSOT(val, numeralMode)}
                  </text>
                )}
              </g>
            );
          })}

          {mode === "points" &&
            points.map((pt) => {
              const x = toX(pt);
              return (
                <g key={`pt_${pt}`}>
                  <circle cx={x} cy={lineY} r="5.5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.5" />
                  <text x={x} y={lineY - 13} textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#1D4ED8">
                    {formatNumeralsByModeSSOT(pt, numeralMode)}
                  </text>
                </g>
              );
            })}

          {mode === "interval" && intervalStart !== null && (
            <g>
              {rayDir === "pos_inf" && <line x1={toX(intervalStart)} y1={lineY} x2={svgW - padX + 8} y2={lineY} stroke="#0D9488" strokeWidth="4.8" />}
              {rayDir === "neg_inf" && <line x1={padX - 8} y1={lineY} x2={toX(intervalStart)} y2={lineY} stroke="#0D9488" strokeWidth="4.8" />}
              {rayDir === "none" && intervalEnd !== null && <line x1={toX(intervalStart)} y1={lineY} x2={toX(intervalEnd)} y2={lineY} stroke="#0D9488" strokeWidth="4.8" />}
              <circle cx={toX(intervalStart)} cy={lineY} r="5.5" fill={rayDir === "neg_inf" ? (endClosed ? "#0D9488" : "#FFFFFF") : startClosed ? "#0D9488" : "#FFFFFF"} stroke="#0D9488" strokeWidth="2.2" />
              {rayDir === "none" && intervalEnd !== null && (
                <circle cx={toX(intervalEnd)} cy={lineY} r="5.5" fill={endClosed ? "#0D9488" : "#FFFFFF"} stroke="#0D9488" strokeWidth="2.2" />
              )}
            </g>
          )}
        </svg>
      </div>

      {mode === "points" ? (
        <div className="space-y-2">
          <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 text-center">
            {points.length > 0 ? (
              <span dir="ltr" className="inline-block px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-slate-200 dark:border-slate-700 font-black text-blue-700 dark:text-blue-300">
                {formattedPoints}
              </span>
            ) : "انقر على خط الأعداد لتحديد النقاط المطلوبة"}
          </div>
          {points.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => onInsertAnswerText(formattedPoints)} className={`${btnCls} flex-1 bg-emerald-600 text-white border-emerald-600`}>✓ إدراج النقاط</button>
              <button type="button" onClick={() => onInsertAnswerText(formattedSortedPoints)} className={`${btnCls} flex-1 bg-teal-600 text-white border-teal-600`}>↑ إدراج تصاعدياً</button>
              <button type="button" onClick={clearAll} className={`${btnCls} bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800`}>مسح</button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button type="button" onClick={() => setStartClosed((v) => !v)} className={neutralBtn}>{startClosed ? "بداية ● مغلقة" : "بداية ○ مفتوحة"}</button>
            <button type="button" onClick={() => setEndClosed((v) => !v)} className={neutralBtn}>{endClosed ? "نهاية ● مغلقة" : "نهاية ○ مفتوحة"}</button>
            <button type="button" onClick={() => { setRayDir((d) => (d === "pos_inf" ? "none" : "pos_inf")); setIntervalEnd(null); }} className={rayDir === "pos_inf" ? `${btnCls} bg-teal-600 text-white border-teal-600` : neutralBtn}>إلى +∞</button>
            <button type="button" onClick={() => { setRayDir((d) => (d === "neg_inf" ? "none" : "neg_inf")); setIntervalEnd(null); }} className={rayDir === "neg_inf" ? `${btnCls} bg-teal-600 text-white border-teal-600` : neutralBtn}>إلى −∞</button>
          </div>
          {intervalText && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span dir="ltr" className="px-2.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-slate-200 dark:border-slate-700 text-xs font-black text-teal-700 dark:text-teal-300">{intervalText}</span>
              <button type="button" onClick={() => onInsertAnswerText(intervalText)} className={`${btnCls} flex-1 bg-emerald-600 text-white border-emerald-600`}>✓ إدراج الفترة</button>
              <button type="button" onClick={clearAll} className={`${btnCls} bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800`}>مسح</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
