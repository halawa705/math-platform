"use client";

/**
 * @file studio-universal-stats-chart-editor.tsx
 * @description محرر بصري شامل وموحّد لجميع الأشكال الإحصائية الستة (الساق والأوراق، النقاط، الصندوق، المدرج، الأعمدة، القطاعات)
 * بدون أي رموز برمجية مع دعم الرسم داخل السؤال أو داخل الحل ومعاينة متجهية فورية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 290 سطراً).
 */

import { useState } from "react";
import type { NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { PartialStatsFigureSpec } from "@math-pdf-core/structured-figures/structured-figure-json-extractor";
import {
  buildUniversalStatsSvgFromState,
  createDefaultStatsEditorState,
  parseExistingStatsSvgToEditorState,
  UNIVERSAL_STATS_CHART_TABS,
  type UniversalStatsChartKind,
  type UniversalStatsEditorState,
} from "./studio-universal-stats-svg-serializer";

export const MODULE_ID_STUDIO_UNIVERSAL_STATS_CHART_EDITOR =
  "studio_universal_stats_chart_editor" as const;

export interface StudioUniversalStatsChartEditorProps {
  readonly questionSvg?: string;
  readonly solutionSvg?: string;
  readonly partialStatsSpec?: PartialStatsFigureSpec;
  readonly numeralMode: NumeralDisplayMode;
  readonly isLocked?: boolean;
  readonly onChangeSvg: (nextSvg: string, target: "question" | "solution") => void;
}

export default function StudioUniversalStatsChartEditor({
  questionSvg = "",
  solutionSvg = "",
  partialStatsSpec,
  numeralMode,
  isLocked = false,
  onChangeSvg,
}: StudioUniversalStatsChartEditorProps) {
  const parsedQ = parseExistingStatsSvgToEditorState(questionSvg, partialStatsSpec);
  const parsedS = parseExistingStatsSvgToEditorState(solutionSvg, undefined);
  const initialTarget: "question" | "solution" = !parsedQ.parsedKind && parsedS.parsedKind ? "solution" : "question";
  const initialParsed = initialTarget === "solution" ? parsedS : parsedQ;
  const hasDetected = Boolean(parsedQ.parsedKind || parsedS.parsedKind || partialStatsSpec);

  const [expanded, setExpanded] = useState<boolean>(hasDetected);
  const [target, setTarget] = useState<"question" | "solution">(initialTarget);
  const [st, setSt] = useState<UniversalStatsEditorState>(() => initialParsed.state);
  const [liveSvg, setLiveSvg] = useState<string>(initialTarget === "solution" ? solutionSvg : questionSvg);

  const commitState = (next: UniversalStatsEditorState, nextTarget: "question" | "solution" = target) => {
    setSt(next);
    if (isLocked) return;
    const svg = buildUniversalStatsSvgFromState(next, numeralMode);
    if (svg) { setLiveSvg(svg); onChangeSvg(svg, nextTarget); }
  };

  const switchTarget = (nextTarget: "question" | "solution") => {
    setTarget(nextTarget);
    const chosenSvg = nextTarget === "solution" ? solutionSvg : questionSvg;
    const parsed = parseExistingStatsSvgToEditorState(chosenSvg, nextTarget === "question" ? partialStatsSpec : undefined);
    setSt(parsed.state);
    setLiveSvg(chosenSvg);
  };

  const switchKind = (kind: UniversalStatsChartKind) => {
    const next = { ...createDefaultStatsEditorState(kind, partialStatsSpec?.template === kind ? partialStatsSpec : undefined), titleAr: st.titleAr };
    commitState(next);
  };

  const isHistogramLike = st.kind === "histogram" || st.kind === "bar_chart" || st.kind === "pie_chart";

  return (
    <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/45 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-black text-[var(--brand-gold)]">
          {partialStatsSpec && !parsedQ.parsedKind ? "⚠️ بيانات الرسم محذوفة من المصدر — أدخلها هنا:" : "📊 محرر جميع الأشكال الإحصائية والبيانية"}
        </span>
        <button type="button" onClick={() => setExpanded((v) => !v)} className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-[var(--brand-gold)]/45 text-[11px] font-black text-[var(--brand-gold)] cursor-pointer">
          {expanded ? "إخفاء محرر الإحصاء" : "➕ إضافة / تعديل رسم إحصائي"}
        </button>
      </div>

      {expanded && (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(["question", "solution"] as const).map((tgt) => (
              <button key={tgt} type="button" onClick={() => switchTarget(tgt)} className={`min-h-[38px] px-3 rounded-xl text-[11px] font-black whitespace-nowrap border cursor-pointer ${target === tgt ? "bg-[var(--hero-bg)] border-[var(--brand-gold)]/45 text-white" : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"}`}>
                {tgt === "question" ? "📌 رسم داخل السؤال" : "📝 رسم داخل الحل"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {UNIVERSAL_STATS_CHART_TABS.map((t) => (
              <button key={t.kind} type="button" disabled={isLocked} onClick={() => switchKind(t.kind)} className={`min-h-[40px] px-3 rounded-xl text-[11px] font-black whitespace-nowrap border cursor-pointer disabled:opacity-50 ${st.kind === t.kind ? "bg-[var(--brand-gold)] border-[var(--brand-gold)]/45 text-white" : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"}`}>
                {t.labelAr}
              </button>
            ))}
          </div>

          <input type="text" disabled={isLocked} value={st.titleAr} onChange={(e) => commitState({ ...st, titleAr: e.target.value })} placeholder="عنوان الرسم (مثلاً: درجات 20 طالباً)" className="w-full min-h-[40px] px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold" />

          {st.kind === "stem_and_leaf" && (
            <div className="space-y-1.5">
              <input type="text" disabled={isLocked} value={st.stemKeyAr} onChange={(e) => commitState({ ...st, stemKeyAr: e.target.value })} placeholder="المفتاح (مثل: 1 | 7 = 17)" className="w-full min-h-[40px] px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold" />
              {st.stemRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-[72px_1fr_auto] gap-1.5 items-center">
                  <input type="text" disabled={isLocked} value={row.stem} onChange={(e) => commitState({ ...st, stemRows: st.stemRows.map((r, i) => (i === idx ? { ...r, stem: e.target.value } : r)) })} placeholder="الساق" className="min-h-[40px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-black text-center" />
                  <input type="text" dir="ltr" disabled={isLocked} value={row.leavesText} onChange={(e) => commitState({ ...st, stemRows: st.stemRows.map((r, i) => (i === idx ? { ...r, leavesText: e.target.value } : r)) })} placeholder="الأوراق: 0, 1, 4, 7" className="min-h-[40px] px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold text-left" />
                  <button type="button" disabled={isLocked || st.stemRows.length <= 2} onClick={() => commitState({ ...st, stemRows: st.stemRows.filter((_, i) => i !== idx) })} className="min-h-[40px] px-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-black disabled:opacity-40 cursor-pointer">✕</button>
                </div>
              ))}
              <button type="button" disabled={isLocked} onClick={() => setSt({ ...st, stemRows: [...st.stemRows, { stem: String(st.stemRows.length + 1), leavesText: "" }] })} className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-[var(--brand-gold)]/45 text-[var(--brand-gold)] text-[11px] font-black cursor-pointer">+ إضافة ساق</button>
            </div>
          )}

          {st.kind === "dot_plot" && (
            <div className="space-y-1">
              <span className="text-[11px] font-black text-[var(--brand-gold)]">أدخل جميع القيم مفصولة بفواصل (مثال: 1, 2, 2, 3, 3, 3, 4):</span>
              <input type="text" dir="ltr" disabled={isLocked} value={st.dotValuesText} onChange={(e) => commitState({ ...st, dotValuesText: e.target.value })} placeholder="1, 2, 2, 3, 3, 3, 4" className="w-full min-h-[42px] px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold text-left" />
            </div>
          )}

          {st.kind === "box_plot" && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {([["boxMin", "الحد الأدنى"], ["boxQ1", "الربيع الأول"], ["boxMedian", "الوسيط"], ["boxQ3", "الربيع الثالث"], ["boxMax", "الحد الأقصى"]] as const).map(([k, lbl]) => (
                <label key={k} className="space-y-0.5">
                  <span className="text-[10px] font-black text-[var(--brand-gold)] block">{lbl}</span>
                  <input type="text" inputMode="decimal" disabled={isLocked} value={st[k]} onChange={(e) => commitState({ ...st, [k]: e.target.value })} className="w-full min-h-[40px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold text-center" />
                </label>
              ))}
            </div>
          )}

          {isHistogramLike && (
            <div className="space-y-1.5">
              {st.kind === "bar_chart" && (
                <label className="flex items-center gap-2 text-[11px] font-black text-[var(--brand-gold)]">
                  <span>بداية المحور الرأسي (0 افتراضياً، أو مثلاً 3 للرسم المضلل):</span>
                  <input type="text" inputMode="decimal" disabled={isLocked} value={st.yMinText} onChange={(e) => commitState({ ...st, yMinText: e.target.value })} className="w-20 min-h-[38px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold text-center" />
                </label>
              )}
              {st.pairRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_110px_auto] gap-1.5 items-center">
                  <input type="text" disabled={isLocked} value={row.label} onChange={(e) => commitState({ ...st, pairRows: st.pairRows.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)) })} placeholder={st.kind === "histogram" ? "الفترة (مثل 10-)" : "اسم الفئة"} className="min-h-[40px] px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold" />
                  <input type="text" inputMode="decimal" disabled={isLocked} value={row.valueText} onChange={(e) => commitState({ ...st, pairRows: st.pairRows.map((r, i) => (i === idx ? { ...r, valueText: e.target.value } : r)) })} placeholder="التكرار / القيمة" className="min-h-[40px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-black text-center" />
                  <button type="button" disabled={isLocked || st.pairRows.length <= 2} onClick={() => commitState({ ...st, pairRows: st.pairRows.filter((_, i) => i !== idx) })} className="min-h-[40px] px-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-black disabled:opacity-40 cursor-pointer">✕</button>
                </div>
              ))}
              <button type="button" disabled={isLocked} onClick={() => setSt({ ...st, pairRows: [...st.pairRows, { label: st.kind === "histogram" ? "" : `فئة ${st.pairRows.length + 1}`, valueText: "" }] })} className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-[var(--brand-gold)]/45 text-[var(--brand-gold)] text-[11px] font-black cursor-pointer">+ إضافة صف</button>
            </div>
          )}

          {liveSvg && (
            <div className="p-2 rounded-xl bg-white border border-slate-200 flex justify-center">
              <div className="max-w-[290px] w-full" dangerouslySetInnerHTML={{ __html: liveSvg }} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
