/**
 * @file prep2-gifted-review-pdf-fixes-regression.test.ts
 * @description اختبارات الانحدار لإصلاحات مراجعة الصف الثاني الإعدادي (فائقين):
 * 1) عدم دمج الفرع الرابع داخل صندوق الفرع الثالث عند استخراج الفروع الأفقية.
 * 2) عدم إنشاء رأس وهمي باسم "AD" في شبه المنحرف عند تمرير ضلعين في مصفوفة التوازي.
 * 3) إخفاء خطوط الوسيط والمنوال الحمراء تلقائياً عند طلب إيجادهما في نص السؤال مع بقائها متاحة لحلول المعلم.
 */

import { describe, expect, it } from "vitest";
import { extractInlineThreeSubItems } from "../pdf-layout-engine/modern-editorial-adaptive-columns-solver";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";

describe("Prep 2 Gifted Review PDF Fixes Regression", () => {
  it("does not swallow a 4th sub-item into box 3 while preserving genuine 3-sub-item prompts", () => {
    const fourNumeric =
      "إذا كان A = [-2, 4[ و B = [1, 6] فأوجد: (١) A ∪ B (٢) A ∩ B (٣) A - B (٤) B - A";
    expect(extractInlineThreeSubItems(fourNumeric)).toBeNull();

    const fourArabicLetters =
      "إذا كان A = [-2, 4[ و B = [1, 6] فأوجد: (أ) A ∪ B (ب) A ∩ B (جـ) A - B (د) B - A";
    expect(extractInlineThreeSubItems(fourArabicLetters)).toBeNull();

    const threeNumeric = "أوجد: (١) A ∪ B (٢) A ∩ B (٣) A - B";
    const extracted = extractInlineThreeSubItems(threeNumeric);
    expect(extracted).not.toBeNull();
    expect(extracted?.subItemsAr).toEqual(["A ∪ B", "A ∩ B", "A - B"]);
    expect(extracted?.labelStyle).toBe("numbers");
  });

  it("does not invent a fake vertex named AD on a trapezoid when parallelGroups names two-letter edges", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"quadrilateral","subtype":"trapezoid","vertices":["A","B","C","D"],"rightAngles":["A","B"],"parallel":[["AD","BC"]],"sides":{"AB":"8 سم","AD":"9 سم","BC":"15 سم"}}]',
      figureId: "trap_no_fake_ad",
    });

    expect(res.figure).toBeDefined();
    const vertexIds = res.figure!.vertices.map((v) => v.id);
    expect(vertexIds).toEqual(["A", "B", "C", "D"]);
    expect(vertexIds).not.toContain("AD");
    expect(vertexIds).not.toContain("BC");
    expect(
      res.figure!.segments.some(
        (s) =>
          ((s.fromVertexId === "A" && s.toVertexId === "D") ||
            (s.fromVertexId === "D" && s.toVertexId === "A")) &&
          String(s.lengthLabel?.value ?? "") === "9" &&
          String(s.lengthLabel?.unit ?? "").includes("سم")
      )
    ).toBe(true);
  });

  it("suppresses red median/mode overlays when the prompt asks the student to find them, and keeps them without a prompt", () => {
    const ogiveRaw =
      '[شكل: {"template":"frequency_polygon","mode":"ogive_asc","medianLookup":true,"labels":"0,10,20,30,40,50,60","values":"0,2,7,15,34,48,50"}]';
    const histRaw =
      '[شكل: {"template":"histogram","labels":"30-,40-,50-,60-,70-","values":"12,18,28,20,10","showModeCross":true}]';

    const ogiveQuestion = resolveStructuredFigureFromInput({
      rawText: ogiveRaw,
      figureId: "ogive_q_leak_guard",
      contextPromptArabic: "من المنحنى التكراري المتجمع الصاعد المقابل، أوجد قيمة الوسيط.",
    });
    expect(ogiveQuestion.figure?.rawSvgMarkup ?? "").not.toContain(">الوسيط<");

    const ogiveSolution = resolveStructuredFigureFromInput({
      rawText: ogiveRaw,
      figureId: "ogive_sol_keep",
    });
    expect(ogiveSolution.figure?.rawSvgMarkup ?? "").toContain(">الوسيط<");

    const histQuestion = resolveStructuredFigureFromInput({
      rawText: histRaw,
      figureId: "hist_q_leak_guard",
      contextPromptArabic: "من المدرج التكراري المقابل، أوجد المنوال وحدد الفئة المنوالية.",
    });
    expect(histQuestion.figure?.rawSvgMarkup ?? "").not.toContain(">المنوال<");

    const histQuestionModalClass = resolveStructuredFigureFromInput({
      rawText: histRaw,
      figureId: "hist_q_modal_class",
      contextPromptArabic: "من المدرج المقابل، فإن الفئة المنوالية هي ...",
    });
    expect(histQuestionModalClass.figure?.rawSvgMarkup ?? "").not.toContain(">المنوال<");

    const histSolution = resolveStructuredFigureFromInput({
      rawText: histRaw,
      figureId: "hist_sol_keep",
    });
    expect(histSolution.figure?.rawSvgMarkup ?? "").toContain(">المنوال<");
  });
});
