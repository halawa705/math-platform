/**
 * @file structured-geometry-scene-spec-types.ts
 * @description عقود البيانات التركيبية المفتوحة لـ «بطاقة هوية الشكل الهندسي» (`geometry_scene`)
 * والمجسمات ثلاثية الأبعاد (`solid_3d`) وعلاقات الإنشاء الهندسي الحتمية (`constructions`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطراً).
 */

export const MODULE_ID_STRUCTURED_GEOMETRY_SCENE_SPEC_TYPES =
  "structured_geometry_scene_spec_types" as const;

export type GeometrySceneConstructionNode =
  | { readonly op: "midpoint"; readonly id: string; readonly from: string; readonly to: string }
  | { readonly op: "point_on_segment" | "ratio_on_segment"; readonly id: string; readonly from: string; readonly to: string; readonly ratio?: number }
  | { readonly op: "extend_ray"; readonly id: string; readonly from: string; readonly through: string; readonly distance?: number; readonly scale?: number; readonly ratio?: number }
  | { readonly op: "foot_perpendicular"; readonly id: string; readonly from: string; readonly lineA?: string; readonly lineB?: string; readonly line?: readonly [string, string] }
  | { readonly op: "perp_offset"; readonly id: string; readonly from: string; readonly alongA?: string; readonly alongB?: string; readonly line?: readonly [string, string]; readonly distance?: number; readonly side?: 1 | -1 }
  | { readonly op: "point_on_circle"; readonly id: string; readonly center: string; readonly radius: number; readonly angleDeg: number }
  | { readonly op: "intersect_lines"; readonly id: string; readonly a1: string; readonly a2: string; readonly b1: string; readonly b2: string }
  | {
      readonly op: "parallel_point";
      readonly id: string;
      readonly origin?: string;
      readonly from?: string;
      readonly vecFrom?: string;
      readonly vecTo?: string;
      readonly parallelTo?: readonly [string, string];
      readonly along?: readonly [string, string];
      readonly scale?: number;
      readonly dist?: number;
      readonly distance?: number;
    }
  | { readonly op: "tangent_points"; readonly ids: readonly [string, string]; readonly from: string; readonly center: string; readonly radius: number }
  | { readonly op: "bisector_point"; readonly id: string; readonly vertex: string; readonly arm1: string; readonly arm2: string; readonly distance?: number; readonly toOppositeSegment?: boolean }
  | { readonly op: "equilateral_apex"; readonly id: string; readonly baseA: string; readonly baseB: string; readonly flip?: boolean }
  | { readonly op: "reflect_point"; readonly id: string; readonly source: string; readonly axisA: string; readonly axisB: string }
  | { readonly op: "translate_point"; readonly id: string; readonly source: string; readonly dx: number; readonly dy: number }
  | { readonly op: "rotate_point"; readonly id: string; readonly source: string; readonly center: string; readonly angleDeg: number };

export interface GeometrySceneSegmentSpec {
  readonly from: string;
  readonly to: string;
  readonly label?: string | number;
  readonly unit?: string;
  readonly ticks?: 1 | 2 | 3;
  readonly parallel?: 1 | 2;
  readonly dashed?: boolean;
  readonly dotted?: boolean;
  readonly ray?: boolean;
  readonly line?: boolean;
}

export interface GeometrySceneAngleSpec {
  readonly vertex: string;
  readonly arm1: string;
  readonly arm2: string;
  readonly label?: string;
  readonly degrees?: number;
  readonly right?: boolean;
  readonly reflex?: boolean;
  readonly arcCount?: 1 | 2;
  readonly mark?: "arc" | "dot" | "cross";
}

export interface GeometrySceneCircleSpec {
  readonly center: string;
  readonly radius: number;
  readonly dashed?: boolean;
  readonly fill?: string;
}

export interface GeometrySceneArcSpec {
  readonly center: string;
  readonly radius: number;
  readonly startDeg: number;
  readonly endDeg: number;
  readonly label?: string;
  readonly dashed?: boolean;
}

export type GeometrySceneShadedSpec =
  | readonly string[]
  | {
      readonly vertices: readonly string[];
      readonly label?: string;
      readonly style?: "solid_tint" | "diagonal_hatch";
    };

export interface GeometrySceneBadgeSpec {
  readonly text: string;
  readonly at: readonly [number, number] | string;
  readonly kind?: "perimeter" | "area" | "generic";
}

export type GeometrySceneBaseSeedSpec =
  | {
      readonly shape: "triangle";
      readonly vertices?: readonly [string, string, string];
      readonly rightAt?: string;
      readonly sides?: Readonly<Record<string, number | string>>;
      readonly angles?: Readonly<Record<string, number | string>>;
      readonly equalSides?: readonly string[];
    }
  | {
      readonly shape: "rectangle" | "square" | "parallelogram" | "rhombus" | "trapezoid" | "quadrilateral";
      readonly vertices?: readonly [string, string, string, string];
      readonly sides?: Readonly<Record<string, number | string>>;
      readonly angles?: Readonly<Record<string, number | string>>;
    }
  | {
      readonly shape: "polygon_regular";
      readonly sidesCount: number;
      readonly vertices?: readonly string[];
    }
  | {
      readonly shape: "circle";
      readonly center?: string;
      readonly radius?: number;
      readonly pointsOnCircle?: ReadonlyArray<string | { readonly label: string; readonly angleDeg?: number }>;
    };

export interface GeometrySceneFigureSpec {
  readonly template: "geometry_scene";
  readonly base?: GeometrySceneBaseSeedSpec;
  readonly points?: Readonly<Record<string, readonly [number, number]>>;
  readonly constructions?: readonly GeometrySceneConstructionNode[];
  readonly segments?: readonly GeometrySceneSegmentSpec[];
  readonly angles?: readonly GeometrySceneAngleSpec[];
  readonly circles?: readonly GeometrySceneCircleSpec[];
  readonly arcs?: readonly GeometrySceneArcSpec[];
  readonly polygons?: readonly (readonly string[])[];
  readonly shaded?: readonly GeometrySceneShadedSpec[];
  readonly badges?: readonly GeometrySceneBadgeSpec[];
  readonly labels?: Readonly<Record<string, string>>;
  readonly rightAngles?: readonly string[];
  readonly equalSegmentGroups?: readonly (readonly string[])[];
  readonly parallelGroups?: readonly (readonly [string, string])[];
  readonly interiorAngles?: Readonly<Record<string, string>>;
  readonly exteriorAngles?: Readonly<Record<string, string>>;
  readonly asked?: string;
  readonly isSchematicInput?: boolean;
  readonly grid?: boolean;
  readonly hidePoints?: readonly string[];
  readonly title?: string;
}

export type Solid3DKind =
  | "cube"
  | "cuboid"
  | "cylinder"
  | "cone"
  | "pyramid"
  | "triangular_pyramid"
  | "prism"
  | "sphere"
  | "hemisphere";

export interface Solid3DFigureSpec {
  readonly template: "solid_3d";
  readonly solid: Solid3DKind;
  readonly dimensions?: Readonly<Record<string, number | string>>;
  readonly vertices?: readonly string[];
  readonly asked?: string;
  readonly title?: string;
}
