/**
 * @file structured-geometry-scene-composer.test.ts
 * @description اختبارات الانحدار الشاملة لمحرك «بطاقة هوية الشكل الهندسي» التركيبي (`geometry_scene`)،
 * والمجسمات ثلاثية الأبعاد (`solid_3d`)، وتمديدات المثلث، وتوحيد البرومبتات عبر التبويبات الـ6 والاختبار الإلكتروني.
 */

import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { buildBookletStageNotebookLMPrompt } from "../prompts/booklet-three-stages-prompt-builder";
import { buildOfficialExamNotebookLMPrompt } from "../prompts/official-exam-prompt-builder";
import { buildExamFormsNotebookLMPrompt } from "../prompts/exam-forms-notebooklm-prompt-builder";
import { buildFinalReviewNotebookLMPrompt } from "../prompts/final-review-prompt-builder";
import { buildWorksheetDrillNotebookLMPrompt } from "../prompts/worksheet-drill-prompt-builder";
import { buildOnlineExamNotebookLMPrompt } from "../prompts/online-exam-prompt-builder";

const expectValidSvg = (rawTag: string, mustContain?: readonly string[]) => {
  const res = resolveStructuredFigureFromInput({ rawText: rawTag, figureId: "scene_test" });
  expect(res.handled).toBe(true);
  expect(res.diagnosticsAr?.filter((d) => !d.includes("تحذير") && !d.includes("متقارب")) ?? []).toEqual([]);
  const svg = res.rawSvgMarkup || (res.figure ? projectGeometryFigureToSVGMarkup(res.figure) : "");
  expect(svg).toContain("<svg");
  for (const s of mustContain ?? []) expect(svg).toContain(s);
  return { res, svg };
};

describe("Composable Geometry Identity Card (geometry_scene + solid_3d + 6-tab prompts)", () => {
  it("1. renders two adjacent triangles sharing a side (congruence/similarity composite)", () => {
    expectValidSvg(
      `[شكل: {"template":"geometry_scene","points":{"A":[0,4],"B":[-3,0],"C":[3,0]},"constructions":[{"op":"midpoint","id":"D","from":"B","to":"C"}],"segments":[{"from":"A","to":"B","ticks":1},{"from":"A","to":"C","ticks":1},{"from":"B","to":"C"},{"from":"A","to":"D","dashed":true}],"angles":[{"vertex":"B","arm1":"A","arm2":"C","arcCount":1},{"vertex":"C","arm1":"A","arm2":"B","arcCount":1}],"polygons":[["A","B","D"],["A","D","C"]]}]`
    );
  });

  it("2. renders polygon + attached equilateral triangle (square + equilateral_apex)", () => {
    expectValidSvg(
      `[شكل: {"template":"geometry_scene","points":{"A":[0,0],"B":[4,0],"C":[4,4],"D":[0,4]},"constructions":[{"op":"equilateral_apex","id":"E","baseA":"D","baseB":"C","flip":false}],"polygons":[["A","B","C","D"],["D","C","E"]],"segments":[{"from":"A","to":"B","label":"4"},{"from":"B","to":"C"},{"from":"C","to":"D"},{"from":"D","to":"A"},{"from":"D","to":"E","ticks":1},{"from":"C","to":"E","ticks":1}]}]`
    );
  });

  it("3. renders Euclid right triangle with foot_perpendicular altitude & right angle mark", () => {
    const { res } = expectValidSvg(
      `[شكل: {"template":"geometry_scene","points":{"A":[0,4],"B":[0,0],"C":[6,0]},"constructions":[{"op":"foot_perpendicular","id":"D","from":"B","lineA":"A","lineB":"C"}],"segments":[{"from":"A","to":"B"},{"from":"B","to":"C"},{"from":"A","to":"C"},{"from":"B","to":"D","dashed":true,"label":"؟"}],"angles":[{"vertex":"B","arm1":"A","arm2":"C","right":true},{"vertex":"D","arm1":"C","arm2":"B","right":true}]}]`
    );
    expect(res.figure?.vertices.some((v) => v.id === "D")).toBe(true);
  });

  it("4. renders Thales parallel cut via point_on_segment + parallel_point + parallelArrows", () => {
    const { res } = expectValidSvg(
      `[شكل: {"template":"geometry_scene","points":{"A":[3,6],"B":[0,0],"C":[6,0]},"constructions":[{"op":"point_on_segment","id":"D","from":"A","to":"B","ratio":0.5},{"op":"parallel_point","id":"E","origin":"D","vecFrom":"B","vecTo":"C","scale":0.5}],"segments":[{"from":"A","to":"B"},{"from":"B","to":"C","label":"12","parallel":1},{"from":"A","to":"C"},{"from":"D","to":"E","label":"؟","parallel":1}],"polygons":[["A","B","C"]]}]`
    );
    expect(res.figure?.segments.filter((s) => s.parallelArrows === 1).length).toBe(2);
  });

  it("5. renders circle with cyclic points (point_on_circle) & two external tangents (tangent_points)", () => {
    const { res } = expectValidSvg(
      `[شكل: {"template":"geometry_scene","points":{"M":[0,0],"P":[8,0]},"constructions":[{"op":"tangent_points","ids":["A","B"],"from":"P","center":"M","radius":4},{"op":"point_on_circle","id":"C","center":"M","radius":4,"angleDeg":150}],"circles":[{"center":"M","radius":4}],"segments":[{"from":"P","to":"A","label":"؟"},{"from":"P","to":"B","label":"8"},{"from":"M","to":"A"},{"from":"A","to":"C"},{"from":"B","to":"C"}],"angles":[{"vertex":"A","arm1":"M","arm2":"P","right":true}],"polygons":[["A","C","B"]]}]`
    );
    expect(res.figure?.circles?.length).toBe(1);
    expect(res.figure?.vertices.some((v) => v.id === "A")).toBe(true);
    expect(res.figure?.vertices.some((v) => v.id === "B")).toBe(true);
  });

  it("6. renders bowtie triangles / intersecting diagonals via intersect_lines", () => {
    const { res } = expectValidSvg(
      `[شكل: {"template":"geometry_scene","points":{"A":[0,4],"B":[5,4],"C":[5,0],"D":[0,0]},"constructions":[{"op":"intersect_lines","id":"M","a1":"A","a2":"C","b1":"B","b2":"D"}],"segments":[{"from":"A","to":"B","parallel":1},{"from":"D","to":"C","parallel":1},{"from":"A","to":"C"},{"from":"B","to":"D"}],"polygons":[["A","B","M"],["C","D","M"]]}]`
    );
    const m = res.figure?.vertices.find((v) => v.id === "M");
    expect(m?.position.x).toBe(2.5);
    expect(m?.position.y).toBe(2);
  });

  it("7. renders geometric transformations (reflect, translate, rotate) with coordinate grid", () => {
    const { res } = expectValidSvg(
      `[شكل: {"template":"geometry_scene","points":{"A":[1,1],"B":[3,1],"C":[2,3],"X0":[0,-2],"X1":[0,5]},"constructions":[{"op":"reflect_point","id":"A1","source":"A","axisA":"X0","axisB":"X1"},{"op":"translate_point","id":"B1","source":"B","dx":-4,"dy":1},{"op":"rotate_point","id":"C1","source":"C","center":"X0","angleDeg":90}],"hidePoints":["X0","X1"],"grid":true,"polygons":[["A","B","C"],["A1","B1","C1"]]}]`
    );
    expect(res.figure?.coordinateGrid?.enabled).toBe(true);
    expect(res.figure?.vertices.find((v) => v.id === "A1")?.position).toEqual({ x: -1, y: 1 });
  });

  it("8. supports extended triangle shortcut fields (altitudeFrom, midsegment, parallelCut, bisectorFrom, exteriorAt)", () => {
    const { res } = expectValidSvg(
      `[شكل: {"template":"triangle","vertices":["A","B","C"],"sides":{"AB":"5","BC":"6","AC":"7"},"midsegment":["D","E"],"bisectorFrom":"A","exteriorAt":"C"}]`
    );
    expect(res.figure?.vertices.length).toBeGreaterThanOrEqual(7);
  });

  it("9. renders all 7 solid_3d shapes cleanly to SVG", () => {
    const solids = ["cube", "cuboid", "cylinder", "cone", "pyramid", "prism", "sphere"] as const;
    for (const solid of solids) {
      expectValidSvg(`[شكل: {"template":"solid_3d","solid":"${solid}","dimensions":{"length":"6 سم","width":"4 سم","height":"5 سم","radius":"3 سم"}}]`);
    }
  });

  it("10. rejects parallel lines in intersect_lines and undefined vertices with clear Arabic errors", () => {
    const parallelRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"A":[0,0],"B":[4,0],"C":[0,2],"D":[4,2]},"constructions":[{"op":"intersect_lines","id":"M","a1":"A","a2":"B","b1":"C","b2":"D"}]}]`,
      figureId: "err_par",
    });
    expect(parallelRes.figure).toBeUndefined();
    expect(parallelRes.diagnosticsAr?.[0]).toContain("متوازيان");

    const missingPtRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"A":[0,0],"B":[4,0]},"segments":[{"from":"A","to":"Z"}]}]`,
      figureId: "err_pt",
    });
    expect(missingPtRes.figure).toBeUndefined();
    expect(missingPtRes.diagnosticsAr?.[0]).toContain("غير معرّفة");
  });

  it("11. enforces unified [شكل: {...}] identity card & bans 'في الشكل المقابل' across ALL 6 prompt builders (zero legacy tags)", () => {
    const prompts = [
      buildBookletStageNotebookLMPrompt({
        stageNumber: 1,
        gradeId: "prep-2",
        gradeNameArabic: "الثاني الإعدادي",
        termNumber: 1,
        branchId: "plane_geometry",
        unitTitleArabic: "المثلث",
        lessonTitleArabic: "تطابق المثلثات",
      }),
      buildOfficialExamNotebookLMPrompt({
        gradeId: "prep-2",
        gradeNameArabic: "الثاني الإعدادي",
        termNumber: 1,
        branchId: "plane_geometry",
        targetedLessonTitlesArabic: ["المثلث المتساوي الساقين"],
        mcqQuestionsCount: 5,
        essayAndProofQuestionsCount: 4,
        totalMarks: 20,
        durationTextArabic: "ساعة",
        difficultyProfile: "standard_balanced",
      }),
      buildExamFormsNotebookLMPrompt({
        gradeId: "prep-3",
        gradeNameArabic: "الثالث الإعدادي",
        termNumber: 1,
        branchId: "plane_geometry",
        scopeKind: "monthly_exam",
        scopeDescriptionArabic: "الدائرة",
        formsCount: 2,
        mcqQuestionsCount: 6,
        essayAndProofQuestionsCount: 4,
        totalMarksPerForm: 20,
        durationTextArabic: "ساعة",
        difficultyProfile: "standard_balanced",
      }),
      buildFinalReviewNotebookLMPrompt({
        reviewScope: "monthly_revision",
        stageNumber: 1,
        gradeId: "prep-2",
        gradeNameArabic: "الثاني الإعدادي",
        termNumber: 1,
        branchId: "plane_geometry",
        coveredUnitsTitlesArabic: ["الهندسة"],
        totalReviewQuestionsCount: 10,
      }),
      buildWorksheetDrillNotebookLMPrompt({
        gradeId: "prep-1",
        gradeNameArabic: "الأول الإعدادي",
        branchId: "plane_geometry",
        lessonTitleArabic: "الزوايا والتوازي",
        quickMcqCount: 4,
        quickEssayCount: 2,
        durationMinutes: 45,
      }),
      buildOnlineExamNotebookLMPrompt({
        gradeId: "prep-2",
        gradeNameArabic: "الثاني الإعدادي",
        termNumber: 1,
        branchId: "plane_geometry",
        targetedLessonTitlesArabic: ["نظرية فيثاغورس"],
        mcqQuestionsCount: 8,
        shortAnswerQuestionsCount: 2,
        totalMarks: 10,
        durationTextArabic: "30 دقيقة",
        difficultyProfile: "standard_balanced",
      }),
    ];

    for (const p of prompts) {
      expect(p).toContain("[شكل: {...}]");
      expect(p).toContain("geometry_scene");
      expect(p).toContain("في الشكل المقابل");
      expect(p).not.toContain("[رسم هندسي:");
      expect(p).not.toContain("[رسم إحصائي:");
    }
  });
});
