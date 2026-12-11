/**
 * @file structured-primary-spec-types.ts
 * @description العقود المهيكلة الشاملة لجميع قوالب النماذج البصرية والأشكال في المرحلة الابتدائية (18 قالباً).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 190 سطراً).
 */

export const MODULE_ID_STRUCTURED_PRIMARY_SPEC_TYPES =
  "structured_primary_spec_types" as const;

export const APPROVED_PRIMARY_STRUCTURED_TEMPLATE_IDS = [
  "bar_model",
  "analog_clock",
  "fraction_model",
  "area_grid",
  "number_sets_venn",
  "balance_scale",
  "value_table",
  "factor_tree",
  "place_value_table",
  "decimal_grid",
  "dot_array",
  "midpoint_rounding",
  "elapsed_time_line",
  "area_model",
  "partial_quotients",
  "protractor_angle",
  "ruler_measurement",
  "meter_tape_measure",
  "stopwatch_timer",
  "distance_route_map",
  "tally_chart",
  "blank_bar_chart_grid",
  "large_number_line_arrows",
  "solid_net",
] as const;

export interface BarModelFigureSpec {
  readonly template: "bar_model";
  readonly whole: string | number;
  readonly parts: readonly (string | number)[];
  readonly title?: string;
}

export interface AnalogClockFigureSpec {
  readonly template: "analog_clock";
  readonly hour: number;
  readonly minute: number;
  readonly title?: string;
}

export interface FractionModelFigureSpec {
  readonly template: "fraction_model";
  readonly shape?: "strip" | "circle";
  readonly numerator: number;
  readonly denominator: number;
  readonly title?: string;
}

export interface AreaGridFigureSpec {
  readonly template: "area_grid";
  readonly rows: number;
  readonly cols: number;
  readonly title?: string;
}

export interface NumberSetsVennFigureSpec {
  readonly template: "number_sets_venn";
  readonly leftLabel?: string;
  readonly rightLabel?: string;
  readonly leftOnly?: readonly (string | number)[];
  readonly both?: readonly (string | number)[];
  readonly rightOnly?: readonly (string | number)[];
  readonly nested?: boolean;
  readonly layers?: readonly string[];
  readonly title?: string;
}

export interface BalanceScalePanFigureSpec {
  readonly varCount?: number;
  readonly varSymbol?: string;
  readonly unitSquares?: number;
  readonly constant?: string | number;
}

export interface BalanceScaleFigureSpec {
  readonly template: "balance_scale";
  readonly left: BalanceScalePanFigureSpec;
  readonly right: BalanceScalePanFigureSpec;
  readonly title?: string;
}

export interface ValueTableFigureSpec {
  readonly template: "value_table";
  readonly xLabel?: string;
  readonly yLabel?: string;
  readonly xValues: readonly (string | number)[];
  readonly yValues: readonly (string | number)[];
  readonly title?: string;
}

export interface FactorTreeFigureSpec {
  readonly template: "factor_tree";
  readonly number: number;
  readonly title?: string;
}

export interface PlaceValueTableFigureSpec {
  readonly template: "place_value_table";
  readonly number: string | number;
  readonly title?: string;
}

export interface DecimalGridFigureSpec {
  readonly template: "decimal_grid";
  readonly mode?: "hundred_grid" | "tenths_bar";
  readonly decimalValue?: number;
  readonly shadedCount?: number;
  readonly title?: string;
}

export interface DotArrayFigureSpec {
  readonly template: "dot_array";
  readonly rows: number;
  readonly cols: number;
  readonly splitCols?: readonly [number, number];
  readonly title?: string;
}

export interface MidpointRoundingFigureSpec {
  readonly template: "midpoint_rounding";
  readonly lowerBound: number;
  readonly targetValue: number;
  readonly upperBound: number;
  readonly title?: string;
}

export interface ElapsedTimeLineFigureSpec {
  readonly template: "elapsed_time_line";
  readonly startTime: string;
  readonly endTime: string;
  readonly startPeriodAr?: string;
  readonly endPeriodAr?: string;
  readonly jumpLabel?: string;
  readonly title?: string;
}

export interface AreaModelFigureSpec {
  readonly template: "area_model";
  readonly operation?: "multiplication" | "division";
  readonly topParts?: readonly (string | number)[];
  readonly leftParts?: readonly (string | number)[];
  readonly cells?: ReadonlyArray<readonly (string | number)[]>;
  readonly divisor?: string | number;
  readonly topQuotients?: readonly (string | number)[];
  readonly innerDividends?: readonly (string | number)[];
  readonly remainder?: string | number;
  readonly title?: string;
}

export interface PartialQuotientsFigureSpec {
  readonly template: "partial_quotients";
  readonly dividend: string | number;
  readonly divisor: string | number;
  readonly steps: ReadonlyArray<{
    readonly partialQuotient: string | number;
    readonly subtracted?: string | number;
    readonly remainderAfter?: string | number;
  }>;
  readonly finalRemainder?: string | number;
  readonly title?: string;
}

export interface ProtractorAngleFigureSpec {
  readonly template: "protractor_angle";
  readonly angleDeg: number;
  readonly startDeg?: number;
  readonly showMeasurement?: boolean;
  readonly vertexLabel?: string;
  readonly arm1Label?: string;
  readonly arm2Label?: string;
  readonly title?: string;
}

export interface RulerMeasurementFigureSpec {
  readonly template: "ruler_measurement";
  readonly maxCm?: number;
  readonly startCm?: number;
  readonly endCm: number;
  readonly objectLabel?: string;
  readonly showLengthLabel?: boolean;
  readonly unit?: "سم" | "مم";
  readonly title?: string;
}

export interface MeterTapeMeasureFigureSpec {
  readonly template: "meter_tape_measure";
  readonly meters?: number | string;
  readonly cm?: number | string;
  readonly totalCm?: number | string;
  readonly anchorMeter?: number | string;
  readonly spanCm?: number;
  readonly arrowColor?: string;
  readonly showAnswerLabel?: boolean;
  readonly title?: string;
}

export interface StopwatchTimerFigureSpec {
  readonly template: "stopwatch_timer";
  readonly mode?: "analog" | "digital";
  readonly seconds: number | string;
  readonly minutes?: number | string;
  readonly showAnswerLabel?: boolean;
  readonly title?: string;
}

export interface DistanceRouteMapFigureSpec {
  readonly template: "distance_route_map";
  readonly startLabel?: string;
  readonly endLabel?: string;
  readonly leg1Label: string;
  readonly leg2Label: string;
  readonly directLabel: string;
  readonly title?: string;
}

export interface TallyChartFigureSpec {
  readonly template: "tally_chart";
  readonly rows: ReadonlyArray<{ readonly label: string; readonly count: number }>;
  readonly categoryHeaderAr?: string;
  readonly tallyHeaderAr?: string;
  readonly includeEmptyCountTable?: boolean;
  readonly title?: string;
}

export interface BlankBarChartGridFigureSpec {
  readonly template: "blank_bar_chart_grid";
  readonly categories: readonly string[];
  readonly maxScale?: number;
  readonly rowsCount?: number;
  readonly showTitleBracket?: boolean;
  readonly showUnitParens?: boolean;
  readonly showBlankScaleBoxes?: boolean;
  readonly title?: string;
}

export interface LargeNumberLineArrowsFigureSpec {
  readonly template: "large_number_line_arrows";
  readonly start: number | string;
  readonly end: number | string;
  readonly ticksCount?: number;
  readonly pointers: ReadonlyArray<{ readonly label: string; readonly value?: number | string; readonly tickIndex?: number }>;
  readonly title?: string;
}

export interface SolidNetFigureSpec {
  readonly template: "solid_net";
  readonly solid: "cube" | "cuboid" | "square_pyramid" | "triangular_prism";
  readonly length?: number | string;
  readonly width?: number | string;
  readonly height?: number | string;
  readonly side?: number | string;
  readonly base?: number | string;
  readonly slantHeight?: number | string;
  readonly unit?: string;
  readonly title?: string;
}

export type PrimaryStructuredFigureSpec =
  | BarModelFigureSpec
  | AnalogClockFigureSpec
  | FractionModelFigureSpec
  | AreaGridFigureSpec
  | NumberSetsVennFigureSpec
  | BalanceScaleFigureSpec
  | ValueTableFigureSpec
  | FactorTreeFigureSpec
  | PlaceValueTableFigureSpec
  | DecimalGridFigureSpec
  | DotArrayFigureSpec
  | MidpointRoundingFigureSpec
  | ElapsedTimeLineFigureSpec
  | AreaModelFigureSpec
  | PartialQuotientsFigureSpec
  | ProtractorAngleFigureSpec
  | RulerMeasurementFigureSpec
  | MeterTapeMeasureFigureSpec
  | StopwatchTimerFigureSpec
  | DistanceRouteMapFigureSpec
  | TallyChartFigureSpec
  | BlankBarChartGridFigureSpec
  | LargeNumberLineArrowsFigureSpec
  | SolidNetFigureSpec;
