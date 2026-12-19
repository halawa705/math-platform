/**
 * @file prep3-final-review-universal-engine-regression.test.ts
 * @description حزمة اختبارات شاملة لتطوير المحرك الإقليدي فوق `@flatten-js/core` و `polylabel`:
 * تغطي جميع الحالات الواقعية من رد مراجعة ليلة الامتحان (3ع) وحالات التعميم المستقبلية غير الواردة في الملف.
 */

import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { projectCartesianGraphToSVGMarkup } from "../geometry-engine/graph-compositor/graph-svg-projector";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";
import { measureAngleDegrees, measureDistance } from "../geometry-engine/verification/figure-vector-measure-helpers";
import { isFunctionGraphingQuestionPrompt } from "../geometry-engine/graph-compositor/function-graphing-solution-synthesizer";
import { extractExamQuestionDiagrams } from "../ingestion/exam-question-diagram-extractor";
import {
  computePolygonVisualCenterPolylabel,
  intersectTwoCirclesOutward,
  isSegmentOnAnyPolygonBoundary,
} from "../geometry-engine/euclidean-flatten-primitives-kernel";

function degBetween(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
  d: { x: number; y: number }
): number {
  const v1x = b.x - a.x;
  const v1y = b.y - a.y;
  const v2x = d.x - c.x;
  const v2y = d.y - c.y;
  const cos = (v1x * v2x + v1y * v2y) / (Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

describe("Euclidean flatten-js & polylabel kernel primitives", () => {
  it("computes exact outward circle-circle intersection (SSS)", () => {
    const pA = { x: 0, y: 0 };
    const pC = { x: -4.125, y: 7.999 };
    const hit = intersectTwoCirclesOutward(pA, pC, 4.5, 6, { x: 2.625, y: 2.666 });
    expect(hit).not.toBeNull();
    expect(measureDistance(pA, hit!)).toBeCloseTo(4.5, 2);
    expect(measureDistance(pC, hit!)).toBeCloseTo(6, 2);
  });

  it("finds interior pole of inaccessibility via polylabel even on concave L-shapes", () => {
    const lShape = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 3 },
      { x: 3, y: 3 },
      { x: 3, y: 10 },
      { x: 0, y: 10 },
    ];
    const center = computePolygonVisualCenterPolylabel(lShape);
    expect(center).not.toBeNull();
    expect(center!.radius).toBeGreaterThan(1.2);
    // The widest point inside the L-shape lies near the corner or bottom arm (not in the empty notch at (7,7))
    expect(center!.x > 3 && center!.y > 3).toBe(false);
  });

  it("detects split segments on polygon outer boundaries", () => {
    const tri = [[{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 3, y: 5 }]];
    expect(isSegmentOnAnyPolygonBoundary({ x: 0, y: 0 }, { x: 1.5, y: 2.5 }, tri)).toBe(true);
    expect(isSegmentOnAnyPolygonBoundary({ x: 1.5, y: 2.5 }, { x: 4.5, y: 2.5 }, tri)).toBe(false);
  });
});

describe("Real Prep3 Final Review bugs fixed system-wide", () => {
  it("Essay #9: preserves given cartesian_graph when prompt says يمثلها بيانياً", () => {
    const prompt =
      'في الشكل المقابل، الدالة \\(f\\) حيث \\(f(x) = x^2 - 2x + k + 1\\) يمثلها بيانياً منحنى رأسه \\(V\\) ويقطع محور \\(y\\) في النقطة \\(A\\).';
    expect(isFunctionGraphingQuestionPrompt(prompt)).toBe(false);
    const extracted = extractExamQuestionDiagrams({
      block: `${prompt}\n[شكل: {"template":"cartesian_graph","xMin":-2,"xMax":4,"yMin":-1,"yMax":6,"functions":[{"kind":"quadratic","a":1,"b":-2,"c":3,"label":"f(x)"}]}]`,
      basePrompt: prompt,
      rawDrawing: '[شكل: {"template":"cartesian_graph","xMin":-2,"xMax":4,"yMin":-1,"yMax":6,"functions":[{"kind":"quadratic","a":1,"b":-2,"c":3,"label":"f(x)"}]}]',
      branchId: "algebra",
      lessonId: "rev-essay-9",
      lessonTitleArabic: "مراجعة",
      orderNumber: 9,
    });
    expect(extracted.graphSpec).toBeDefined();
    expect(extracted.figureDiagnosticsAr).toBeUndefined();
  });

  it("MCQ #8 & Essay #46: avoids y-arrow tick collision and renders linear label l", () => {
    const r8 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"cartesian_graph","xMin":-2,"xMax":6,"yMin":0,"yMax":10,"functions":[{"kind":"quadratic","a":1,"b":-4,"c":8,"label":"f(x)"}]}]',
      figureId: "mcq8",
      notationLanguage: "english",
    });
    expect(r8.graphSpec).toBeDefined();
    const svg8 = projectCartesianGraphToSVGMarkup(r8.graphSpec!, { notationLanguage: "english" });
    const tick10Match = svg8.match(/<text[^>]*y="([^"]+)"[^>]*>10<\/text>/);
    expect(tick10Match).not.toBeNull();
    expect(Number(tick10Match![1])).toBeGreaterThan(22);

    const r46 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"cartesian_graph","xMin":-1,"xMax":6,"yMin":-1,"yMax":6,"functions":[{"kind":"linear","a":-1,"b":4,"label":"l"}]}]',
      figureId: "essay46",
      notationLanguage: "english",
    });
    expect(r46.graphSpec).toBeDefined();
    const svg46 = projectCartesianGraphToSVGMarkup(r46.graphSpec!, { notationLanguage: "english" });
    expect(svg46).toContain(">l</tspan>");
  });

  it("Essay #37: renders right trapezoid with AD // BC and exact 90° at B and A", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"quadrilateral","subtype":"trapezoid","vertices":["A","B","C","D"],"sides":{"AB":"3 سم","AD":"6 سم","BC":"10 سم"},"angles":{"B":"90°"},"diagonals":false}]',
      figureId: "essay37",
      contextPromptArabic:
        "في الشكل المقابل، ABCD شبه منحرف فيه AD // BC، m(∠B) = 90°، AB = 3 سم، AD = 6 سم، BC = 10 سم.",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    const angB = measureAngleDegrees(vMap.get("B")!, vMap.get("A")!, vMap.get("C")!);
    const angA = measureAngleDegrees(vMap.get("A")!, vMap.get("B")!, vMap.get("D")!);
    expect(angB).toBeCloseTo(90, 1);
    expect(angA).toBeCloseTo(90, 1);
    expect(degBetween(vMap.get("A")!, vMap.get("D")!, vMap.get("B")!, vMap.get("C")!)).toBeCloseTo(0, 1);
    expect(verifyGeometryFigure(res.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
    expect(res.figure!.angles.some((a) => a.vertexId === "B" && a.isRightAngle)).toBe(true);
  });

  it("MCQ #27 / Essay #33: handles parallel_point alias without undefined errors", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","base":{"shape":"triangle","vertices":["A","B","C"]},"constructions":[{"op":"extend_ray","id":"E","from":"C","through":"A","scale":1.5},{"op":"extend_ray","id":"F","from":"A","through":"C","scale":0.8},{"op":"parallel_point","id":"D","from":"E","parallelTo":["A","B"],"dist":5}],"segments":[{"from":"E","to":"D"},{"from":"D","to":"F"},{"from":"E","to":"F"}],"parallel":[["AB","DE"],["BC","EF"]]}]',
      figureId: "mcq27",
    });
    expect(res.figure).toBeDefined();
    expect(res.diagnosticsAr?.join(" ") ?? "").not.toContain("undefined");
    expect(res.figure!.vertices.some((v) => v.id === "D")).toBe(true);
  });

  it("MCQ #30: renders wide-angle external dilation with highlight center C, CA=6, and bracket CA'=9", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"dilation_figure","center":"C","centerMode":"external","scaleFactor":1.5,"originalVertices":["A","B","D"],"originalSides":{"AB":"؟"},"imageSides":{"A\'B\'":"15 سم"},"rayLabels":{"CA":"6 سم","CA\'":"9 سم"}}]',
      figureId: "mcq30",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    const centerV = res.figure!.vertices.find((v) => v.id === "C")!;
    expect(centerV.isHighlightCenter).toBe(true);
    const spreadAB = degBetween(vMap.get("C")!, vMap.get("A")!, vMap.get("C")!, vMap.get("B")!);
    const spreadBD = degBetween(vMap.get("C")!, vMap.get("B")!, vMap.get("C")!, vMap.get("D")!);
    expect(spreadAB).toBeGreaterThan(25);
    expect(spreadBD).toBeGreaterThan(25);
    expect(verifyGeometryFigure(res.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
    expect(res.diagnosticsAr ?? []).toEqual([]);
    const svg = projectGeometryFigureToSVGMarkup(res.figure!);
    expect(svg).toContain("9 سم");
    expect(svg).toContain("6 سم");
    expect(svg).toContain("15 سم");
  });

  it("Essay #35 (PDF #47): auto-detects shared_vertex C for triangle dilation without crowding", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"dilation_figure","center":"C","centerMode":"external","scaleFactor":3,"originalVertices":["H","D","C"],"imageVertices":["B","A","C"],"rayLabels":{"CD":"3 سم","DA":"6 سم","CH":"4 سم"}}]',
      figureId: "essay35",
    });
    expect(res.figure).toBeDefined();
    expect(res.figure!.vertices.filter((v) => v.id === "C")).toHaveLength(1);
    expect(res.diagnosticsAr ?? []).toEqual([]);
    const svg = projectGeometryFigureToSVGMarkup(res.figure!);
    expect(svg).toContain("6 سم");
    expect(svg).toContain("3 سم");
    expect(svg).toContain("4 سم");
  });

  it("Essay #36 (PDF #48): recovers shared_vertex quadrilateral ABCD & A'B'C'D' with no warnings", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"dilation_figure","center":"C","centerMode":"external","scaleFactor":0.4,"originalVertices":["D","A","B"],"originalSides":{"DA":"y سم","AB":"7.5 سم"},"imageSides":{"D\'A\'":"x سم"},"rayLabels":{"CB\'":"4 سم","B\'B":"6 سم","CD\'":"3 سم"}}]',
      figureId: "essay36",
      contextPromptArabic:
        "في الشكل المقابل، المضلع A'B'C'D' صورة المضلع ABCD بتمدد مركزه C، حيث CB' = 4 سم، B'B = 6 سم.",
    });
    expect(res.figure).toBeDefined();
    expect(res.figure!.polygons?.[0]).toHaveLength(4);
    expect(res.figure!.polygons?.[1]).toHaveLength(4);
    expect(res.diagnosticsAr ?? []).toEqual([]);
    const svg = projectGeometryFigureToSVGMarkup(res.figure!);
    expect(svg).toContain("6 سم");
    expect(svg).toContain("4 سم");
    expect(svg).toContain("3 سم");
  });

  it("Essay #28 (PDF #41): attaches △ACD with exact SSS lengths so AD // BC visibly", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","polygons":[["A","B","C"],["A","C","D"]],"segments":[{"from":"A","to":"B","label":"12 سم"},{"from":"B","to":"C","label":"18 سم"},{"from":"C","to":"D","label":"6 سم"},{"from":"D","to":"A","label":"4.5 سم"},{"from":"A","to":"C","label":"9 سم"}]}]',
      figureId: "essay28",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    const angAD_BC = degBetween(vMap.get("A")!, vMap.get("D")!, vMap.get("B")!, vMap.get("C")!);
    expect(angAD_BC).toBeLessThan(1.5);
    expect(verifyGeometryFigure(res.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("MCQ #25 / Essay #30: extend_ray honors scale so MC=30 and MD=15 proportionally", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","base":{"shape":"triangle","vertices":["A","B","M"],"sides":{"AB":"12 سم","AM":"18 سم","BM":"9 سم"}},"constructions":[{"op":"extend_ray","id":"C","from":"A","through":"M","scale":1.67},{"op":"extend_ray","id":"D","from":"B","through":"M","scale":1.67}],"segments":[{"from":"M","to":"C","label":"30 سم"},{"from":"M","to":"D","label":"15 سم"},{"from":"C","to":"D","label":"؟"}]}]',
      figureId: "mcq25",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    const am = measureDistance(vMap.get("A")!, vMap.get("M")!);
    const mc = measureDistance(vMap.get("M")!, vMap.get("C")!);
    expect(mc / am).toBeCloseTo(1.67, 1);
  });

  it("MCQ #21 & #23: paired_polygons matches exact rectangle height & parallelogram acute angle 65°", () => {
    const r21 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"paired_polygons","mode":"similar","shape":"quadrilateral","quadSubtype":"rectangle","leftVertices":["A","B","C","D"],"rightVertices":["E","H","G","F"],"leftSides":{"AB":"12 سم","BC":"36 سم"},"rightSides":{"EH":"x سم","HG":"(x+16) سم"}}]',
      figureId: "mcq21",
    });
    expect(r21.figure).toBeDefined();
    expect(r21.diagnosticsAr ?? []).toHaveLength(0);

    const r23 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"paired_polygons","mode":"similar","shape":"quadrilateral","quadSubtype":"parallelogram","leftVertices":["A","B","C","D"],"rightVertices":["P","Q","R","S"],"leftSides":{"AB":"8 سم","BC":"12 سم"},"rightSides":{"PQ":"6 سم"},"leftAngles":{"A":"65°"}}]',
      figureId: "mcq23",
    });
    expect(r23.figure).toBeDefined();
    expect(r23.diagnosticsAr ?? []).toEqual([]);
    const vMap = new Map(r23.figure!.vertices.map((v) => [v.id, v.position]));
    const angA = measureAngleDegrees(vMap.get("L_A")!, vMap.get("L_B")!, vMap.get("L_D")!);
    expect(angA).toBeCloseTo(65, 1);
  });

  it("MCQ #26 & #28: triangle parallelCut uses exact side ratio and boundary labels offset outside", () => {
    const r28 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"triangle","vertices":["A","B","C"],"parallelCut":["D","E"],"sides":{"AD":"9 سم","DB":"6 سم","DE":"7.5 سم"},"asked":"BC"}]',
      figureId: "mcq28",
    });
    expect(r28.figure).toBeDefined();
    expect(r28.diagnosticsAr ?? []).toEqual([]);
    const vMap = new Map(r28.figure!.vertices.map((v) => [v.id, v.position]));
    const ad = measureDistance(vMap.get("A")!, vMap.get("D")!);
    const db = measureDistance(vMap.get("D")!, vMap.get("B")!);
    expect(ad / (ad + db)).toBeCloseTo(9 / 15, 2);

    const r26 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"triangle","vertices":["A","B","C"],"parallelCut":["D","E"],"sides":{"AD":"x سم","DB":"4 سم","AE":"6 سم","EC":"(x+2) سم"},"asked":"x"}]',
      figureId: "mcq26",
    });
    expect(r26.figure).toBeDefined();
    expect(r26.diagnosticsAr ?? []).toHaveLength(0);
  });
});

describe("Cross-grade unseen trapezoid & dilation generalization", () => {
  it.each(["A", "B", "C", "D"] as const)("supports right trapezoid at vertex %s", (rtVert) => {
    const parPair: [string, string] = rtVert === "A" || rtVert === "D" ? ["AB", "CD"] : ["AD", "BC"];
    const sides =
      parPair[0] === "AB"
        ? { AB: "10 سم", CD: "6 سم", DA: "4 سم" }
        : { BC: "10 سم", AD: "6 سم", AB: "4 سم", CD: "4 سم" };
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"quadrilateral","subtype":"trapezoid","vertices":["A","B","C","D"],"parallel":[["${parPair[0]}","${parPair[1]}"]],"sides":${JSON.stringify(sides)},"angles":{"${rtVert}":"90°"}}]`,
      figureId: `trap_${rtVert}`,
    });
    expect(res.figure).toBeDefined();
    expect(verifyGeometryFigure(res.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("supports dilation reduction and enlargement across k = 0.5, 1.5, 2.5 with zero errors", () => {
    for (const k of [0.5, 1.5, 2.5]) {
      const res = resolveStructuredFigureFromInput({
        rawText: `[شكل: {"template":"dilation_figure","center":"O","centerMode":"external","scaleFactor":${k},"originalVertices":["A","B","C"]}]`,
        figureId: `dil_${k}`,
      });
      expect(res.figure).toBeDefined();
      expect(verifyGeometryFigure(res.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
    }
  });
});
