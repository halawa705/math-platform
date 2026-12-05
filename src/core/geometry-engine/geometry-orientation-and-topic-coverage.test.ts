import { describe, expect, it } from "vitest";
import {
  applyOrientationTransformToQuestions,
  canTransformGeometryFigureOrientation,
  transformGeometryFigureOrientation,
} from "./geometry-figure-orientation-transformer";
import { verifyGeometryFigure } from "./verification/geometry-figure-verification-orchestrator";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { analyzePrintableSheetTopicCoverage } from "../validation/printable-sheet-topic-coverage-analyzer";
import { auditPrintableSheetQualityGate } from "../validation/printable-sheet-quality-gate-auditor";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";

describe("Geometry Infinite 4-Direction Rotation, Flip & Lesson Topic Coverage Counter", () => {
  it("rotates clockwise & counter-clockwise cleanly across infinite 90-degree cycles while preserving all properties", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"B":"-3,2","A":,"M":,"D":,"C":"0,-3"},"segments":[["B","A"],["M","D"],["M","C"],["B","M"]],"angles":[{"vertex":"B","rays":["A","M"],"label":"120°"},{"vertex":"M","rays":["C","D"],"type":"right"},{"vertex":"M","rays":["B","C"],"label":"؟"}]}]`,
      figureId: "rot_e14",
      contextPromptArabic: "في الشكل المقابل: BA // MD و MC ⊥ MD و m(∠B) = 120°",
    });
    const base = res.figure!;
    expect(canTransformGeometryFigureOrientation(base)).toBe(true);

    // 4× 90° clockwise cycles back to exact starting positions
    let cur = base;
    for (let i = 0; i < 4; i++) {
      cur = transformGeometryFigureOrientation(cur, "rotate_cw");
      expect(verifyGeometryFigure(cur).issues.filter((x) => x.severity === "error")).toEqual([]);
      expect(cur.segments.filter((s) => s.parallelArrows === 1).length).toBeGreaterThanOrEqual(2);
      expect(cur.angles.some((a) => a.isRightAngle)).toBe(true);
    }
    expect(cur.vertices.map((v) => v.position)).toEqual(base.vertices.map((v) => v.position));

    // rotate_cw followed by rotate_ccw cancels cleanly
    const ccw = transformGeometryFigureOrientation(transformGeometryFigureOrientation(base, "rotate_cw"), "rotate_ccw");
    expect(ccw.vertices.map((v) => v.position)).toEqual(base.vertices.map((v) => v.position));

    // 2× horizontal flip returns to exact starting positions
    const flippedOnce = transformGeometryFigureOrientation(base, "flip_h");
    expect(flippedOnce.vertices.map((v) => v.position)).not.toEqual(base.vertices.map((v) => v.position));
    expect(verifyGeometryFigure(flippedOnce).issues.filter((x) => x.severity === "error")).toEqual([]);
    const flippedTwice = transformGeometryFigureOrientation(flippedOnce, "flip_h");
    expect(flippedTwice.vertices.map((v) => v.position)).toEqual(base.vertices.map((v) => v.position));

    // Coordinate grids & rawSvgMarkup cannot be blindly rotated
    expect(canTransformGeometryFigureOrientation({ ...base, rawSvgMarkup: "<svg/>" })).toBe(false);
    expect(canTransformGeometryFigureOrientation({
      ...base,
      coordinateGrid: { enabled: true, quadrantMode: "four_quadrant", xRange: [-4, 4], yRange: [-4, 4] },
    })).toBe(false);
  });

  it("updates and locks target figure in printable questions without altering other questions", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"triangle","vertices":["A","B","C"],"angles":{"A":"50°","B":"60°"}}]`,
      figureId: "tri_1",
    });
    const q1: PrintableMathQuestionItem = {
      id: "q1",
      questionNumber: 1,
      kind: "mcq",
      branchBadgeAr: "الهندسة",
      marks: 1,
      promptAr: "في الشكل المقابل أوجد زاوية C.",
      mcqChoicesAr: ["70°", "60°", "50°", "80°"],
      correctMcqIndex: 0,
      modelAnswerAr: "70°",
      geometryFigure: res.figure,
    };
    const q2: PrintableMathQuestionItem = { ...q1, id: "q2", questionNumber: 2, geometryFigure: { ...res.figure!, figureId: "tri_2" } };
    const updated = applyOrientationTransformToQuestions([q1, q2], "tri_1", "rotate_ccw");
    expect(updated[0].isFigureLocked).toBe(true);
    expect(updated[0].geometryFigure!.vertices).not.toEqual(q1.geometryFigure!.vertices);
    expect(updated[1].isFigureLocked).toBeUndefined();
    expect(updated[1].geometryFigure!.vertices).toEqual(q2.geometryFigure!.vertices);
  });

  it("computes lesson/topic coverage counts and with-figure tallies for pre-print auditing", () => {
    const resTri = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"triangle","vertices":["A","B","C"],"angles":{"A":"50°","B":"60°"}}]`,
      figureId: "cov_tri",
    }).figure;
    expect(resTri).toBeDefined();
    const sample: PrintableMathQuestionItem[] = [
      { id: "1", questionNumber: 1, kind: "mcq", branchBadgeAr: "الهندسة", marks: 1, promptAr: "زاويتان متتامتان قياسهما x و 2x", mcqChoicesAr: ["1", "2", "3", "4"], correctMcqIndex: 0, modelAnswerAr: "1" },
      { id: "2", questionNumber: 2, kind: "essay_geometry", branchBadgeAr: "الهندسة", marks: 2, promptAr: "AB // CD و AC قاطع لهما", modelAnswerAr: "60°", geometryFigure: resTri },
      { id: "3", questionNumber: 3, kind: "mcq", branchBadgeAr: "الهندسة", marks: 1, promptAr: "ABC مثلث فيه AB = 5 سم", mcqChoicesAr: ["1", "2", "3", "4"], correctMcqIndex: 0, modelAnswerAr: "1", geometryFigure: resTri },
      { id: "4", questionNumber: 4, kind: "essay_geometry", branchBadgeAr: "الهندسة", marks: 2, promptAr: "ABCD متوازي أضلاع فيه قياس زاوية A = 70°", modelAnswerAr: "110°", geometryFigure: resTri },
      { id: "5", questionNumber: 5, kind: "mcq", branchBadgeAr: "الهندسة", marks: 1, promptAr: "قياس الزاوية الداخلة للمضلع السداسي المنتظم", mcqChoicesAr: ["108°", "120°", "135°", "144°"], correctMcqIndex: 1, modelAnswerAr: "120°" },
    ];
    const buckets = analyzePrintableSheetTopicCoverage(sample);
    const byTopic = new Map(buckets.map((b) => [b.topicAr, b]));
    expect(byTopic.get("الزوايا والعلاقات")?.count).toBe(1);
    expect(byTopic.get("التوازي والقاطع")?.withFigureCount).toBe(1);
    expect(byTopic.get("المثلث")?.withFigureCount).toBe(1);
    expect(byTopic.get("الأشكال الرباعية")?.withFigureCount).toBe(1);
    expect(byTopic.get("المضلعات")?.count).toBe(1);

    const gate = auditPrintableSheetQualityGate({ questions: sample });
    expect(gate.topicCoverage.length).toBe(5);
  });
});
