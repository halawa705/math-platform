/**
 * @file statistics-orchestrator.ts
 * @description المنسق العام للرسوم والجداول الإحصائية (المرحلة 4):
 * يربط بين المحلل العام للوسوم الإحصائية `statistics-tag-parser.ts`
 * وفاحص الاتساق `statistics-consistency-checker.ts`
 * ومصيّرات الـ SVG (الجدول، القطاعات، المضلع، المنحنى، شجرة الاحتمالات، ومصيّرات الصف السادس الأربعة)
 * ليُنتج شكلاً موحداً `CanonicalGeometryFigureIR` بحالة `statistics_family`.
 * @invariant ملف ذري منسق باسم فريد عالمياً وفق دستور المنصة (< 150 سطراً).
 */

import type { CanonicalGeometryFigureIR, StatisticsDerivedBranchId } from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { parseStatisticsTagDescription } from "./statistics-tag-parser";
import { checkStatisticsDataConsistency } from "./statistics-consistency-checker";
import { buildFrequencyTableSvgMarkup } from "./frequency-table-svg-builder";
import { buildPieChartSvgMarkup } from "./pie-chart-svg-builder";
import { buildFrequencyPolygonOrCurveSvgMarkup } from "./frequency-polygon-curve-svg-builder";
import { buildProbabilityTreeSvgMarkup } from "./probability-tree-svg-builder";

import {
  parseBarChartSpecFromText,
  parseBoxPlotSpecFromText,
  parseDotPlotSpecFromText,
  parseDoubleBarChartSpecFromText,
  parseHistogramSpecFromText,
} from "./statistics-natural-arabic-fact-parser";
import { buildGrade6BarChartSvgMarkup } from "./primary-grade6-bar-chart-svg-builder";
import { buildDoubleBarChartSvgMarkup } from "./double-bar-chart-svg-builder";
import { buildGrade6BoxPlotSvgMarkup } from "./primary-grade6-box-plot-svg-builder";
import { buildGrade6DotPlotSvgMarkup } from "./primary-grade6-dot-plot-svg-builder";
import { buildGrade6HistogramSvgMarkup } from "./primary-grade6-histogram-svg-builder";
import {
  buildStemAndLeafPlotSvgMarkup,
  parseStemAndLeafSpecFromText,
} from "./stem-and-leaf-plot-svg-builder";
import {
  inferBarChartFromProse,
  inferDotPlotFromProse,
  inferHistogramFromProse,
  inferPieChartFromProse,
  isTheoreticalOrCritiqueStatsPrompt,
} from "./statistics-prose-chart-inferrer";

export const MODULE_ID_STATISTICS_ORCHESTRATOR = "statistics_orchestrator" as const;

const STATS_TRIGGER_GATE_RE =
  /(?:\[\s*رسم\s*(?:إحصائي|احصائي|بياني)|مدرج|صندوق|(?:مخطط|تمثيل)\s*(?:بال|ال)?نقاط|الساق\s*والأوراق|ساق\s*وأوراق|(?:تمثيل|رسم)\s*بياني\s*بالأعمدة|بالأعمدة|(?:ال)?أعمدة\s*(?:ال)?(?:بيانية|مزدوجة|منفصلة)|قطاع(?:ات)?\s*(?:ال)?دائري|جدول\s*(?:توزيع\s*)?تكراري|مضلع\s*تكراري|منحنى\s*تكراري|بالخطوط|صاعد|نازل|هابط|شجر(?:ة)?\s*(?:ال)?احتمال|فضاء\s*العينة|التكرار\s*=|تكرارها\s*\d|يرتفع\s*إلى\s*(?:التكرار\s*)?\d|فوق\s+القيمة\s+\d|نوع\s*=\s*(?:أعمدة|مدرج|صندوق|نقاط|ساق|قطاعات)|الفئات\s*[:=][\s\S]{1,140}التكرار\s*[:=])/i;

export function matchAndRenderStatisticsFigure(
  description: string,
  figureId = "stats_fig",
  numeralMode: NumeralDisplayMode = "western",
  notationLanguage: MathNotationLanguage = "arabic"
): CanonicalGeometryFigureIR | null {
  if (!STATS_TRIGGER_GATE_RE.test(description)) {
    return null;
  }
  if (isTheoreticalOrCritiqueStatsPrompt(description)) {
    return null;
  }

  // أولوية مخطط النقاط إذا نصّ السؤال صراحةً على مخطط النقاط (حتى لو وسمه النموذج نوع=أعمدة)
  if (/(?:مخطط\s*(?:ال)?نقاط|التمثيل\s*بالنقاط|عدد\s+النقاط\s+فوق)/i.test(description)) {
    const priorityDot = parseDotPlotSpecFromText(description) ?? inferDotPlotFromProse(description);
    if (priorityDot) {
      return {
        figureId,
        familyId: "statistics_family",
        branchId: "stats_dot_plot",
        titleArabic: priorityDot.titleArabic,
        notationLanguage,
        vertices: [],
        segments: [],
        angles: [],
        rawSvgMarkup: buildGrade6DotPlotSvgMarkup(priorityDot, { numeralMode }),
      };
    }
  }

  const stemLeafSpec = parseStemAndLeafSpecFromText(description);
  if (stemLeafSpec) {
    return {
      figureId,
      familyId: "statistics_family",
      branchId: "stats_frequency_distribution_table",
      titleArabic: stemLeafSpec.titleArabic,
      notationLanguage,
      vertices: [],
      segments: [],
      angles: [],
      rawSvgMarkup: buildStemAndLeafPlotSvgMarkup(stemLeafSpec, { numeralMode }),
    };
  }

  const parsed = parseStatisticsTagDescription(description);

  const doubleBarSpec = parseDoubleBarChartSpecFromText(description);
  if (doubleBarSpec) {
    return {
      figureId,
      familyId: "statistics_family",
      branchId: "stats_bar_chart",
      titleArabic: doubleBarSpec.titleArabic,
      notationLanguage,
      vertices: [],
      segments: [],
      angles: [],
      rawSvgMarkup: buildDoubleBarChartSvgMarkup(doubleBarSpec, { numeralMode }),
    };
  }

  // 1. تجربة مصيّرات الأعمدة والمدرج والصندوق والنقاط (من الوسم المباشر أو النص العربي)
  const histSpec = parseHistogramSpecFromText(description) ?? inferHistogramFromProse(description);
  if (histSpec && (!parsed || parsed.chartType === "histogram" || parsed.chartType === "frequency_table")) {
    return {
      figureId,
      familyId: "statistics_family",
      branchId: "stats_histogram_columns",
      titleArabic: histSpec.titleArabic,
      notationLanguage,
      vertices: [],
      segments: [],
      angles: [],
      rawSvgMarkup: buildGrade6HistogramSvgMarkup(histSpec, { numeralMode }),
    };
  }

  const boxSpec = parseBoxPlotSpecFromText(description);
  if (boxSpec && (!parsed || parsed.chartType === "box_plot")) {
    return {
      figureId,
      familyId: "statistics_family",
      branchId: "stats_boxplot_and_quartiles",
      titleArabic: boxSpec.titleArabic ?? "مخطط الصندوق والطرفين",
      notationLanguage,
      vertices: [],
      segments: [],
      angles: [],
      rawSvgMarkup: buildGrade6BoxPlotSvgMarkup(boxSpec, { numeralMode }),
    };
  }

  const dotSpec = parseDotPlotSpecFromText(description) ?? inferDotPlotFromProse(description);
  if (dotSpec && (!parsed || parsed.chartType === "dot_plot")) {
    return {
      figureId,
      familyId: "statistics_family",
      branchId: "stats_dot_plot",
      titleArabic: dotSpec.titleArabic,
      notationLanguage,
      vertices: [],
      segments: [],
      angles: [],
      rawSvgMarkup: buildGrade6DotPlotSvgMarkup(dotSpec, { numeralMode }),
    };
  }

  const barSpec = inferBarChartFromProse(description) ?? parseBarChartSpecFromText(description);
  if (barSpec && (!parsed || parsed.chartType === "bar_chart" || parsed.chartType === "frequency_table")) {
    const isConceptualBar = !/\d/.test(description.replace(/[3456]ب/g, ""));
    return {
      figureId,
      familyId: "statistics_family",
      branchId: "stats_bar_chart",
      titleArabic: barSpec.titleArabic,
      notationLanguage,
      vertices: [],
      segments: [],
      angles: [],
      rawSvgMarkup: buildGrade6BarChartSvgMarkup(barSpec, { numeralMode, omitDataGivenValues: isConceptualBar }),
    };
  }

  const prosePieSpec = !parsed ? inferPieChartFromProse(description) : null;
  const effectiveParsed = parsed ?? prosePieSpec;

  // 2. المحلل الإحصائي الموحد للأشكال والوسوم العامة
  if (!effectiveParsed) return null;

  // فحص الاتساق الرياضي
  const consistency = checkStatisticsDataConsistency(effectiveParsed);
  if (!consistency.isValid) {
    return null; // إسقاط البيانات المتناقضة
  }

  let svgMarkup = "";
  let branchId: StatisticsDerivedBranchId = "stats_frequency_distribution_table";

  if (effectiveParsed.chartType === "pie_chart") {
    svgMarkup = buildPieChartSvgMarkup(effectiveParsed, numeralMode);
    branchId = "stats_pie_circular_sectors";
  } else if (effectiveParsed.chartType === "bar_chart") {
    svgMarkup = buildGrade6BarChartSvgMarkup(
      {
        titleArabic: effectiveParsed.titleArabic,
        xLabelArabic: effectiveParsed.xLabelArabic ?? "الفئات",
        yLabelArabic: effectiveParsed.yLabelArabic ?? "التكرار",
        bars: effectiveParsed.categories.map((c) => ({ categoryLabel: c.label, frequency: c.value })),
      },
      { numeralMode }
    );
    branchId = "stats_bar_chart";
  } else if (effectiveParsed.chartType === "histogram") {
    const intervals = effectiveParsed.categories.map((c, idx, arr) => {
      const lo = parseFloat(c.label) || idx * 10;
      const nextLo = idx + 1 < arr.length ? parseFloat(arr[idx + 1].label) || lo + 10 : lo + 10;
      return { intervalLabel: c.label, frequency: c.value, lowerBound: lo, upperBound: nextLo };
    });
    svgMarkup = buildGrade6HistogramSvgMarkup(
      {
        titleArabic: effectiveParsed.titleArabic,
        xLabelArabic: effectiveParsed.xLabelArabic ?? "الفترات",
        yLabelArabic: effectiveParsed.yLabelArabic ?? "التكرار",
        intervals,
      },
      { numeralMode }
    );
    branchId = "stats_histogram_columns";
  } else if (
    effectiveParsed.chartType === "frequency_polygon" ||
    effectiveParsed.chartType === "frequency_curve" ||
    effectiveParsed.chartType === "line_graph"
  ) {
    svgMarkup = buildFrequencyPolygonOrCurveSvgMarkup(effectiveParsed, numeralMode);
    branchId = "stats_frequency_polygon_and_curve";
  } else if (
    effectiveParsed.chartType === "ascending_ogive" ||
    effectiveParsed.chartType === "descending_ogive" ||
    effectiveParsed.chartType === "dual_ogive"
  ) {
    svgMarkup = buildFrequencyPolygonOrCurveSvgMarkup(effectiveParsed, numeralMode);
    branchId = "stats_ascending_descending_ogive";
  } else if (effectiveParsed.chartType === "probability_tree") {
    svgMarkup = buildProbabilityTreeSvgMarkup(effectiveParsed);
    branchId = "stats_scatter_regression_line";
  } else if (effectiveParsed.chartType === "frequency_table") {
    svgMarkup = buildFrequencyTableSvgMarkup(effectiveParsed, numeralMode);
    branchId = "stats_frequency_distribution_table";
  } else {
    return null;
  }

  return {
    figureId,
    familyId: "statistics_family",
    branchId,
    titleArabic: effectiveParsed.titleArabic,
    notationLanguage,
    vertices: [],
    segments: [],
    angles: [],
    rawSvgMarkup: svgMarkup,
  };
}
