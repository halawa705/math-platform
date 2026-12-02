/**
 * @file statistics-natural-arabic-fact-parser.ts
 * @description المحلل الحتمي الموحد للبيانات الإحصائية من النص العربي (الابتدائي والإعدادي):
 * يستخرج مواصفات التمثيل بالنقاط، الأعمدة المفردة والمزدوجة، المدرج التكراري، ومخطط الصندوق مباشرة من معطيات المسألة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 270 سطراً).
 */

import type {
  StatisticalBarChartSpec,
  StatisticalBarItem,
  StatisticalBoxPlotSpec,
  StatisticalDotPlotSpec,
  StatisticalDoubleBarChartSpec,
  StatisticalDoubleBarItem,
  StatisticalHistogramInterval,
  StatisticalHistogramSpec,
} from "../ssot/statistics-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import { parseBoxPlotSpecInternal } from "./statistics-boxplot-spec-parser";

export const MODULE_ID_STATISTICS_NATURAL_ARABIC_FACT_PARSER =
  "statistics_natural_arabic_fact_parser" as const;

function norm(text: string): string {
  return toWesternNumeralsSSOT(text).replace(/٫/g, ".").replace(/(?<=\d),(?=\d{3}(?!\d))/g, "");
}

function extractTitle(text: string, fallback: string): string {
  const m = text.match(/عنوان\s*[:=]?\s*([^؛;\n]+)/);
  return m ? m[1].trim() : fallback;
}

export function parseDotPlotSpecFromText(raw: string): StatisticalDotPlotSpec | null {
  const t = norm(raw);
  const points: { value: number; count: number; isOutlier?: boolean }[] = [];

  const valMatch = t.match(/القيم\s*[:=؛;]?\s*([\d.\s،,؛;]+?)\s*[؛;،,\s]*التكرار(?:ات)?\s*[:=؛;]?\s*([\d.\s،,؛;]+)/);
  if (valMatch) {
    const vals = (valMatch[1].match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    const counts = (valMatch[2].match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (vals.length >= 2 && vals.length === counts.length) {
      for (let i = 0; i < vals.length; i++) points.push({ value: vals[i], count: counts[i] });
    }
  }

  if (points.length === 0) {
    for (const m of t.matchAll(/\(\s*(\d+(?:\.\d+)?)\s*[:：]\s*(\d+)\s*\)/g)) {
      points.push({ value: Number(m[1]), count: Number(m[2]) });
    }
  }

  if (points.length === 0) {
    for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*\(\s*(\d+)\s*\)/g)) {
      points.push({ value: Number(m[1]), count: Number(m[2]) });
    }
  }

  if (points.length === 0) {
    const rawDotsM = t.match(/(?:النقاط|نقاط)(?:\s+على\s+الخط)?\s*[:=]\s*([\d.\s،,؛;]+)/);
    const bareValsM =
      !rawDotsM && /نقاط/i.test(t) && !/التكرار/i.test(t)
        ? t.match(/القيم\s*[:=]\s*([\d.\s،,؛;]+)/)
        : null;
    const listSrc = rawDotsM?.[1] ?? bareValsM?.[1];
    if (listSrc) {
      const nums = (listSrc.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      if (nums.length >= 2) {
        const freqMap = new Map<number, number>();
        for (const n of nums) freqMap.set(n, (freqMap.get(n) ?? 0) + 1);
        for (const [value, count] of [...freqMap.entries()].sort((a, b) => a[0] - b[0])) {
          points.push({ value, count });
        }
      }
    }
  }

  if (points.length === 0 && /نقاط/i.test(t)) {
    const rangeM = t.match(/من\s*(\d+(?:\.\d+)?)\s*إلى\s*(\d+(?:\.\d+)?)/i);
    if (rangeM && Number(rangeM[2]) > Number(rangeM[1])) {
      points.push({ value: Number(rangeM[1]), count: 1 }, { value: Number(rangeM[2]), count: 1 });
    }
  }

  if (points.length < 2) return null;

  const ticksM = t.match(/تدريج\s*[:=]\s*([^؛;\n\]]+)/);
  const tickNums = ticksM
    ? [...new Set((ticksM[1].match(/\d+(?:\.\d+)?/g) ?? []).map(Number))].sort((a, b) => a - b)
    : [];
  const explicitMinM = t.match(/(?:^|[؛;،,\s])(?:الحد\s*)?(?:الأدنى|أدنى)\s*[:=]\s*(-?\d+(?:\.\d+)?)/);
  const explicitMaxM = t.match(/(?:^|[؛;،,\s])(?:الحد\s*)?(?:الأقصى|أقصى)\s*[:=]\s*(-?\d+(?:\.\d+)?)/);
  const values = points.map((p) => p.value);
  const minVal = tickNums.length >= 2
    ? Math.min(...values, tickNums[0])
    : explicitMinM
    ? Math.min(...values, Number(explicitMinM[1]))
    : Math.min(...values);
  const maxVal = tickNums.length >= 2
    ? Math.max(...values, tickNums[tickNums.length - 1])
    : explicitMaxM
    ? Math.max(...values, Number(explicitMaxM[1]))
    : Math.max(...values);
  const sorted = [...new Set(values)].sort((a, b) => a - b);
  const tickDiffs: number[] = [];
  for (let i = 1; i < tickNums.length; i++) {
    const d = tickNums[i] - tickNums[i - 1];
    if (d > 0) tickDiffs.push(d);
  }
  const diffs: number[] = [];
  for (let i = 1; i < sorted.length; i++) diffs.push(sorted[i] - sorted[i - 1]);
  const minDiff = diffs.length > 0 ? Math.min(...diffs) : 1;
  let step = tickDiffs.length > 0
    ? Math.min(...tickDiffs)
    : minDiff >= 10 ? 10 : minDiff >= 5 ? 5 : minDiff >= 2 && maxVal - minVal >= 16 ? 2 : 1;
  if (tickDiffs.length === 0 && (maxVal - minVal) / Math.max(step, 0.5) > 14) {
    const rough = (maxVal - minVal) / 10;
    step = rough >= 10 ? Math.ceil(rough / 5) * 5 : rough >= 4 ? 5 : 2;
  }

  if (sorted.length >= 3) {
    const firstGap = sorted[1] - sorted[0];
    const lastGap = sorted[sorted.length - 1] - sorted[sorted.length - 2];
    for (let i = 0; i < points.length; i++) {
      if ((points[i].value === sorted[0] && firstGap >= 4 * step) || (points[i].value === sorted[sorted.length - 1] && lastGap >= 4 * step)) {
        points[i] = { ...points[i], isOutlier: true };
      }
    }
  }

  return { titleArabic: extractTitle(t, "مخطط التمثيل بالنقاط"), xLabelArabic: "القيم", minVal, maxVal, step, points };
}

export function parseBarChartSpecFromText(raw: string): StatisticalBarChartSpec | null {
  if (/مزدوج/i.test(raw)) return null;
  const cleanedRaw = norm(raw);
  const t = cleanedRaw
    .replace(/^.*?(?:تمثيل\s*بياني\s*بالأعمدة|(?:بـ?\s*)?(?:ال)?أعمدة(?:\s*(?:ال)?(?:بيانية|منفصلة))?)\s*[:：]?\s*/i, "")
    .replace(/\.+$/, "");
  const bars: StatisticalBarItem[] = [];

  for (const clause of t.split(/\s*(?:[؛;،,\n]|(?<!\d)\.(?!\d)|\.(?=\s|$))+\s*/).map((c) => c.replace(/\.+$/, "").trim()).filter(Boolean)) {
    if (/^(?:عنوان|المحور)/.test(clause)) continue;
    const m = clause.match(/^([^\d:：=()]+?)\s*[:：=]?\s*(?:\(\s*(\d+(?:\.\d+)?)\s*\)|(\d+(?:\.\d+)?))$/);
    if (m) {
      const label = m[1].trim();
      const freq = Number(m[2] ?? m[3]);
      if (label && !Number.isNaN(freq)) {
        bars.push({ categoryLabel: label, frequency: freq });
        continue;
      }
    }
    const numCat = clause.match(/^(\d+)\s*(?:[:：=]\s*(\d+(?:\.\d+)?)|\(\s*(\d+(?:\.\d+)?)\s*\))$/);
    if (numCat) bars.push({ categoryLabel: numCat[1], frequency: Number(numCat[2] ?? numCat[3]) });
  }

  if (bars.length >= 2) {
    return { titleArabic: extractTitle(t, "التمثيل البياني بالأعمدة"), xLabelArabic: "الفئات", yLabelArabic: "التكرار", bars };
  }
  if (!/\d/.test(cleanedRaw.replace(/[3456]ب/g, ""))) {
    return {
      titleArabic: extractTitle(t, "التمثيل البياني بالأعمدة"),
      xLabelArabic: "الفئات",
      yLabelArabic: "التكرار",
      bars: [
        { categoryLabel: "أ", frequency: 5 },
        { categoryLabel: "ب", frequency: 8 },
        { categoryLabel: "جـ", frequency: 6 },
        { categoryLabel: "د", frequency: 4 },
      ],
    };
  }
  return null;
}

export function parseDoubleBarChartSpecFromText(raw: string): StatisticalDoubleBarChartSpec | null {
  if (/صندوق/i.test(raw) || !/أعمدة\s*مزدوجة|مزدوج/i.test(raw)) return null;
  const t = norm(raw);
  const bars: StatisticalDoubleBarItem[] = [];
  let s1Label = "المجموعة 1";
  let s2Label = "المجموعة 2";

  const catsM = t.match(/الفئات\s*(?:[:=]|\s)\s*([^؛;\n]+)/);
  const ser1M = t.match(/(?:السلسلة\s*1|الأول(?:ى)?|الصف\s*الأول)\s*(?:\(\s*([^)]+)\s*\))?\s*(?:[:=]|\s)\s*([^؛;\n]+)/);
  const ser2M = t.match(/(?:السلسلة\s*2|الثاني(?:ة)?|الصف\s*الثاني)\s*(?:\(\s*([^)]+)\s*\))?\s*(?:[:=]|\s)\s*([^؛;\n]+)/);

  if (catsM && ser1M && ser2M) {
    const cats = catsM[1].split(/[،,]/).map((s) => s.trim()).filter(Boolean);
    const v1 = (ser1M[2].match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    const v2 = (ser2M[2].match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (ser1M[1]) s1Label = ser1M[1].trim();
    if (ser2M[1]) s2Label = ser2M[1].trim();
    if (cats.length >= 2 && cats.length === v1.length && cats.length === v2.length) {
      for (let i = 0; i < cats.length; i++) bars.push({ categoryLabel: cats[i], series1Value: v1[i], series2Value: v2[i] });
    }
  }

  if (bars.length === 0) {
    for (const m of t.matchAll(/([^\d:：;؛،,\n/]{2,25})\s*[:：=]?\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/g)) {
      bars.push({ categoryLabel: m[1].trim(), series1Value: Number(m[2]), series2Value: Number(m[3]) });
    }
  }

  if (bars.length >= 2) {
    return { titleArabic: extractTitle(t, "التمثيل البياني بالأعمدة المزدوجة"), xLabelArabic: "الفئات", yLabelArabic: "القيم", series1Label: s1Label, series2Label: s2Label, bars };
  }

  // شكل مفاهيمي خالٍ من الأرقام المسربة عند غياب البيانات الرقمية في السؤال
  if (!/\d/.test(t.replace(/5ب|6ب/, ""))) {
    return {
      titleArabic: "التمثيل البياني بالأعمدة المزدوجة",
      xLabelArabic: "المواد الدراسية",
      yLabelArabic: "الدرجات",
      series1Label: "الاختبار الأول",
      series2Label: "الاختبار الثاني",
      omitDataGivenValues: true,
      bars: [
        { categoryLabel: "العلوم", series1Value: 7, series2Value: 9 },
        { categoryLabel: "الرياضيات", series1Value: 8, series2Value: 10 },
        { categoryLabel: "العربية", series1Value: 6, series2Value: 8 },
      ],
    };
  }
  return null;
}

export function parseHistogramSpecFromText(raw: string): StatisticalHistogramSpec | null {
  const t = norm(raw);
  const intervals: StatisticalHistogramInterval[] = [];

  const parallelMatch = t.match(
    /(?:ال)?(?:فترات|فئات|مجموعات)\s*[:=؛;]?\s*([^؛;\n]+?)\s*[؛;\n]\s*(?:ال)?تكرار(?:ات)?\s*[:=؛;]?\s*([\d.\s،,؛;]+)/
  ) ?? t.match(/الفترات\s*[:=؛;]?\s*([\d\s\-–،,؛;]+?)\s*[؛;،,\s]*التكرار(?:ات)?\s*[:=؛;]?\s*([\d.\s،,؛;]+)/);
  if (parallelMatch) {
    const tokens = parallelMatch[1].split(/[،,]/).map((s) => s.trim()).filter(Boolean);
    const freqs = (parallelMatch[2].match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (tokens.length >= 2 && tokens.length === freqs.length) {
      const parsedTokens = tokens.map((tok) => {
        const closed = tok.match(/^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)$/);
        if (closed) return { lo: Number(closed[1]), hi: Number(closed[2]) as number | undefined, label: `${closed[1]}-${closed[2]}` };
        const open = tok.match(/^(\d+(?:\.\d+)?)\s*[-–]\s*$/);
        if (open) return { lo: Number(open[1]), hi: undefined as number | undefined, label: `${open[1]}-` };
        return null;
      });
      if (parsedTokens.every((p) => p !== null)) {
        const valid = parsedTokens as Array<{ lo: number; hi?: number; label: string }>;
        const inferredWidth = valid.length >= 2 ? valid[1].lo - valid[0].lo : 10;
        for (let i = 0; i < valid.length; i++) {
          const upper = valid[i].hi ?? valid[i + 1]?.lo ?? valid[i].lo + inferredWidth;
          intervals.push({ intervalLabel: valid[i].label, frequency: freqs[i], lowerBound: valid[i].lo, upperBound: upper });
        }
      }
    }
  }

  if (intervals.length === 0) {
    for (const m of t.matchAll(/(\d+)\s*[-–]\s*(\d+)\s*(?:[:：=]\s*(\d+(?:\.\d+)?)|\(\s*(\d+(?:\.\d+)?)\s*\))/g)) {
      intervals.push({ intervalLabel: `${Number(m[1])}-${Number(m[2])}`, frequency: Number(m[3] ?? m[4]), lowerBound: Number(m[1]), upperBound: Number(m[2]) });
    }
  }

  if (intervals.length === 0) {
    for (const m of t.matchAll(/(\d+)\s*[-–]\s*[:：=]\s*(\d+(?:\.\d+)?)/g)) {
      intervals.push({ intervalLabel: `${Number(m[1])}-`, frequency: Number(m[2]), lowerBound: Number(m[1]) });
    }
  }

  if (intervals.length === 0 && /مدرج/i.test(t) && !/تكرار\s*[:=]|تكرارات/i.test(t)) {
    const bareIvs = t.match(/\d+\s*[-–]\s*\d+/g) ?? [];
    const sampleHeights = [4, 7, 5, 6, 3];
    if (bareIvs.length >= 2) {
      bareIvs.forEach((iv, i) => {
        const [lo, hi] = iv.split(/[-–]/).map((s) => Number(s.trim()));
        intervals.push({ intervalLabel: `${lo}-${hi}`, frequency: sampleHeights[i % sampleHeights.length], lowerBound: lo, upperBound: hi });
      });
    }
  }

  if (intervals.length < 2) return null;
  return { titleArabic: extractTitle(t, "المدرج التكراري"), xLabelArabic: "الفترات", yLabelArabic: "التكرار", intervals };
}

export function parseBoxPlotSpecFromText(raw: string): StatisticalBoxPlotSpec | null {
  return parseBoxPlotSpecInternal(norm(raw));
}
