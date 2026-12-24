/**
 * @file structured-stats-and-cartesian-spec-types.ts
 * @description عقود المواصفات المهيكلة للرسوم الإحصائية الثمانية والمستوى الإحداثي وخط الأعداد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 سطراً).
 */

import type {
  DomainIntervalSpec,
  PiecewiseBranchSpec,
} from "../ssot/cartesian-graph-spec-ssot";

export const MODULE_ID_STRUCTURED_STATS_AND_CARTESIAN_SPEC_TYPES =
  "structured_stats_and_cartesian_spec_types" as const;

export interface CartesianGraphFigureSpec {
  readonly template: "cartesian_graph";
  readonly xMin?: number;
  readonly xMax?: number;
  readonly yMin?: number;
  readonly yMax?: number;
  readonly xStep?: number;
  readonly yStep?: number;
  readonly xLabel?: string;
  readonly yLabel?: string;
  readonly functions?: ReadonlyArray<{ readonly kind: "linear" | "quadratic" | "absolute" | "horizontal_line" | "vertical_line" | "piecewise"; readonly a?: number; readonly b?: number; readonly c?: number; readonly label?: string; readonly dashed?: boolean; readonly inequalityOp?: ">" | ">=" | "<" | "<="; readonly shadeHalfPlane?: "above" | "below" | "left" | "right"; readonly domain?: DomainIntervalSpec; readonly branches?: readonly PiecewiseBranchSpec[] }>;
  readonly points?: ReadonlyArray<{ readonly x: number; readonly y: number; readonly label?: string; readonly style?: "solid" | "hollow"; readonly hideCoordinates?: boolean }>;
  readonly polygons?: ReadonlyArray<{ readonly vertices: ReadonlyArray<{ readonly x: number; readonly y: number; readonly label?: string }> }>;
  readonly inclinationAngle?: { readonly degrees?: number; readonly label?: string; readonly xIntercept?: number };
  readonly projections?: ReadonlyArray<{ readonly point: readonly [number, number]; readonly label?: string; readonly axis: "x" | "y" | "both"; readonly footLabel?: string }>;
  readonly title?: string;
}

export interface NumberLineFigureSpec {
  readonly template: "number_line";
  readonly min: number;
  readonly max: number;
  readonly step?: number;
  readonly intervals?: ReadonlyArray<{ readonly from?: number; readonly to?: number; readonly fromClosed?: boolean; readonly toClosed?: boolean }>;
  readonly points?: ReadonlyArray<{ readonly value: number; readonly label?: string; readonly style?: "solid" | "hollow" }>;
  readonly title?: string;
}

export interface BoxPlotSeriesSpec {
  readonly min: number;
  readonly q1: number;
  readonly median: number;
  readonly q3: number;
  readonly max: number;
  readonly label?: string;
  readonly minLabel?: string;
  readonly q1Label?: string;
  readonly medianLabel?: string;
  readonly q3Label?: string;
  readonly maxLabel?: string;
}

export interface BoxPlotFigureSpec extends BoxPlotSeriesSpec {
  readonly template: "box_plot";
  readonly title?: string;
  readonly xLabel?: string;
  readonly series2?: BoxPlotSeriesSpec;
}

export interface DotPlotFigureSpec {
  readonly template: "dot_plot";
  readonly values?: readonly number[];
  readonly counts?: Readonly<Record<string, number>>;
  readonly title?: string;
  readonly xLabel?: string;
}

export interface BarChartFigureSpec {
  readonly template: "bar_chart";
  readonly categories: readonly string[];
  readonly values: readonly number[];
  readonly series2Values?: readonly number[];
  readonly series1Label?: string;
  readonly series2Label?: string;
  readonly yMin?: number;
  readonly title?: string;
  readonly yLabel?: string;
}

export interface HistogramFigureSpec {
  readonly template: "histogram";
  readonly bins: ReadonlyArray<{ readonly label: string; readonly frequency: number }>;
  readonly showModeCross?: boolean;
  readonly title?: string;
  readonly xLabel?: string;
  readonly yLabel?: string;
}

export interface PieChartFigureSpec {
  readonly template: "pie_chart";
  readonly slices: ReadonlyArray<{ readonly label: string; readonly value: number; readonly angleDeg?: number }>;
  readonly title?: string;
}

export interface FrequencyPolygonFigureSpec {
  readonly template: "frequency_polygon";
  readonly bins: ReadonlyArray<{ readonly label?: string; readonly midpoint?: number; readonly frequency: number }>;
  readonly mode?: "polygon" | "curve" | "ogive_asc" | "ogive_desc";
  readonly medianLookup?: boolean;
  readonly title?: string;
}

export interface StemAndLeafFigureSpec {
  readonly template: "stem_and_leaf";
  readonly rows: ReadonlyArray<{ readonly stem: number | string; readonly leaves: readonly (number | string)[] }>;
  readonly key?: string;
  readonly title?: string;
}

export interface FrequencyTableFigureSpec {
  readonly template: "frequency_table";
  readonly headers: readonly string[];
  readonly rows: ReadonlyArray<readonly (string | number)[]>;
  readonly title?: string;
  readonly total?: number | string;
  readonly hideTotal?: boolean;
}
