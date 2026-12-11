/**
 * @file structured-primary-extended-builder.ts
 * @description المنسق الموسّع لـ 13 قالباً إضافياً في المرحلة الابتدائية (الميزان، جدول القيم، الشجرة، القيمة المكانية،
 * شبكة المائة، المصفوفة، نقطة المنتصف، الوقت المنقضي، نموذج المساحة، التجزئة، المنقلة، المسطرة، وشبكة المجسمات).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import type { CanonicalGeometryFigureIR, PrimaryVisualModelsBranchId } from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT, type MathNotationLanguage, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { renderMathBalanceScaleSvg, type BalanceScalePanSpec } from "../geometry-engine/elementary-visuals/math-balance-scale-svg-builder";
import { renderMathValueTableSvg } from "../geometry-engine/elementary-visuals/math-value-table-svg-builder";
import { renderMathFactorTreeSVG } from "../geometry-engine/elementary-visuals/math-factor-tree-svg-builder";
import { renderMathPlaceValueTableSVG } from "../geometry-engine/elementary-visuals/math-place-value-table-builder";
import { renderMathDecimalGridSVG } from "../geometry-engine/elementary-visuals/math-decimal-grid-svg-builder";
import { renderMathDotArraySVG } from "../geometry-engine/elementary-visuals/math-dot-array-svg-builder";
import { renderMathMidpointRoundingSVG } from "../geometry-engine/elementary-visuals/math-midpoint-rounding-svg-builder";
import { renderElapsedTimeNumberLineSvg } from "../geometry-engine/elementary-visuals/math-elapsed-time-number-line-svg-builder";
import { renderMathProtractorAngleSvg } from "../geometry-engine/elementary-visuals/math-protractor-angle-svg-builder";
import { renderMathRulerMeasurementSvg } from "../geometry-engine/elementary-visuals/math-ruler-measurement-svg-builder";
import { renderMathMeterTapeMeasureSvg } from "../geometry-engine/elementary-visuals/math-meter-tape-measure-svg-builder";
import { renderMathStopwatchTimerSvg } from "../geometry-engine/elementary-visuals/math-stopwatch-timer-svg-builder";
import { renderMathDistanceRouteMapSvg } from "../geometry-engine/elementary-visuals/math-distance-route-map-svg-builder";
import { renderMathTallyChartSvg } from "../geometry-engine/elementary-visuals/math-tally-chart-svg-builder";
import { renderMathBlankBarChartGridSvg } from "../geometry-engine/elementary-visuals/math-blank-bar-chart-grid-svg-builder";
import { renderMathLargeNumberLineArrowsSvg } from "../geometry-engine/elementary-visuals/math-large-number-line-arrows-svg-builder";
import { renderMathSolidNetSvg } from "../geometry-engine/elementary-visuals/math-solid-net-svg-builder";
import { renderAreaModelToSvg } from "../geometry-engine/arithmetic-area-model/area-model-arithmetic-svg-builder";
import { renderPartialQuotientsDivisionToSvg } from "../geometry-engine/arithmetic-area-model/partial-quotients-division-svg-builder";
import type { StructuredFigureSpec } from "./structured-figure-spec-ssot";
import type { BalanceScalePanFigureSpec } from "./structured-primary-spec-types";

export const MODULE_ID_STRUCTURED_PRIMARY_EXTENDED_BUILDER =
  "structured_primary_extended_builder" as const;

function wrapExtendedPrimaryIR(
  figureId: string,
  titleArabic: string,
  rawSvgMarkup: string,
  notationLanguage: MathNotationLanguage,
  branchId: PrimaryVisualModelsBranchId = "primary_bar_model"
): CanonicalGeometryFigureIR {
  return {
    figureId,
    familyId: "primary_visual_models_family",
    branchId,
    titleArabic,
    notationLanguage,
    vertices: [],
    segments: [],
    angles: [],
    rawSvgMarkup,
  };
}

function toScalePan(pan: BalanceScalePanFigureSpec): BalanceScalePanSpec {
  return {
    varCount: Math.max(0, Math.round(pan?.varCount ?? 0)),
    varSymbol: pan?.varSymbol?.trim() || "x",
    unitSquareCount: pan?.unitSquares !== undefined ? Math.max(0, Math.round(pan.unitSquares)) : undefined,
    constLabel: pan?.constant !== undefined ? String(pan.constant) : undefined,
  };
}

function toNumericOrNull(raw: string): number | null {
  const clean = toWesternNumeralsSSOT(raw).replace(/,/g, "").trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

export function buildExtendedStructuredPrimaryFigure(
  spec: StructuredFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  numeralMode: NumeralDisplayMode = "western"
): CanonicalGeometryFigureIR | undefined {
  switch (spec.template) {
    case "balance_scale":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "ميزان الكفتين المتزن",
        renderMathBalanceScaleSvg(toScalePan(spec.left), toScalePan(spec.right), numeralMode),
        notationLanguage
      );

    case "value_table":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "جدول القيم",
        renderMathValueTableSvg({
          xLabel: spec.xLabel || "x", yLabel: spec.yLabel || "y",
          xValues: spec.xValues.map(String), yValues: spec.yValues.map(String),
        }, numeralMode),
        notationLanguage
      );

    case "factor_tree":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "شجرة العوامل الأولية",
        renderMathFactorTreeSVG({ numbers: [spec.number], numeralMode, title: spec.title }),
        notationLanguage
      );

    case "place_value_table":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "جدول القيمة المكانية",
        renderMathPlaceValueTableSVG({ numberValue: spec.number, numeralMode, title: spec.title }),
        notationLanguage
      );

    case "decimal_grid":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || (spec.mode === "tenths_bar" ? "شريط الأجزاء من عشرة" : "شبكة المائة العشرية"),
        renderMathDecimalGridSVG({
          type: spec.mode ?? "hundred_grid",
          decimalValue: spec.decimalValue, shadedCount: spec.shadedCount,
          numeralMode, title: spec.title,
        }),
        notationLanguage
      );

    case "dot_array":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "مصفوفة النقاط",
        renderMathDotArraySVG({ rows: spec.rows, cols: spec.cols, splitCols: spec.splitCols, numeralMode }),
        notationLanguage
      );

    case "midpoint_rounding":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "نقطة المنتصف للتقريب",
        renderMathMidpointRoundingSVG({
          lowerBound: spec.lowerBound, targetValue: spec.targetValue, upperBound: spec.upperBound, numeralMode,
        }),
        notationLanguage
      );

    case "elapsed_time_line":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "خط أعداد الوقت المنقضي",
        renderElapsedTimeNumberLineSvg({
          startTime: spec.startTime, endTime: spec.endTime,
          startPeriodAr: spec.startPeriodAr, endPeriodAr: spec.endPeriodAr, jumpLabel: spec.jumpLabel,
        }, numeralMode),
        notationLanguage
      );

    case "area_model": {
      if (spec.operation === "division") {
        const topQuotients = (spec.topQuotients ?? []).map(String);
        const divisorStr = String(spec.divisor ?? "1");
        const dNum = toNumericOrNull(divisorStr);
        const cellProducts = (spec.innerDividends ?? topQuotients.map((q) => {
          const qn = toNumericOrNull(q);
          return qn !== null && dNum !== null ? String(Number((qn * dNum).toFixed(4))) : "؟";
        })).map(String);
        const svg = renderAreaModelToSvg({
          kind: "division", divisor: divisorStr, topQuotients, cellProducts,
          finalRemainder: spec.remainder !== undefined ? String(spec.remainder) : undefined,
        }, { numeralMode, notationLanguage });
        return wrapExtendedPrimaryIR(figureId, spec.title || "نموذج مساحة المستطيل للقسمة", svg, notationLanguage);
      }
      const topColumns = (spec.topParts ?? []).map(String);
      const sideRows = (spec.leftParts ?? []).map(String);
      const cellValues = sideRows.map((rVal, rIdx) => topColumns.map((cVal, cIdx) => {
        const explicit = spec.cells?.[rIdx]?.[cIdx];
        if (explicit !== undefined) return String(explicit);
        const rn = toNumericOrNull(rVal);
        const cn = toNumericOrNull(cVal);
        return rn !== null && cn !== null ? String(Number((rn * cn).toFixed(4))) : "؟";
      }));
      const svg = renderAreaModelToSvg({ kind: "multiplication", topColumns, sideRows, cellValues }, { numeralMode, notationLanguage });
      return wrapExtendedPrimaryIR(figureId, spec.title || "نموذج مساحة المستطيل للضرب", svg, notationLanguage);
    }

    case "partial_quotients": {
      const svg = renderPartialQuotientsDivisionToSvg({
        dividend: String(spec.dividend), divisor: String(spec.divisor),
        steps: spec.steps.map((s) => ({
          partialQuotient: String(s.partialQuotient),
          subtracted: s.subtracted !== undefined ? String(s.subtracted) : undefined,
          remainderAfter: s.remainderAfter !== undefined ? String(s.remainderAfter) : undefined,
        })),
        finalRemainder: spec.finalRemainder !== undefined ? String(spec.finalRemainder) : undefined,
      }, { numeralMode, notationLanguage });
      return wrapExtendedPrimaryIR(figureId, spec.title || "خوارزمية القسمة بالتجزئة", svg, notationLanguage);
    }

    case "protractor_angle":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "قياس الزاوية بالمنقلة",
        renderMathProtractorAngleSvg({ ...spec, numeralMode }),
        notationLanguage
      );

    case "ruler_measurement":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "القياس بالمسطرة المدرجة",
        renderMathRulerMeasurementSvg({ ...spec, numeralMode }),
        notationLanguage
      );

    case "meter_tape_measure":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "شريط قياس المتر بالسهم",
        renderMathMeterTapeMeasureSvg(spec, numeralMode),
        notationLanguage
      );

    case "stopwatch_timer":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "ساعة الإيقاف",
        renderMathStopwatchTimerSvg(spec, numeralMode),
        notationLanguage
      );

    case "distance_route_map":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "خريطة المسافة وأقصر مسافة",
        renderMathDistanceRouteMapSvg(spec, numeralMode),
        notationLanguage
      );

    case "tally_chart":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "جدول علامات العدّ",
        renderMathTallyChartSvg(spec, numeralMode),
        notationLanguage
      );

    case "blank_bar_chart_grid":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "شبكة الأعمدة البيانية للرسم",
        renderMathBlankBarChartGridSvg(spec, numeralMode),
        notationLanguage
      );

    case "large_number_line_arrows":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "خط الأعداد الكبيرة",
        renderMathLargeNumberLineArrowsSvg(spec, numeralMode),
        notationLanguage
      );

    case "solid_net":
      return wrapExtendedPrimaryIR(
        figureId, spec.title || "شبكة المجسم",
        renderMathSolidNetSvg({ ...spec, numeralMode }),
        notationLanguage
      );

    default:
      return undefined;
  }
}
