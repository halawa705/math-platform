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
import type {
  CircleFigureSpec,
  DilationFigureSpec,
  PairedPolygonsFigureSpec,
  ParallelZigzagFigureSpec,
  PythagorasSquaresFigureSpec,
  TwoCirclesFigureSpec,
  VennDiagramFigureSpec,
} from "./structured-extended-geometry-spec-types";
import type {
  BarChartFigureSpec,
  BoxPlotFigureSpec,
  CartesianGraphFigureSpec,
  DotPlotFigureSpec,
  FrequencyPolygonFigureSpec,
  FrequencyTableFigureSpec,
  HistogramFigureSpec,
  NumberLineFigureSpec,
  PieChartFigureSpec,
  StemAndLeafFigureSpec,
} from "./structured-stats-and-cartesian-spec-types";

import {
  APPROVED_PRIMARY_STRUCTURED_TEMPLATE_IDS,
  type AnalogClockFigureSpec,
  type AreaGridFigureSpec,
  type AreaModelFigureSpec,
  type BalanceScaleFigureSpec,
  type BarModelFigureSpec,
  type DecimalGridFigureSpec,
  type DotArrayFigureSpec,
  type ElapsedTimeLineFigureSpec,
  type FactorTreeFigureSpec,
  type FractionModelFigureSpec,
  type MidpointRoundingFigureSpec,
  type NumberSetsVennFigureSpec,
  type PartialQuotientsFigureSpec,
  type PlaceValueTableFigureSpec,
  type PrimaryStructuredFigureSpec,
  type ProtractorAngleFigureSpec,
  type RulerMeasurementFigureSpec,
  type SolidNetFigureSpec,
  type ValueTableFigureSpec,
} from "./structured-primary-spec-types";

import {
  APPROVED_CURRICULUM_EXPANSION_TEMPLATE_IDS,
  type CircularSectorFigureSpec,
  type CompositeRectilinearFigureSpec,
  type CurriculumExpansionFigureSpec,
  type LinearProgrammingRegionFigureSpec,
  type VectorDiagramFigureSpec,
} from "./structured-curriculum-expansion-spec-types";

export type {
  CircularSectorFigureSpec,
  CompositeRectilinearFigureSpec,
  CurriculumExpansionFigureSpec,
  LinearProgrammingRegionFigureSpec,
  VectorDiagramFigureSpec,
  GeometrySceneAngleSpec, GeometrySceneConstructionNode, GeometrySceneFigureSpec, GeometrySceneSegmentSpec, Solid3DFigureSpec,
  CircleFigureSpec, DilationFigureSpec, PairedPolygonsFigureSpec, ParallelZigzagFigureSpec, PythagorasSquaresFigureSpec, TwoCirclesFigureSpec, VennDiagramFigureSpec,
  BarChartFigureSpec, BoxPlotFigureSpec, CartesianGraphFigureSpec, DotPlotFigureSpec, FrequencyPolygonFigureSpec,
  FrequencyTableFigureSpec, HistogramFigureSpec, NumberLineFigureSpec, PieChartFigureSpec, StemAndLeafFigureSpec,
  AnalogClockFigureSpec, AreaGridFigureSpec, AreaModelFigureSpec, BalanceScaleFigureSpec, BarModelFigureSpec,
  DecimalGridFigureSpec, DotArrayFigureSpec, ElapsedTimeLineFigureSpec, FactorTreeFigureSpec, FractionModelFigureSpec,
  MidpointRoundingFigureSpec, NumberSetsVennFigureSpec, PartialQuotientsFigureSpec, PlaceValueTableFigureSpec,
  PrimaryStructuredFigureSpec, ProtractorAngleFigureSpec, RulerMeasurementFigureSpec, SolidNetFigureSpec, ValueTableFigureSpec,
};

export const MODULE_ID_STRUCTURED_FIGURE_SPEC_SSOT =
  "structured_figure_spec_ssot" as const;

export const APPROVED_STRUCTURED_TEMPLATE_IDS = [
  "triangle",
  "quadrilateral",
  "circle",
  "two_circles",
  "paired_polygons",
  "dilation_figure",
  "parallel_transversal",
  "parallel_zigzag",
  "pythagoras_squares",
  "polygon_regular",
  "geometry_points",
  "geometry_scene",
  "solid_3d",
  "cartesian_graph",
  "number_line",
  "venn_diagram",
  "box_plot",
  "dot_plot",
  "bar_chart",
  "histogram",
  "pie_chart",
  "frequency_polygon",
  "stem_and_leaf",
  "frequency_table",
  ...APPROVED_CURRICULUM_EXPANSION_TEMPLATE_IDS,
  ...APPROVED_PRIMARY_STRUCTURED_TEMPLATE_IDS,
] as const;

export type StructuredFigureTemplateId = (typeof APPROVED_STRUCTURED_TEMPLATE_IDS)[number];

export interface TriangleFigureSpec {
  readonly template: "triangle";
  readonly vertices?: readonly [string, string, string];
  readonly rightAt?: string;
  readonly rightAngles?: readonly string[];
  readonly sides?: Readonly<Record<string, number | string>>;
  readonly angles?: Readonly<Record<string, number | string>>;
  readonly equalSides?: readonly string[];
  readonly equalSegmentGroups?: readonly (readonly string[])[];
  readonly parallelGroups?: readonly (readonly [string, string])[];
  readonly altitudeFrom?: string;
  readonly altitudeSpec?: { readonly from: string; readonly to?: string; readonly on?: string };
  readonly medianFrom?: string;
  readonly medianSpec?: { readonly from: string; readonly to: string; readonly midpointOf?: string };
  readonly medians?: readonly (readonly [string, string])[];
  readonly centroid?: string;
  readonly midpoints?: Readonly<Record<string, string>>;
  readonly pointsOnSides?: Readonly<Record<string, readonly string[]>>;
  readonly innerTriangle?: readonly [string, string, string];
  readonly innerPoint?: string;
  readonly midsegment?: readonly [string, string];
  readonly parallelCut?: readonly [string, string];
  readonly bisectorFrom?: string;
  readonly bisectorSpec?: { readonly from: string; readonly to?: string; readonly on?: string };
  readonly exteriorAt?: string;
  readonly exteriorRayTip?: string;
  readonly exteriorAngles?: Readonly<Record<string, string>>;
  readonly perimeterLabel?: string;
  readonly contextHintAr?: string;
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
  readonly rightAngles?: readonly string[];
  readonly diagonals?: boolean;
  readonly diagonalPairs?: readonly string[];
  readonly intersection?: string;
  readonly midpoints?: Readonly<Record<string, string>>;
  readonly innerQuad?: readonly [string, string, string, string];
  readonly pointsOnSides?: Readonly<Record<string, readonly string[]>>;
  readonly pointsOnDiagonals?: Readonly<Record<string, readonly string[]>>;
  readonly pointsOnSegments?: Readonly<Record<string, readonly string[]>>;
  readonly parallelGroups?: readonly (readonly [string, string])[];
  readonly equalSegmentGroups?: readonly (readonly string[])[];
  readonly equalAngles?: readonly string[];
  readonly contextHintAr?: string;
  readonly extraSegmentPairs?: readonly (readonly [string, string])[];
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
  readonly givenAngleDeg?: number;
  readonly givenPosition?: "top_right" | "top_left" | "bottom_right" | "bottom_left";
  readonly askedPosition?: string;
  readonly angleLabels?: Readonly<Record<string, string>>;
  readonly parallelLineLabels?: readonly string[];
  readonly transversals?: Readonly<Record<string, readonly string[]>>;
  readonly equalSegmentGroups?: readonly (readonly string[])[];
  readonly segmentLabels?: Readonly<Record<string, string>>;
  readonly asked?: string;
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

export interface NullStructuredFigureSpec {
  readonly template: null;
  readonly reason?: string;
}

export type StructuredFigureSpec =
  | TriangleFigureSpec
  | QuadrilateralFigureSpec
  | CircleFigureSpec
  | TwoCirclesFigureSpec
  | PairedPolygonsFigureSpec
  | DilationFigureSpec
  | ParallelTransversalFigureSpec
  | ParallelZigzagFigureSpec
  | PythagorasSquaresFigureSpec
  | PolygonRegularFigureSpec
  | GeometryPointsFigureSpec
  | GeometrySceneFigureSpec
  | Solid3DFigureSpec
  | CartesianGraphFigureSpec
  | NumberLineFigureSpec
  | VennDiagramFigureSpec
  | BoxPlotFigureSpec
  | DotPlotFigureSpec
  | BarChartFigureSpec
  | HistogramFigureSpec
  | PieChartFigureSpec
  | FrequencyPolygonFigureSpec
  | StemAndLeafFigureSpec
  | FrequencyTableFigureSpec
  | PrimaryStructuredFigureSpec
  | CurriculumExpansionFigureSpec
  | NullStructuredFigureSpec;
