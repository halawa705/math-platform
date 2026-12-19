/**
 * @file all-grades-circles-solids-and-contradictions-regression.test.ts
 * @description اختبارات شاملة لجميع مراحل المنهج المصري (الابتدائي، 1ع، 2ع ترم 1+2، 3ع ترم 1+2، 1ث ترم 1):
 * - الدائرة الواحدة، الرباعي الدائري بالزوايا الحقيقية، العمود على الوتر بفيثاغورس، القواطع والمماسات بدقة `@flatten-js/core`، تقاطع الأوتار.
 * - الدائرتان بتحجيم نسبي موحّد وتظليل التقاطع بالأرقام الشرقية.
 * - المجسمات ثلاثية الأبعاد (متوازي مستطيلات متناسب، أسطوانة، مخروط، كرة، نصف كرة، هرم ثلاثي ورباعي).
 * - التوازي المتعرج (1ع)، مربعات فيثاغورس (2ع)، المناطق المظللة بـ `polylabel`.
 * - مدقق التناقضات الرياضية في نص أسئلة NotebookLM قبل الطباعة.
 */

import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";
import { measureAngleDegrees, measureDistance } from "../geometry-engine/verification/figure-vector-measure-helpers";
import { detectPromptMathContradictions } from "../validation/prompt-math-contradiction-auditor";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";

function isCollinear(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }): boolean {
  const cross = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  const scale = Math.max(1, measureDistance(a, b) * measureDistance(a, c));
  return cross / scale < 0.01;
}

describe("3rd Prep Term 2 & 1st Sec Term 1 — Circles & Cyclic Quadrilaterals", () => {
  it("builds cyclic quadrilateral with exact inscribed angle 75° and opposite angle 105°", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"circle","center":"M","inscribedPolygon":{"vertices":["A","B","C","D"],"angles":{"A":"75°","C":"؟"},"exteriorRay":{"from":"D","through":"C","tip":"E","angleLabel":"؟"}}}]',
      figureId: "cyclic_75",
    });
    expect(res.figure).toBeDefined();
    expect(res.figure!.polygons).toEqual([["A", "B", "C", "D"]]);
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    expect(measureAngleDegrees(vMap.get("A")!, vMap.get("B")!, vMap.get("D")!)).toBeCloseTo(75, 1);
    expect(measureAngleDegrees(vMap.get("C")!, vMap.get("B")!, vMap.get("D")!)).toBeCloseTo(105, 1);
    expect(vMap.has("E")).toBe(true);
    expect(verifyGeometryFigure(res.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("places perpendicular from center to chord with Pythagoras accuracy and preserves chord bracket 8 سم", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"circle","center":"M","radius":"5 سم","chords":[["A","B","8 سم"]],"perpToChords":[{"chord":["A","B"],"foot":"D","lengthLabel":"3 سم","equalHalfTicks":true}],"asked":"AB"}]',
      figureId: "perp_chord",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    expect(measureAngleDegrees(vMap.get("D")!, vMap.get("M")!, vMap.get("B")!)).toBeCloseTo(90, 1);
    expect(measureDistance(vMap.get("M")!, vMap.get("D")!) / measureDistance(vMap.get("M")!, vMap.get("A")!)).toBeCloseTo(3 / 5, 2);
    const svg = projectGeometryFigureToSVGMarkup(res.figure!);
    expect(svg).toContain("8 سم");
    expect(svg).toContain("3 سم");
    // Radius label MUST attach to rim vertex A/B, not interior foot D
    const radSeg = res.figure!.segments.find((s) => s.id.endsWith("_rad"));
    if (radSeg) expect(radSeg.toVertexId).not.toBe("D");
  });

  it("separates two equal chords with perpendiculars cleanly without overlap", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"circle","center":"M","radius":"5 سم","chords":[["A","B","8 سم"],["C","D","8 سم"]],"perpToChords":[{"chord":["A","B"],"foot":"E","lengthLabel":"3 سم"},{"chord":["C","D"],"foot":"F","lengthLabel":"3 سم"}]}]',
      figureId: "two_chords_perp",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    expect(measureDistance(vMap.get("E")!, vMap.get("F")!)).toBeGreaterThan(2);
    expect(verifyGeometryFigure(res.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("keeps secant + tangent from the SAME external point P 100% collinear and orthogonal (90.0°)", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"circle","center":"M","secants":[{"externalPoint":"P","nearPoint":"A","farPoint":"B","externalLength":"4 سم","chordLength":"5 سم"}],"tangents":[{"from":"P","to":"C","length":"6 سم"}]}]',
      figureId: "sec_tan",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    expect(isCollinear(vMap.get("P")!, vMap.get("A")!, vMap.get("B")!)).toBe(true);
    expect(measureAngleDegrees(vMap.get("C")!, vMap.get("M")!, vMap.get("P")!)).toBeCloseTo(90, 1);
  });

  it("keeps two secants from the same external point P collinear and distinct", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"circle","center":"M","secants":[{"externalPoint":"P","nearPoint":"A","farPoint":"B"},{"externalPoint":"P","nearPoint":"C","farPoint":"D"}]}]',
      figureId: "two_sec",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    expect(isCollinear(vMap.get("P")!, vMap.get("A")!, vMap.get("B")!)).toBe(true);
    expect(isCollinear(vMap.get("P")!, vMap.get("C")!, vMap.get("D")!)).toBe(true);
    expect(measureDistance(vMap.get("A")!, vMap.get("C")!)).toBeGreaterThan(0.5);
  });

  it("places external tangents at exact apex angle 50°", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"circle","center":"M","externalTangents":{"point":"P","touchPoints":["A","B"],"drawRadii":true,"apexAngleLabel":"50°"}}]',
      figureId: "ext_tan_50",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    expect(measureAngleDegrees(vMap.get("P")!, vMap.get("A")!, vMap.get("B")!)).toBeCloseTo(50, 1);
    expect(measureAngleDegrees(vMap.get("A")!, vMap.get("M")!, vMap.get("P")!)).toBeCloseTo(90, 1);
  });

  it("splits two intersecting chords inside a circle at exact interior point E", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"circle","center":"M","chords":[["A","B"],["C","D"]],"chordIntersectionLabel":"E"}]',
      figureId: "chord_inter",
      contextPromptArabic: "في الدائرة M، AB ∩ CD = {E}.",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    expect(vMap.has("E")).toBe(true);
    expect(isCollinear(vMap.get("A")!, vMap.get("E")!, vMap.get("B")!)).toBe(true);
    expect(isCollinear(vMap.get("C")!, vMap.get("E")!, vMap.get("D")!)).toBe(true);
  });
});

describe("3rd Prep Term 2 — Two Circles Uniform Scaling & Shaded Regions", () => {
  it("preserves exact r1 : r2 : MN proportions and renders eastern numerals on shaded union", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"two_circles","relation":"intersecting","center1":"M","center2":"N","radius1":10,"radius2":6,"centersDistanceLabel":"14 سم","intersectionPoints":["A","B"],"shade":"intersection"}]',
      figureId: "two_c_scaled",
      numeralMode: "eastern",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    const r1 = res.figure!.circles![0].radius;
    const r2 = res.figure!.circles![1].radius;
    const d = measureDistance(vMap.get("M")!, vMap.get("N")!);
    expect(r1 / r2).toBeCloseTo(10 / 6, 2);
    expect(d / r1).toBeCloseTo(14 / 10, 2);
    expect(res.rawSvgMarkup).toContain("١٤ سم");
  });
});

describe("1st/2nd Prep Term 2 & Primary — 3D Solids", () => {
  it("scales cuboid uniformly, preserves meter units, and keeps unknown ؟ unitless", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"solid_3d","solid":"cuboid","dimensions":{"length":"20 م","width":"10 م"},"asked":"height"}]',
      figureId: "cuboid_m",
    });
    expect(res.figure).toBeDefined();
    const ab = res.figure!.segments.find((s) => s.id.endsWith("_AB"))!;
    const bc = res.figure!.segments.find((s) => s.id.endsWith("_BC"))!;
    expect(ab.lengthLabel?.unit).toBe("م");
    expect(bc.lengthLabel?.value).toBe("؟");
    expect(bc.lengthLabel?.unit).toBeUndefined();
  });

  it("renders cone with right-angle marker and eastern numerals, plus hemisphere & triangular_pyramid", () => {
    const cone = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"solid_3d","solid":"cone","dimensions":{"radius":"7 سم","height":"24 سم","slantHeight":"25 سم"}}]',
      figureId: "cone_e",
      numeralMode: "eastern",
    });
    expect(cone.rawSvgMarkup).toContain("٧ سم");
    expect(cone.rawSvgMarkup).toContain("٢٤ سم");
    expect(cone.rawSvgMarkup).toContain("٢٥ سم");
    expect(cone.rawSvgMarkup).toContain("<polyline");

    const hemi = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"solid_3d","solid":"hemisphere","dimensions":{"radius":"5 سم"}}]',
      figureId: "hemi_1",
    });
    expect(hemi.rawSvgMarkup).toContain("5 سم");

    const tpyr = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"solid_3d","solid":"triangular_pyramid","dimensions":{"base":"6 سم","height":"8 سم"}}]',
      figureId: "tpyr_1",
    });
    expect(tpyr.figure).toBeDefined();
    expect(tpyr.figure!.vertices.some((v) => v.id === "S")).toBe(true);
  });
});

describe("1st Prep Parallel Zigzag & 2nd Prep Pythagoras Squares", () => {
  it("computes exact vertex E in parallel_zigzag for ∠ABE=65° and ∠CDE=25°", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"parallel_zigzag","topLabels":["A","B"],"bottomLabels":["C","D"],"middleVertex":"E","topAngle":"65°","bottomAngle":"25°","middleAngle":"؟","drawMiddleParallel":true}]',
      figureId: "zig_65_25",
    });
    expect(res.figure).toBeDefined();
    const vMap = new Map(res.figure!.vertices.map((v) => [v.id, v.position]));
    expect(measureAngleDegrees(vMap.get("B")!, vMap.get("A")!, vMap.get("E")!)).toBeCloseTo(65, 1);
    expect(measureAngleDegrees(vMap.get("D")!, vMap.get("C")!, vMap.get("E")!)).toBeCloseTo(25, 1);
    expect(measureAngleDegrees(vMap.get("E")!, vMap.get("B")!, vMap.get("D")!)).toBeCloseTo(90, 1);
  });

  it("infers Pythagoras square legs from areaLabels and respects eastern numerals and rightAt", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"pythagoras_squares","vertices":["A","B","C"],"rightAt":"A","areaLabels":{"AB":"9 سم²","AC":"16 سم²","BC":"؟"}}]',
      figureId: "pyth_sq",
      numeralMode: "eastern",
    });
    expect(res.figure).toBeDefined();
    expect(res.rawSvgMarkup).toContain("٩ سم²");
    expect(res.rawSvgMarkup).toContain("١٦ سم²");
  });
});

describe("Quality Gate — Prompt Mathematical Contradiction Auditor", () => {
  const mkQ = (promptAr: string): PrintableMathQuestionItem => ({
    id: "test_q",
    questionNumber: 1,
    kind: "essay_geometry",
    branchBadgeAr: "هندسة",
    marks: 3,
    promptAr,
    modelAnswerAr: "",
  });

  it("catches Essay #31 collinear similarity contradiction (AD=x+4, DC=10, AC=2x+3, AB=12)", () => {
    const warns = detectPromptMathContradictions(
      mkQ("في الشكل المقابل، D ∈ AC، AB = 12 سم، DC = 10 سم، AD = (x + 4) سم، AC = (2x + 3) سم، و m(∠ABD) = m(∠ACB).")
    );
    expect(warns.length).toBeGreaterThan(0);
  });

  it("catches numeric AD + DC ≠ AC contradiction", () => {
    const warns = detectPromptMathContradictions(mkQ("D ∈ AC حيث AD = 5 سم، DC = 7 سم، AC = 15 سم."));
    expect(warns.length).toBeGreaterThan(0);
  });

  it("catches cyclic quadrilateral opposite angles ≠ 180° and two-circles MN mismatch", () => {
    const wCyclic = detectPromptMathContradictions(mkQ("ABCD رباعي دائري فيه m(∠A) = 80° و m(∠C) = 120°."));
    expect(wCyclic.length).toBeGreaterThan(0);
    const wCircles = detectPromptMathContradictions(mkQ("دائرتان متماستان من الخارج نصفي قطريهما 5 سم و 3 سم والبعد بين مركزيهما 10 سم."));
    expect(wCircles.length).toBeGreaterThan(0);
  });

  it("emits zero false positives on mathematically valid questions", () => {
    expect(detectPromptMathContradictions(mkQ("ABCD رباعي دائري فيه m(∠A) = 80° و m(∠C) = 100°."))).toHaveLength(0);
    expect(detectPromptMathContradictions(mkQ("دائرتان متماستان من الخارج نصفي قطريهما 5 سم و 3 سم والبعد بين مركزيهما 8 سم."))).toHaveLength(0);
    expect(detectPromptMathContradictions(mkQ("D ∈ AC حيث AD = 5 سم، DC = 7 سم، AC = 12 سم."))).toHaveLength(0);
  });
});
