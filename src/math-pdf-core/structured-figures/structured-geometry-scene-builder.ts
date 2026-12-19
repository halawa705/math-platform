/**
 * @file structured-geometry-scene-builder.ts
 * @description الباني التركيبي المفتوح لـ «بطاقة هوية الشكل الهندسي» (`geometry_scene` و `geometry_points`):
 * يجمع النقاط الابتدائية والإنشاءات الهندسية والقطع والأشعة والزوايا والدوائر والأقواس والمضلعات والتظليل والشبكة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalArcNode,
  CanonicalCircleNode,
  CanonicalGeometryFigureIR,
  CanonicalInteriorBadgeNode,
  CanonicalSegmentNode,
  CanonicalShadedRegionNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { GeometryPointsFigureSpec } from "./structured-figure-spec-ssot";
import { solveGeometryConstructions } from "./structured-geometry-constructions-solver";
import type { GeometrySceneFigureSpec } from "./structured-geometry-scene-spec-types";
import {
  mapSceneAnglesToIR,
  mapSceneSegmentsToIR,
} from "./structured-triangle-extensions-helper";
import {
  applyGeometrySceneRichAnnotations,
  ensurePolygonEdgesAndSplitCollinear,
} from "./structured-geometry-scene-annotations-helper";
import { healGeometrySceneTopology } from "./structured-geometry-scene-topology-healer";
import { refineGeometrySceneCoordinates } from "./structured-geometry-scene-coordinate-refiner";
import { enrichGeometryFigureMarkingsFromPrompt } from "./geometry-prompt-markings-auto-enricher";
import { seedCoordinateFreeGeometryScene } from "./structured-geometry-scene-coordinate-free-seeder";

export const MODULE_ID_STRUCTURED_GEOMETRY_SCENE_BUILDER =
  "structured_geometry_scene_builder" as const;

export function buildStructuredGeometrySceneIR(
  spec: GeometrySceneFigureSpec | GeometryPointsFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  contextPromptArabic?: string
): { readonly figure?: CanonicalGeometryFigureIR; readonly errorsAr?: readonly string[] } {
  const seeded =
    spec.template === "geometry_scene"
      ? seedCoordinateFreeGeometryScene(spec, contextPromptArabic)
      : undefined;
  const effectiveSpec =
    seeded && spec.template === "geometry_scene"
      ? {
          ...spec,
          points: seeded.points,
          polygons: seeded.polygons.length > 0 ? seeded.polygons : spec.polygons,
          circles: seeded.circles.length > 0 ? seeded.circles : spec.circles,
          angles: [...(spec.angles ?? []), ...seeded.extraAngles],
        }
      : spec;

  const constructions = "constructions" in effectiveSpec ? effectiveSpec.constructions : undefined;
  const { pointsMap, errorsAr } = solveGeometryConstructions(effectiveSpec.points ?? {}, constructions);
  if (errorsAr.length > 0) {
    return { errorsAr };
  }

  if (effectiveSpec.template === "geometry_scene" && effectiveSpec.parallelGroups && effectiveSpec.parallelGroups.length >= 2) {
    const groups = effectiveSpec.parallelGroups;
    for (let gi = 0; gi + 1 < groups.length; gi += 2) {
      const [e1a, e1b] = groups[gi];
      const [e2a, e2b] = groups[gi + 1];
      const p1a = e1a && e1b ? pointsMap.get(e1a) : undefined;
      const p1b = e1a && e1b ? pointsMap.get(e1b) : undefined;
      const p2a = e2a && e2b ? pointsMap.get(e2a) : undefined;
      const p2b = e2a && e2b ? pointsMap.get(e2b) : undefined;
      if (!p1a || !p1b || !p2a || !p2b) continue;
      const dx1 = p1b.x - p1a.x, dy1 = p1b.y - p1a.y;
      const dx2 = p2b.x - p2a.x, dy2 = p2b.y - p2a.y;
      const l1 = Math.hypot(dx1, dy1), l2 = Math.hypot(dx2, dy2);
      if (l1 < 1e-4 || l2 < 1e-4) continue;
      const sinTheta = Math.min(1, Math.abs(dx1 * dy2 - dy1 * dx2) / (l1 * l2));
      const angDeg = (Math.asin(sinTheta) * 180) / Math.PI;
      if (angDeg > 20) {
        return {
          errorsAr: [
            `تعذر تحقيق التوازي المعلن بين \u2066${e1a}${e1b}\u2069 و\u2066${e2a}${e2b}\u2069 بسبب تناقض إنشاءات بطاقة الشكل من NotebookLM — اضغط إصلاح ذكي لإعادة صياغتها.`,
          ],
        };
      }
    }
  }

  const hiddenSet = new Set("hidePoints" in effectiveSpec ? (effectiveSpec.hidePoints ?? []) : []);
  const vertices: CanonicalVertexNode[] = Array.from(pointsMap.entries()).map(([id, position]) => ({
    id,
    label: hiddenSet.has(id) ? "" : id,
    position,
    hideVertexDot: hiddenSet.has(id) ? true : undefined,
  }));

  const segments: CanonicalSegmentNode[] = mapSceneSegmentsToIR(figureId, "s", effectiveSpec.segments, contextPromptArabic);

  if (segments.length === 0 && effectiveSpec.polygons && effectiveSpec.polygons.length > 0) {
    const addedEdges = new Set<string>();
    let edgeIdx = 0;
    for (const poly of effectiveSpec.polygons) {
      for (let i = 0; i < poly.length; i++) {
        const from = poly[i];
        const to = poly[(i + 1) % poly.length];
        const pairKey = [from, to].sort().join("|");
        if (!addedEdges.has(pairKey)) {
          addedEdges.add(pairKey);
          segments.push({ id: `${figureId}_pe${edgeIdx++}`, fromVertexId: from, toVertexId: to, strokeStyle: "solid" });
        }
      }
    }
  }

  const angles: CanonicalAngleNode[] = mapSceneAnglesToIR(figureId, "a", effectiveSpec.angles);

  const circles: CanonicalCircleNode[] = (effectiveSpec.circles ?? []).map((c, idx) => ({
    id: `${figureId}_c${idx}`,
    centerVertexId: c.center,
    radius: c.radius,
    strokeStyle: c.dashed ? "dashed" : "solid",
    fillColorHex: "fill" in c && typeof c.fill === "string" ? c.fill : undefined,
  }));

  const arcs: CanonicalArcNode[] = ("arcs" in spec ? (spec.arcs ?? []) : []).map((arc, idx) => ({
    id: `${figureId}_arc${idx}`,
    centerVertexId: arc.center,
    radius: arc.radius,
    startAngleDeg: arc.startDeg,
    endAngleDeg: arc.endDeg,
    strokeStyle: arc.dashed ? "dashed" : "solid",
    arcLabel: arc.label ? { value: arc.label, labelKind: arc.label === "؟" ? "unknown" : "given" } : undefined,
  }));

  const shadedRegions: CanonicalShadedRegionNode[] = (spec.shaded ?? []).map((item, idx) =>
    "vertices" in item
      ? {
          id: `${figureId}_sh${idx}`,
          vertexIds: item.vertices,
          patternStyle: item.style ?? "diagonal_hatch",
          regionLabel: item.label,
          labelKind: item.label === "؟" ? "unknown" : "given",
        }
      : { id: `${figureId}_sh${idx}`, vertexIds: item, patternStyle: "diagonal_hatch" }
  );

  const interiorBadges: CanonicalInteriorBadgeNode[] = [];
  if ("badges" in spec && spec.badges) {
    spec.badges.forEach((b, idx) => {
      const pos = Array.isArray(b.at)
        ? { x: Number(b.at[0]), y: Number(b.at[1]) }
        : pointsMap.get(String(b.at));
      if (pos) {
        interiorBadges.push({
          id: `${figureId}_b${idx}`,
          text: b.text,
          position: pos,
          badgeType: b.kind ?? "generic",
          labelKind: b.text.includes("؟") ? "unknown" : "given",
        });
      }
    });
  }

  if (effectiveSpec.template === "geometry_scene") {
    const protectedVertexIds = new Set(
      (constructions ?? []).map((c) => ("id" in c && typeof c.id === "string" ? c.id : "")).filter(Boolean)
    );
    applyGeometrySceneRichAnnotations({
      spec: effectiveSpec,
      figureId,
      vertices,
      segments,
      angles,
      shadedRegions,
      interiorBadges,
      skipCollinearSplit: !("grid" in effectiveSpec && effectiveSpec.grid),
    });
    if (!("grid" in effectiveSpec && effectiveSpec.grid)) {
      healGeometrySceneTopology({
        vertices,
        segments,
        angles,
        polygons: effectiveSpec.polygons,
        contextPromptArabic,
        protectedVertexIds,
      });
      ensurePolygonEdgesAndSplitCollinear({
        spec: effectiveSpec,
        figureId,
        vertices,
        segments,
      });
      if (contextPromptArabic) {
        const preMarked = enrichGeometryFigureMarkingsFromPrompt(
          {
            figureId,
            familyId: "triangle_family",
            branchId: "triangle_base_general",
            titleArabic: "",
            notationLanguage,
            vertices,
            segments,
            angles,
            polygons: effectiveSpec.polygons,
          },
          contextPromptArabic,
          { skipCollinearSplit: true }
        );
        segments.splice(0, segments.length, ...preMarked.segments);
        angles.splice(0, angles.length, ...preMarked.angles);
      }
      refineGeometrySceneCoordinates({
        vertices,
        segments,
        angles,
        polygons: effectiveSpec.polygons,
      });
    }
  }

  let coordinateGrid: CanonicalGeometryFigureIR["coordinateGrid"] | undefined;
  if ("grid" in spec && spec.grid && vertices.length > 0) {
    const xs = vertices.map((v) => v.position.x);
    const ys = vertices.map((v) => v.position.y);
    coordinateGrid = {
      enabled: true,
      quadrantMode: "four_quadrant",
      xRange: [Math.min(-1, Math.floor(Math.min(...xs)) - 1), Math.max(1, Math.ceil(Math.max(...xs)) + 1)],
      yRange: [Math.min(-1, Math.floor(Math.min(...ys)) - 1), Math.max(1, Math.ceil(Math.max(...ys)) + 1)],
      step: 1,
      showGridLines: true,
      showAxesArrows: true,
      showTickNumbers: true,
    };
  }

  const branchId =
    coordinateGrid ? "quad_parallelogram_diagonals" : circles.length > 0 ? "circle_base_radius_chord" : "triangle_base_general";
  const familyId =
    coordinateGrid ? "analytic_coordinate_family" : circles.length > 0 ? "circle_family" : "triangle_family";

  return {
    figure: {
      figureId,
      familyId,
      branchId,
      titleArabic: spec.title || "شكل هندسي مركب",
      notationLanguage,
      vertices,
      segments,
      angles,
      circles: circles.length > 0 ? circles : undefined,
      arcs: arcs.length > 0 ? arcs : undefined,
      polygons: effectiveSpec.polygons,
      shadedRegions: shadedRegions.length > 0 ? shadedRegions : undefined,
      shadeNestedDifference:
        shadedRegions.length === 0 &&
        Boolean(
          contextPromptArabic &&
            /الجزء\s+المظلل|المساحة\s+المظللة|الفرق\s+بين\s+مساحت/.test(contextPromptArabic)
        )
          ? true
          : undefined,
      interiorBadges: interiorBadges.length > 0 ? interiorBadges : undefined,
      coordinateGrid,
    },
  };
}
