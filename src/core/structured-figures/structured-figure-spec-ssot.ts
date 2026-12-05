/**
 * @file structured-figure-spec-ssot.ts
 * @description العقد المركزي الوحيد (SSOT) لقوالب الرسوم الهندسية والبيانية والإحصائية والابتدائية المهيكلة (`[شكل: {...}]`).
 * يحدد القائمة المغلقة للقوالب المعتمدة وعقود البيانات الصارمة لكل قالب لمنع أي تخمين نصي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import type {
  GeometrySceneAngleSpec,
  GeometrySceneConstructionNode,
  GeometrySceneFigureSpec,
  GeometrySceneSegmentSpec,
  Solid3DFigureSpec,
} from "./structured-geometry-scene-spec-types";

export type {
  GeometrySceneAngleSpec,
  GeometrySceneConstructionNode,
  GeometrySceneFigureSpec,
  GeometrySceneSegmentSpec,
  Solid3DFigureSpec,
};

export const MODULE_ID_STRUCTURED_FIGURE_SPEC_SSOT =
  "structured_figure_spec_ssot" as const;

export const APPROVED_STRUCTURED_TEMPLATE_IDS = [
  "triangle",
  "quadrilateral",
  "circle",
  "parallel_transversal",
  "polygon_regular",
  "geometry_points",
  "geometry_scene",
  "solid_3d",
  "cartesian_graph",
  "number_line",
  "box_plot",
  "dot_plot",
  "bar_chart",
  "histogram",
  "pie_chart",
  "frequency_polygon",
  "stem_and_leaf",
  "frequency_table",
  "bar_model",
  "analog_clock",
  "fraction_model",
  "area_grid",
  "number_sets_venn",
] as const;

export type StructuredFigureTemplateId = (typeof APPROVED_STRUCTURED_TEMPLATE_IDS)[number];

export interface TriangleFigureSpec {
  readonly template: "triangle";
  readonly vertices?: readonly [string, string, string];
  readonly rightAt?: string;
  readonly sides?: Readonly<Record<string, number | string>>;
  readonly angles?: Readonly<Record<string, number | string>>;
  readonly equalSides?: readonly string[];
  readonly altitudeFrom?: string;
  readonly medianFrom?: string;
  readonly midsegment?: readonly [string, string];
  readonly parallelCut?: readonly [string, string];
  readonly bisectorFrom?: string;
  readonly exteriorAt?: string;
  readonly exteriorRayTip?: string;
  readonly constructions?: readonly GeometrySceneConstructionNode[];
  readonly extraSegments?: readonly GeometrySceneSegmentSpec[];
  readonly extraAngles?: readonly GeometrySceneAngleSpec[];
  readonly asked?: string;
  readonly title?: string;
}

export interface QuadrilateralFigureSpec {
  readonly template: "quadrilateral";
  readonly subtype: "rectangle" | "square" | "rhombus" | "parallelogram" | "trapezoid" | "general";
  readonly vertices?: readonly [string, string, string, string];
  readonly sides?: Readonly<Record<string, number | string>>;
  readonly angles?: Readonly<Record<string, number | string>>;
  readonly diagonals?: boolean;
  readonly diagonalPairs?: readonly string[];
  readonly intersection?: string;
  readonly extraSegmentPairs?: readonly (readonly [string, string])[];
  readonly constructions?: readonly GeometrySceneConstructionNode[];
  readonly extraSegments?: readonly GeometrySceneSegmentSpec[];
  readonly extraAngles?: readonly GeometrySceneAngleSpec[];
  readonly asked?: string;
  readonly title?: string;
}

export interface CircleFigureSpec {
  readonly template: "circle";
  readonly center?: string;
  readonly radius?: number | string;
  readonly radiusLabel?: string;
  readonly pointsOnCircle?: ReadonlyArray<{ readonly label: string; readonly angleDeg: number }>;
  readonly chords?: ReadonlyArray<readonly [string, string, (string | number)?]>;
  readonly tangents?: ReadonlyArray<{ readonly from: string; readonly to: string; readonly length?: string | number }>;
  readonly angles?: ReadonlyArray<{ readonly vertex: string; readonly arm1: string; readonly arm2: string; readonly label?: string; readonly right?: boolean }>;
  readonly constructions?: readonly GeometrySceneConstructionNode[];
  readonly extraSegments?: readonly GeometrySceneSegmentSpec[];
  readonly extraAngles?: readonly GeometrySceneAngleSpec[];
  readonly asked?: string;
  readonly title?: string;
}

export interface ParallelTransversalFigureSpec {
  readonly template: "parallel_transversal";
  readonly line1Labels?: readonly [string, string];
  readonly line2Labels?: readonly [string, string];
  readonly transversalLabels?: readonly [string, string];
  readonly intersectionLabels?: readonly [string, string];
  readonly givenAngleDeg: number;
  readonly givenPosition?: "top_right" | "top_left" | "bottom_right" | "bottom_left";
  readonly askedPosition?: string;
  readonly angleLabels?: Readonly<Record<string, string>>;
  readonly title?: string;
}

export interface PolygonRegularFigureSpec {
  readonly template: "polygon_regular";
  readonly sidesCount: number;
  readonly vertices?: readonly string[];
  readonly sideLength?: number | string;
  readonly interiorAngleLabel?: string;
  readonly exteriorRay?: string;
  readonly attachedSquare?: readonly string[];
  readonly extensions?: readonly (readonly [string, string, string])[];
  readonly angles?: Readonly<Record<string, number | string>>;
  readonly asked?: string;
  readonly title?: string;
}

export interface GeometryPointsFigureSpec {
  readonly template: "geometry_points";
  readonly points: Readonly<Record<string, readonly [number, number]>>;
  readonly segments: ReadonlyArray<{ readonly from: string; readonly to: string; readonly label?: string | number; readonly unit?: string; readonly ticks?: 1 | 2 | 3; readonly parallel?: 1 | 2; readonly dashed?: boolean; readonly ray?: boolean; readonly line?: boolean }>;
  readonly angles?: ReadonlyArray<{ readonly vertex: string; readonly arm1: string; readonly arm2: string; readonly label?: string; readonly degrees?: number; readonly right?: boolean; readonly reflex?: boolean; readonly arcCount?: 1 | 2 }>;
  readonly circles?: ReadonlyArray<{ readonly center: string; readonly radius: number; readonly dashed?: boolean }>;
  readonly polygons?: ReadonlyArray<readonly string[]>;
  readonly shaded?: ReadonlyArray<readonly string[]>;
  readonly title?: string;
}

export interface CartesianGraphFigureSpec {
  readonly template: "cartesian_graph";
  readonly xMin?: number;
  readonly xMax?: number;
  readonly yMin?: number;
  readonly yMax?: number;
  readonly functions?: ReadonlyArray<{ readonly kind: "linear" | "quadratic" | "absolute" | "horizontal_line" | "vertical_line"; readonly a?: number; readonly b?: number; readonly c?: number; readonly label?: string; readonly dashed?: boolean; readonly inequalityOp?: ">" | ">=" | "<" | "<="; readonly shadeHalfPlane?: "above" | "below" | "left" | "right" }>;
  readonly points?: ReadonlyArray<{ readonly x: number; readonly y: number; readonly label?: string; readonly style?: "solid" | "hollow" }>;
  readonly polygons?: ReadonlyArray<{ readonly vertices: ReadonlyArray<{ readonly x: number; readonly y: number; readonly label?: string }> }>;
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

export interface BoxPlotFigureSpec {
  readonly template: "box_plot";
  readonly min: number;
  readonly q1: number;
  readonly median: number;
  readonly q3: number;
  readonly max: number;
  readonly title?: string;
  readonly xLabel?: string;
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
}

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
  readonly leftLabel: string;
  readonly rightLabel: string;
  readonly leftOnly: readonly (string | number)[];
  readonly both: readonly (string | number)[];
  readonly rightOnly: readonly (string | number)[];
  readonly title?: string;
}

export interface NullStructuredFigureSpec {
  readonly template: null;
  readonly reason?: string;
}

export type StructuredFigureSpec =
  | TriangleFigureSpec
  | QuadrilateralFigureSpec
  | CircleFigureSpec
  | ParallelTransversalFigureSpec
  | PolygonRegularFigureSpec
  | GeometryPointsFigureSpec
  | GeometrySceneFigureSpec
  | Solid3DFigureSpec
  | CartesianGraphFigureSpec
  | NumberLineFigureSpec
  | BoxPlotFigureSpec
  | DotPlotFigureSpec
  | BarChartFigureSpec
  | HistogramFigureSpec
  | PieChartFigureSpec
  | FrequencyPolygonFigureSpec
  | StemAndLeafFigureSpec
  | FrequencyTableFigureSpec
  | BarModelFigureSpec
  | AnalogClockFigureSpec
  | FractionModelFigureSpec
  | AreaGridFigureSpec
  | NumberSetsVennFigureSpec
  | NullStructuredFigureSpec;
