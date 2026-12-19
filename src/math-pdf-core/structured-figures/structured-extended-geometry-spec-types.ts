/**
 * @file structured-extended-geometry-spec-types.ts
 * @description عقود المواصفات المهيكلة الموسعة (SSOT فرعي): الدائرة الكاملة، الدائرتان بجميع حالاتهما،
 * المضلعان المتطابقان/المتشابهان، التمدد الهندسي، التوازي المتعرج، مربعات فيثاغورس، ومخطط فن للمجموعات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type {
  GeometrySceneAngleSpec,
  GeometrySceneConstructionNode,
  GeometrySceneSegmentSpec,
} from "./structured-geometry-scene-spec-types";

export const MODULE_ID_STRUCTURED_EXTENDED_GEOMETRY_SPEC_TYPES =
  "structured_extended_geometry_spec_types" as const;

export interface CirclePointOnRimSpec {
  readonly label: string;
  readonly angleDeg?: number;
}

export interface CirclePerpToChordSpec {
  readonly chord: readonly [string, string];
  readonly foot?: string;
  readonly lengthLabel?: string | number;
  readonly equalHalfTicks?: boolean;
}

export interface CircleExternalTangentsSpec {
  readonly point: string;
  readonly touchPoints?: readonly [string, string];
  readonly distanceFactor?: number;
  readonly tangentLengthLabel?: string | number;
  readonly drawRadii?: boolean;
  readonly drawCenterLine?: boolean;
  readonly drawChordOfContact?: boolean;
  readonly apexAngleLabel?: string;
}

export interface CircleSecantSpec {
  readonly externalPoint: string;
  readonly nearPoint: string;
  readonly farPoint: string;
  readonly externalLength?: string | number;
  readonly chordLength?: string | number;
}

export interface CircleInscribedPolygonSpec {
  readonly vertices: readonly string[];
  readonly angles?: Readonly<Record<string, string | number>>;
  readonly sides?: Readonly<Record<string, string | number>>;
  readonly diagonals?: boolean;
  readonly exteriorRay?: {
    readonly from: string;
    readonly through: string;
    readonly tip?: string;
    readonly angleLabel?: string;
  };
}

export interface CircleFigureSpec {
  readonly template: "circle";
  readonly center?: string;
  readonly radius?: number | string;
  readonly radiusLabel?: string;
  readonly pointsOnCircle?: ReadonlyArray<CirclePointOnRimSpec | string>;
  readonly diameters?: ReadonlyArray<readonly [string, string, (string | number)?]>;
  readonly chords?: ReadonlyArray<readonly [string, string, (string | number)?]>;
  readonly chordIntersectionLabel?: string;
  readonly perpToChords?: readonly CirclePerpToChordSpec[];
  readonly tangents?: ReadonlyArray<{
    readonly from: string;
    readonly to: string;
    readonly length?: string | number;
    readonly drawRadius?: boolean;
  }>;
  readonly externalTangents?: CircleExternalTangentsSpec;
  readonly secants?: readonly CircleSecantSpec[];
  readonly inscribedPolygon?: CircleInscribedPolygonSpec;
  readonly concentricRadii?: ReadonlyArray<number | { readonly radius: number; readonly label?: string }>;
  readonly angles?: ReadonlyArray<{
    readonly vertex: string;
    readonly arm1: string;
    readonly arm2: string;
    readonly label?: string;
    readonly right?: boolean;
  }>;
  readonly constructions?: readonly GeometrySceneConstructionNode[];
  readonly extraSegments?: readonly GeometrySceneSegmentSpec[];
  readonly extraAngles?: readonly GeometrySceneAngleSpec[];
  readonly asked?: string;
  readonly title?: string;
}

export type TwoCirclesRelationKind =
  | "disjoint_external"
  | "tangent_external"
  | "intersecting"
  | "tangent_internal"
  | "disjoint_internal"
  | "concentric";

export interface TwoCirclesCommonTangentSpec {
  readonly kind: "external_top" | "external_bottom" | "internal_1" | "internal_2" | "at_tangency";
  readonly points?: readonly [string, string];
  readonly label?: string | number;
}

export interface TwoCirclesFigureSpec {
  readonly template: "two_circles";
  readonly relation: TwoCirclesRelationKind;
  readonly center1?: string;
  readonly center2?: string;
  readonly radius1?: number;
  readonly radius2?: number;
  readonly radius1Label?: string | number;
  readonly radius2Label?: string | number;
  readonly centersDistanceLabel?: string | number;
  readonly drawLineOfCenters?: boolean;
  readonly intersectionPoints?: readonly [string, string];
  readonly drawCommonChord?: boolean;
  readonly chordMidpointLabel?: string;
  readonly commonChordLabel?: string | number;
  readonly tangencyPoint?: string;
  readonly commonTangents?: readonly TwoCirclesCommonTangentSpec[];
  readonly shade?: "none" | "intersection" | "union" | "circle1_only" | "circle2_only";
  readonly asked?: string;
  readonly title?: string;
}

export interface PairedPolygonsFigureSpec {
  readonly template: "paired_polygons";
  readonly mode?: "congruent" | "similar";
  readonly shape?: "triangle" | "quadrilateral";
  readonly quadSubtype?: "trapezoid" | "rectangle" | "rhombus" | "parallelogram" | "square" | "general";
  readonly leftVertices?: readonly string[];
  readonly rightVertices?: readonly string[];
  readonly scaleRatio?: number;
  readonly rightAtLeft?: string;
  readonly rightAtRight?: string;
  readonly leftSides?: Readonly<Record<string, string | number>>;
  readonly rightSides?: Readonly<Record<string, string | number>>;
  readonly leftAngles?: Readonly<Record<string, string | number>>;
  readonly rightAngles?: Readonly<Record<string, string | number>>;
  readonly matchingSideTicks?: ReadonlyArray<readonly [string, string]>;
  readonly matchingAngleArcs?: ReadonlyArray<readonly [string, string]>;
  readonly asked?: string;
  readonly title?: string;
}

export interface DilationFigureSpec {
  readonly template: "dilation_figure";
  readonly center?: string;
  readonly centerMode?: "external" | "shared_vertex" | "interior";
  readonly scaleFactor?: number;
  readonly originalVertices?: readonly string[];
  readonly imageVertices?: readonly string[];
  readonly originalSides?: Readonly<Record<string, string | number>>;
  readonly imageSides?: Readonly<Record<string, string | number>>;
  readonly rayLabels?: Readonly<Record<string, string | number>>;
  readonly asked?: string;
  readonly title?: string;
}

export interface ParallelZigzagFigureSpec {
  readonly template: "parallel_zigzag";
  readonly topLabels?: readonly [string, string];
  readonly bottomLabels?: readonly [string, string];
  readonly middleVertex?: string;
  readonly drawMiddleParallel?: boolean;
  readonly middleLineEnd?: string;
  readonly topAngle?: string | number;
  readonly middleAngle?: string | number;
  readonly bottomAngle?: string | number;
  readonly reflexMiddle?: boolean;
  readonly asked?: string;
  readonly title?: string;
}

export interface PythagorasSquaresFigureSpec {
  readonly template: "pythagoras_squares";
  readonly vertices?: readonly [string, string, string];
  readonly rightAt?: string;
  readonly leg1?: number;
  readonly leg2?: number;
  readonly areaLabels?: Readonly<Record<string, string | number>>;
  readonly sideLabels?: Readonly<Record<string, string | number>>;
  readonly title?: string;
}

export interface VennDiagramFigureSpec {
  readonly template: "venn_diagram";
  readonly setsCount?: 1 | 2 | 3;
  readonly relation?: "intersecting" | "disjoint" | "subset";
  readonly setLabels?: readonly string[];
  readonly universalLabel?: string;
  readonly regions?: Readonly<Record<string, string | readonly (string | number)[]>>;
  readonly shade?: "none" | "intersection" | "union" | "left_only" | "right_only" | "complement";
  readonly title?: string;
}
