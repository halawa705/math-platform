/**
 * @file statistics-construction-solution-svg-synthesizer.ts
 * @description مولد الرسوم الإحصائية النموذجية داخل الحلول والأمثلة فقط لأسئلة الصف السادس الابتدائي والثالث الإعدادي
 * التي تطلب من الطالب الرسم بنفسه («مثل البيانات بمخطط النقاط»، «مثل بمخطط الصندوق»، «ارسم مدرجاً تكرارياً»، «الساق والأوراق»):
 * يمنع تسرب الرسم في متن السؤال للطالب، ويُظهر الحل المرسوم في الإجابة النموذجية فقط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import {
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import { buildBlankStatsCanvasSvg } from "./statistics-blank-student-canvas-builder";
import { buildGrade6BoxPlotSvgMarkup } from "./primary-grade6-box-plot-svg-builder";
import { buildGrade6DotPlotSvgMarkup } from "./primary-grade6-dot-plot-svg-builder";
import { buildGrade6HistogramSvgMarkup } from "./primary-grade6-histogram-svg-builder";
import { buildGrade6BarChartSvgMarkup } from "./primary-grade6-bar-chart-svg-builder";
import { buildPieChartSvgMarkup } from "./pie-chart-svg-builder";
import { buildFrequencyPolygonOrCurveSvgMarkup } from "./frequency-polygon-curve-svg-builder";
import { parseStatisticsTagDescription } from "./statistics-tag-parser";
import {
  inferBarChartFromProse,
  inferDotPlotFromProse,
  inferHistogramFromProse,
  inferPieChartFromProse,
} from "./statistics-prose-chart-inferrer";
import {
  extractBarChartSpecFromMarkdownTable,
  extractHistogramSpecFromMarkdownTable,
  extractPieChartSpecFromMarkdownTable,
} from "./statistics-chart-table-value-recovery";
import {
  parseBarChartSpecFromText,
  parseBoxPlotSpecFromText,
  parseDotPlotSpecFromText,
  parseHistogramSpecFromText,
} from "./statistics-natural-arabic-fact-parser";
import {
  buildStemAndLeafPlotSvgMarkup,
  parseStemAndLeafSpecFromText,
} from "./stem-and-leaf-plot-svg-builder";

export const MODULE_ID_STATISTICS_CONSTRUCTION_SOLUTION_SVG_SYNTHESIZER =
  "statistics_construction_solution_svg_synthesizer" as const;

const CONSTRUCT_STATS_CHART_RE =
  /(?:^|[\s،.:؛\-])(?:(?:مثل|مثّل|مثّلي|نظم|نظّم|اعرض)\s*(?:بيانياً|بيانيا|(?:هذه\s+)?البيانات|القيم|الأعداد|الجدول)?[\s\S]{0,60}?(?:(?:بـ?\s*)?(?:مخطط\s*(?:ال)?(?:نقاط|صندوق|أعمدة|ساق\s*وأوراق|الساق\s*والأوراق)|بالنقاط|الصندوق|(?:ال)?مدرج\s*(?:ال)?تكراري|(?:ال)?أعمدة\s*(?:ال)?بيانية|بالأعمدة|(?:ال)?قطاعات\s*(?:ال)?دائرية|بالقطاعات|(?:ال)?مضلع\s*(?:ال)?تكراري|(?:ال)?منحنى\s*(?:ال)?(?:تكراري|متجمع)|الساق\s*والأوراق|ساق\s*وأوراق))|(?:(?:ال)?جدول\s*(?:ال)?(?:تكراري|متجمع)[\s\S]{0,45}?(?:و\s*)?مثّ?له\s*بياني(?:اً|ا))|(?:ارسم|ارسمي|أنشئ|انشئ|كوّ?ن)\s*(?:مخطط\s*(?:ال)?(?:نقاط|صندوق|أعمدة|الساق\s*والأوراق)|مخططاً\s*للصندوق|مدرج(?:اً)?\s*تكراري(?:اً)?|المدرج\s*التكراري|(?:ال)?أعمدة\s*(?:ال)?بيانية|قطاعات\s*دائرية|مضلع(?:اً)?\s*تكراري(?:اً)?|(?:ال)?منحنى\s*(?:ال)?(?:تكراري(?:اً)?|متجمع(?:اً)?)))/i;

export function isStudentAskedToConstructStatsChart(promptText: string): boolean {
  if (!promptText || /في\s+الشكل\s+المقابل|من\s+الشكل\s+المقابل/i.test(promptText)) return false;
  return CONSTRUCT_STATS_CHART_RE.test(promptText);
}

function cleanNumericText(raw: string): string {
  return toWesternNumeralsSSOT(raw || "")
    .replace(/٫/g, ".")
    .replace(/(?<=\d),(?=\d{3}(?!\d))/g, "")
    .replace(/\$/g, " ");
}

function extractNumberList(text: string, minCount: number): number[] | null {
  const cleaned = cleanNumericText(text);
  const runRe = /(-?\d+(?:\.\d+)?(?:\s*[،,;\s]\s*-?\d+(?:\.\d+)?)+)/g;
  let best: number[] | null = null;
  for (const m of cleaned.matchAll(runRe)) {
    const nums = (m[1].match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter(Number.isFinite);
    if (nums.length >= minCount && (!best || nums.length > best.length)) {
      best = nums;
    }
  }
  return best;
}

function medianSorted(arr: readonly number[]): number {
  const n = arr.length;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
}

function buildBoxPlotSvgFromRawList(nums: readonly number[], numeralMode: NumeralDisplayMode): string {
  const sorted = [...nums].sort((a, b) => a - b);
  const n = sorted.length;
  const minVal = sorted[0];
  const maxVal = sorted[n - 1];
  const medianVal = medianSorted(sorted);
  const q1Val = medianSorted(sorted.slice(0, Math.floor(n / 2)));
  const q3Val = medianSorted(sorted.slice(Math.ceil(n / 2)));
  const span = Math.max(maxVal - minVal, 1);
  const axisStep = span > 25 ? 5 : span > 14 ? 2 : 1;
  return buildGrade6BoxPlotSvgMarkup(
    {
      titleArabic: "مخطط الصندوق والطرفين",
      minVal,
      q1Val,
      medianVal,
      q3Val,
      maxVal,
      axisMin: Math.floor(minVal / axisStep) * axisStep,
      axisMax: Math.ceil(maxVal / axisStep) * axisStep,
      axisStep,
      xLabelArabic: "القيم العددية والربيعيات",
    },
    { numeralMode }
  );
}

function buildDotPlotSvgFromRawList(nums: readonly number[], numeralMode: NumeralDisplayMode): string {
  const freq = new Map<number, number>();
  for (const v of nums) freq.set(v, (freq.get(v) ?? 0) + 1);
  const points = [...freq.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([value, count]) => ({ value, count }));
  const uniqueVals = points.map((p) => p.value);
  const minVal = uniqueVals[0];
  const maxVal = uniqueVals[uniqueVals.length - 1];
  const diffs: number[] = [];
  for (let i = 1; i < uniqueVals.length; i++) diffs.push(uniqueVals[i] - uniqueVals[i - 1]);
  const minDiff = diffs.length > 0 ? Math.min(...diffs) : 1;
  let step = minDiff >= 10 ? 10 : minDiff >= 5 ? 5 : minDiff >= 2 && maxVal - minVal >= 14 ? 2 : 1;
  if ((maxVal - minVal) / step > 14) {
    const rough = (maxVal - minVal) / 10;
    step = rough >= 10 ? Math.ceil(rough / 5) * 5 : rough >= 4 ? 5 : 2;
  }
  return buildGrade6DotPlotSvgMarkup(
    {
      titleArabic: "مخطط التمثيل بالنقاط",
      xLabelArabic: "القيم",
      minVal,
      maxVal,
      step,
      points,
    },
    { numeralMode }
  );
}

function buildStemAndLeafSvgFromRawList(
  nums: readonly number[],
  numeralMode: NumeralDisplayMode
): string | null {
  if (nums.length < 4) return null;
  const hasDecimals = nums.some((v) => !Number.isInteger(v));
  const byStem = new Map<number, number[]>();
  for (const v of nums) {
    const stem = hasDecimals ? Math.floor(v) : Math.floor(v / 10);
    const leaf = hasDecimals ? Math.round((v - stem) * 10) : Math.round(v % 10);
    const list = byStem.get(stem) ?? [];
    list.push(leaf);
    byStem.set(stem, list);
  }
  const rows = [...byStem.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([stem, leaves]) => ({
      stem: String(stem),
      leaves: [...leaves].sort((a, b) => a - b).map(String),
    }));
  if (rows.length < 2) return null;
  const sampleVal = hasDecimals
    ? `${rows[0].stem}.${rows[0].leaves[0]}`
    : `${Number(rows[0].stem) * 10 + Number(rows[0].leaves[0])}`;
  return buildStemAndLeafPlotSvgMarkup(
    {
      titleArabic: "مخطط الساق والأوراق",
      keyArabic: `${rows[0].stem} | ${rows[0].leaves[0]} تعني ${sampleVal}`,
      rows,
    },
    { numeralMode }
  );
}

export function synthesizeStatisticalConstructionSolutionSvg(params: {
  readonly promptText: string;
  readonly solutionSteps?: readonly string[];
  readonly modelAnswerText?: string;
  readonly numeralMode?: NumeralDisplayMode;
}): string | null {
  if (!isStudentAskedToConstructStatsChart(params.promptText)) return null;
  const hasSolutionContent =
    Boolean(params.solutionSteps && params.solutionSteps.some((s) => s.trim().length > 0)) ||
    Boolean(params.modelAnswerText && params.modelAnswerText.trim().length > 0);
  if (!hasSolutionContent) return null;

  const numMode = params.numeralMode ?? "western";
  const cleanPrompt = cleanNumericText(params.promptText);
  const combined = cleanNumericText(
    [params.promptText, ...(params.solutionSteps ?? []), params.modelAnswerText ?? ""].join("\n")
  );

  if (/صندوق/i.test(cleanPrompt)) {
    const boxSpec = parseBoxPlotSpecFromText(cleanPrompt) ?? parseBoxPlotSpecFromText(combined);
    if (boxSpec) return buildGrade6BoxPlotSvgMarkup(boxSpec, { numeralMode: numMode });
    const rawList = extractNumberList(cleanPrompt, 5);
    if (rawList) return buildBoxPlotSvgFromRawList(rawList, numMode);
    return null;
  }

  if (/نقاط/i.test(cleanPrompt)) {
    const dotSpec =
      parseDotPlotSpecFromText(cleanPrompt) ??
      inferDotPlotFromProse(cleanPrompt) ??
      parseDotPlotSpecFromText(combined) ??
      inferDotPlotFromProse(combined);
    if (dotSpec) return buildGrade6DotPlotSvgMarkup(dotSpec, { numeralMode: numMode });
    const rawList = extractNumberList(cleanPrompt, 3);
    if (rawList) return buildDotPlotSvgFromRawList(rawList, numMode);
    return null;
  }

  if (/مدرج/i.test(cleanPrompt)) {
    const histSpec =
      extractHistogramSpecFromMarkdownTable(cleanPrompt) ??
      parseHistogramSpecFromText(cleanPrompt) ??
      inferHistogramFromProse(cleanPrompt) ??
      extractHistogramSpecFromMarkdownTable(combined) ??
      parseHistogramSpecFromText(combined) ??
      inferHistogramFromProse(combined);
    if (histSpec) return buildGrade6HistogramSvgMarkup(histSpec, { numeralMode: numMode });
    return null;
  }

  if (/ساق\s*وأوراق|الساق\s*والأوراق/i.test(cleanPrompt)) {
    const stemSpec = parseStemAndLeafSpecFromText(combined);
    if (stemSpec) return buildStemAndLeafPlotSvgMarkup(stemSpec, { numeralMode: numMode });
    const rawList = extractNumberList(cleanPrompt, 4);
    if (rawList) return buildStemAndLeafSvgFromRawList(rawList, numMode);
  }
  if (/أعمدة|بالأعمدة/i.test(cleanPrompt)) {
    const barSpec =
      extractBarChartSpecFromMarkdownTable(cleanPrompt) ??
      inferBarChartFromProse(cleanPrompt) ??
      parseBarChartSpecFromText(cleanPrompt) ??
      extractBarChartSpecFromMarkdownTable(combined) ??
      inferBarChartFromProse(combined) ??
      parseBarChartSpecFromText(combined);
    if (barSpec) return buildGrade6BarChartSvgMarkup(barSpec, { numeralMode: numMode });
  }
  if (/قطاع(?:ات)?\s*(?:ال)?دائري/i.test(cleanPrompt)) {
    const pieSpec =
      extractPieChartSpecFromMarkdownTable(cleanPrompt) ??
      extractPieChartSpecFromMarkdownTable(combined) ??
      inferPieChartFromProse(cleanPrompt) ??
      inferPieChartFromProse(combined);
    if (pieSpec) return buildPieChartSvgMarkup(pieSpec, numMode);
  }
  if (/مضلع\s*تكراري|منحنى\s*(?:تكراري|متجمع)|صاعد|نازل|هابط/i.test(cleanPrompt)) {
    const parsedStats = parseStatisticsTagDescription(cleanPrompt) ?? parseStatisticsTagDescription(combined);
    if (parsedStats) return buildFrequencyPolygonOrCurveSvgMarkup(parsedStats, numMode);
  }

  return null;
}

export function synthesizeBlankStudentNumberLineSvg(params: {
  readonly promptText: string;
  readonly solutionSteps?: readonly string[];
  readonly modelAnswerText?: string;
  readonly numeralMode?: NumeralDisplayMode;
}): string | null {
  if (!isStudentAskedToConstructStatsChart(params.promptText)) return null;
  return buildBlankStatsCanvasSvg(params);
}

