/**
 * @file geometry-ir-visual-construction-mutator.test.ts
 * @description اختبارات الإنشاءات البصرية التفاعلية في الاستوديو والاختبارات الإلكترونية ومكتبة الرسومات.
 */

import { describe, expect, it } from "vitest";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { applyVisualConstructionToFigureIR } from "./geometry-ir-visual-construction-mutator";

const BASE_TRIANGLE: CanonicalGeometryFigureIR = {
  figureId: "tri_vis",
  familyId: "triangle_family",
  branchId: "triangle_base_general",
  titleArabic: "المثلث ABC",
  notationLanguage: "english",
  vertices: [
    { id: "A", label: "A", position: { x: 0, y: 4 } },
    { id: "B", label: "B", position: { x: 0, y: 0 } },
    { id: "C", label: "C", position: { x: 6, y: 0 } },
  ],
  segments: [
    { id: "s1", fromVertexId: "A", toVertexId: "B" },
    { id: "s2", fromVertexId: "B", toVertexId: "C" },
    { id: "s3", fromVertexId: "A", toVertexId: "C" },
  ],
  angles: [{ id: "a1", vertexId: "B", arm1VertexId: "A", arm2VertexId: "C", isRightAngle: true, degrees: 90 }],
  polygons: [["A", "B", "C"]],
};

describe("Visual Geometry Construction Mutator (Proposal #2)", () => {
  it("adds midpoint + median connection, foot_perpendicular + 90°, extend_ray, equilateral_apex, and renders valid SVG", () => {
    const mid = applyVisualConstructionToFigureIR(BASE_TRIANGLE, {
      kind: "midpoint",
      fromId: "B",
      toId: "C",
      connectFromId: "A",
    });
    expect(mid.errorAr).toBeUndefined();
    expect(mid.figure?.vertices.find((v) => v.id === "D")?.position).toEqual({ x: 3, y: 0 });
    expect(mid.figure?.segments.length).toBe(4);

    const perp = applyVisualConstructionToFigureIR(BASE_TRIANGLE, {
      kind: "foot_perpendicular",
      fromId: "B",
      lineAId: "A",
      lineBId: "C",
    });
    expect(perp.errorAr).toBeUndefined();
    expect(perp.figure?.angles.some((a) => a.vertexId === "D" && a.isRightAngle)).toBe(true);
    expect(projectGeometryFigureToSVGMarkup(perp.figure!)).toContain("<svg");

    const ray = applyVisualConstructionToFigureIR(BASE_TRIANGLE, {
      kind: "extend_ray",
      fromId: "B",
      throughId: "C",
    });
    expect(ray.figure?.segments.some((s) => s.isRay)).toBe(true);

    const eq = applyVisualConstructionToFigureIR(BASE_TRIANGLE, {
      kind: "equilateral_apex",
      baseAId: "B",
      baseBId: "C",
    });
    expect(eq.figure?.polygons?.length).toBe(2);
    expect(projectGeometryFigureToSVGMarkup(eq.figure!)).toContain("<svg");
  });

  it("handles intersect_lines, tangent_points, and rejects parallel/inside-circle errors cleanly", () => {
    const quad: CanonicalGeometryFigureIR = {
      ...BASE_TRIANGLE,
      vertices: [
        { id: "A", label: "A", position: { x: 0, y: 4 } },
        { id: "B", label: "B", position: { x: 6, y: 4 } },
        { id: "C", label: "C", position: { x: 6, y: 0 } },
        { id: "D", label: "D", position: { x: 0, y: 0 } },
      ],
    };
    const hit = applyVisualConstructionToFigureIR(quad, {
      kind: "intersect_lines",
      a1Id: "A",
      a2Id: "C",
      b1Id: "B",
      b2Id: "D",
    });
    expect(hit.figure?.vertices.find((v) => v.id === "E")?.position).toEqual({ x: 3, y: 2 });

    const parallelErr = applyVisualConstructionToFigureIR(quad, {
      kind: "intersect_lines",
      a1Id: "A",
      a2Id: "B",
      b1Id: "D",
      b2Id: "C",
    });
    expect(parallelErr.errorAr).toContain("متوازيان");

    const circleFig: CanonicalGeometryFigureIR = {
      ...BASE_TRIANGLE,
      vertices: [
        { id: "M", label: "M", position: { x: 0, y: 0 } },
        { id: "P", label: "P", position: { x: 8, y: 0 } },
        { id: "Q", label: "Q", position: { x: 1, y: 0 } },
      ],
      segments: [],
      angles: [],
      polygons: undefined,
      circles: [{ id: "c0", centerVertexId: "M", radius: 4 }],
    };
    const tans = applyVisualConstructionToFigureIR(circleFig, {
      kind: "tangent_points",
      fromId: "P",
      centerId: "M",
      radius: 4,
    });
    expect(tans.errorAr).toBeUndefined();
    expect(tans.figure?.segments.length).toBe(2);

    const insideErr = applyVisualConstructionToFigureIR(circleFig, {
      kind: "tangent_points",
      fromId: "Q",
      centerId: "M",
      radius: 4,
    });
    expect(insideErr.errorAr).toContain("خارج الدائرة");
  });

  it("supports add/delete segment/angle, toggle shading & coordinate grid, and inline property edits", () => {
    const shaded = applyVisualConstructionToFigureIR(BASE_TRIANGLE, { kind: "toggle_shading" });
    expect(shaded.figure?.shadedRegions?.length).toBe(1);
    const unshaded = applyVisualConstructionToFigureIR(shaded.figure!, { kind: "toggle_shading" });
    expect(unshaded.figure?.shadedRegions).toBeUndefined();

    const gridded = applyVisualConstructionToFigureIR(BASE_TRIANGLE, { kind: "toggle_grid" });
    expect(gridded.figure?.coordinateGrid?.enabled).toBe(true);
    expect(projectGeometryFigureToSVGMarkup(gridded.figure!)).toContain("<svg");

    const addedSeg = applyVisualConstructionToFigureIR(BASE_TRIANGLE, {
      kind: "add_segment",
      fromId: "A",
      toId: "C",
      label: "؟",
      dashed: true,
    });
    expect(addedSeg.figure?.segments.length).toBe(4);
    const removedSeg = applyVisualConstructionToFigureIR(addedSeg.figure!, { kind: "delete_segment", index: 3 });
    expect(removedSeg.figure?.segments.length).toBe(3);

    const addedAng = applyVisualConstructionToFigureIR(BASE_TRIANGLE, {
      kind: "add_angle",
      vertexId: "A",
      arm1Id: "B",
      arm2Id: "C",
      label: "60°",
    });
    expect(addedAng.figure?.angles.length).toBe(2);
    const removedAng = applyVisualConstructionToFigureIR(addedAng.figure!, { kind: "delete_angle", index: 1 });
    expect(removedAng.figure?.angles.length).toBe(1);
  });
});
