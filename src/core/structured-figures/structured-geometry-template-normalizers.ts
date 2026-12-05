/**
 * @file structured-geometry-template-normalizers.ts
 * @description مطبّعات ذرية لقوالب المثلث والرباعي والتوازي والمضلع المنتظم لتوحيد الخانات القادمة من NotebookLM.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import {
  cleanAngleKeyToken,
  inferQuadSubtypeFromContext,
  normalizeEqualGroups,
  normalizeMidpointsRecord,
  normalizeParallelPairs,
  normalizePointsOnMap,
  normalizeRightAnglesList,
  normalizeStringRecord,
  parseLabelsMapToSidesAnglesMeta,
} from "./structured-geometry-aliases-normalizer";

export const MODULE_ID_STRUCTURED_GEOMETRY_TEMPLATE_NORMALIZERS =
  "structured_geometry_template_normalizers" as const;

export function normalizeTriangleSpecRecord(
  rawRecord: Record<string, unknown>,
  normalizeSegmentList: (raw: unknown) => Record<string, unknown>[] | undefined,
  contextPromptArabic?: string
): Record<string, unknown> {
  const labelBuckets = parseLabelsMapToSidesAnglesMeta(rawRecord.labels);
  const rightAngles = normalizeRightAnglesList(rawRecord.right_angle, rawRecord.right_angles, rawRecord.rightAt);
  const triVertSet = new Set(Array.isArray(rawRecord.vertices) ? rawRecord.vertices.map((v) => String(v)) : ["A", "B", "C"]);
  const rightAt = rightAngles.find((r) => r.length === 1 && triVertSet.has(r));
  const mergedSides: Record<string, number | string> = {
    ...labelBuckets.sides,
    ...(rawRecord.sides && typeof rawRecord.sides === "object" ? (rawRecord.sides as Record<string, number | string>) : {}),
  };
  const mergedAngles: Record<string, number | string> = {
    ...labelBuckets.angles,
    ...(normalizeStringRecord(rawRecord.angles, true) ?? {}),
  };
  const exteriorAngles = normalizeStringRecord(rawRecord.exterior_angles, true);
  const equalSegmentGroups = normalizeEqualGroups(rawRecord.equal_sides, rawRecord.equal_segments);
  const equalSides = Array.isArray(rawRecord.equal_sides) && rawRecord.equal_sides.every((x) => typeof x === "string")
    ? rawRecord.equal_sides.map((x) => String(x).trim())
    : equalSegmentGroups[0];
  const parallelGroups = normalizeParallelPairs(rawRecord.parallel);
  const midpoints = normalizeMidpointsRecord(rawRecord.midpoints);
  const pointsOnSides = normalizePointsOnMap(rawRecord.points_on_sides);
  const innerTriangle = Array.isArray(rawRecord.inner_triangle) && rawRecord.inner_triangle.length === 3 ? rawRecord.inner_triangle.map((x) => String(x).trim()) : undefined;
  const innerPoint = typeof rawRecord.inner_point === "string" && rawRecord.inner_point.trim() ? rawRecord.inner_point.trim() : undefined;
  const centroid = typeof rawRecord.centroid === "string" && rawRecord.centroid.trim() ? rawRecord.centroid.trim() : undefined;
  const medians = Array.isArray(rawRecord.medians)
    ? rawRecord.medians.filter((m): m is [string, string] => Array.isArray(m) && m.length >= 2).map((m) => [String(m[0]).trim(), String(m[1]).trim()] as const)
    : undefined;
  const rawMed = rawRecord.median && typeof rawRecord.median === "object" ? (rawRecord.median as Record<string, unknown>) : undefined;
  const medianSpec = rawMed?.from && rawMed?.to
    ? { from: String(rawMed.from).trim(), to: String(rawMed.to).trim(), ...(rawMed.midpoint_of ? { midpointOf: String(rawMed.midpoint_of).trim() } : {}) }
    : undefined;
  const rawAlt = rawRecord.altitude && typeof rawRecord.altitude === "object" ? (rawRecord.altitude as Record<string, unknown>) : undefined;
  const altitudeSpec = rawAlt?.from
    ? { from: String(rawAlt.from).trim(), ...(rawAlt.to ? { to: String(rawAlt.to).trim() } : {}), ...(rawAlt.on ? { on: String(rawAlt.on).trim() } : {}) }
    : undefined;
  const rawBis = rawRecord.bisector && typeof rawRecord.bisector === "object" ? (rawRecord.bisector as Record<string, unknown>) : undefined;
  const bisectorSpec = rawBis?.from
    ? { from: String(rawBis.from).trim(), ...(rawBis.to ? { to: String(rawBis.to).trim() } : {}), ...(rawBis.on ? { on: String(rawBis.on).trim() } : {}) }
    : undefined;
  const extRaw = typeof rawRecord.exterior_ray === "string" ? rawRecord.exterior_ray.trim() : "";
  const exteriorAt = rawRecord.exteriorAt ?? (extRaw.length >= 1 ? extRaw[0] : undefined);
  const exteriorRayTip = rawRecord.exteriorRayTip ?? (extRaw.length >= 2 ? extRaw[1] : undefined);
  const hasCustomConstructions = Boolean(midpoints || pointsOnSides || medians || medianSpec || centroid || innerPoint || altitudeSpec || bisectorSpec || rightAngles.length > 0);
  let parallelCut = rawRecord.parallelCut;
  const extraSegments = Array.isArray(rawRecord.extraSegments) ? [...(rawRecord.extraSegments as Record<string, unknown>[])] : [];
  if (Array.isArray(rawRecord.segments)) {
    if (!hasCustomConstructions && rawRecord.segments.length === 1 && Array.isArray(rawRecord.segments[0]) && rawRecord.segments[0].length === 2) {
      const [p1, p2] = [String(rawRecord.segments[0][0]).trim(), String(rawRecord.segments[0][1]).trim()];
      if (p1 && p2 && !triVertSet.has(p1) && !triVertSet.has(p2) && !parallelCut) parallelCut = [p1, p2];
      else if (p1 && p2) extraSegments.push({ from: p1, to: p2 });
    } else {
      extraSegments.push(...(normalizeSegmentList(rawRecord.segments) ?? []));
    }
  }
  const asked = typeof (rawRecord.asked ?? rawRecord.unknown) === "string" ? String(rawRecord.asked ?? rawRecord.unknown).trim() : undefined;
  return {
    ...rawRecord,
    ...(rightAt ? { rightAt } : {}),
    ...(rightAngles.length > 0 ? { rightAngles } : {}),
    ...(Object.keys(mergedSides).length > 0 ? { sides: mergedSides } : {}),
    ...(Object.keys(mergedAngles).length > 0 ? { angles: mergedAngles } : {}),
    ...(exteriorAngles ? { exteriorAngles } : {}),
    ...(equalSides ? { equalSides } : {}),
    ...(equalSegmentGroups.length > 0 ? { equalSegmentGroups } : {}),
    ...(parallelGroups.length > 0 ? { parallelGroups } : {}),
    ...(midpoints ? { midpoints } : {}),
    ...(pointsOnSides ? { pointsOnSides } : {}),
    ...(innerTriangle ? { innerTriangle } : {}),
    ...(innerPoint ? { innerPoint } : {}),
    ...(centroid ? { centroid } : {}),
    ...(medians && medians.length > 0 ? { medians } : {}),
    ...(medianSpec ? { medianSpec } : {}),
    ...(altitudeSpec ? { altitudeSpec } : {}),
    ...(bisectorSpec ? { bisectorSpec } : {}),
    ...(labelBuckets.perimeterLabel ? { perimeterLabel: labelBuckets.perimeterLabel } : {}),
    ...(contextPromptArabic ? { contextHintAr: contextPromptArabic.slice(0, 260) } : {}),
    ...(asked ? { asked } : {}),
    ...(exteriorAt ? { exteriorAt } : {}),
    ...(exteriorRayTip ? { exteriorRayTip } : {}),
    ...(parallelCut ? { parallelCut } : {}),
    ...(extraSegments.length > 0 ? { extraSegments } : {}),
  };
}

export function normalizeQuadrilateralSpecRecord(
  rawRecord: Record<string, unknown>,
  contextPromptArabic?: string
): Record<string, unknown> {
  const labelBuckets = parseLabelsMapToSidesAnglesMeta(rawRecord.labels);
  const rightAngles = normalizeRightAnglesList(rawRecord.right_angle, rawRecord.right_angles, rawRecord.rightAt);
  const parallelGroups = normalizeParallelPairs(rawRecord.parallel);
  const equalSegmentGroups = normalizeEqualGroups(rawRecord.equal_sides, rawRecord.equal_segments);
  const subtype = inferQuadSubtypeFromContext({
    rawSubtype: rawRecord.subtype ?? rawRecord.type,
    rightAngles,
    parallelGroups,
    equalGroups: equalSegmentGroups,
    contextPromptArabic,
  });
  const mergedSides: Record<string, number | string> = {
    ...labelBuckets.sides,
    ...(rawRecord.lengths && typeof rawRecord.lengths === "object" ? (rawRecord.lengths as Record<string, number | string>) : {}),
    ...(rawRecord.sides && typeof rawRecord.sides === "object" ? (rawRecord.sides as Record<string, number | string>) : {}),
  };
  const mergedAngles: Record<string, number | string> = {
    ...labelBuckets.angles,
    ...(normalizeStringRecord(rawRecord.angles, true) ?? {}),
  };
  const rawDiags = rawRecord.diagonals;
  const diagonalPairs = Array.isArray(rawDiags) ? rawDiags.map((d) => String(d ?? "").trim()).filter(Boolean) : undefined;
  const diagonals = Array.isArray(rawDiags) ? rawDiags.length > 0 : Boolean(rawDiags);
  const extraSegmentPairs: [string, string][] = [];
  const extraSegments: Record<string, unknown>[] = Array.isArray(rawRecord.extraSegments) ? [...(rawRecord.extraSegments as Record<string, unknown>[])] : [];
  if (Array.isArray(rawRecord.segments)) {
    for (const item of rawRecord.segments) {
      if (Array.isArray(item) && item.length >= 2) extraSegmentPairs.push([String(item[0]).trim(), String(item[1]).trim()]);
      else if (item && typeof item === "object") extraSegments.push(item as Record<string, unknown>);
    }
  }
  const midpoints = normalizeMidpointsRecord(rawRecord.midpoints);
  const pointsOnSides = normalizePointsOnMap(rawRecord.points_on_sides);
  const pointsOnDiagonals = normalizePointsOnMap(rawRecord.points_on_diagonals);
  const pointsOnSegments = normalizePointsOnMap(rawRecord.points_on_segments);
  const innerQuad = Array.isArray(rawRecord.inner_quad) && rawRecord.inner_quad.length === 4 ? rawRecord.inner_quad.map((x) => String(x).trim()) : undefined;
  const equalAngles = Array.isArray(rawRecord.equal_angles) ? rawRecord.equal_angles.map((x) => cleanAngleKeyToken(String(x))).filter(Boolean) : undefined;
  const asked = typeof (rawRecord.asked ?? rawRecord.unknown) === "string" ? String(rawRecord.asked ?? rawRecord.unknown).trim() : undefined;
  return {
    ...rawRecord,
    subtype,
    diagonals,
    ...(Object.keys(mergedSides).length > 0 ? { sides: mergedSides } : {}),
    ...(Object.keys(mergedAngles).length > 0 ? { angles: mergedAngles } : {}),
    ...(rightAngles.length > 0 ? { rightAngles } : {}),
    ...(diagonalPairs && diagonalPairs.length > 0 ? { diagonalPairs } : {}),
    ...(typeof rawRecord.intersection === "string" ? { intersection: rawRecord.intersection.trim() } : {}),
    ...(midpoints ? { midpoints } : {}),
    ...(innerQuad ? { innerQuad } : {}),
    ...(pointsOnSides ? { pointsOnSides } : {}),
    ...(pointsOnDiagonals ? { pointsOnDiagonals } : {}),
    ...(pointsOnSegments ? { pointsOnSegments } : {}),
    ...(parallelGroups.length > 0 ? { parallelGroups } : {}),
    ...(equalSegmentGroups.length > 0 ? { equalSegmentGroups } : {}),
    ...(equalAngles && equalAngles.length > 0 ? { equalAngles } : {}),
    ...(contextPromptArabic ? { contextHintAr: contextPromptArabic.slice(0, 260) } : {}),
    ...(asked ? { asked } : {}),
    ...(extraSegmentPairs.length > 0 ? { extraSegmentPairs } : {}),
    ...(extraSegments.length > 0 ? { extraSegments } : {}),
  };
}

export function normalizePolygonRegularSpecRecord(rawRecord: Record<string, unknown>): Record<string, unknown> {
  const rawCount = rawRecord.sidesCount ?? rawRecord.sides;
  const sidesCount = Number(toWesternNumeralsSSOT(String(rawCount ?? "")).trim());
  const sideLength = rawRecord.sideLength ?? rawRecord.side_length;
  const asked = typeof (rawRecord.asked ?? rawRecord.unknown) === "string" ? String(rawRecord.asked ?? rawRecord.unknown).trim() : undefined;
  return {
    ...rawRecord,
    ...(Number.isInteger(sidesCount) ? { sidesCount } : {}),
    ...(sideLength !== undefined ? { sideLength } : {}),
    ...(asked ? { asked } : {}),
    ...(typeof rawRecord.exterior_ray === "string" ? { exteriorRay: rawRecord.exterior_ray.trim() } : {}),
    ...(Array.isArray(rawRecord.attached_square) ? { attachedSquare: rawRecord.attached_square.map((x) => String(x).trim()) } : {}),
    ...(Array.isArray(rawRecord.extensions) ? { extensions: rawRecord.extensions } : {}),
  };
}
