/**
 * @file geometry-prompt-parser-contract.test.ts
 * @description اختبار العقد الشامل بين الموجه والمحلل ومصادر الحقيقة للوسوم (المهمة 1.4):
 * يتحقق من أن كل بنية وسم ينتجها الموجه الذكي تفهمها المحللات الحتمية بنسبة 100%.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 300 سطر).
 */

import { describe, it, expect } from "vitest";
import {
  buildSmartGeometryPromptGuidance,
  isGeometryContext,
} from "@math-pdf-core/prompts/smart-geometry-prompt-director";
import { buildPrimaryStageFigurePromptGuidance } from "@math-pdf-core/prompts/geometry-prompt-guidance-primary";
import { buildPrepStageFigurePromptGuidance } from "@math-pdf-core/prompts/geometry-prompt-guidance-prep";
import { buildStatisticsFigurePromptGuidance } from "@math-pdf-core/prompts/geometry-prompt-guidance-statistics";
import { buildCartesianFunctionsPromptGuidance } from "@math-pdf-core/prompts/geometry-prompt-guidance-functions";
import {
  extractFirstFigureTagPayload,
  stripFigureTagsFromPromptText,
  classifyFigureTagKind,
  extractAskedClauseFromTagContent,
} from "@math-pdf-core/ssot/figure-tag-grammar-ssot";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";
import { isDiagramJustifiedForQuestion } from "@math-pdf-core/ingestion/unsolicited-diagram-guard";

describe("Phase 1 Contract: Figure Tag Grammar SSOT", () => {
  it("classifies all 4 figure tag families accurately", () => {
    expect(classifyFigureTagKind("رسم هندسي")).toBe("geometry");
    expect(classifyFigureTagKind("رسم بياني")).toBe("graph");
    expect(classifyFigureTagKind("رسم إحصائي")).toBe("statistics");
    expect(classifyFigureTagKind("رسم احصائي")).toBe("statistics");
    expect(classifyFigureTagKind("نموذج بصري")).toBe("visual_model");
  });

  it("extracts payload and asked clause from geometry tag", () => {
    const raw = "في الشكل المقابل: [رسم هندسي: مثلث أ ب جـ قائم في ب ؛ أ ب = 6 سم ؛ ب جـ = 8 سم ؛ المطلوب: طول أ جـ] أوجد طول أ جـ.";
    const parsed = extractFirstFigureTagPayload(raw);

    expect(parsed).not.toBeNull();
    expect(parsed?.kind).toBe("geometry");
    expect(parsed?.content).toContain("مثلث أ ب جـ");
    expect(parsed?.askedClause).toBe("طول أ جـ");

    const stripped = stripFigureTagsFromPromptText(raw);
    expect(stripped).not.toContain("[رسم هندسي");
    expect(stripped).toContain("في الشكل المقابل:");
    expect(stripped).toContain("أوجد طول أ جـ.");
  });

  it("extracts payload and asked clause with question mark format", () => {
    const raw = "[رسم هندسي: أ ب جـ د مستطيل ؛ أ ب = 6 سم ؛ ب جـ = 4 سم ؛ س = ؟]";
    const parsed = extractFirstFigureTagPayload(raw);

    expect(parsed).not.toBeNull();
    expect(parsed?.kind).toBe("geometry");
    expect(parsed?.askedClause).toBeUndefined(); // س = ؟ is handled by question mark resolver
  });

  it("extracts payload from cartesian graph tag", () => {
    const raw = "ارسم منحنى الدالة [رسم بياني: ص = س² - 4 ؛ المدى س من -3 إلى 3] ثم عين رأس المنحنى.";
    const parsed = extractFirstFigureTagPayload(raw);

    expect(parsed).not.toBeNull();
    expect(parsed?.kind).toBe("graph");
    expect(parsed?.content).toContain("ص = س² - 4");
  });

  it("extracts payload from statistics tag", () => {
    const raw = "البيانات التالية توضح درجات الطلاب [رسم إحصائي: نوع=مخطط صندوق ; أدنى=10 ; ربيع1=18 ; وسيط=25 ; ربيع3=32 ; أقصى=40].";
    const parsed = extractFirstFigureTagPayload(raw);

    expect(parsed).not.toBeNull();
    expect(parsed?.kind).toBe("statistics");
    expect(parsed?.content).toContain("نوع=مخطط صندوق");
  });

  it("extracts payload from visual model tag", () => {
    const raw = "أوجد ناتج ما يلي مستعيناً بالنموذج [نموذج بصري: شريط مقسم إلى 5 أجزاء متساوية ؛ ظلل 3 أجزاء].";
    const parsed = extractFirstFigureTagPayload(raw);

    expect(parsed).not.toBeNull();
    expect(parsed?.kind).toBe("visual_model");
    expect(parsed?.content).toContain("شريط مقسم إلى 5 أجزاء");
  });
});

describe("Phase 1 Contract: Prompt Guidance Brevity and Zero-DSL", () => {
  it("primary prompt guidance is compact and under 500 characters", () => {
    const arPrompt = buildPrimaryStageFigurePromptGuidance("arabic");
    const enPrompt = buildPrimaryStageFigurePromptGuidance("english");

    expect(arPrompt.length).toBeLessThan(500);
    expect(enPrompt.length).toBeLessThan(500);
    expect(arPrompt).toContain("[شكل: {...}]");
    expect(arPrompt).toContain("[شكل: null]");
    expect(arPrompt).not.toContain("<svg");
    expect(arPrompt).not.toContain("[GEOMETRY");
  });

  it("prep prompt guidance is compact and under 800 characters", () => {
    const arPrompt = buildPrepStageFigurePromptGuidance("arabic");
    const enPrompt = buildPrepStageFigurePromptGuidance("english");

    expect(arPrompt.length).toBeLessThan(800);
    expect(enPrompt.length).toBeLessThan(800);
    expect(arPrompt).toContain("[شكل: {...}]");
    expect(arPrompt).toContain("geometry_scene");
    expect(arPrompt).toContain("[شكل: null]");
    expect(arPrompt).not.toContain("<svg");
    expect(arPrompt).not.toContain("[GEOMETRY");
  });

  it("statistics prompt guidance is compact and under 450 characters", () => {
    const statPrompt = buildStatisticsFigurePromptGuidance();

    expect(statPrompt.length).toBeLessThan(450);
    expect(statPrompt).toContain("[شكل: {...}]");
    expect(statPrompt).toContain("box_plot");
    expect(statPrompt).not.toContain("<svg");
  });

  it("functions prompt guidance is compact and under 450 characters", () => {
    const funcPromptAr = buildCartesianFunctionsPromptGuidance("arabic");
    const funcPromptEn = buildCartesianFunctionsPromptGuidance("english");

    expect(funcPromptAr.length).toBeLessThan(450);
    expect(funcPromptEn.length).toBeLessThan(450);
    expect(funcPromptAr).toContain("[شكل: {...}]");
    expect(funcPromptAr).toContain("cartesian_graph");
    expect(funcPromptAr).not.toContain("<svg");
  });

  it("smart prompt director routes correctly to each stage guidance", () => {
    // Primary Stage
    const primaryGuidance = buildSmartGeometryPromptGuidance({
      stage: "primary",
      gradeId: "prim_grade_4",
      branchId: "plane_geometry",
    });
    expect(primaryGuidance).toContain("بطاقة النماذج والأشكال للابتدائي");

    // Prep Stage
    const prepGuidance = buildSmartGeometryPromptGuidance({
      stage: "preparatory",
      gradeId: "prep_grade_1",
      branchId: "plane_geometry",
    });
    expect(prepGuidance).toContain("بطاقة الشكل الهندسي");

    // Statistics Branch
    const statGuidance = buildSmartGeometryPromptGuidance({
      branchId: "statistics_probability",
    });
    expect(statGuidance).toContain("بطاقة الرسم والجدول الإحصائي");

    // Functions Branch
    const funcGuidance = buildSmartGeometryPromptGuidance({
      branchId: "functions",
    });
    expect(funcGuidance).toContain("بطاقة الرسم البياني للدوال والفترات");
  });
});

describe("Phase 1 Contract: Parsers Consume Structured Card Syntax Cleanly", () => {
  it("consumes right triangle structured card with asked segment", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"triangle","vertices":["أ","ب","جـ"],"rightAt":"ب","sides":{"أب":"6 سم","بجـ":"8 سم"},"asked":"أجـ"}]`,
      figureId: "prep_test",
      notationLanguage: "arabic",
    });
    expect(res.handled).toBe(true);
    expect(res.figure).toBeDefined();
    expect(res.figure?.familyId).toBe("triangle_family");
    expect(res.figure?.vertices.length).toBe(3);
  });

  it("consumes rectangle structured card with lengths", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"quadrilateral","subtype":"rectangle","vertices":["أ","ب","جـ","د"],"sides":{"أب":"6 سم","بجـ":"4 سم"}}]`,
      figureId: "primary_test",
      notationLanguage: "arabic",
    });
    expect(res.handled).toBe(true);
    expect(res.figure).toBeDefined();
    expect(res.figure?.vertices.length).toBe(4);
  });

  it("consumes circle structured card with radius and chord", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"circle","center":"م","radius":5,"pointsOnCircle":[{"label":"أ","angleDeg":30},{"label":"ب","angleDeg":150}],"chords":[["أ","ب"]]}]`,
      figureId: "prep_grade_3",
      notationLanguage: "arabic",
    });
    expect(res.handled).toBe(true);
    expect(res.figure).toBeDefined();
    expect(res.figure?.familyId).toBe("circle_family");
    expect(res.figure?.vertices.length).toBeGreaterThanOrEqual(3);
  });

  it("consumes cartesian function structured card with range", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"cartesian_graph","xMin":-3,"xMax":3,"yMin":-6,"yMax":8,"functions":[{"kind":"linear","a":2,"b":1}]}]`,
      figureId: "graph_test",
    });
    expect(res.graphSpec).toBeDefined();
    expect(res.graphSpec?.functions[0].kind).toBe("linear");
    expect(res.graphSpec?.xMin).toBe(-3);
    expect(res.graphSpec?.xMax).toBe(3);
  });

  it("diagram guard protects arithmetic questions from unsolicited diagrams", () => {
    const justified = isDiagramJustifiedForQuestion({
      promptArabic: "احسب ناتج: 25 × 14",
      rawDiagramTagText: "مثلث أ ب جـ",
      branchId: "numbers",
    });
    expect(justified).toBe(false);

    const justifiedGeometry = isDiagramJustifiedForQuestion({
      promptArabic: "في الشكل المقابل: أوجد طول ب جـ",
      rawDiagramTagText: "مثلث أ ب جـ قائم في ب",
      branchId: "plane_geometry",
    });
    expect(justifiedGeometry).toBe(true);
  });
});
