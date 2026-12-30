/**
 * @file structured-statistics-figure-builder.ts
 * @description المنسق المباشر لقوالب الرسوم والجداول الإحصائية الثمانية المهيكلة إلى مصيّرات الـ SVG الحتمية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import type { CanonicalGeometryFigureIR, StatisticsDerivedBranchId } from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { buildGrade6BoxPlotSvgMarkup } from "../statistics-engine/primary-grade6-box-plot-svg-builder";
import { buildGrade6DotPlotSvgMarkup } from "../statistics-engine/primary-grade6-dot-plot-svg-builder";
import { buildGrade6BarChartSvgMarkup } from "../statistics-engine/primary-grade6-bar-chart-svg-builder";
import { buildDoubleBarChartSvgMarkup } from "../statistics-engine/double-bar-chart-svg-builder";
import { buildGrade6HistogramSvgMarkup } from "../statistics-engine/primary-grade6-histogram-svg-builder";
import { buildPieChartSvgMarkup } from "../statistics-engine/pie-chart-svg-builder";
import { buildFrequencyPolygonOrCurveSvgMarkup } from "../statistics-engine/frequency-polygon-curve-svg-builder";
import { buildStemAndLeafPlotSvgMarkup } from "../statistics-engine/stem-and-leaf-plot-svg-builder";
import { buildFrequencyTableSvgMarkup } from "../statistics-engine/frequency-table-svg-builder";
import { computeCleanStatAxisBoundsAndStep } from "../statistics-engine/clean-stat-axis-step-solver";
import type { ParsedStatisticsSpec } from "../statistics-engine/statistics-tag-parser";
import type { StructuredFigureSpec } from "./structured-figure-spec-ssot";
import { normalizeFrequencyTableFields } from "./structured-stats-spec-normalizer";

export const MODULE_ID_STRUCTURED_STATISTICS_FIGURE_BUILDER =
  "structured_statistics_figure_builder" as const;

function wrapStatsIR(
  figureId: string,
  branchId: StatisticsDerivedBranchId,
  titleArabic: string,
  rawSvgMarkup: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  return {
    figureId,
    familyId: "statistics_family",
    branchId,
    titleArabic,
    notationLanguage,
    vertices: [],
    segments: [],
    angles: [],
    rawSvgMarkup,
  };
}

function shouldSuppressHistogramModeCross(contextPromptArabic?: string): boolean {
  if (!contextPromptArabic) return false;
  return (
    /(?:أوجد|اوجد|احسب|قدّر|قدر|استخرج|حدّد|حدد|عيّن|عين|ما\s+(?:قيمة\s+)?المنوال|الفئة\s+المنوالية|المجموعة\s+المنوالية)[\s\S]{0,60}(?:المنوال|المنوالية)/i.test(contextPromptArabic) ||
    /(?:الفئة\s+المنوالية|المجموعة\s+المنوالية)\s+(?:هي|تساوي)/i.test(contextPromptArabic)
  );
}

function shouldSuppressOgiveMedianLookup(contextPromptArabic?: string): boolean {
  if (!contextPromptArabic) return false;
  return /(?:أوجد|اوجد|احسب|قدّر|قدر|استخرج|حدّد|حدد|عيّن|عين|فإن\s+(?:قيمة\s+|ترتيب\s+)?الوسيط|قيمة\s+الوسيط|ترتيب\s+الوسيط)/i.test(contextPromptArabic);
}

export function buildStructuredStatisticsFigure(
  spec: StructuredFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  numeralMode: NumeralDisplayMode = "western",
  contextPromptArabic?: string
): CanonicalGeometryFigureIR | undefined {
  switch (spec.template) {
    case "box_plot": {
      const allVals = [
        spec.min, spec.q1, spec.median, spec.q3, spec.max,
        ...(spec.series2 ? [spec.series2.min, spec.series2.q1, spec.series2.median, spec.series2.q3, spec.series2.max] : []),
      ];
      const { axisMin, axisMax, step: axisStep } = computeCleanStatAxisBoundsAndStep(allVals, {
        maxTicks: 12,
        alignBounds: true,
      });
      const svg = buildGrade6BoxPlotSvgMarkup(
        {
          titleArabic: spec.title || "مخطط الصندوق والطرفين",
          minVal: spec.min,
          q1Val: spec.q1,
          medianVal: spec.median,
          q3Val: spec.q3,
          maxVal: spec.max,
          ...(spec.minLabel ? { minLabel: spec.minLabel } : {}),
          ...(spec.q1Label ? { q1Label: spec.q1Label } : {}),
          ...(spec.medianLabel ? { medianLabel: spec.medianLabel } : {}),
          ...(spec.q3Label ? { q3Label: spec.q3Label } : {}),
          ...(spec.maxLabel ? { maxLabel: spec.maxLabel } : {}),
          ...(spec.label ? { primarySeriesLabelArabic: spec.label } : {}),
          ...(spec.series2
            ? {
                secondarySeries: {
                  labelArabic: spec.series2.label || "المجموعة 2",
                  minVal: spec.series2.min,
                  q1Val: spec.series2.q1,
                  medianVal: spec.series2.median,
                  q3Val: spec.series2.q3,
                  maxVal: spec.series2.max,
                  ...(spec.series2.minLabel ? { minLabel: spec.series2.minLabel } : {}),
                  ...(spec.series2.q1Label ? { q1Label: spec.series2.q1Label } : {}),
                  ...(spec.series2.medianLabel ? { medianLabel: spec.series2.medianLabel } : {}),
                  ...(spec.series2.q3Label ? { q3Label: spec.series2.q3Label } : {}),
                  ...(spec.series2.maxLabel ? { maxLabel: spec.series2.maxLabel } : {}),
                },
              }
            : {}),
          axisMin,
          axisMax,
          axisStep,
          xLabelArabic: spec.xLabel || "القيم",
        },
        { numeralMode }
      );
      return wrapStatsIR(figureId, "stats_boxplot_and_quartiles", spec.title || "مخطط الصندوق والطرفين", svg, notationLanguage);
    }

    case "dot_plot": {
      const freq = new Map<number, number>();
      for (const v of spec.values ?? []) freq.set(v, (freq.get(v) ?? 0) + 1);
      for (const [k, count] of Object.entries(spec.counts ?? {})) {
        const num = Number(k);
        if (Number.isFinite(num) && count > 0) freq.set(num, count);
      }
      const points = [...freq.entries()].sort((a, b) => a[0] - b[0]).map(([value, count]) => ({ value, count }));
      if (points.length === 0) return undefined;
      const { axisMin, axisMax, step } = computeCleanStatAxisBoundsAndStep(
        points.map((p) => p.value),
        { maxTicks: 13, alignBounds: false }
      );
      const svg = buildGrade6DotPlotSvgMarkup(
        {
          titleArabic: spec.title || "مخطط التمثيل بالنقاط",
          xLabelArabic: spec.xLabel || "القيم",
          minVal: axisMin,
          maxVal: axisMax,
          step,
          points,
        },
        { numeralMode }
      );
      return wrapStatsIR(figureId, "stats_dot_plot", spec.title || "مخطط التمثيل بالنقاط", svg, notationLanguage);
    }

    case "bar_chart": {
      if (spec.series2Values && spec.series2Values.length === spec.categories.length) {
        const svg = buildDoubleBarChartSvgMarkup(
          {
            titleArabic: spec.title || "التمثيل بالأعمدة المزدوجة",
            xLabelArabic: "الفئات",
            yLabelArabic: spec.yLabel || "التكرار",
            series1Label: spec.series1Label || "السلسلة 1",
            series2Label: spec.series2Label || "السلسلة 2",
            bars: spec.categories.map((cat, idx) => ({
              categoryLabel: cat,
              series1Value: spec.values[idx] ?? 0,
              series2Value: spec.series2Values![idx] ?? 0,
            })),
          },
          { numeralMode }
        );
        return wrapStatsIR(figureId, "stats_bar_chart", spec.title || "الأعمدة المزدوجة", svg, notationLanguage);
      }
      const svg = buildGrade6BarChartSvgMarkup(
        {
          titleArabic: spec.title || "التمثيل بالأعمدة",
          xLabelArabic: "الفئات",
          yLabelArabic: spec.yLabel || "التكرار",
          ...(spec.yMin !== undefined ? { yMin: spec.yMin } : {}),
          bars: spec.categories.map((cat, idx) => ({ categoryLabel: cat, frequency: spec.values[idx] ?? 0 })),
        },
        { numeralMode }
      );
      return wrapStatsIR(figureId, "stats_bar_chart", spec.title || "التمثيل بالأعمدة", svg, notationLanguage);
    }

    case "histogram": {
      const svg = buildGrade6HistogramSvgMarkup(
        {
          titleArabic: spec.title || "المدرج التكراري",
          xLabelArabic: spec.xLabel || "الفئات",
          yLabelArabic: spec.yLabel || "التكرار",
          intervals: spec.bins.map((b) => ({ intervalLabel: b.label, frequency: b.frequency })),
          ...(spec.showModeCross && !shouldSuppressHistogramModeCross(contextPromptArabic) ? { showModeCross: true } : {}),
        },
        { numeralMode }
      );
      return wrapStatsIR(figureId, "stats_histogram_columns", spec.title || "المدرج التكراري", svg, notationLanguage);
    }

    case "pie_chart": {
      const parsedSpec: ParsedStatisticsSpec = {
        chartType: "pie_chart",
        titleArabic: spec.title || "القطاعات الدائرية",
        categories: spec.slices.map((s) => ({ label: s.label, value: s.value, angleDeg: s.angleDeg })),
        rawText: "",
      };
      const svg = buildPieChartSvgMarkup(parsedSpec, numeralMode);
      return wrapStatsIR(figureId, "stats_pie_circular_sectors", parsedSpec.titleArabic, svg, notationLanguage);
    }

    case "frequency_polygon": {
      const chartType =
        spec.mode === "curve"
          ? "frequency_curve"
          : spec.mode === "ogive_asc"
            ? "ascending_ogive"
            : spec.mode === "ogive_desc"
              ? "descending_ogive"
              : "frequency_polygon";
      const defaultPolygonTitle =
        spec.mode === "ogive_asc"
          ? "المنحنى التكراري المتجمع الصاعد"
          : spec.mode === "ogive_desc"
            ? "المنحنى التكراري المتجمع الهابط"
            : spec.mode === "curve"
              ? "المنحنى التكراري"
              : "المضلع التكراري";
      const parsedSpec: ParsedStatisticsSpec = {
        chartType,
        titleArabic: spec.title || defaultPolygonTitle,
        ...(spec.medianLookup && !shouldSuppressOgiveMedianLookup(contextPromptArabic) ? { medianLookup: true } : {}),
        categories: spec.bins.map((b) => ({
          label: b.label ?? String(b.midpoint ?? ""),
          value: b.frequency,
        })),
        rawText: "",
      };
      const svg = buildFrequencyPolygonOrCurveSvgMarkup(parsedSpec, numeralMode);
      return wrapStatsIR(
        figureId,
        spec.mode === "ogive_asc" || spec.mode === "ogive_desc"
          ? "stats_ascending_descending_ogive"
          : "stats_frequency_polygon_and_curve",
        parsedSpec.titleArabic,
        svg,
        notationLanguage
      );
    }

    case "stem_and_leaf": {
      const svg = buildStemAndLeafPlotSvgMarkup(
        {
          titleArabic: spec.title || "مخطط الساق والأوراق",
          keyArabic: spec.key,
          rows: spec.rows.map((r) => ({ stem: String(r.stem), leaves: r.leaves.map(String) })),
        },
        { numeralMode }
      );
      return wrapStatsIR(figureId, "stats_frequency_distribution_table", spec.title || "الساق والأوراق", svg, notationLanguage);
    }

    case "frequency_table": {
      const normalizedTable = normalizeFrequencyTableFields(spec.headers, spec.rows);
      const totalCols = Math.max(
        normalizedTable.headers.length,
        ...normalizedTable.rows.map((r) => r.length),
        2
      );
      const cats = normalizedTable.rows.map((r) => {
        const rawVal = String(r[1] ?? "").trim();
        const parsedNum = Number(rawVal);
        const extraDisplayValues: string[] = [];
        for (let colIdx = 2; colIdx < totalCols; colIdx++) {
          extraDisplayValues.push(String(r[colIdx] ?? "").trim());
        }
        return {
          label: String(r[0] ?? "").trim(),
          value: rawVal !== "" && Number.isFinite(parsedNum) ? parsedNum : 0,
          displayValue: rawVal,
          ...(extraDisplayValues.length > 0 ? { extraDisplayValues } : {}),
        };
      });
      const rowHeaders: string[] = [];
      for (let colIdx = 0; colIdx < totalCols; colIdx++) {
        const fallback = colIdx === 0 ? "المجموعات" : colIdx === 1 ? "التكرار" : `التكرار ${colIdx}`;
        rowHeaders.push(String(normalizedTable.headers[colIdx] || fallback).trim());
      }
      const hasTotalRow = cats.some((c) => /^المجموع/i.test(c.label));
      const isCumulative =
        cats.some((c) => /أقل\s*من|فأكثر|أكثر\s*من/i.test(c.label)) ||
        /متجمع|صاعد|هابط|حدود\s*عليا/i.test(`${rowHeaders[0]} ${rowHeaders[1]}`);
      const hasBlankStudentCells = normalizedTable.rows.some((r) => {
        for (let colIdx = 1; colIdx < totalCols; colIdx++) {
          if (String(r[colIdx] ?? "").trim() === "") return true;
        }
        return false;
      });
      const isTwoWayCrossTable = totalCols >= 3;
      const promptAsksForSum = Boolean(
        contextPromptArabic &&
          /(?:كم|ما|أوجد|اوجد|احسب)\s*(?:مجموع|إجمالي|اجمالي|عدد\s*الكل)/i.test(contextPromptArabic)
      );
      const isNonFrequencyTable =
        hasBlankStudentCells ||
        isTwoWayCrossTable ||
        /x\s*[-−–]\s*x|x̄|الأسبوع|اليوم|السبت|الأحد|المادة/i.test(rowHeaders.join(" "));
      const explicitTotalValue =
        spec.total !== undefined && String(spec.total).trim() !== ""
          ? String(spec.total).trim()
          : undefined;
      const parsedSpec: ParsedStatisticsSpec = {
        chartType: "frequency_table",
        titleArabic:
          spec.title ||
          (isCumulative
            ? "الجدول التكراري المتجمع الصاعد"
            : isNonFrequencyTable
              ? "جدول البيانات"
              : "جدول التوزيع التكراري"),
        rowHeaders,
        hideTotalColumn:
          Boolean(spec.hideTotal) ||
          hasTotalRow ||
          isCumulative ||
          ((isNonFrequencyTable || promptAsksForSum) && !explicitTotalValue),
        ...(explicitTotalValue ? { explicitTotalValue } : {}),
        categories: cats,
        rawText: "",
      };
      const svg = buildFrequencyTableSvgMarkup(parsedSpec, numeralMode);
      return wrapStatsIR(figureId, "stats_frequency_distribution_table", parsedSpec.titleArabic, svg, notationLanguage);
    }

    default:
      return undefined;
  }
}
