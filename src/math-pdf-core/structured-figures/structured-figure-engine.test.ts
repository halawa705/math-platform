/**
 * @file structured-figure-engine.test.ts
 * @description اختبارات شاملة لمحرك الرسوم المهيكلة (`[شكل: {...}]` و`[شكل: null]`)،
 * تغطي الهندسة، الدوال وخط الأعداد، الإحصاء، نماذج الابتدائي، التحقق الرياضي، واستخراج النص المتداخل.
 */

import { describe, expect, it } from "vitest";
import {
  extractStructuredFigurePayload,
  stripStructuredFigureTagsFromText,
} from "./structured-figure-json-extractor";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { extractExamQuestionDiagrams } from "../ingestion/exam-question-diagram-extractor";
import { resolveWorksheetItemDiagram } from "../ingestion/notebooklm-worksheet-diagram-matcher";
import { parseNotebookLMExamQuestionsToIR } from "../ingestion/notebooklm-exam-questions-parser";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "../ingestion/notebooklm-booklet-stages-merger";
import { stripFigureTagsFromPromptText } from "../ssot/figure-tag-grammar-ssot";

describe("Structured Figure Engine — JSON Extraction & Prompt Stripping", () => {
  it("extracts nested JSON arrays like [0, 0] cleanly without truncating at inner ]", () => {
    const raw = `أوجد مساحة الشكل التالي:
[شكل: {"template":"geometry_points","points":{"A":[0,0],"B":[6,0],"C":[0,4]},"segments":[{"from":"A","to":"B","label":6},{"from":"A","to":"C","label":4},{"from":"B","to":"C"}]}]
واختر الإجابة الصحيحة.`;

    const extracted = extractStructuredFigurePayload(raw);
    expect(extracted.found).toBe(true);
    expect(extracted.isExplicitNull).toBe(false);
    expect(extracted.spec?.template).toBe("geometry_points");

    const stripped = stripFigureTagsFromPromptText(raw);
    expect(stripped).not.toContain("[شكل:");
    expect(stripped).not.toContain('"geometry_points"');
    expect(stripped).toContain("أوجد مساحة الشكل التالي:");
    expect(stripped).toContain("واختر الإجابة الصحيحة.");
  });

  it("handles explicit [شكل: null] without guessing any figure", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: null]`,
      figureId: "test_null",
    });
    expect(res.handled).toBe(true);
    expect(res.isExplicitNull).toBe(true);
    expect(res.figure).toBeUndefined();
    expect(res.graphSpec).toBeUndefined();
    expect(res.diagnosticsAr?.length).toBeGreaterThan(0);
  });

  it("handles Arabic-Indic digits and smart quotes inside structured JSON", () => {
    const raw = `[شكل: {“template”:”box_plot”,”min”:١٠,”q1”:١٥,”median”:٢٥,”q3”:٣٢,”max”:٤٠}]`;
    const res = resolveStructuredFigureFromInput({ rawText: raw, figureId: "box_ar" });
    expect(res.handled).toBe(true);
    expect(res.figure?.rawSvgMarkup).toContain("<svg");
  });
});

describe("Structured Figure Engine — Math Validation Rejections", () => {
  it("rejects impossible triangle violating triangle inequality (2, 3, 10)", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"triangle","vertices":["A","B","C"],"sides":{"AB":2,"BC":3,"AC":10}}]`,
      figureId: "bad_tri",
    });
    expect(res.handled).toBe(true);
    expect(res.figure).toBeUndefined();
    expect(res.diagnosticsAr?.[0]).toContain("متباينة المثلث");
  });

  it("rejects invalid box plot ordering (min > median)", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"box_plot","min":30,"q1":20,"median":25,"q3":35,"max":40}]`,
      figureId: "bad_box",
    });
    expect(res.handled).toBe(true);
    expect(res.figure).toBeUndefined();
    expect(res.diagnosticsAr?.length).toBeGreaterThan(0);
  });

  it("rejects pie chart whose explicit angles do not sum to 360", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"pie_chart","slices":[{"label":"أ","value":50,"angleDeg":200},{"label":"ب","value":50,"angleDeg":250}]}]`,
      figureId: "bad_pie",
    });
    expect(res.handled).toBe(true);
    expect(res.figure).toBeUndefined();
    expect(res.diagnosticsAr?.[0]).toContain("360");
  });
});

describe("Structured Figure Engine — All 21 Templates Coverage", () => {
  it("builds geometry templates accurately (triangle, quadrilateral, circle, parallel_transversal, polygon_regular, geometry_points)", () => {
    const cases = [
      `[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6 سم","BC":"8 سم"},"asked":"AC"}]`,
      `[شكل: {"template":"quadrilateral","subtype":"trapezoid","vertices":["A","B","C","D"],"sides":{"AB":"10 سم","CD":"6 سم"},"diagonals":true}]`,
      `[شكل: {"template":"circle","center":"M","radius":"5 سم","pointsOnCircle":[{"label":"A","angleDeg":0},{"label":"B","angleDeg":120}],"chords":[["A","B","8 سم"]]}]`,
      `[شكل: {"template":"parallel_transversal","givenAngleDeg":65}]`,
      `[شكل: {"template":"polygon_regular","sidesCount":6,"sideLength":"4 سم"}]`,
      `[شكل: {"template":"geometry_points","points":{"A":[0,0],"B":[4,0],"C":[4,3]},"segments":[{"from":"A","to":"B","label":4},{"from":"B","to":"C","label":3},{"from":"A","to":"C","label":"؟"}],"angles":[{"vertex":"B","arm1":"A","arm2":"C","right":true}]}]`,
    ];

    cases.forEach((tag, idx) => {
      const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: `geom_${idx}` });
      expect(res.handled).toBe(true);
      expect(res.figure).toBeDefined();
      expect(res.figure?.vertices.length).toBeGreaterThanOrEqual(2);
    });
  });

  it("builds cartesian_graph and number_line cleanly", () => {
    const graphRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"cartesian_graph","xMin":-4,"xMax":4,"yMin":-5,"yMax":6,"functions":[{"kind":"linear","a":2,"b":1,"inequalityOp":">="}],"points":[{"x":0,"y":1,"label":"A"}]}]`,
      figureId: "g1",
    });
    expect(graphRes.handled).toBe(true);
    expect(graphRes.graphSpec?.functions[0]?.shadeHalfPlane).toBe("above");

    const nlRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"number_line","min":-3,"max":5,"intervals":[{"from":-1,"to":3,"fromClosed":true,"toClosed":false}]}]`,
      figureId: "nl1",
    });
    expect(nlRes.handled).toBe(true);
    expect(nlRes.rawSvgMarkup).toContain("<svg");
  });

  it("builds all 8 statistics templates cleanly", () => {
    const statCases = [
      `[شكل: {"template":"box_plot","min":10,"q1":15,"median":25,"q3":32,"max":40}]`,
      `[شكل: {"template":"dot_plot","values":[2,3,3,4,4,4,6]}]`,
      `[شكل: {"template":"bar_chart","categories":["أ","ب","ج"],"values":[5,8,3]}]`,
      `[شكل: {"template":"bar_chart","categories":["أ","ب"],"values":[5,8],"series2Values":[6,7],"series1Label":"بنين","series2Label":"بنات"}]`,
      `[شكل: {"template":"histogram","bins":[{"label":"10-","frequency":4},{"label":"20-","frequency":9}]}]`,
      `[شكل: {"template":"pie_chart","slices":[{"label":"رياضة","value":40},{"label":"علوم","value":60}]}]`,
      `[شكل: {"template":"frequency_polygon","mode":"ogive_asc","bins":[{"label":"10-20","frequency":5},{"label":"20-30","frequency":12}]}]`,
      `[شكل: {"template":"stem_and_leaf","rows":[{"stem":2,"leaves":[1,4,7]},{"stem":3,"leaves":[0,5]}],"key":"2|1 تعني 21"}]`,
      `[شكل: {"template":"frequency_table","headers":["الفئة","التكرار"],"rows":[["10-",4],["20-",8]]}]`,
    ];

    statCases.forEach((tag, idx) => {
      const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: `stat_${idx}` });
      expect(res.handled).toBe(true);
      expect(res.rawSvgMarkup).toContain("<svg");
    });
  });

  it("builds all 5 primary visual model templates cleanly", () => {
    const primaryCases = [
      `[شكل: {"template":"bar_model","whole":50,"parts":[20,"؟"]}]`,
      `[شكل: {"template":"analog_clock","hour":3,"minute":25}]`,
      `[شكل: {"template":"fraction_model","shape":"circle","numerator":3,"denominator":4}]`,
      `[شكل: {"template":"area_grid","rows":3,"cols":5}]`,
      `[شكل: {"template":"number_sets_venn","leftLabel":"عوامل 12","rightLabel":"عوامل 18","leftOnly":[4,12],"both":[1,2,3,6],"rightOnly":[9,18]}]`,
    ];

    primaryCases.forEach((tag, idx) => {
      const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: `prim_${idx}` });
      expect(res.handled).toBe(true);
      expect(res.rawSvgMarkup).toContain("<svg");
    });
  });
});

describe("Structured Figure Engine — Ingestion Integration", () => {
  it("preserves and resolves [شكل: {...}] end-to-end inside NotebookLM exam parser without leaking JSON", () => {
    const rawReply = `=== [سؤال: 1] ===
النوع: اختر
النص: في الشكل المقابل، مثلث $ABC$ قائم الزاوية في $B$. إذا كان $AB = 6$ سم، $BC = 8$ سم، فأوجد طول $AC$.
الشكل: [شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6 سم","BC":"8 سم"},"asked":"AC"}]
البدائل:
أ) $10$ سم
ب) $12$ سم
جـ) $14$ سم
د) $7$ سم
الإجابة_الصحيحة: أ`;

    const questions = parseNotebookLMExamQuestionsToIR({
      rawText: rawReply,
      branchId: "plane_geometry",
      unitId: "u1",
      lessonId: "l1",
      lessonTitleArabic: "فيثاغورس",
    });

    expect(questions.length).toBe(1);
    expect(questions[0].promptArabic).not.toContain("[شكل:");
    expect(questions[0].promptArabic).not.toContain("template");
    expect(questions[0].attachedGeometryFigure).toBeDefined();
    expect(questions[0].attachedGeometryFigure?.vertices.length).toBe(3);
  });

  it("works in extractExamQuestionDiagrams and resolveWorksheetItemDiagram directly", () => {
    const diag = extractExamQuestionDiagrams({
      block: `[شكل: {"template":"bar_model","whole":100,"parts":[45,"؟"]}]`,
      basePrompt: "أوجد قيمة المجهول في النموذج المقابل",
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "l2",
      lessonTitleArabic: "النماذج الشريطية",
      orderNumber: 1,
    });
    expect(diag.rawSvgMarkup).toContain("<svg");

    const wsDiag = resolveWorksheetItemDiagram({
      promptText: "ارسم الدالة التربيعية",
      diagramDesc: `[شكل: {"template":"cartesian_graph","functions":[{"kind":"quadratic","a":1,"b":0,"c":-4}]}]`,
      branchId: "functions",
    });
    expect(wsDiag.graphSpec?.functions[0]?.kind).toBe("quadratic");
    expect(stripStructuredFigureTagsFromText(`نص [شكل: {"template":"area_grid","rows":2,"cols":3}] نهاية`)).toBe("نص نهاية");
  });

  it("parses Stage 1 worked examples with [شكل: {...}] cleanly inside booklet merger", () => {
    const stage1 = `الفكرة الأولى: المثلث القائم | معرف الفكرة: idea-1
الشرح: نطبق فيثاغورس.
القاعدة: مربع الوتر يساوي مجموع مربعي الضلعين الآخرين.
المثال 1:
نص المسألة: أوجد طول الوتر في المثلث القائم.
[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"3 سم","BC":"4 سم"},"asked":"AC"}]
خطوات الحل:
1) $AC^2 = 3^2 + 4^2 = 25$
الناتج النهائي: $5$ سم`;
    const items = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: stage1,
      stage2Raw: "",
      stage3Raw: "",
      branchId: "plane_geometry",
      branchNameAr: "الهندسة",
      unitId: "u1",
      lessonId: "l1",
      lessonTitleArabic: "فيثاغورس",
    });
    expect(items.length).toBeGreaterThanOrEqual(1);
    expect(items[0].geometryFigure).toBeDefined();
    expect(items[0].promptAr).not.toContain("[شكل:");
  });
});
