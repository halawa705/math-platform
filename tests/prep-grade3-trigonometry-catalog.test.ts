/**
 * @file prep-grade3-trigonometry-catalog.test.ts
 * @description اختبارات التحقق لدرس «النسب المثلثية الأساسية للزاوية الحادة» (حساب المثلثات - 3 إعدادي)
 * وتشديد الالتزام الحصري بالمصادر وربط بطاقة الشكل الهندسي `[شكل: {...}]`.
 */

import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "@math-pdf-core/ingestion/notebooklm-booklet-stages-merger";
import { buildBookletStageNotebookLMPrompt } from "@math-pdf-core/prompts/booklet-three-stages-prompt-builder";
import { buildSmartGeometryPromptGuidance } from "@math-pdf-core/prompts/smart-geometry-prompt-director";

describe("Grade 3 Prep Trigonometry — Structured Cards & Strict Source-Only Prompt Invariants", () => {
  it("1. enforces strict zero-hallucination of out-of-source ideas or laws in Stage 1 prompt", () => {
    const prompt = buildBookletStageNotebookLMPrompt({
      stageNumber: 1,
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "trigonometry",
      unitTitleArabic: "حساب المثلثات",
      lessonTitleArabic: "النسب المثلثية الأساسية للزاوية الحادة",
      solvedExamplesPerIdea: 2,
    });

    expect(prompt).toContain("بلا اختلاق");
    expect(prompt).toContain("يُمنع الخروج عنها أو التأليف");
  });

  it("2. activates smart geometry guidance for trigonometry branch and lessons", () => {
    const guidance = buildSmartGeometryPromptGuidance({
      branchId: "trigonometry",
      lessonTitleArabic: "النسب المثلثية الأساسية للزاوية الحادة",
    });
    expect(guidance).toContain("بطاقة الشكل الهندسي");
    expect(guidance).toContain("[شكل: {...}]");
  });

  it("3. attaches structured figures across booklet Stage 1 & Stage 2 trigonometry items cleanly", () => {
    const stage1Raw = [
      "الفكرة الأولى: إيجاد النسب المثلثية الأساسية لزاوية حادة في مثلث قائم | معرف الفكرة: idea-01",
      "مفهوم الفكرة: النسب المثلثية الأساسية للزاوية الحادة.",
      "القاعدة الرياضية: $\\sin C = \\frac{AB}{AC}$",
      "المثال 1 | معرف المثال: example-01-01",
      `نص المسألة: [شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"3 سم","BC":"4 سم","AC":"5 سم"}}] في المثلث $ABC$ القائم في $B$، أوجد $\\sin C$.`,
      "خطوات الحل:",
      "1. نحدد الضلع المقابل والوتر.",
      "الناتج النهائي: 3/5",
      "نهاية الفكرة الأولى",
    ].join("\n");

    const stage2Raw = [
      "الفكرة الأولى: إيجاد النسب المثلثية | معرف الفكرة: idea-01",
      "حاول بنفسك:",
      `[1] [شكل: {"template":"triangle","vertices":["X","Y","Z"],"rightAt":"Z","sides":{"XY":"13 سم","YZ":"12 سم","XZ":"5 سم"}}] احسب النسب المثلثية للزاوية $X$. | معرف السؤال: practice-01-01`,
      "تمارين الواجب المنزلي:",
      `#1 [اختر] [شكل: {"template":"geometry_scene","points":{"A":[3,4],"D":[7,4],"B":[0,0],"C":[10,0]},"segments":[{"from":"A","to":"D","label":"4 سم"},{"from":"A","to":"B","label":"5 سم"},{"from":"D","to":"C","label":"5 سم"},{"from":"B","to":"C","label":"10 سم"}],"polygons":[["A","D","C","B"]]}] ما قيمة $\\cos B$؟ (أ) 3/5 (ب) 4/5 (جـ) 3/4 (د) 5/3 | معرف السؤال: homework-01-01`,
      "نهاية الفكرة الأولى",
    ].join("\n");

    const items = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw,
      stage2Raw,
      branchId: "trigonometry",
      branchNameAr: "حساب المثلثات",
      unitId: "u-trig",
      lessonId: "l-trig-1",
      lessonTitleArabic: "النسب المثلثية للزاوية الحادة",
    });

    expect(items).toHaveLength(3);
    expect(items[0].geometryFigure).toBeDefined();
    expect(items[1].geometryFigure).toBeDefined();
    expect(items[2].geometryFigure).toBeDefined();
  });

  it("4. supports right-angled and isosceles trapezoid composite scenes via structured cards", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"A":[3,4],"D":[7,4],"B":[0,0],"C":[10,0]},"constructions":[{"op":"foot_perpendicular","id":"E","from":"A","lineA":"B","lineB":"C"},{"op":"foot_perpendicular","id":"F","from":"D","lineA":"B","lineB":"C"}],"segments":[{"from":"A","to":"D","label":"4"},{"from":"A","to":"B","label":"5"},{"from":"D","to":"C","label":"5"},{"from":"B","to":"C","label":"10"},{"from":"A","to":"E","dashed":true},{"from":"D","to":"F","dashed":true}],"angles":[{"vertex":"E","arm1":"C","arm2":"A","right":true}],"polygons":[["A","D","C","B"]]}]`,
      figureId: "trap_iso",
    });
    expect(res.figure).toBeDefined();
    expect(res.figure?.vertices.length).toBe(6);
  });
});
