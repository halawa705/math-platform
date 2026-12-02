/**
 * @file statistics-construction-solution-svg-synthesizer.ts
 * @description مولد الرسوم الإحصائية النموذجية داخل الحلول والأمثلة فقط لأسئلة الصف السادس الابتدائي والثالث الإعدادي
 * التي تطلب من الطالب الرسم بنفسه («مثل البيانات بمخطط النقاط»، «مثل بمخطط الصندوق»، «ارسم مدرجاً تكرارياً»، «الساق والأوراق»):
 * يمنع تسرب الرسم في متن السؤال للطالب، ويُظهر الحل المرسوم في الإجابة النموذجية فقط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import { buildGrade6BoxPlotSvgMarkup } from "./primary-grade6-box-plot-svg-builder";
import { buildGrade6DotPlotSvgMarkup } from "./primary-grade6-dot-plot-svg-builder";
import { buildGrade6HistogramSvgMarkup } from "./primary-grade6-histogram-svg-builder";
import { buildGrade6BarChartSvgMarkup } from "./primary-grade6-bar-chart-svg-builder";
import { buildFrequencyPolygonOrCurveSvgMarkup } from "./frequency-polygon-curve-svg-builder";
import { parseStatisticsTagDescription } from "./statistics-tag-parser";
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
  /(?:^|[\s،.:؛\-])(?:(?:مثل|مثّل|مثّلي)\s*(?:بيانياً|بيانيا|البيانات|القيم|الأعداد|الجدول)?[\s\S]{0,45}?(?:بـ?\s*(?:مخطط\s*(?:ال)?(?:نقاط|صندوق)|بالنقاط|الصندوق|(?:ال)?مدرج\s*(?:ال)?تكراري|(?:ال)?أعمدة\s*(?:ال)?بيانية|بالأعمدة|(?:ال)?مضلع\s*(?:ال)?تكراري|(?:ال)?منحنى\s*(?:ال)?(?:تكراري|متجمع)|الساق\s*والأوراق|ساق\s*وأوراق))|(?:ارسم|ارسمي|أنشئ|انشئ|كوّ?ن)\s*(?:مخطط\s*(?:ال)?(?:نقاط|صندوق)|مخططاً\s*للصندوق|مدرج(?:اً)?\s*تكراري(?:اً)?|المدرج\s*التكراري|(?:ال)?أعمدة\s*(?:ال)?بيانية|مضلع(?:اً)?\s*تكراري(?:اً)?|(?:ال)?منحنى\s*(?:ال)?(?:تكراري(?:اً)?|متجمع(?:اً)?)|مخطط\s*الساق\s*والأوراق))/i;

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
    const dotSpec = parseDotPlotSpecFromText(cleanPrompt) ?? parseDotPlotSpecFromText(combined);
    if (dotSpec) return buildGrade6DotPlotSvgMarkup(dotSpec, { numeralMode: numMode });
    const rawList = extractNumberList(cleanPrompt, 3);
    if (rawList) return buildDotPlotSvgFromRawList(rawList, numMode);
    return null;
  }

  if (/مدرج/i.test(cleanPrompt)) {
    const histSpec = parseHistogramSpecFromText(cleanPrompt) ?? parseHistogramSpecFromText(combined);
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
    const barSpec = parseBarChartSpecFromText(cleanPrompt) ?? parseBarChartSpecFromText(combined);
    if (barSpec) return buildGrade6BarChartSvgMarkup(barSpec, { numeralMode: numMode });
  }
  if (/مضلع\s*تكراري|منحنى\s*(?:تكراري|متجمع)|صاعد|نازل|هابط/i.test(cleanPrompt)) {
    const parsedStats = parseStatisticsTagDescription(cleanPrompt) ?? parseStatisticsTagDescription(combined);
    if (parsedStats) return buildFrequencyPolygonOrCurveSvgMarkup(parsedStats, numMode);
  }

  return null;
}

function buildBlankFirstQuadStatsAxesSvg(numMode: NumeralDisplayMode, caption: string): string {
  const w = 280;
  const h = 160;
  const padL = 30;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const lines: string[] = [];
  for (let i = 1; i <= 5; i += 1) {
    const y = h - padB - (i / 5) * (h - padT - padB);
    lines.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="0.7" />`);
  }
  for (let i = 1; i <= 6; i += 1) {
    const x = padL + (i / 6) * (w - padL - padR);
    lines.push(`<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${h - padB}" stroke="#E2E8F0" stroke-width="0.7" />`);
  }
  const zeroLbl = formatNumeralsByModeSSOT(0, numMode);
  return `<svg xmlns="http://www.w3.org/2000/svg" data-blank-student-axis="true" viewBox="0 0 ${w} ${h}" width="100%" height="100%" style="background-color:#ffffff;">${lines.join("")}<line x1="${padL}" y1="${padT - 4}" x2="${padL}" y2="${h - padB}" stroke="#0F172A" stroke-width="1.4" /><line x1="${padL}" y1="${h - padB}" x2="${w - padR + 4}" y2="${h - padB}" stroke="#0F172A" stroke-width="1.4" /><text data-furniture="1" x="${padL - 5}" y="${h - padB + 4}" text-anchor="end" font-size="7.5" font-weight="700" fill="#64748B">${zeroLbl}</text><text x="${(w / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" font-size="8" font-weight="700" fill="#64748B">${caption}</text></svg>`;
}

export function synthesizeBlankStudentNumberLineSvg(params: {
  readonly promptText: string;
  readonly solutionSteps?: readonly string[];
  readonly modelAnswerText?: string;
  readonly numeralMode?: NumeralDisplayMode;
}): string | null {
  if (!isStudentAskedToConstructStatsChart(params.promptText)) return null;
  const numMode = params.numeralMode ?? "western";
  if (/مدرج|أعمدة|بالأعمدة|مضلع\s*تكراري|منحنى\s*(?:تكراري|متجمع)|صاعد|نازل|هابط/i.test(params.promptText)) {
    return buildBlankFirstQuadStatsAxesSvg(numMode, "ارسم التمثيل البياني الإحصائي على المحاور");
  }
  if (!/صندوق|نقاط/i.test(params.promptText)) return null;
  const cleanPrompt = cleanNumericText(params.promptText);
  const combined = cleanNumericText(
    [params.promptText, ...(params.solutionSteps ?? []), params.modelAnswerText ?? ""].join("\n")
  );

  let minA = 0;
  let maxA = 10;
  let step = 1;
  let resolved = false;

  if (/صندوق/i.test(cleanPrompt)) {
    const box = parseBoxPlotSpecFromText(cleanPrompt) ?? parseBoxPlotSpecFromText(combined);
    if (box) {
      minA = box.axisMin;
      maxA = box.axisMax;
      step = box.axisStep;
      resolved = true;
    } else {
      const nums = extractNumberList(cleanPrompt, 5);
      if (nums) {
        minA = Math.min(...nums);
        maxA = Math.max(...nums);
        const span = Math.max(maxA - minA, 1);
        step = span > 25 ? 5 : span > 14 ? 2 : 1;
        minA = Math.floor(minA / step) * step;
        maxA = Math.ceil(maxA / step) * step;
        resolved = true;
      }
    }
  } else {
    const dot = parseDotPlotSpecFromText(cleanPrompt) ?? parseDotPlotSpecFromText(combined);
    if (dot) {
      minA = dot.minVal;
      maxA = dot.maxVal;
      step = dot.step;
      resolved = true;
    } else {
      const nums = extractNumberList(cleanPrompt, 3);
      if (nums) {
        const unique = [...new Set(nums)].sort((a, b) => a - b);
        minA = unique[0];
        maxA = unique[unique.length - 1];
        const diffs: number[] = [];
        for (let i = 1; i < unique.length; i++) diffs.push(unique[i] - unique[i - 1]);
        const minDiff = diffs.length > 0 ? Math.min(...diffs) : 1;
        step = minDiff >= 10 ? 10 : minDiff >= 5 ? 5 : minDiff >= 2 && maxA - minA >= 14 ? 2 : 1;
        if ((maxA - minA) / step > 14) step = Math.ceil((maxA - minA) / 10);
        resolved = true;
      }
    }
  }

  if (!resolved || maxA <= minA || step <= 0) return null;

  const width = 340;
  const height = 102;
  const padLeft = 32;
  const padRight = 32;
  const axisY = 64;
  const plotWidth = width - padLeft - padRight;
  const span = Math.max(maxA - minA, 1);
  const toX = (val: number) => padLeft + ((val - minA) / span) * plotWidth;
  const lineStartX = padLeft - 14;
  const lineEndX = width - padRight + 14;

  const ticks: string[] = [];
  for (let v = minA; v <= maxA + 0.001; v += step) {
    const x = toX(v);
    ticks.push(`<line x1="${x.toFixed(1)}" y1="${axisY - 4.5}" x2="${x.toFixed(1)}" y2="${axisY + 4.5}" stroke="#0F172A" stroke-width="1.3" />`);
    ticks.push(`<text data-furniture="1" x="${x.toFixed(1)}" y="${axisY + 17}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="system-ui, sans-serif" fill="#0F172A">${formatNumeralsByModeSSOT(Math.round(v * 10) / 10, numMode)}</text>`);
  }

  return `
<svg xmlns="http://www.w3.org/2000/svg" data-blank-student-axis="true" viewBox="0 0 ${width} ${height}" width="100%" height="100%" style="background-color: #ffffff;">
  <line x1="${lineStartX}" y1="${axisY}" x2="${lineEndX}" y2="${axisY}" stroke="#0F172A" stroke-width="1.6" />
  <polygon points="${lineStartX},${axisY} ${lineStartX + 8},${axisY - 3.5} ${lineStartX + 8},${axisY + 3.5}" fill="#0F172A" />
  <polygon points="${lineEndX},${axisY} ${lineEndX - 8},${axisY - 3.5} ${lineEndX - 8},${axisY + 3.5}" fill="#0F172A" />
  ${ticks.join("\n  ")}
  <text x="${(width / 2).toFixed(1)}" y="${height - 6}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="system-ui, sans-serif" fill="#64748B">ارسم التمثيل المطلوب فوق خط الأعداد</text>
</svg>`.trim();
}

