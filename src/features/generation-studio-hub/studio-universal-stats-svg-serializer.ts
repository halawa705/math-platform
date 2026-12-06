/**
 * @file studio-universal-stats-svg-serializer.ts
 * @description أداة ذرية لقراءة وبناء جميع الرسوم الإحصائية الستة (الساق والأوراق، النقاط، الصندوق، المدرج، الأعمدة، القطاعات)
 * من وإلى حالة التحرير البصري الخالية من الرموز البرمجية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
 */

import { toWesternNumeralsSSOT, type NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { PartialStatsFigureSpec } from "@math-pdf-core/structured-figures/structured-figure-json-extractor";
import { buildPieChartSvgMarkup } from "@math-pdf-core/statistics-engine/pie-chart-svg-builder";
import { buildGrade6BarChartSvgMarkup } from "@math-pdf-core/statistics-engine/primary-grade6-bar-chart-svg-builder";
import { buildGrade6HistogramSvgMarkup } from "@math-pdf-core/statistics-engine/primary-grade6-histogram-svg-builder";
import { buildGrade6BoxPlotSvgMarkup } from "@math-pdf-core/statistics-engine/primary-grade6-box-plot-svg-builder";
import { buildGrade6DotPlotSvgMarkup } from "@math-pdf-core/statistics-engine/primary-grade6-dot-plot-svg-builder";
import { buildStemAndLeafPlotSvgMarkup } from "@math-pdf-core/statistics-engine/stem-and-leaf-plot-svg-builder";

export const MODULE_ID_STUDIO_UNIVERSAL_STATS_SVG_SERIALIZER =
  "studio_universal_stats_svg_serializer" as const;

export type UniversalStatsChartKind =
  | "stem_and_leaf"
  | "dot_plot"
  | "box_plot"
  | "histogram"
  | "bar_chart"
  | "pie_chart";

export const UNIVERSAL_STATS_CHART_TABS: readonly {
  readonly kind: UniversalStatsChartKind;
  readonly labelAr: string;
}[] = [
  { kind: "stem_and_leaf", labelAr: "🌿 ساق وأوراق" },
  { kind: "dot_plot", labelAr: "🔵 نقاط" },
  { kind: "box_plot", labelAr: "📦 صندوق وطرفان" },
  { kind: "histogram", labelAr: "📶 مدرج تكراري" },
  { kind: "bar_chart", labelAr: "📊 أعمدة بيانية" },
  { kind: "pie_chart", labelAr: "🥧 قطاعات دائرية" },
];

export interface StemRowDraft { readonly stem: string; readonly leavesText: string; }
export interface PairRowDraft { readonly label: string; readonly valueText: string; }

export interface UniversalStatsEditorState {
  readonly kind: UniversalStatsChartKind;
  readonly titleAr: string;
  readonly stemKeyAr: string;
  readonly stemRows: readonly StemRowDraft[];
  readonly dotValuesText: string;
  readonly boxMin: string;
  readonly boxQ1: string;
  readonly boxMedian: string;
  readonly boxQ3: string;
  readonly boxMax: string;
  readonly yMinText: string;
  readonly pairRows: readonly PairRowDraft[];
}

export function createDefaultStatsEditorState(
  kind: UniversalStatsChartKind = "stem_and_leaf",
  partial?: PartialStatsFigureSpec
): UniversalStatsEditorState {
  const defaultTitle =
    partial?.title ??
    (kind === "stem_and_leaf" ? "مخطط الساق والأوراق"
      : kind === "dot_plot" ? "مخطط التمثيل بالنقاط"
      : kind === "box_plot" ? "مخطط الصندوق والطرفين"
      : kind === "histogram" ? "المدرج التكراري"
      : kind === "bar_chart" ? "التمثيل البياني بالأعمدة"
      : "القطاعات الدائرية");
  const pairRows: PairRowDraft[] =
    partial?.labels && partial.labels.length >= 2 && (kind === "bar_chart" || kind === "pie_chart" || kind === "histogram")
      ? partial.labels.map((label) => ({ label, valueText: "" }))
      : kind === "histogram"
      ? [{ label: "10-", valueText: "4" }, { label: "20-", valueText: "6" }, { label: "30-", valueText: "8" }]
      : [{ label: "الفئة ١", valueText: "" }, { label: "الفئة ٢", valueText: "" }, { label: "الفئة ٣", valueText: "" }];
  const stemRows: StemRowDraft[] =
    partial?.stems && partial.stems.length >= 1
      ? partial.stems.map((stem) => ({ stem, leavesText: "" }))
      : [{ stem: "1", leavesText: "" }, { stem: "2", leavesText: "" }, { stem: "3", leavesText: "" }];
  return {
    kind, titleAr: defaultTitle, stemKeyAr: partial?.keyArabic || "1 | 2 تعني 12", stemRows,
    dotValuesText: "", boxMin: "", boxQ1: "", boxMedian: "", boxQ3: "", boxMax: "",
    yMinText: partial?.yMin !== undefined ? String(partial.yMin) : "0", pairRows,
  };
}

export function parseExistingStatsSvgToEditorState(
  svg: string | undefined,
  partial?: PartialStatsFigureSpec
): { readonly parsedKind: UniversalStatsChartKind | null; readonly state: UniversalStatsEditorState } {
  const s = svg || "";
  const base = createDefaultStatsEditorState(partial?.template ?? "stem_and_leaf", partial);
  if (!s) return { parsedKind: null, state: base };

  if (s.includes("الساق") && s.includes("الأوراق")) {
    const stems = [...s.matchAll(/<text data-given-values="([^"]+)"/g)].map((m) => m[1]);
    const leaves = [...s.matchAll(/<g data-given-values="([^"]+)"/g)].map((m) => m[1].replace(/,/g, ", "));
    const keyM = s.match(/المفتاح:\s*(?:<tspan[^>]*>([^<]+)<\/tspan>)?([^<]*)</);
    const keyAr = keyM ? `${keyM[1] || ""}${keyM[2] || ""}`.trim() : base.stemKeyAr;
    const titleM = s.match(/<text[^>]*y="18"[^>]*>([^<]+)<\/text>/);
    if (stems.length >= 2) {
      return {
        parsedKind: "stem_and_leaf",
        state: { ...base, kind: "stem_and_leaf", titleAr: titleM?.[1]?.trim() || "مخطط الساق والأوراق", stemKeyAr: keyAr, stemRows: stems.map((st, i) => ({ stem: st, leavesText: leaves[i] || "" })) },
      };
    }
  }
  if (s.includes("<circle") && s.includes("data-given-values=")) {
    const vals: string[] = [];
    for (const m of s.matchAll(/<circle[^>]*data-given-values="(-?\d+(?:\.\d+)?),(\d+)"/g)) {
      const cnt = Math.min(20, Math.max(1, Number(m[2])));
      for (let i = 0; i < cnt; i++) vals.push(m[1]);
    }
    const titleM = s.match(/<text[^>]*y="18"[^>]*>([^<]+)<\/text>/);
    if (vals.length >= 2) {
      return { parsedKind: "dot_plot", state: { ...base, kind: "dot_plot", titleAr: titleM?.[1]?.trim() || "مخطط التمثيل بالنقاط", dotValuesText: vals.join(", ") } };
    }
  }
  const boxM = !/circle[^>]+data-given-values/.test(s) && s.match(/<rect[^>]*data-given-values="(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)"/);
  if (boxM) {
    const titleM = s.match(/<text[^>]*y="18"[^>]*>([^<]+)<\/text>/);
    return { parsedKind: "box_plot", state: { ...base, kind: "box_plot", titleAr: titleM?.[1]?.trim() || "مخطط الصندوق والطرفين", boxMin: boxM[1], boxQ1: boxM[2], boxMedian: boxM[3], boxQ3: boxM[4], boxMax: boxM[5] } };
  }
  if (s.includes("<!-- الأعمدة المتلاصقة للمدرج التكراري -->")) {
    const pairs = [...s.matchAll(/<text data-given-values="(-?\d+(?:\.\d+)?)"[^>]*>([^<]+)<\/text>/g)].map((m) => ({ label: m[2].trim(), valueText: m[1] }));
    const titleM = s.match(/<text[^>]*y="17"[^>]*>([^<]+)<\/text>/);
    if (pairs.length >= 2) return { parsedKind: "histogram", state: { ...base, kind: "histogram", titleAr: titleM?.[1]?.trim() || "المدرج التكراري", pairRows: pairs } };
  }
  if (s.includes("<path data-given-values=") && /x="33[89]"/.test(s)) {
    const vals = [...s.matchAll(/<(?:path|circle)\s+data-given-values="(-?\d+(?:\.\d+)?)"/g)].map((m) => m[1]);
    const labels = [...s.matchAll(/<text\s+x="33[12]"[^>]*>([^<]+)<\/text>/g)].map((m) => m[1].replace(/\s*\([^)]*\)\s*$/, "").trim());
    const titleM = s.match(/<text[^>]*y="20"[^>]*>([^<]+)<\/text>/);
    if (vals.length >= 2) return { parsedKind: "pie_chart", state: { ...base, kind: "pie_chart", titleAr: titleM?.[1]?.trim() || "القطاعات الدائرية", pairRows: vals.map((v, i) => ({ label: labels[i] || `فئة ${i + 1}`, valueText: v })) } };
  }
  if (s.includes("<!-- الأعمدة البيانية المتباعدة -->")) {
    const rects = [...s.matchAll(/<rect\s+data-given-values="(-?\d+(?:\.\d+)?)"(?:\s+data-bar-label="([^"]+)")?/g)];
    const vals = rects.map((m) => m[1]);
    const attrLabels = rects.map((m) => m[2]?.trim() || "");
    const yMinM = s.match(/data-y-min="(-?\d+(?:\.\d+)?)"/);
    const titleM = s.match(/<text[^>]*y="17"[^>]*>([^<]+)<\/text>/);
    const labelMatches = [...s.matchAll(/<!-- تسميات الفئات والمحور الأفقي -->[\s\S]*$/g)][0]?.[0] || "";
    const textLabels = [...labelMatches.matchAll(/<text[^>]*y="(?:177|174)\.0"[^>]*>([^<]+)<\/text>/g)].map((m) => m[1].trim());
    if (vals.length >= 2) {
      return {
        parsedKind: "bar_chart",
        state: { ...base, kind: "bar_chart", titleAr: titleM?.[1]?.trim() || "التمثيل البياني بالأعمدة", yMinText: yMinM?.[1] || "0", pairRows: vals.map((v, i) => ({ label: attrLabels[i] || textLabels[i] || `فئة ${i + 1}`, valueText: v })) },
      };
    }
  }
  return { parsedKind: null, state: base };
}

function toNum(raw: string): number {
  return Number(toWesternNumeralsSSOT(raw || "").replace(/٫/g, ".").replace(/[%٪°,\s]/g, ""));
}

export function buildUniversalStatsSvgFromState(
  st: UniversalStatsEditorState,
  numeralMode: NumeralDisplayMode
): string | null {
  if (st.kind === "stem_and_leaf") {
    const rows = st.stemRows
      .map((r) => ({
        stem: toWesternNumeralsSSOT(r.stem).trim(),
        leaves: (toWesternNumeralsSSOT(r.leavesText).match(/\d+(?:\.\d+)?/g) ?? []).map((x) => x.trim()),
      }))
      .filter((r) => r.stem.length > 0 && r.leaves.length > 0);
    if (rows.length < 2) return null;
    return buildStemAndLeafPlotSvgMarkup({ titleArabic: st.titleAr.trim() || "مخطط الساق والأوراق", keyArabic: st.stemKeyAr.trim() || undefined, rows }, { numeralMode });
  }
  if (st.kind === "dot_plot") {
    const nums = (toWesternNumeralsSSOT(st.dotValuesText).replace(/،/g, ",").match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter(Number.isFinite);
    if (nums.length < 2) return null;
    const freq = new Map<number, number>();
    for (const n of nums) freq.set(n, (freq.get(n) ?? 0) + 1);
    const points = [...freq.entries()].sort((a, b) => a[0] - b[0]).map(([value, count]) => ({ value, count }));
    const minVal = points[0].value, maxVal = points[points.length - 1].value;
    const step = (maxVal - minVal) > 14 ? Math.ceil((maxVal - minVal) / 10) : 1;
    return buildGrade6DotPlotSvgMarkup({ titleArabic: st.titleAr.trim() || "مخطط التمثيل بالنقاط", xLabelArabic: "القيم", minVal, maxVal, step, points }, { numeralMode });
  }
  if (st.kind === "box_plot") {
    const [minVal, q1Val, medianVal, q3Val, maxVal] = [st.boxMin, st.boxQ1, st.boxMedian, st.boxQ3, st.boxMax].map(toNum);
    if ([minVal, q1Val, medianVal, q3Val, maxVal].some((v) => !Number.isFinite(v))) return null;
    if (!(minVal <= q1Val && q1Val <= medianVal && medianVal <= q3Val && q3Val <= maxVal && minVal < maxVal)) return null;
    const span = Math.max(maxVal - minVal, 1);
    const axisStep = span > 25 ? 5 : span > 14 ? 2 : 1;
    return buildGrade6BoxPlotSvgMarkup({ titleArabic: st.titleAr.trim() || "مخطط الصندوق والطرفين", minVal, q1Val, medianVal, q3Val, maxVal, axisMin: Math.floor(minVal / axisStep) * axisStep, axisMax: Math.ceil(maxVal / axisStep) * axisStep, axisStep, xLabelArabic: "القيم العددية والربيعيات" }, { numeralMode });
  }
  const valid = st.pairRows.map((r) => ({ label: r.label.trim(), val: toNum(r.valueText) })).filter((r) => r.label.length > 0 && Number.isFinite(r.val) && r.val > 0);
  if (valid.length < 2) return null;
  if (st.kind === "histogram") {
    const parsed = valid.map((r) => {
      const m = toWesternNumeralsSSOT(r.label).replace(/\s+/g, "").match(/^(\d+(?:\.\d+)?)[-–](\d+(?:\.\d+)?)?$/);
      return { label: r.label, lo: m ? Number(m[1]) : 0, hi: m?.[2] ? Number(m[2]) : undefined, count: r.val };
    });
    const w = parsed.length >= 2 && parsed[1].lo > parsed[0].lo ? parsed[1].lo - parsed[0].lo : 5;
    return buildGrade6HistogramSvgMarkup({ titleArabic: st.titleAr.trim() || "المدرج التكراري", xLabelArabic: "الفترات", yLabelArabic: "التكرار", intervals: parsed.map((p, i) => ({ intervalLabel: p.label, frequency: p.count, lowerBound: p.lo, upperBound: p.hi ?? parsed[i + 1]?.lo ?? p.lo + w })) }, { numeralMode });
  }
  if (st.kind === "bar_chart") {
    const yMinParsed = toNum(st.yMinText);
    return buildGrade6BarChartSvgMarkup({ titleArabic: st.titleAr.trim() || "التمثيل البياني بالأعمدة", xLabelArabic: "الفئات", yLabelArabic: "التكرار", yMin: Number.isFinite(yMinParsed) && yMinParsed > 0 ? yMinParsed : undefined, bars: valid.map((r) => ({ categoryLabel: r.label, frequency: r.val })) }, { numeralMode });
  }
  const total = valid.reduce((s, r) => s + r.val, 0);
  const isPct = Math.abs(total - 100) <= 1.5, isDeg = Math.abs(total - 360) <= 1.5;
  return buildPieChartSvgMarkup({ chartType: "pie_chart", titleArabic: st.titleAr.trim() || "القطاعات الدائرية", categories: valid.map((r) => ({ label: r.label, value: r.val, ...(isPct ? { percentage: r.val } : {}), ...(isDeg ? { angleDeg: r.val } : {}) })), rawText: "" }, numeralMode);
}
