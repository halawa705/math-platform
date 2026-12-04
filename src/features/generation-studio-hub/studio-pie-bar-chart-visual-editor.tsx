"use client";

/**
 * @file studio-pie-bar-chart-visual-editor.tsx
 * @description محرر بصري مبسط للقطاعات الدائرية والأعمدة البيانية داخل محرر السؤال:
 * يعبئ أسماء الفئات تلقائياً عند حذف NotebookLM للأرقام ويوفر خانات إدخال فورية ومعاينة حية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 250 سطراً).
 */

import { useState } from "react";
import { toWesternNumeralsSSOT, type NumeralDisplayMode } from "@/core/ssot/numeral-and-unit-ssot";
import type { PartialStatsFigureSpec } from "@/core/structured-figures/structured-figure-json-extractor";
import { buildPieChartSvgMarkup } from "@/core/statistics-engine/pie-chart-svg-builder";
import { buildGrade6BarChartSvgMarkup } from "@/core/statistics-engine/primary-grade6-bar-chart-svg-builder";

export const MODULE_ID_STUDIO_PIE_BAR_CHART_VISUAL_EDITOR =
  "studio_pie_bar_chart_visual_editor" as const;

type PieOrBarKind = "pie_chart" | "bar_chart";

interface EditableSliceRow {
  readonly label: string;
  readonly valueText: string;
}

function parseExistingPieOrBarFromSvg(svg: string): {
  readonly kind: PieOrBarKind;
  readonly titleAr: string;
  readonly rows: EditableSliceRow[];
} | null {
  if (!svg) return null;
  if (svg.includes("<path data-given-values=") && /x="33[89]"/.test(svg)) {
    const vals = [...svg.matchAll(/<(?:path|circle)\s+data-given-values="(-?\d+(?:\.\d+)?)"/g)].map((m) => m[1]);
    const labels = [...svg.matchAll(/<text\s+x="33[12]"[^>]*>([^<]+)<\/text>/g)].map((m) =>
      m[1].replace(/\s*\([^)]*\)\s*$/, "").trim()
    );
    const titleM = svg.match(/<text[^>]*y="20"[^>]*>([^<]+)<\/text>/);
    if (vals.length >= 2) {
      return {
        kind: "pie_chart",
        titleAr: titleM?.[1]?.trim() || "القطاعات الدائرية",
        rows: vals.map((v, i) => ({ label: labels[i] || `فئة ${i + 1}`, valueText: v })),
      };
    }
  }
  if (svg.includes("<!-- الأعمدة البيانية المتباعدة -->")) {
    const vals = [...svg.matchAll(/<rect\s+data-given-values="(-?\d+(?:\.\d+)?)"/g)].map((m) => m[1]);
    const titleM = svg.match(/<text[^>]*y="17"[^>]*>([^<]+)<\/text>/);
    if (vals.length >= 2) {
      return {
        kind: "bar_chart",
        titleAr: titleM?.[1]?.trim() || "التمثيل بالأعمدة",
        rows: vals.map((v, i) => ({ label: `فئة ${i + 1}`, valueText: v })),
      };
    }
  }
  return null;
}

function buildSvgFromRows(
  kind: PieOrBarKind,
  titleAr: string,
  rows: readonly EditableSliceRow[],
  numeralMode: NumeralDisplayMode
): string | null {
  const valid = rows
    .map((r) => ({
      label: r.label.trim(),
      val: Number(toWesternNumeralsSSOT(r.valueText).replace(/[%٪°,\s]/g, "")),
    }))
    .filter((r) => r.label.length > 0 && Number.isFinite(r.val) && r.val > 0);
  if (valid.length < 2) return null;

  if (kind === "pie_chart") {
    const total = valid.reduce((s, r) => s + r.val, 0);
    const isPct = Math.abs(total - 100) <= 1.5;
    const isDeg = Math.abs(total - 360) <= 1.5;
    return buildPieChartSvgMarkup(
      {
        chartType: "pie_chart",
        titleArabic: titleAr.trim() || "القطاعات الدائرية",
        categories: valid.map((r) => ({
          label: r.label,
          value: r.val,
          ...(isPct ? { percentage: r.val } : {}),
          ...(isDeg ? { angleDeg: r.val } : {}),
        })),
        rawText: "",
      },
      numeralMode
    );
  }

  return buildGrade6BarChartSvgMarkup(
    {
      titleArabic: titleAr.trim() || "التمثيل بالأعمدة",
      xLabelArabic: "الفئات",
      yLabelArabic: "التكرار / القيمة",
      bars: valid.map((r) => ({ categoryLabel: r.label, frequency: r.val })),
    },
    { numeralMode }
  );
}

function convertRowsToTargetTotal(
  rows: readonly EditableSliceRow[],
  targetTotal: 100 | 360
): EditableSliceRow[] | null {
  const nums = rows.map((r) => Number(toWesternNumeralsSSOT(r.valueText).replace(/[%٪°,\s]/g, "")));
  const validIndices = nums.map((n, i) => (Number.isFinite(n) && n > 0 ? i : -1)).filter((i) => i >= 0);
  if (validIndices.length < 2) return null;
  const sum = validIndices.reduce((acc, i) => acc + nums[i], 0);
  if (sum <= 0) return null;

  // تحويل بدقة عُشر (0.1) باستخدام توزيع الباقي الأكبر لضمان المجموع 100 أو 360 بالضبط
  const scale = 10;
  const targetScaled = targetTotal * scale;
  const exactScaled = validIndices.map((i) => (nums[i] / sum) * targetScaled);
  const floored = exactScaled.map((v) => Math.floor(v));
  let remainder = targetScaled - floored.reduce((a, b) => a + b, 0);
  const byFrac = exactScaled
    .map((v, idx) => ({ idx, frac: v - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < byFrac.length && remainder > 0; k++) {
    floored[byFrac[k].idx] += 1;
    remainder -= 1;
  }

  const convertedByIndex = new Map<number, string>();
  validIndices.forEach((origIdx, k) => {
    const val = floored[k] / scale;
    convertedByIndex.set(origIdx, Number.isInteger(val) ? String(val) : val.toFixed(1));
  });

  return rows.map((r, idx) => ({
    ...r,
    valueText: convertedByIndex.get(idx) ?? r.valueText,
  }));
}

export interface StudioPieBarChartVisualEditorProps {
  readonly existingSvg?: string;
  readonly partialStatsSpec?: PartialStatsFigureSpec;
  readonly defaultTitleAr?: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly isLocked?: boolean;
  readonly onChangeSvg: (nextSvg: string) => void;
}

export default function StudioPieBarChartVisualEditor({
  existingSvg = "",
  partialStatsSpec,
  defaultTitleAr = "القطاعات الدائرية",
  numeralMode,
  isLocked = false,
  onChangeSvg,
}: StudioPieBarChartVisualEditorProps) {
  const parsedExisting = parseExistingPieOrBarFromSvg(existingSvg);
  const needsCompletion = Boolean(partialStatsSpec && !parsedExisting);

  const [expanded, setExpanded] = useState<boolean>(needsCompletion || Boolean(parsedExisting));
  const [chartKind, setChartKind] = useState<PieOrBarKind>(
    parsedExisting?.kind ?? (partialStatsSpec?.template === "bar_chart" ? "bar_chart" : "pie_chart")
  );
  const [titleAr, setTitleAr] = useState<string>(
    parsedExisting?.titleAr ?? partialStatsSpec?.title ?? defaultTitleAr
  );
  const [rows, setRows] = useState<EditableSliceRow[]>(() => {
    if (parsedExisting) return parsedExisting.rows;
    if (partialStatsSpec && partialStatsSpec.labels.length >= 2) {
      return partialStatsSpec.labels.map((label) => ({ label, valueText: "" }));
    }
    return [
      { label: "الفئة ١", valueText: "" },
      { label: "الفئة ٢", valueText: "" },
    ];
  });
  const [liveSvg, setLiveSvg] = useState<string>(parsedExisting ? existingSvg : "");

  const applyUpdate = (nextKind: PieOrBarKind, nextTitle: string, nextRows: readonly EditableSliceRow[]) => {
    const svg = buildSvgFromRows(nextKind, nextTitle, nextRows, numeralMode);
    if (svg) {
      setLiveSvg(svg);
      onChangeSvg(svg);
    } else {
      setLiveSvg("");
    }
  };

  if (!expanded) {
    return (
      <button
        type="button"
        disabled={isLocked}
        onClick={() => setExpanded(true)}
        className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-950 border border-dashed border-sky-400 dark:border-teal-600 text-xs font-black text-sky-900 dark:text-teal-300 cursor-pointer disabled:opacity-45"
      >
        📊 إضافة أو تعديل رسم قطاعات دائرية / أعمدة بأرقام سهلة
      </button>
    );
  }

  const numericSum = rows.reduce((acc, r) => {
    const v = Number(toWesternNumeralsSSOT(r.valueText).replace(/[%٪°,\s]/g, ""));
    return acc + (Number.isFinite(v) && v > 0 ? v : 0);
  }, 0);

  return (
    <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border-2 border-sky-300 dark:border-teal-700 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-black text-sky-950 dark:text-teal-300">
          🥧 أرقام القطاعات الدائرية / الأعمدة (بدون أي أكواد):
        </span>
        <div className="flex items-center gap-1">
          {([
            ["pie_chart", "🥧 قطاعات دائرية"],
            ["bar_chart", "📊 أعمدة"],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              disabled={isLocked}
              onClick={() => {
                const defaultTitles = new Set(["", "القطاعات الدائرية", "التمثيل بالأعمدة"]);
                const nextTitle = defaultTitles.has(titleAr.trim())
                  ? (k === "bar_chart" ? "التمثيل بالأعمدة" : "القطاعات الدائرية")
                  : titleAr;
                setChartKind(k);
                setTitleAr(nextTitle);
                applyUpdate(k, nextTitle, rows);
              }}
              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-black border cursor-pointer disabled:opacity-45 ${
                chartKind === k
                  ? "bg-sky-700 border-sky-700 text-white"
                  : "bg-slate-50 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {needsCompletion && !liveSvg && (
        <div className="px-2.5 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-[11px] font-bold text-rose-900 dark:text-rose-200">
          أكمل أرقام الفئات التالية (من الصورة أو الكتاب) ليُرسم الشكل فوراً ويختفي الخطأ عند الحفظ:
        </div>
      )}

      <label className="block space-y-1">
        <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">عنوان الرسم:</span>
        <input
          type="text"
          disabled={isLocked}
          value={titleAr}
          onChange={(e) => {
            setTitleAr(e.target.value);
            applyUpdate(chartKind, e.target.value, rows);
          }}
          className="w-full min-h-[38px] px-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold"
        />
      </label>

      <div className="space-y-1.5">
        {rows.map((row, idx) => (
          <div key={idx} className="flex items-center gap-1.5">
            <input
              type="text"
              disabled={isLocked}
              placeholder={`اسم الفئة ${idx + 1}`}
              value={row.label}
              onChange={(e) => {
                const next = rows.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r));
                setRows(next);
                applyUpdate(chartKind, titleAr, next);
              }}
              className="flex-1 min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold"
            />
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              disabled={isLocked}
              placeholder="الرقم"
              value={row.valueText}
              onChange={(e) => {
                const next = rows.map((r, i) => (i === idx ? { ...r, valueText: e.target.value } : r));
                setRows(next);
                applyUpdate(chartKind, titleAr, next);
              }}
              className="w-24 min-h-[40px] px-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-black text-center"
            />
            {rows.length > 2 && (
              <button
                type="button"
                disabled={isLocked}
                onClick={() => {
                  const next = rows.filter((_, i) => i !== idx);
                  setRows(next);
                  applyUpdate(chartKind, titleAr, next);
                }}
                className="min-h-[40px] px-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-black cursor-pointer disabled:opacity-45"
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => setRows((prev) => [...prev, { label: `فئة ${prev.length + 1}`, valueText: "" }])}
            className="min-h-[36px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[11px] font-black cursor-pointer disabled:opacity-45"
          >
            + إضافة فئة
          </button>
          {chartKind === "pie_chart" && (
            <>
              <button
                type="button"
                disabled={isLocked || numericSum <= 0}
                onClick={() => {
                  const next = convertRowsToTargetTotal(rows, 100);
                  if (!next) return;
                  setRows(next);
                  applyUpdate(chartKind, titleAr, next);
                }}
                className="min-h-[36px] px-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-300 dark:border-sky-800 text-[11px] font-black text-sky-900 dark:text-sky-200 cursor-pointer disabled:opacity-45"
              >
                ٪ تحويل إلى نسب (100%)
              </button>
              <button
                type="button"
                disabled={isLocked || numericSum <= 0}
                onClick={() => {
                  const next = convertRowsToTargetTotal(rows, 360);
                  if (!next) return;
                  setRows(next);
                  applyUpdate(chartKind, titleAr, next);
                }}
                className="min-h-[36px] px-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-300 dark:border-indigo-800 text-[11px] font-black text-indigo-900 dark:text-indigo-200 cursor-pointer disabled:opacity-45"
              >
                📐 تحويل إلى زوايا (360°)
              </button>
            </>
          )}
        </div>
        <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">
          المجموع الحالي: {Number.isInteger(numericSum) ? numericSum : Number(numericSum.toFixed(1))}
        </span>
      </div>

      {liveSvg && (
        <div
          className="max-w-[330px] mx-auto rounded-lg border border-slate-200 bg-white p-1.5"
          dangerouslySetInnerHTML={{ __html: liveSvg }}
        />
      )}
    </div>
  );
}
