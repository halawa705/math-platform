/**
 * @file statistics-prose-chart-inferrer.ts
 * @description المستنتج الحتمي للمخططات الإحصائية من النص العربي الطبيعي والقوائم المتوازية:
 * يدعم الأعمدة البيانية، مخطط النقاط، المدرج التكراري، والقطاعات الدائرية عبر جميع الصفوف مع حماية الأسئلة النظرية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
 */

import type {
  StatisticalBarChartSpec,
  StatisticalDotPlotSpec,
  StatisticalHistogramInterval,
  StatisticalHistogramSpec,
} from "../ssot/statistics-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import type { ParsedStatisticsCategoryItem, ParsedStatisticsSpec } from "./statistics-tag-parser";

export const MODULE_ID_STATISTICS_PROSE_CHART_INFERRER =
  "statistics_prose_chart_inferrer" as const;

function cleanStatsProseText(raw: string): string {
  return toWesternNumeralsSSOT(raw || "")
    .replace(/٫/g, ".")
    .replace(/(?<=\d),(?=\d{3}(?!\d))/g, "")
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, " ")
    .replace(/\\text\s*\{([^}]*)\}/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function isTheoreticalOrCritiqueStatsPrompt(text: string): boolean {
  if (!text) return false;
  const hasExplicitTagData =
    /\[\s*رسم\s*(?:إحصائي|احصائي)[^\]]*(?:الفئات|القيم|التكرار|أدنى|وسيط|أقصى|ساق|\d+[:|])/i.test(text);
  if (hasExplicitTagData) return false;

  const isStatQuestionClassifier =
    /(?:سؤال\s*(?:إحصائي|احصائي)|أسئلة\s*(?:إحصائية|احصائية)|غير\s*(?:إحصائي|احصائي)|خطوات\s*البحث\s*الإحصائي)/i.test(text);
  const isMisleadingCritique =
    /(?:مضلل|التضليل|خداع\s*(?:إحصائي|بصري)|لماذا\s*يعد\s*(?:هذا\s*)?(?:المخطط|الرسم)\s*مضللاً|تبدأ\s*(?:الأطوال|القيم|التدريج)|لا\s*يبدأ\s*(?:من\s*)?الصفر)/i.test(
      text
    );
  const hasConcreteFreqList =
    /(?:الفئات|الفترات|التكرار|التكرارات)\s*[:=]|فوق\s+القيمة\s+\d|تكرارها\s+\d|يرتفع\s+إلى\s+(?:التكرار\s+)?\d/i.test(
      text
    );

  if (isStatQuestionClassifier && !hasConcreteFreqList) return true;
  if (isMisleadingCritique && !hasConcreteFreqList) return true;
  return false;
}

export function parseParallelCategoriesAndFrequencies(
  rawText: string
): Array<{ readonly label: string; readonly value: number }> | null {
  const t = cleanStatsProseText(rawText);
  const catsM = t.match(
    /(?:ال)?(?:فئات|فترات|قيم|مجموعات|أقسام|عناصر)\s*[:=]\s*([^؛;\n\]]+?)(?=\s*[؛;\n]\s*(?:ال)?(?:تكرار(?:ات)?|عدد|نسب|زوايا|المفتاح|عنوان)|$)/i
  );
  const freqsM = t.match(
    /(?:ال)?(?:تكرارات|تكرار|عدد|أعداد|نسب|زوايا)(?:\s+المناظرة)?\s*[:=]\s*([^؛;\n\]]+)/i
  );
  if (!catsM || !freqsM) return null;

  const labels = catsM[1]
    .split(/[،,]+/)
    .map((s) => s.replace(/^[:=\s]+|[:=\s]+$/g, "").trim())
    .filter(Boolean);
  const valsRaw = freqsM[1]
    .split(/[،,]+/)
    .map((s) => Number(s.replace(/[%٪°]/g, "").trim()));

  if (labels.length < 2 || labels.length !== valsRaw.length) return null;
  if (valsRaw.some((v) => !Number.isFinite(v) || v < 0)) return null;

  return labels.map((label, idx) => ({ label, value: valsRaw[idx] }));
}

function parseArabicSmallCountToken(rawCount: string): number | null {
  const clean = cleanStatsProseText(rawCount);
  if (/نقطتان|نقطتين|اثنان|اثنتان/i.test(clean)) return 2;
  if (/نقطة\s*واحدة|نقطة/i.test(clean) && !/\d/.test(clean)) return 1;
  if (/لا\s*توجد|صفر/i.test(clean)) return 0;
  const numM = clean.match(/-?\d+(?:\.\d+)?/);
  return numM ? Number(numM[0]) : null;
}

function buildDotStepAndBounds(points: readonly { value: number; count: number }[]): {
  minVal: number;
  maxVal: number;
  step: number;
} {
  const values = points.map((p) => p.value);
  const sorted = [...new Set(values)].sort((a, b) => a - b);
  const minVal = sorted[0];
  const maxVal = sorted[sorted.length - 1];
  const diffs: number[] = [];
  for (let i = 1; i < sorted.length; i++) diffs.push(sorted[i] - sorted[i - 1]);
  const minDiff = diffs.length > 0 ? Math.min(...diffs) : 1;
  let step = minDiff >= 10 ? 10 : minDiff >= 5 ? 5 : minDiff >= 2 && maxVal - minVal >= 16 ? 2 : 1;
  if ((maxVal - minVal) / Math.max(step, 0.5) > 14) {
    const rough = (maxVal - minVal) / 10;
    step = rough >= 10 ? Math.ceil(rough / 5) * 5 : rough >= 4 ? 5 : 2;
  }
  return { minVal, maxVal, step };
}

export function inferDotPlotFromProse(rawText: string): StatisticalDotPlotSpec | null {
  const t = cleanStatsProseText(rawText);
  if (!/(?:مخطط\s*(?:ال)?نقاط|(?:ال)?تمثيل\s*(?:بال|ال)?نقاط|عدد\s+النقاط\s+فوق|فوقه?ا\s+(?:نقطتان|نقطتين|\d+\s*نقاط?))/i.test(t)) return null;

  const points: Array<{ value: number; count: number }> = [];
  const seenValues = new Set<number>();
  const pushPoint = (value: number, count: number | null) => {
    if (Number.isFinite(value) && count !== null && count >= 0 && !seenValues.has(value)) {
      seenValues.add(value);
      points.push({ value, count });
    }
  };

  const aboveRe =
    /(?:فوق\s+(?:القيمة|العدد|الدرجة)?\s*(-?\d+(?:\.\d+)?)\s*(?:هو|هي|=|:|توجد|يوجد)?\s*(نقطتان|نقطتين|نقطة\s*واحدة|لا\s*توجد\s*نقاط|\d+\s*(?:نقاط|نقطة)?))/gi;
  for (const m of t.matchAll(aboveRe)) {
    pushPoint(Number(m[1]), parseArabicSmallCountToken(m[2]));
  }

  // أنماط عربية طبيعية: "ساعتان: فوقها 3 نقاط" أو "3 ساعات: فوقها 4 نقاط" أو "الدرجة 4 فوقها نقطتان"
  const naturalDotPatterns: readonly RegExp[] = [
    /(?:^|[،,;؛:\n]\s*)(?:الدرجة|القيمة|العدد)?\s*(ساعتان|ساعة(?:\s+واحدة)?|-?\d+(?:\.\d+)?)\s*(?:ساعات|ساعة|درجات|درجة|أيام|يوم|كتب|كتاب|مرات|مرة)?\s*[:：\-]?\s*فوقه?ا\s*(نقطتان|نقطتين|نقطة(?:\s*واحدة)?|لا\s*توجد\s*نقاط|\d+)\s*(?:نقاط|نقطة)?/gi,
  ];
  for (const re of naturalDotPatterns) {
    for (const m of t.matchAll(re)) {
      const rawVal = m[1].trim();
      const val = /ساعتان/i.test(rawVal)
        ? 2
        : /^ساعة/i.test(rawVal)
        ? 1
        : Number(rawVal);
      pushPoint(val, parseArabicSmallCountToken(m[2]));
    }
  }

  if (points.length < 2) {
    const parallel = parseParallelCategoriesAndFrequencies(t);
    if (parallel && parallel.every((p) => /^-?\d+(?:\.\d+)?$/.test(p.label))) {
      for (const p of parallel) pushPoint(Number(p.label), p.value);
    }
  }

  if (points.length < 2) return null;
  const { minVal, maxVal, step } = buildDotStepAndBounds(points);
  return {
    titleArabic: "مخطط التمثيل بالنقاط",
    xLabelArabic: "القيم",
    minVal,
    maxVal,
    step,
    points,
  };
}

function buildIntervalsFromPairs(
  rawPairs: readonly { label: string; count: number }[]
): StatisticalHistogramInterval[] {
  const parsed = rawPairs.map((p) => {
    const clean = p.label.replace(/\s+/g, "");
    const closed = clean.match(/^(-?\d+(?:\.\d+)?)[-–](-?\d+(?:\.\d+)?)$/);
    if (closed) return { label: clean, lo: Number(closed[1]), hi: Number(closed[2]), count: p.count };
    const open = clean.match(/^(-?\d+(?:\.\d+)?)[-–]$/);
    if (open) return { label: clean, lo: Number(open[1]), hi: undefined as number | undefined, count: p.count };
    return null;
  });
  if (parsed.some((x) => x === null)) return [];
  const valid = parsed as Array<{ label: string; lo: number; hi?: number; count: number }>;
  const inferredWidth = valid.length >= 2 ? Math.max(valid[1].lo - valid[0].lo, 1) : 5;
  return valid.map((item, idx) => ({
    intervalLabel: item.label,
    frequency: item.count,
    lowerBound: item.lo,
    upperBound: item.hi ?? valid[idx + 1]?.lo ?? item.lo + inferredWidth,
  }));
}

export function inferHistogramFromProse(rawText: string): StatisticalHistogramSpec | null {
  const t = cleanStatsProseText(rawText);
  const pairs: Array<{ label: string; count: number }> = [];

  const parallel = parseParallelCategoriesAndFrequencies(t);
  if (parallel && parallel.every((p) => /\d+(?:\.\d+)?\s*[-–]\s*\d*/.test(p.label))) {
    for (const p of parallel) pairs.push({ label: p.label, count: p.value });
  }

  if (pairs.length < 2) {
    const prosePeriodRe =
      /(?:الفترة|الفئة|المجموعة)\s+(\d+(?:\.\d+)?\s*[-–]\s*\d*)(?:[^:،؛.\n]{0,20})?\s*(?::\s*التكرار\s*=?\s*|تكرارها\s*[:=]?\s*|التكرار\s*=\s*)(\d+(?:\.\d+)?)/gi;
    for (const m of t.matchAll(prosePeriodRe)) {
      pairs.push({ label: m[1].replace(/\s+/g, ""), count: Number(m[2]) });
    }
  }

  if (pairs.length < 2) return null;
  const intervals = buildIntervalsFromPairs(pairs);
  if (intervals.length < 2) return null;

  return {
    titleArabic: "المدرج التكراري",
    xLabelArabic: "الفترات",
    yLabelArabic: "التكرار",
    intervals,
  };
}

export function inferBarChartFromProse(rawText: string): StatisticalBarChartSpec | null {
  const t = cleanStatsProseText(rawText);
  if (isTheoreticalOrCritiqueStatsPrompt(t)) return null;
  if (/مزدوج|صندوق|مدرج\s*تكراري|(?:مخطط|تمثيل)\s*(?:بال|ال)?نقاط|الساق\s*والأوراق|قطاع(?:ات)?\s*(?:ال)?دائري/i.test(t)) {
    return null;
  }

  const parallel = parseParallelCategoriesAndFrequencies(t);
  if (parallel && !parallel.every((p) => /\d+(?:\.\d+)?\s*[-–]\s*\d*/.test(p.label))) {
    return {
      titleArabic: "التمثيل البياني بالأعمدة",
      xLabelArabic: "الفئات",
      yLabelArabic: "التكرار",
      bars: parallel.map((p) => ({ categoryLabel: p.label, frequency: p.value })),
    };
  }

  const bars: Array<{ categoryLabel: string; frequency: number }> = [];
  const patterns: readonly RegExp[] = [
    /(?:الطول|العمر|الوزن|الدرجة|الفئة|القيمة|المادة|اللون|الرياضة)\s+([^\s:،؛()]+(?:\s*(?:سم|م|كجم|جم|درجة))?)\s*:\s*التكرار\s*=\s*(\d+(?:\.\d+)?)/gi,
    /(?:الدرجة|القيمة|الفئة|المادة)\s+([^\s:،؛()]+)\s+تكرارها\s*[:=]?\s*(\d+(?:\.\d+)?)/gi,
    /(\d+(?:\.\d+)?\s*(?:سم|م|كجم|جم|درجة))\s*\(\s*التكرار\s*[:=]?\s*(\d+(?:\.\d+)?)\s*\)/gi,
    /عمود\s+(?:الفئة\s+)?([A-Za-zأ-ي0-9]+)\s+يرتفع\s+إلى\s+(?:التكرار\s+)?(\d+(?:\.\d+)?)/gi,
  ];

  for (const re of patterns) {
    for (const m of t.matchAll(re)) {
      const lbl = m[1].trim();
      const freq = Number(m[2]);
      if (lbl && Number.isFinite(freq)) bars.push({ categoryLabel: lbl, frequency: freq });
    }
    if (bars.length >= 2) break;
    bars.length = 0;
  }

  if (bars.length < 2) return null;
  return {
    titleArabic: "التمثيل البياني بالأعمدة",
    xLabelArabic: "الفئات",
    yLabelArabic: "التكرار",
    bars,
  };
}

export function inferPieChartFromProse(rawText: string): ParsedStatisticsSpec | null {
  const t = cleanStatsProseText(rawText);
  if (!/قطاع(?:ات)?\s*(?:ال)?دائري/i.test(t) || isTheoreticalOrCritiqueStatsPrompt(t)) return null;

  const categories: ParsedStatisticsCategoryItem[] = [];
  const parallel = parseParallelCategoriesAndFrequencies(t);
  if (parallel) {
    const isPct = /[%٪]|نسب/i.test(t);
    const isAngle = /درجة|°|زاوية/i.test(t);
    for (const p of parallel) {
      categories.push({
        label: p.label,
        value: p.value,
        percentage: isPct ? p.value : undefined,
        angleDeg: isAngle && !isPct ? p.value : undefined,
      });
    }
  }

  if (categories.length < 2) {
    const META_PIE_LABEL_RE =
      /(?:^(?:قطاع|قطاعات|دائرة|رسم|أوجد|احسب|مثل|في|الشكل|الجدول|المجموع|الإجمالي|الاجمالي|الناتج|التحقق|الخطوة|قياس|الكسر|النسبة\s+المئوية|عدد\s+الأجزاء)|الزوايا|زاوية\s+الشريك|مجموع\s+الأجزاء|^[a-zA-Z]$|^[سصكمن]$)/i;
    const seenLabels = new Set<string>();
    const pairRe =
      /(?:^|[،,;؛:\n]\s*)(?:فئة\s+|قطاع\s+|قسم\s+)?([^\d:،,;؛()\n]{2,24}?)\s*(?:[:=]|نسبته[ا]?|زاويته[ا]?|\()\s*(\d+(?:\.\d+)?)\s*(%|٪|°|درجة)?\s*\)?/gi;
    for (const m of t.matchAll(pairRe)) {
      const label = m[1].trim();
      const num = Number(m[2]);
      const unit = m[3] ?? "";
      const normKey = label.replace(/\s+/g, " ").toLowerCase();
      if (
        !label ||
        !Number.isFinite(num) ||
        num <= 0 ||
        seenLabels.has(normKey) ||
        META_PIE_LABEL_RE.test(label)
      ) {
        continue;
      }
      seenLabels.add(normKey);
      categories.push({
        label,
        value: num,
        percentage: unit === "%" || unit === "٪" ? num : undefined,
        angleDeg: unit === "°" || unit === "درجة" ? num : undefined,
      });
    }
  }

  if (categories.length < 2) return null;
  return {
    chartType: "pie_chart",
    titleArabic: "التمثيل بالقطاعات الدائرية",
    categories,
    rawText: t,
  };
}
