/**
 * @file structured-figure-template-aliases.ts
 * @description جدول المرادفات الشامل (150+ اسماً ومرادفاً عربياً وإنجليزياً) لتوحيد أسماء قوالب الأشكال والرسوم
 * القادمة من NotebookLM قبل التحقق من `APPROVED_TEMPLATE_SET` مع استنباط نوع الدائرتين والتطابق/التشابه والرباعي تلقائياً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 270 سطراً).
 */

import type { TwoCirclesRelationKind } from "./structured-extended-geometry-spec-types";
import {
  STATS_AND_PRIMARY_ALIAS_MAP,
  type TemplateAliasResolution,
} from "./structured-stats-and-primary-template-aliases";

export const MODULE_ID_STRUCTURED_FIGURE_TEMPLATE_ALIASES =
  "structured_figure_template_aliases" as const;

function normKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

const EXACT_ALIAS_MAP: Readonly<Record<string, TemplateAliasResolution>> = {
  // 1. المثلثات وفيثاغورس وإقليدس
  triangle: { template: "triangle" },
  right_triangle: { template: "triangle", patch: { _defaultRightAt: "B" } },
  right_angled_triangle: { template: "triangle", patch: { _defaultRightAt: "B" } },
  pythagoras_triangle: { template: "triangle", patch: { _defaultRightAt: "B" } },
  trig_triangle: { template: "triangle", patch: { _defaultRightAt: "B" } },
  trigonometry_triangle: { template: "triangle", patch: { _defaultRightAt: "B" } },
  euclid_triangle: { template: "triangle", patch: { _defaultRightAt: "A" } },
  triangle_euclid: { template: "triangle", patch: { _defaultRightAt: "A" } },
  isosceles_triangle: { template: "triangle" },
  equilateral_triangle: { template: "triangle" },
  scalene_triangle: { template: "triangle" },
  thales_triangle: { template: "triangle" },
  triangle_medians: { template: "triangle" },
  triangle_similarity: { template: "triangle" },
  triangle_midsegment: { template: "triangle" },
  مثلث: { template: "triangle" },
  مثلث_قائم: { template: "triangle", patch: { _defaultRightAt: "B" } },
  مثلث_قائم_الزاويه: { template: "triangle", patch: { _defaultRightAt: "B" } },
  مثلث_اقليدس: { template: "triangle", patch: { _defaultRightAt: "A" } },
  اقليدس: { template: "triangle", patch: { _defaultRightAt: "A" } },
  فيثاغورس: { template: "triangle", patch: { _defaultRightAt: "B" } },
  مثلث_متساوي_الساقين: { template: "triangle" },
  مثلث_متساوي_الاضلاع: { template: "triangle" },
  متوسطات_المثلث: { template: "triangle" },

  // مربعات فيثاغورس
  pythagoras_squares: { template: "pythagoras_squares" },
  squares_on_triangle: { template: "pythagoras_squares" },
  squares_on_right_triangle: { template: "pythagoras_squares" },
  مربعات_فيثاغورس: { template: "pythagoras_squares" },
  المربعات_علي_اضلاع_المثلث: { template: "pythagoras_squares" },

  // 2. الرباعيات
  quadrilateral: { template: "quadrilateral" },
  quad: { template: "quadrilateral", patch: { subtype: "general" } },
  kite: { template: "quadrilateral", patch: { subtype: "general" } },
  square: { template: "quadrilateral", patch: { subtype: "square" } },
  rectangle: { template: "quadrilateral", patch: { subtype: "rectangle" } },
  rhombus: { template: "quadrilateral", patch: { subtype: "rhombus" } },
  parallelogram: { template: "quadrilateral", patch: { subtype: "parallelogram" } },
  trapezoid: { template: "quadrilateral", patch: { subtype: "trapezoid" } },
  trapezium: { template: "quadrilateral", patch: { subtype: "trapezoid" } },
  right_trapezoid: { template: "quadrilateral", patch: { subtype: "trapezoid" } },
  isosceles_trapezoid: { template: "quadrilateral", patch: { subtype: "trapezoid" } },
  مربع: { template: "quadrilateral", patch: { subtype: "square" } },
  مستطيل: { template: "quadrilateral", patch: { subtype: "rectangle" } },
  معين: { template: "quadrilateral", patch: { subtype: "rhombus" } },
  متوازي_اضلاع: { template: "quadrilateral", patch: { subtype: "parallelogram" } },
  متوازي_الاضلاع: { template: "quadrilateral", patch: { subtype: "parallelogram" } },
  شبه_منحرف: { template: "quadrilateral", patch: { subtype: "trapezoid" } },
  شبه_منحرف_قائم: { template: "quadrilateral", patch: { subtype: "trapezoid" } },
  شكل_رباعي: { template: "quadrilateral", patch: { subtype: "general" } },
  رباعي: { template: "quadrilateral", patch: { subtype: "general" } },

  // 3. المضلعات المتطابقة والمتشابهة جنباً إلى جنب
  paired_polygons: { template: "paired_polygons" },
  congruent_triangles: { template: "paired_polygons", patch: { mode: "congruent", shape: "triangle" } },
  two_congruent_triangles: { template: "paired_polygons", patch: { mode: "congruent", shape: "triangle" } },
  congruent_polygons: { template: "paired_polygons", patch: { mode: "congruent" } },
  congruence: { template: "paired_polygons", patch: { mode: "congruent", shape: "triangle" } },
  similar_triangles: { template: "paired_polygons", patch: { mode: "similar", shape: "triangle" } },
  two_similar_triangles: { template: "paired_polygons", patch: { mode: "similar", shape: "triangle" } },
  similar_polygons: { template: "paired_polygons", patch: { mode: "similar" } },
  two_triangles: { template: "paired_polygons", patch: { shape: "triangle" } },
  paired_triangles: { template: "paired_polygons", patch: { shape: "triangle" } },
  تطابق_مثلثين: { template: "paired_polygons", patch: { mode: "congruent", shape: "triangle" } },
  مثلثان_متطابقان: { template: "paired_polygons", patch: { mode: "congruent", shape: "triangle" } },
  تشابه_مثلثين: { template: "paired_polygons", patch: { mode: "similar", shape: "triangle" } },
  مثلثان_متشابهان: { template: "paired_polygons", patch: { mode: "similar", shape: "triangle" } },
  مضلعان_متشابهان: { template: "paired_polygons", patch: { mode: "similar", shape: "quadrilateral" } },

  // 4. التمدد الهندسي
  dilation_figure: { template: "dilation_figure" },
  dilation: { template: "dilation_figure" },
  homothety: { template: "dilation_figure" },
  enlargement: { template: "dilation_figure" },
  تمدد: { template: "dilation_figure" },
  التمدد: { template: "dilation_figure" },
  تمدد_هندسي: { template: "dilation_figure" },

  // 5. الدائرة الواحدة والدائرتان بجميع حالاتهما
  circle: { template: "circle" },
  circle_tangents: { template: "circle" },
  circle_chords: { template: "circle" },
  inscribed_circle: { template: "circle" },
  cyclic_quadrilateral: { template: "circle" },
  cyclic_quad: { template: "circle" },
  concentric_circle: { template: "circle" },
  دائره: { template: "circle" },
  رباعي_دائري: { template: "circle" },
  شكل_رباعي_دائري: { template: "circle" },
  circular_sector: { template: "circular_sector", patch: { mode: "sector" } },
  sector: { template: "circular_sector", patch: { mode: "sector" } },
  circular_segment: { template: "circular_sector", patch: { mode: "segment" } },
  annulus: { template: "circular_sector", patch: { mode: "annulus" } },
  ring: { template: "circular_sector", patch: { mode: "annulus" } },
  قطاع_دائري: { template: "circular_sector", patch: { mode: "sector" } },
  القطاع_الدائري: { template: "circular_sector", patch: { mode: "sector" } },
  قطعه_دائريه: { template: "circular_sector", patch: { mode: "segment" } },
  القطعه_الدائريه: { template: "circular_sector", patch: { mode: "segment" } },
  حلقه_دائريه: { template: "circular_sector", patch: { mode: "annulus" } },
  composite_rectilinear: { template: "composite_rectilinear" },
  l_shape: { template: "composite_rectilinear", patch: { shapeKind: "L" } },
  t_shape: { template: "composite_rectilinear", patch: { shapeKind: "T" } },
  u_shape: { template: "composite_rectilinear", patch: { shapeKind: "U" } },
  frame_shape: { template: "composite_rectilinear", patch: { shapeKind: "frame" } },
  شكل_مستطيل_مركب: { template: "composite_rectilinear" },
  اشكال_مركبه: { template: "composite_rectilinear" },
  vector_diagram: { template: "vector_diagram" },
  vectors: { template: "vector_diagram" },
  vector: { template: "vector_diagram" },
  متجهات: { template: "vector_diagram" },
  متجه: { template: "vector_diagram" },
  linear_programming_region: { template: "linear_programming_region" },
  linear_programming: { template: "linear_programming_region" },
  feasible_region: { template: "linear_programming_region" },
  inequalities_region: { template: "linear_programming_region" },
  برمجه_خطيه: { template: "linear_programming_region" },
  منطقه_الحل: { template: "linear_programming_region" },
  متباينات: { template: "linear_programming_region" },
  two_circles: { template: "two_circles" },
  circles: { template: "two_circles" },
  double_circle: { template: "two_circles" },
  intersecting_circles: { template: "two_circles", patch: { relation: "intersecting" } },
  tangent_circles: { template: "two_circles", patch: { relation: "tangent_external" } },
  externally_tangent_circles: { template: "two_circles", patch: { relation: "tangent_external" } },
  internally_tangent_circles: { template: "two_circles", patch: { relation: "tangent_internal" } },
  disjoint_circles: { template: "two_circles", patch: { relation: "disjoint_external" } },
  nested_circles: { template: "two_circles", patch: { relation: "disjoint_internal" } },
  concentric_circles: { template: "two_circles", patch: { relation: "concentric" } },
  circles_union: { template: "two_circles", patch: { relation: "intersecting", shade: "union" } },
  circles_intersection: { template: "two_circles", patch: { relation: "intersecting", shade: "intersection" } },
  دائرتان: { template: "two_circles" },
  دائرتان_متقاطعتان: { template: "two_circles", patch: { relation: "intersecting" } },
  دائرتان_متماستان_من_الخارج: { template: "two_circles", patch: { relation: "tangent_external" } },
  دائرتان_متماستان_من_الداخل: { template: "two_circles", patch: { relation: "tangent_internal" } },
  دائرتان_متباعدتان: { template: "two_circles", patch: { relation: "disjoint_external" } },
  دائرتان_متداخلتان: { template: "two_circles", patch: { relation: "disjoint_internal" } },
  دائرتان_متحدتا_المركز: { template: "two_circles", patch: { relation: "concentric" } },

  // 6. التوازي والمضلعات المنتظمة والمشهد الهندسي والمجسمات
  parallel_transversal: { template: "parallel_transversal" },
  parallel_lines: { template: "parallel_transversal" },
  transversal: { template: "parallel_transversal" },
  parallel_cut: { template: "parallel_transversal" },
  thales_lines: { template: "parallel_transversal" },
  توازي: { template: "parallel_transversal" },
  مستقيمان_متوازيان: { template: "parallel_transversal" },
  parallel_zigzag: { template: "parallel_zigzag" },
  m_shape: { template: "parallel_zigzag" },
  w_shape: { template: "parallel_zigzag" },
  zigzag_parallel: { template: "parallel_zigzag" },
  حرف_m: { template: "parallel_zigzag" },
  polygon_regular: { template: "polygon_regular" },
  polygon: { template: "polygon_regular" },
  regular_polygon: { template: "polygon_regular" },
  pentagon: { template: "polygon_regular", patch: { sidesCount: 5 } },
  hexagon: { template: "polygon_regular", patch: { sidesCount: 6 } },
  heptagon: { template: "polygon_regular", patch: { sidesCount: 7 } },
  octagon: { template: "polygon_regular", patch: { sidesCount: 8 } },
  decagon: { template: "polygon_regular", patch: { sidesCount: 10 } },
  مضلع_منتظم: { template: "polygon_regular" },
  خماسي: { template: "polygon_regular", patch: { sidesCount: 5 } },
  سداسي: { template: "polygon_regular", patch: { sidesCount: 6 } },
  ثماني: { template: "polygon_regular", patch: { sidesCount: 8 } },
  geometry_scene: { template: "geometry_scene" },
  scene: { template: "geometry_scene" },
  composite_geometry: { template: "geometry_scene" },
  bowtie_triangles: { template: "geometry_scene" },
  angle_rays: { template: "geometry_scene" },
  مشهد_هندسي: { template: "geometry_scene" },
  شكل_مركب: { template: "geometry_scene" },
  geometry_points: { template: "geometry_points" },
  points: { template: "geometry_points" },
  coordinate_points: { template: "geometry_points" },
  solid_3d: { template: "solid_3d" },
  solid: { template: "solid_3d" },
  cube: { template: "solid_3d", patch: { solid: "cube" } },
  cuboid: { template: "solid_3d", patch: { solid: "cuboid" } },
  rectangular_prism: { template: "solid_3d", patch: { solid: "cuboid" } },
  cylinder: { template: "solid_3d", patch: { solid: "cylinder" } },
  cone: { template: "solid_3d", patch: { solid: "cone" } },
  pyramid: { template: "solid_3d", patch: { solid: "pyramid" } },
  prism: { template: "solid_3d", patch: { solid: "prism" } },
  triangular_prism: { template: "solid_3d", patch: { solid: "prism" } },
  sphere: { template: "solid_3d", patch: { solid: "sphere" } },
  مجسم: { template: "solid_3d" },
  مكعب: { template: "solid_3d", patch: { solid: "cube" } },
  متوازي_مستطيلات: { template: "solid_3d", patch: { solid: "cuboid" } },
  اسطوانه: { template: "solid_3d", patch: { solid: "cylinder" } },
  مخروط: { template: "solid_3d", patch: { solid: "cone" } },
  هرم: { template: "solid_3d", patch: { solid: "pyramid" } },
  كره: { template: "solid_3d", patch: { solid: "sphere" } },
  منشور: { template: "solid_3d", patch: { solid: "prism" } },
  ...STATS_AND_PRIMARY_ALIAS_MAP,
};

function inferTwoCirclesRelation(rawRecord: Record<string, unknown>, contextPrompt?: string): TwoCirclesRelationKind {
  const rawRel = normKey(String(rawRecord.relation ?? rawRecord.state ?? rawRecord.position ?? ""));
  if (/intersect|تقاطع|متقاطعتان/.test(rawRel)) return "intersecting";
  if (/tangent_external|external_tangent|خارج/.test(rawRel)) return "tangent_external";
  if (/tangent_internal|internal_tangent|داخل/.test(rawRel) && /tangent|تماس/.test(rawRel)) return "tangent_internal";
  if (/concentric|متحدتا_المركز/.test(rawRel)) return "concentric";
  if (/internal|متداخلتان/.test(rawRel)) return "disjoint_internal";
  if (/disjoint|متباعدتان/.test(rawRel)) return "disjoint_external";
  const ctx = contextPrompt || "";
  if (/متحدتا\s*المركز/.test(ctx)) return "concentric";
  if (/متماستان\s*من\s*الداخل/.test(ctx)) return "tangent_internal";
  if (/متماستان\s*من\s*الخارج|متماستان/.test(ctx)) return "tangent_external";
  if (/متداخلتان/.test(ctx)) return "disjoint_internal";
  if (/متباعدتان/.test(ctx)) return "disjoint_external";
  return "intersecting";
}

export function normalizeStructuredTemplateAlias(
  rawRecord: Record<string, unknown>,
  contextPromptArabic?: string
): Record<string, unknown> {
  const rawTpl = rawRecord.template ?? rawRecord.type ?? rawRecord.kind ?? rawRecord.chart ?? rawRecord.shape;
  if (typeof rawTpl !== "string" || !rawTpl.trim()) return rawRecord;

  const key = normKey(rawTpl);
  const resolved = EXACT_ALIAS_MAP[key];
  if (!resolved) return rawRecord;

  const next: Record<string, unknown> = { ...rawRecord, template: resolved.template };
  if (resolved.patch) {
    for (const [pk, pv] of Object.entries(resolved.patch)) {
      if (pk === "_defaultRightAt") {
        if (!next.rightAt && !next.right_angle && !next.right_angles) next.rightAt = pv;
      } else if (next[pk] === undefined) {
        next[pk] = pv;
      }
    }
  }
  if (next.template === "two_circles" && !next.relation) {
    next.relation = inferTwoCirclesRelation(next, contextPromptArabic);
  }
  return next;
}
