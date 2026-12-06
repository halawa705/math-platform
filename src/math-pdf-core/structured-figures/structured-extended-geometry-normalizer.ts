/**
 * @file structured-extended-geometry-normalizer.ts
 * @description مطبّع ذري للخانات البديلة (snake_case / أسماء مختصرة) في قوالب الدائرة، الدائرتين،
 * المضلعين المتجاورين، التمدد، التوازي المتعرج، مربعات فيثاغورس، ومخطط فن.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import { parseStringArrayFlexible } from "./structured-stats-spec-normalizer";

export const MODULE_ID_STRUCTURED_EXTENDED_GEOMETRY_NORMALIZER =
  "structured_extended_geometry_normalizer" as const;

export function normalizeExtendedGeometryTemplateRecord(
  rawRecord: Record<string, unknown>
): Record<string, unknown> {
  const tpl = rawRecord.template;

  if (tpl === "two_circles") {
    const r1Raw = rawRecord.radius1 ?? rawRecord.radius_1 ?? rawRecord.r1;
    const r2Raw = rawRecord.radius2 ?? rawRecord.radius_2 ?? rawRecord.r2;
    const radius1 = r1Raw !== undefined ? Number(toWesternNumeralsSSOT(String(r1Raw))) : undefined;
    const radius2 = r2Raw !== undefined ? Number(toWesternNumeralsSSOT(String(r2Raw))) : undefined;
    return {
      ...rawRecord,
      center1: rawRecord.center1 ?? rawRecord.center_1 ?? "M",
      center2: rawRecord.center2 ?? rawRecord.center_2 ?? "N",
      ...(radius1 !== undefined && Number.isFinite(radius1) ? { radius1 } : {}),
      ...(radius2 !== undefined && Number.isFinite(radius2) ? { radius2 } : {}),
      ...(rawRecord.draw_common_chord !== undefined ? { drawCommonChord: Boolean(rawRecord.draw_common_chord) } : {}),
      ...(rawRecord.common_chord ? { intersectionPoints: rawRecord.intersectionPoints ?? parseStringArrayFlexible(rawRecord.common_chord) } : {}),
      ...(rawRecord.tangency_point ? { tangencyPoint: String(rawRecord.tangency_point) } : {}),
      ...(rawRecord.chord_midpoint ? { chordMidpointLabel: String(rawRecord.chord_midpoint) } : {}),
    };
  }

  if (tpl === "paired_polygons") {
    return {
      ...rawRecord,
      ...(rawRecord.left_vertices ? { leftVertices: rawRecord.left_vertices } : {}),
      ...(rawRecord.right_vertices ? { rightVertices: rawRecord.right_vertices } : {}),
      ...(rawRecord.scale_ratio !== undefined ? { scaleRatio: Number(rawRecord.scale_ratio) } : {}),
      ...(rawRecord.left_sides ? { leftSides: rawRecord.left_sides } : {}),
      ...(rawRecord.right_sides ? { rightSides: rawRecord.right_sides } : {}),
      ...(rawRecord.left_angles ? { leftAngles: rawRecord.left_angles } : {}),
      ...(rawRecord.right_angles ? { rightAngles: rawRecord.right_angles } : {}),
      ...(rawRecord.right_at_left ? { rightAtLeft: rawRecord.right_at_left } : {}),
      ...(rawRecord.right_at_right ? { rightAtRight: rawRecord.right_at_right } : {}),
      ...(rawRecord.matching_sides ? { matchingSideTicks: rawRecord.matching_sides } : {}),
      ...(rawRecord.matching_angles ? { matchingAngleArcs: rawRecord.matching_angles } : {}),
    };
  }

  if (tpl === "dilation_figure") {
    const sfRaw = rawRecord.scaleFactor ?? rawRecord.scale_factor ?? rawRecord.k ?? rawRecord.K;
    const scaleFactor = sfRaw !== undefined ? Number(toWesternNumeralsSSOT(String(sfRaw))) : undefined;
    return {
      ...rawRecord,
      ...(scaleFactor !== undefined && Number.isFinite(scaleFactor) ? { scaleFactor } : {}),
      ...(rawRecord.center_mode ? { centerMode: rawRecord.center_mode } : {}),
      ...(rawRecord.original_vertices ? { originalVertices: rawRecord.original_vertices } : {}),
      ...(rawRecord.image_vertices ? { imageVertices: rawRecord.image_vertices } : {}),
      ...(rawRecord.original_sides ? { originalSides: rawRecord.original_sides } : {}),
      ...(rawRecord.image_sides ? { imageSides: rawRecord.image_sides } : {}),
      ...(rawRecord.ray_labels ? { rayLabels: rawRecord.ray_labels } : {}),
    };
  }

  if (tpl === "circle") {
    return {
      ...rawRecord,
      ...(rawRecord.points_on_circle ? { pointsOnCircle: rawRecord.points_on_circle } : {}),
      ...(rawRecord.perp_to_chords ? { perpToChords: rawRecord.perp_to_chords } : {}),
      ...(rawRecord.external_tangents ? { externalTangents: rawRecord.external_tangents } : {}),
      ...(rawRecord.inscribed_polygon ? { inscribedPolygon: rawRecord.inscribed_polygon } : {}),
      ...(rawRecord.concentric_radii ? { concentricRadii: rawRecord.concentric_radii } : {}),
    };
  }

  if (tpl === "parallel_zigzag") {
    return {
      ...rawRecord,
      ...(rawRecord.top_labels ? { topLabels: rawRecord.top_labels } : {}),
      ...(rawRecord.bottom_labels ? { bottomLabels: rawRecord.bottom_labels } : {}),
      ...(rawRecord.middle_vertex ? { middleVertex: rawRecord.middle_vertex } : {}),
      ...(rawRecord.draw_middle_parallel !== undefined ? { drawMiddleParallel: Boolean(rawRecord.draw_middle_parallel) } : {}),
      ...(rawRecord.top_angle !== undefined ? { topAngle: rawRecord.top_angle } : {}),
      ...(rawRecord.middle_angle !== undefined ? { middleAngle: rawRecord.middle_angle } : {}),
      ...(rawRecord.bottom_angle !== undefined ? { bottomAngle: rawRecord.bottom_angle } : {}),
    };
  }

  if (tpl === "venn_diagram") {
    const setsCount = rawRecord.setsCount ?? rawRecord.sets_count;
    const setLabels = rawRecord.setLabels ?? (rawRecord.set_labels ? parseStringArrayFlexible(rawRecord.set_labels) : undefined);
    return {
      ...rawRecord,
      ...(setsCount !== undefined ? { setsCount: Number(setsCount) } : {}),
      ...(setLabels ? { setLabels } : {}),
      ...(rawRecord.universal_label ? { universalLabel: String(rawRecord.universal_label) } : {}),
    };
  }

  return rawRecord;
}
