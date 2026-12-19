/**
 * @file structured-curriculum-expansion-spec-types.ts
 * @description عقود المواصفات المهيكلة للقوالب المنهجية الإضافية عبر الابتدائي والإعدادي والأول الثانوي:
 * - القطاع والقطعة والحلقة الدائرية (`circular_sector`)
 * - الأشكال المستطيلة المركبة (`composite_rectilinear`)
 * - المتجهات والقطعة المستقيمة الموجهة (`vector_diagram`)
 * - مناطق حل المتباينات والبرمجة الخطية (`linear_programming_region`)
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

export const MODULE_ID_STRUCTURED_CURRICULUM_EXPANSION_SPEC_TYPES =
  "structured_curriculum_expansion_spec_types" as const;

export const APPROVED_CURRICULUM_EXPANSION_TEMPLATE_IDS = [
  "circular_sector",
  "composite_rectilinear",
  "vector_diagram",
  "linear_programming_region",
] as const;

export type CircularSectorMode = "sector" | "segment" | "annulus";

export interface CircularSectorFigureSpec {
  readonly template: "circular_sector";
  readonly mode?: CircularSectorMode;
  readonly center?: string;
  readonly radius?: number;
  readonly radiusLabel?: string | number;
  readonly innerRadius?: number;
  readonly innerRadiusLabel?: string | number;
  readonly angleDeg?: number;
  readonly angleLabel?: string;
  readonly arcLabel?: string | number;
  readonly chordLabel?: string | number;
  readonly chordEndpoints?: readonly [string, string];
  readonly shaded?: boolean;
  readonly showFullCircle?: boolean;
  readonly regionLabel?: string;
  readonly asked?: string;
  readonly title?: string;
}

export type CompositeRectilinearKind = "L" | "T" | "U" | "stepped" | "frame";

export interface CompositeRectilinearFigureSpec {
  readonly template: "composite_rectilinear";
  readonly shapeKind?: CompositeRectilinearKind;
  readonly outerWidth?: number;
  readonly outerHeight?: number;
  readonly cutWidth?: number;
  readonly cutHeight?: number;
  readonly innerWidth?: number;
  readonly innerHeight?: number;
  readonly sideLabels?: Readonly<Record<string, string | number>>;
  readonly showCutLine?: boolean;
  readonly showRightAngles?: boolean;
  readonly shaded?: boolean;
  readonly regionLabel?: string;
  readonly unit?: string;
  readonly title?: string;
}

export interface VectorArrowSpec {
  readonly from?: readonly [number, number];
  readonly to: readonly [number, number];
  readonly label?: string;
  readonly color?: "primary" | "accent" | "resultant";
  readonly dashed?: boolean;
}

export interface VectorDiagramFigureSpec {
  readonly template: "vector_diagram";
  readonly showGrid?: boolean;
  readonly xMin?: number;
  readonly xMax?: number;
  readonly yMin?: number;
  readonly yMax?: number;
  readonly vectors: readonly VectorArrowSpec[];
  readonly points?: ReadonlyArray<{ readonly at: readonly [number, number]; readonly label: string }>;
  readonly polarAngle?: { readonly deg: number; readonly label?: string };
  readonly showParallelogramCompletion?: boolean;
  readonly title?: string;
}

export interface LinearInequalityConstraintSpec {
  readonly a: number;
  readonly b: number;
  readonly op: "<=" | ">=" | "<" | ">";
  readonly c: number;
  readonly label?: string;
}

export interface LinearProgrammingRegionFigureSpec {
  readonly template: "linear_programming_region";
  readonly inequalities: readonly LinearInequalityConstraintSpec[];
  readonly xMin?: number;
  readonly xMax?: number;
  readonly yMin?: number;
  readonly yMax?: number;
  readonly nonNegativeOnly?: boolean;
  readonly showVertices?: boolean;
  readonly regionLabel?: string;
  readonly title?: string;
}

export type CurriculumExpansionFigureSpec =
  | CircularSectorFigureSpec
  | CompositeRectilinearFigureSpec
  | VectorDiagramFigureSpec
  | LinearProgrammingRegionFigureSpec;
