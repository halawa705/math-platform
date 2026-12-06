/**
 * @file prep-curriculum-and-circles-expansion.test.ts
 * @description اختبارات شاملة لتغطية قوالب الوحدة الثالثة للصفوف الإعدادية الثلاثة (1ع، 2ع، 3ع)
 * والدائرة الواحدة والدائرتين بجميع حالاتهما الـ 6 وجدول المرادفات الموسع (150+ اسم).
 */

import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { renderQuestionFigureSvg } from "../pdf-layout-engine/question-figure-svg-renderer";
import { normalizeStructuredTemplateAlias } from "./structured-figure-template-aliases";

describe("Preparatory 1-3 Unit 3 & Circles Expansion", () => {
  it("renders single circle with chord perpendicular MD⊥AB, two external tangents PA/PB, secant, and cyclic quad (English labels)", () => {
    const perpCard = `[شكل: {"template":"circle","center":"M","radius":"5 سم","chords":[["A","B","8 سم"]],"perpToChords":[{"chord":["A","B"],"foot":"D","lengthLabel":"3 سم","equalHalfTicks":true}]}]`;
    const perpRes = resolveStructuredFigureFromInput({ rawText: perpCard, figureId: "c_perp", notationLanguage: "english" });
    expect(perpRes.handled).toBe(true);
    expect(perpRes.figure?.vertices.some((v) => v.id === "D")).toBe(true);
    expect(perpRes.figure?.angles.some((a) => a.vertexId === "D" && a.isRightAngle)).toBe(true);

    const tanCard = `[شكل: {"template":"circle","center":"M","externalTangents":{"point":"P","touchPoints":["A","B"],"tangentLengthLabel":"12 سم","drawRadii":true,"drawCenterLine":true,"drawChordOfContact":true,"apexAngleLabel":"50°"}}]`;
    const tanRes = resolveStructuredFigureFromInput({ rawText: tanCard, figureId: "c_tan", notationLanguage: "english" });
    expect(tanRes.handled).toBe(true);
    expect(tanRes.figure?.vertices.map((v) => v.id)).toEqual(expect.arrayContaining(["M", "P", "A", "B"]));
    expect(tanRes.figure?.angles.filter((a) => a.isRightAngle).length).toBeGreaterThanOrEqual(2);
    const tanSvg = renderQuestionFigureSvg({ geometryFigure: tanRes.figure });
    expect(tanSvg).toContain("<circle");

    const cyclicCard = `[شكل: {"template":"cyclic_quadrilateral","center":"M","inscribedPolygon":{"vertices":["A","B","C","D"],"angles":{"A":"75°","C":"؟"},"diagonals":true},"concentricRadii":[2.2]}]`;
    const cycRes = resolveStructuredFigureFromInput({ rawText: cyclicCard, figureId: "c_cyc", notationLanguage: "english" });
    expect(cycRes.handled).toBe(true);
    expect(cycRes.figure?.circles?.length).toBe(2);
    expect(cycRes.figure?.vertices.map((v) => v.id)).toEqual(expect.arrayContaining(["A", "B", "C", "D"]));
  });

  it("renders all 6 two_circles states plus union and intersection shading", () => {
    const states = [
      "disjoint_external",
      "tangent_external",
      "intersecting",
      "tangent_internal",
      "disjoint_internal",
      "concentric",
    ] as const;

    for (const rel of states) {
      const card = `[شكل: {"template":"two_circles","relation":"${rel}","center1":"M","center2":"N","radius1":3.6,"radius2":2.4,"drawCommonChord":true,"chordMidpointLabel":"C","tangencyPoint":"A"}]`;
      const res = resolveStructuredFigureFromInput({ rawText: card, figureId: `tc_${rel}`, notationLanguage: "english" });
      expect(res.handled).toBe(true);
      expect(res.diagnosticsAr).toBeUndefined();
      expect(res.figure?.circles?.length).toBe(2);
      const svg = renderQuestionFigureSvg({ geometryFigure: res.figure });
      expect(svg).toContain("<circle");
    }

    const interShade = `[شكل: {"template":"circles_intersection","center1":"M","center2":"N","shade":"intersection","drawCommonChord":true}]`;
    const shadeRes = resolveStructuredFigureFromInput({ rawText: interShade, figureId: "tc_shade", notationLanguage: "english" });
    expect(shadeRes.handled).toBe(true);
    expect(shadeRes.rawSvgMarkup).toContain("<clipPath");

    const unionShade = `[شكل: {"template":"circles_union","center1":"M","center2":"N"}]`;
    const unionRes = resolveStructuredFigureFromInput({ rawText: unionShade, figureId: "tc_union", notationLanguage: "english" });
    expect(unionRes.handled).toBe(true);
    expect(unionRes.rawSvgMarkup).toContain("fill-opacity");
  });

  it("renders 1ع/2ع/3ع Unit 3 templates: paired_polygons, dilation_figure, parallel_zigzag, pythagoras_squares, venn_diagram", () => {
    const pairedRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"congruent_triangles","leftVertices":["A","B","C"],"rightVertices":["D","E","F"],"matchingSideTicks":[["AB","DE"],["BC","EF"]],"leftAngles":{"B":"55°"},"rightAngles":{"E":"؟"}}]`,
      figureId: "paired_1",
      notationLanguage: "english",
    });
    expect(pairedRes.handled).toBe(true);
    expect(pairedRes.figure?.polygons?.length).toBe(2);
    expect(pairedRes.diagnosticsAr).toBeUndefined();

    const dilRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"dilation","center":"C","scaleFactor":2,"originalVertices":["A","B","D"],"originalSides":{"AB":"4 سم"},"imageSides":{"A'B'":"؟"},"rayLabels":{"CA":"3 سم"}}]`,
      figureId: "dil_1",
      notationLanguage: "english",
    });
    expect(dilRes.handled).toBe(true);
    expect(dilRes.figure?.segments.some((s) => s.strokeStyle === "dashed")).toBe(true);

    const zigRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"m_shape","topLabels":["A","B"],"bottomLabels":["C","D"],"middleVertex":"E","topAngle":"42°","bottomAngle":"38°","middleAngle":"؟","drawMiddleParallel":true}]`,
      figureId: "zig_1",
      notationLanguage: "english",
    });
    expect(zigRes.handled).toBe(true);
    expect(zigRes.figure?.vertices.some((v) => v.id === "E")).toBe(true);

    const sqRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"pythagoras_squares","vertices":["A","B","C"],"areaLabels":{"AB":"9 سم²","BC":"16 سم²","AC":"؟"}}]`,
      figureId: "pyth_sq",
      notationLanguage: "english",
    });
    expect(sqRes.handled).toBe(true);
    expect(sqRes.rawSvgMarkup).toContain("9 سم²");

    const vennRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"venn","setsCount":2,"relation":"intersecting","setLabels":["X","Y"],"shade":"intersection","regions":{"leftOnly":"1, 3","both":"2, 4","rightOnly":"5, 7"}}]`,
      figureId: "venn_1",
      notationLanguage: "english",
    });
    expect(vennRes.handled).toBe(true);
    expect(vennRes.rawSvgMarkup).toContain("2, 4");
  });

  it("renders cartesian slope inclination angle, d-t custom steps, histogram mode cross, and ogive median lookup", () => {
    const slopeRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"cartesian_graph","xMin":-3,"xMax":4,"yMin":-2,"yMax":5,"functions":[{"kind":"linear","a":1,"b":1,"label":"L"}],"inclinationAngle":{"degrees":45,"label":"θ"},"projections":[{"point":[2,3],"label":"A","axis":"x","footLabel":"A'"}]}]`,
      figureId: "slope_g",
      notationLanguage: "english",
    });
    expect(slopeRes.handled).toBe(true);
    const slopeSvg = renderQuestionFigureSvg({ graphSpec: slopeRes.graphSpec });
    expect(slopeSvg).toContain("θ");
    expect(slopeSvg).toContain("A'");

    const dtRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"cartesian_graph","xMin":0,"xMax":5,"yMin":0,"yMax":500,"xStep":1,"yStep":100,"xLabel":"t","yLabel":"d","functions":[{"kind":"linear","a":100,"b":0}]}]`,
      figureId: "dt_g",
      notationLanguage: "english",
    });
    const dtSvg = renderQuestionFigureSvg({ graphSpec: dtRes.graphSpec });
    expect(dtSvg).toContain("500");

    const histRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"histogram","labels":"10-,20-,30-,40-","values":"4,12,8,3","showModeCross":true}]`,
      figureId: "hist_mode",
      notationLanguage: "english",
    });
    expect(histRes.rawSvgMarkup).toContain("المنوال");

    const ogiveRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"ogive","medianLookup":true,"labels":"10-,20-,30-,40-","values":"4,10,16,10"}]`,
      figureId: "ogive_med",
      notationLanguage: "english",
    });
    expect(ogiveRes.rawSvgMarkup).toContain("الوسيط");
  });

  it("normalizes exhaustive template synonyms across geometry, 3D solids, stats, and primary", () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ template: "right_triangle" }, "triangle"],
      [{ template: "similar_triangles" }, "paired_polygons"],
      [{ template: "intersecting_circles" }, "two_circles"],
      [{ template: "externally_tangent_circles" }, "two_circles"],
      [{ template: "hexagon" }, "polygon_regular"],
      [{ template: "cuboid" }, "solid_3d"],
      [{ template: "pie" }, "pie_chart"],
      [{ template: "ascending_ogive" }, "frequency_polygon"],
      [{ template: "boxplot" }, "box_plot"],
      [{ template: "stem_leaf" }, "stem_and_leaf"],
      [{ template: "intervals" }, "number_line"],
      [{ template: "tape_diagram" }, "bar_model"],
    ];
    for (const [input, expected] of cases) {
      expect(normalizeStructuredTemplateAlias(input).template).toBe(expected);
    }
  });
});
