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

export function buildStructuredStatisticsFigure(
  spec: StructuredFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  numeralMode: NumeralDisplayMode = "western"
): CanonicalGeometryFigureIR | undefined {
  switch (spec.template) {
    case "box_plot": {
      const span = Math.max(1, spec.max - spec.min);
      const axisStep = span > 25 ? 5 : span > 14 ? 2 : 1;
      const svg = buildGrade6BoxPlotSvgMarkup(
        {
          titleArabic: spec.title || "مخطط الصندوق والطرفين",
          minVal: spec.min,
          q1Val: spec.q1,
          medianVal: spec.median,
          q3Val: spec.q3,
          maxVal: spec.max,
          axisMin: Math.floor(spec.min / axisStep) * axisStep,
          axisMax: Math.ceil(spec.max / axisStep) * axisStep,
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
      const minVal = points[0].value;
      const maxVal = points[points.length - 1].value;
      const svg = buildGrade6DotPlotSvgMarkup(
        {
          titleArabic: spec.title || "مخطط التمثيل بالنقاط",
          xLabelArabic: spec.xLabel || "القيم",
          minVal,
          maxVal,
          step: maxVal - minVal > 14 ? Math.ceil((maxVal - minVal) / 10) : 1,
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
          ...(spec.showModeCross ? { showModeCross: true } : {}),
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
        ...(spec.medianLookup ? { medianLookup: true } : {}),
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
      const hasThirdCol = normalizedTable.rows.some((r) => r.length >= 3 && String(r[2] ?? "").trim() !== "");
      const cats = normalizedTable.rows.map((r) => {
        const rawVal = String(r[1] ?? "").trim();
        const parsedNum = Number(rawVal);
        return {
          label: String(r[0] ?? "").trim(),
          value: rawVal !== "" && Number.isFinite(parsedNum) ? parsedNum : 0,
          displayValue: rawVal,
          ...(hasThirdCol ? { extraDisplayValues: [String(r[2] ?? "").trim()] } : {}),
        };
      });
      const row0Hdr = String(normalizedTable.headers[0] || "المجموعات").trim();
      const row1Hdr = String(normalizedTable.headers[1] || "التكرار").trim();
      const row2Hdr = String(normalizedTable.headers[2] || "التكرار 2").trim();
      const hasTotalRow = cats.some((c) => /^المجموع/i.test(c.label));
      const isCumulative =
        cats.some((c) => /أقل\s*من|فأكثر|أكثر\s*من/i.test(c.label)) ||
        /متجمع|صاعد|هابط|حدود\s*عليا/i.test(`${row0Hdr} ${row1Hdr}`);
      const parsedSpec: ParsedStatisticsSpec = {
        chartType: "frequency_table",
        titleArabic: spec.title || (isCumulative ? "الجدول التكراري المتجمع الصاعد" : "جدول التوزيع التكراري"),
        rowHeaders: hasThirdCol ? [row0Hdr, row1Hdr, row2Hdr] : [row0Hdr, row1Hdr],
        hideTotalColumn: hasTotalRow || isCumulative,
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
