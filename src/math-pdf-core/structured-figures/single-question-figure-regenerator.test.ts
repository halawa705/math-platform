/**
 * @file single-question-figure-regenerator.test.ts
 * @description اختبارات وحدة لمساعد إعادة محاولة توليد الرسم الهندسي داخل محرر السؤال.
 */

import { describe, expect, it } from "vitest";
import { regenerateFigureForSingleQuestion } from "./single-question-figure-regenerator";

describe("single-question-figure-regenerator", () => {
  it("regenerates a valid parallel_zigzag figure from stored rawDrawingTagArabic and edited prompt", () => {
    const res = regenerateFigureForSingleQuestion({
      promptLatex:
        "في الشكل المقابل، $\\overrightarrow{BA} \\parallel \\overrightarrow{DC}$، وكان $m(\\angle ABE) = 3x^\\circ$، $m(\\angle CDE) = 2x^\\circ$، $m(\\angle BED) = 115^\\circ$.",
      rawDrawingTagArabic:
        '[شكل: {"template":"parallel_zigzag","topLabels":["A","B"],"bottomLabels":["C","D"],"middleVertex":"E","topAngle":"3x","bottomAngle":"2x","middleAngle":"115°","drawMiddleParallel":true}]',
      figureId: "retry_zig_29",
      notationLanguage: "english",
      numeralMode: "western",
    });
    expect(res.ok).toBe(true);
    expect(res.geometryFigure).toBeDefined();
    expect(res.statusMessageAr).toContain("✅");
  });

  it("regenerates a rectangle figure and picks up edited m(∠AMB) = 70° from prompt", () => {
    const res = regenerateFigureForSingleQuestion({
      promptLatex:
        "ABCD مستطيل تقاطع قطراه في M، فإذا كان m(∠AMB) = 70° وطول القطر AC = 16 سم، فأوجد m(∠MAB).",
      rawDrawingTagArabic:
        '[شكل: {"template":"quadrilateral","subtype":"rectangle","vertices":["A","B","C","D"],"diagonals":true,"intersection":"M"}]',
      figureId: "retry_rect_40",
      notationLanguage: "english",
      numeralMode: "western",
    });
    expect(res.ok).toBe(true);
    expect(res.geometryFigure?.angles.some((a) => a.vertexId === "M" && a.degreesLabel === "70°")).toBe(true);
  });

  it("prefers an inline structured tag pasted inside promptLatex over missing stored tag", () => {
    const res = regenerateFigureForSingleQuestion({
      promptLatex:
        'في المثلث ABC القائم في B: [شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6 سم","BC":"8 سم"},"asked":"AC"}]',
      figureId: "retry_inline_tri",
      branchId: "plane_geometry",
      notationLanguage: "english",
      numeralMode: "western",
    });
    expect(res.ok).toBe(true);
    expect(res.geometryFigure).toBeDefined();
  });

  it("infers an area model figure from a verbal Arabic prompt via Path B fallback", () => {
    const res = regenerateFigureForSingleQuestion({
      promptLatex: "من نموذج مساحة المستطيل المقابل، أوجد ناتج 24 × 13",
      figureId: "retry_area_model",
      branchId: "numbers",
      notationLanguage: "english",
      numeralMode: "western",
    });
    expect(res.ok).toBe(true);
    expect(res.rawSvgMarkup).toBeDefined();
  });

  it("returns ok: false with clear Arabic diagnostic when structured tag is invalid or contradictory", () => {
    const res = regenerateFigureForSingleQuestion({
      promptLatex: "سؤال به بطاقة تالفة",
      rawDrawingTagArabic: '[شكل: {"template":"unknown_broken_template"}]',
      figureId: "retry_invalid",
      notationLanguage: "english",
      numeralMode: "western",
    });
    expect(res.ok).toBe(false);
    expect(res.statusMessageAr.length).toBeGreaterThan(5);
  });
});
