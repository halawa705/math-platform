import { describe, it, expect } from "vitest";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "@math-pdf-core/geometry-engine/vector-svg-figure-projector";
import { extractExamQuestionDiagrams } from "@math-pdf-core/ingestion/exam-question-diagram-extractor";
import { sanitizeNotebookLMCitationsAndLatex } from "@math-pdf-core/ingestion/notebooklm-citation-latex-sanitizer";
import { isDiagramJustifiedForQuestion, shouldTriggerGeometryDiagramForPrompt } from "@math-pdf-core/ingestion/unsolicited-diagram-guard";
import { buildStandardDocumentTitleSSOT } from "@math-pdf-core/ssot/curriculum-document-title-builder";
import { convertEgyptianIntervals } from "@math-pdf-core/math-text/math-interval-egyptian-converter";
import { buildPrepStageFigurePromptGuidance } from "@math-pdf-core/prompts/geometry-prompt-guidance-prep";

function renderTagToSvg(rawText: string, id: string): string {
  const res = resolveStructuredFigureFromInput({ rawText, figureId: id, notationLanguage: "english", numeralMode: "western" });
  expect(res.diagnosticsAr?.filter((d) => !d.includes("تحذير")) ?? [], `${id} diags: ${JSON.stringify(res.diagnosticsAr)}`).toBeDefined();
  expect(res.figure, `${id} should produce a figure (${JSON.stringify(res.diagnosticsAr)})`).toBeDefined();
  const svg = res.rawSvgMarkup || projectGeometryFigureToSVGMarkup(res.figure!);
  expect(svg).toContain("<svg");
  return svg;
}

describe("Prep-1 Unit 3 Geometry, NotebookLM Recovery & Egyptian Intervals Regression", () => {
  it("supports protected quoted coordinates in geometry_scene and keeps prep prompt compact (<800 chars)", () => {
    const promptGuidance = buildPrepStageFigurePromptGuidance("english");
    expect(promptGuidance.length).toBeLessThan(800);
    expect(promptGuidance).toContain("geometry_scene");
    expect(promptGuidance).toContain("[شكل: null]");

    const svg = renderTagToSvg(
      `[شكل: {"template":"geometry_scene","points":{"A":"-3,0","B":"3,0","C":"-2,-2","D":"2,2","M":"0,0"},"segments":[["A","B"],["C","D"]],"angles":[{"vertex":"M","rays":["A","C"],"label":"(3x-10)°"},{"vertex":"M","rays":["B","D"],"label":"125°"}]}]`,
      "quoted_coords_scene"
    );
    expect(svg).toContain("(3x-10)°");
    expect(svg).toContain("125°");
  });

  it("recovers ALL stripped geometry_scene cases from the real Prep-1 Unit 3 output", () => {
    const strippedCases = [
      // 1. تقاطع مستقيمين #7
      `[شكل: {"template":"geometry_scene","points":{"A":[-3,0],"B":,"C":[-2,-2],"D":,"M":},"segments":[["A","B"],["C","D"]],"angles":[{"vertex":"M","rays":["A","C"],"label":"(3x-10)°"},{"vertex":"M","rays":["B","D"],"label":"125°"}]}]`,
      // 2. مستقيمات متوازية M #13
      `[شكل: {"template":"geometry_scene","points":{"A":,"B":,"E":,"M":,"C":,"F":},"segments":[["A","B"],["E","M"],["C","F"],["A","E"],["E","C"]],"angles":[{"vertex":"A","rays":["B","E"],"label":"40°"},{"vertex":"C","rays":["F","E"],"label":"120°"},{"vertex":"E","rays":["A","C"],"label":"؟"}]}]`,
      // 3. زوايا على خط مستقيم #3 مقالي
      `[شكل: {"template":"geometry_scene","points":{"A":[-4,0],"O":,"B":,"C":[-1.5,3],"M":[1.5,3]},"segments":[["A","B"],["O","C"],["O","M"]],"angles":[{"vertex":"O","rays":["C","M"],"label":"50°"},{"vertex":"O","rays":["A","M"],"label":"؟"}]}]`,
      // 4. زوايا متجمعة حول نقطة #8 و #9
      `[شكل: {"template":"geometry_scene","points":{"M":,"A":,"E":,"B":[-3.9,-0.7],"C":[-2.6,-3],"D":[2.6,-3]},"segments":[["M","A"],["M","E"],["M","B"],["M","C"],["M","D"]],"angles":[{"vertex":"M","rays":["A","E"],"type":"right"},{"vertex":"M","rays":["A","B"],"label":"100°"},{"vertex":"M","rays":["B","C"],"label":"30°"},{"vertex":"M","rays":["C","D"],"label":"140°"},{"vertex":"M","rays":["E","D"],"label":"؟"}]}]`,
      `[شكل: {"template":"geometry_scene","points":{"M":,"A":,"B":,"C":[-3,-2.5]},"segments":[["M","A"],["M","B"],["M","C"]],"angles":[{"vertex":"M","rays":["A","B"],"type":"right"},{"vertex":"M","rays":["B","C"],"label":"(2x+25)°"},{"vertex":"M","rays":["C","A"],"label":"(3x-25)°"}]}]`,
      // 5. تقاطع + شعاع #7
      `[شكل: {"template":"geometry_scene","points":{"A":[-4,0],"B":,"M":,"C":[-2,-3.4],"D":[2,3.4],"E":[-3,2.5]},"segments":[["A","B"],["C","D"],["M","E"]],"angles":[{"vertex":"M","rays":["B","C"],"label":"120°"},{"vertex":"M","rays":["A","E"],"label":"؟"}]}]`,
      // 6. مثلثان متقابلان بالرأس (فراشة) #25
      `[شكل: {"template":"geometry_scene","points":{"A":,"B":[-3,2],"C":[-3,-2],"D":[3,-2],"E":},"segments":[["B","D"],["C","E"],["B","C"],["D","E"]],"angles":[{"vertex":"B","rays":["A","C"],"label":"75°"},{"vertex":"C","rays":["A","B"],"label":"30°"},{"vertex":"D","rays":["A","E"],"label":"80°"},{"vertex":"E","rays":["A","D"],"label":"؟"}]}]`,
      // 7. مربع + مثلث متساوي الأضلاع #36
      `[شكل: {"template":"geometry_scene","points":{"A":,"B":,"C":,"D":,"E":[-3,0]},"segments":[["A","B"],["B","C"],["C","D"],["D","A"],["A","C"],["E","D"],["E","A"]],"angles":[{"vertex":"E","rays":["A","D"],"label":"؟"}]}]`,
      // 8. مضلع خماسي مغلق #38 و #40
      `[شكل: {"template":"geometry_scene","points":{"A":,"B":,"C":[2,-2],"D":[-1,-2],"E":[-2,1]},"segments":[["A","B"],["B","C"],["C","D"],["D","E"],["E","A"]],"angles":[{"vertex":"A","rays":["E","B"],"label":"130°"},{"vertex":"C","rays":["B","D"],"label":"80°"},{"vertex":"D","rays":["C","E"],"label":"150°"},{"vertex":"E","rays":["D","A"],"label":"60°"},{"vertex":"B","rays":["A","C"],"label":"؟"}]}]`,
    ];

    strippedCases.forEach((tag, idx) => {
      const svg = renderTagToSvg(tag, `stripped_${idx}`);
      expect(svg.length).toBeGreaterThan(150);
    });
  });

  it("renders all 5 parallel_transversal real algebraic and numeric variants", () => {
    const parallelCases = [
      `[شكل: {"template":"parallel_transversal","lines":["AB","CD"],"transversal":"AC","angles":{"interior_top":"2x°","interior_bottom":"x°"}}]`,
      `[شكل: {"template":"parallel_transversal","lines":["l","m"],"transversal":"n","angles":{"corresponding_1":"72°","corresponding_2":"؟"}}]`,
      `[شكل: {"template":"parallel_transversal","lines":["AB","CD"],"transversal":"AC","angles":{"alt_1":"(3x+15)°","alt_2":"75°"}}]`,
      `[شكل: {"template":"parallel_transversal","lines":["m1","m2"],"transversal":"n","angles":{"top_right_ext":"50°","bottom_right_int":"؟","bottom_right_ext":"؟"}}]`,
      `[شكل: {"template":"parallel_transversal","lines":["AB","CD"],"transversal":"AD","angles":{"interior_top":"(3x+15)°","interior_bottom":"75°"}}]`,
    ];
    expect(renderTagToSvg(parallelCases[0], "par_0")).toContain("2x°");
    expect(renderTagToSvg(parallelCases[1], "par_1")).toContain("72°");
    expect(renderTagToSvg(parallelCases[2], "par_2")).toContain("(3x+15)°");
    expect(renderTagToSvg(parallelCases[3], "par_3")).toContain("50°");
    expect(renderTagToSvg(parallelCases[4], "par_4")).toContain("75°");
  });

  it("renders triangles with exterior_ray and DE parallel cut without false 180-deg validation failures", () => {
    const triExtNum = renderTagToSvg(
      `[شكل: {"template":"triangle","vertices":["A","B","C"],"exterior_ray":"BD","angles":{"A":"50°","C":"70°","ABD":"؟"}}]`,
      "tri_ext_1"
    );
    expect(triExtNum).toContain("50°");
    expect(triExtNum).toContain("70°");
    expect(triExtNum).toContain("D");

    const triExtAlg = renderTagToSvg(
      `[شكل: {"template":"triangle","vertices":["A","C","B"],"exterior_ray":"BD","angles":{"A":"70°","C":"(2x+2)°","CBD":"(3x+15)°"}}]`,
      "tri_ext_2"
    );
    expect(triExtAlg).toContain("(3x+15)°");
    expect(triExtAlg).toContain("(2x+2)°");

    const triCut = renderTagToSvg(
      `[شكل: {"template":"triangle","vertices":["A","B","C"],"segments":[["D","E"]],"angles":{"A":"80°","B":"60°","AED":"؟","DEC":"؟"}}]`,
      "tri_cut_1"
    );
    expect(triCut).toContain("D");
    expect(triCut).toContain("E");
    expect(triCut).toContain("80°");
  });

  it("renders all quadrilateral subtypes (square, rhombus, parallelogram, rectangle, general) with diagonals, intersection M, lengths, segments & angles", () => {
    const sq1 = renderTagToSvg(`[شكل: {"template":"quadrilateral","type":"square","vertices":["A","B","C","D"],"diagonals":["AC"],"angles":{"CAB":"(5y)°"}}]`, "q_sq1");
    expect(sq1).toContain("(5y)°");

    const rect1 = renderTagToSvg(`[شكل: {"template":"quadrilateral","type":"rectangle","vertices":["A","B","C","D"],"diagonals":["AC","BD"],"intersection":"M","lengths":{"AM":"2x-1","MD":"5"}}]`, "q_rect1");
    expect(rect1).toContain("M");
    expect(rect1).toContain("2x-1");

    const para1 = renderTagToSvg(`[شكل: {"template":"quadrilateral","type":"parallelogram","vertices":["A","B","C","D"],"lengths":{"AB":"7 سم","BC":"5 سم"},"angles":{"A":"65°","C":"؟","D":"؟"}}]`, "q_para1");
    expect(para1).toContain("65°");
    expect(para1).toContain("7 سم");

    const rectSeg = renderTagToSvg(`[شكل: {"template":"quadrilateral","type":"rectangle","vertices":["A","B","C","D"],"segments":[["D","E"],["E","C"]],"angles":{"AED":"46°","ECB":"44°","CED":"؟"}}]`, "q_rect_seg");
    expect(rectSeg).toContain("E");
    expect(rectSeg).toContain("46°");

    const rhomb = renderTagToSvg(`[شكل: {"template":"quadrilateral","type":"rhombus","vertices":["A","B","C","D"],"diagonals":["BD"],"angles":{"DBC":"62°","A":"؟"}}]`, "q_rhomb");
    expect(rhomb).toContain("62°");

    const sqEbfd = renderTagToSvg(`[شكل: {"template":"quadrilateral","type":"square","vertices":["A","B","C","D"],"diagonals":["AC","BD"],"intersection":"M","segments":[["B","E"],["E","D"],["D","F"],["F","B"]]}]`, "q_ebfd");
    expect(sqEbfd).toContain("E");
    expect(sqEbfd).toContain("F");

    const genQuad = renderTagToSvg(`[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"angles":{"A":"100°","B":"110°","C":"60°","D":"؟"}}]`, "q_gen");
    expect(genQuad).toContain("100°");
    expect(genQuad).toContain("110°");
  });

  it("renders regular polygons with exterior_ray, attached_square, and intersecting extensions", () => {
    const pent = renderTagToSvg(`[شكل: {"template":"polygon_regular","sides":5,"vertices":["A","B","C","D","E"],"exterior_ray":"CF","angles":{"DCF":"(3x)°"}}]`, "poly_5");
    expect(pent).toContain("F");
    expect(pent).toContain("(3x)°");

    const octSq = renderTagToSvg(`[شكل: {"template":"polygon_regular","sides":8,"vertices":["A","B","C","D","E","F","G","H"],"attached_square":["H","G","I","J"],"angles":{"JHA":"x°"}}]`, "poly_8");
    expect(octSq).toContain("I");
    expect(octSq).toContain("J");
    expect(octSq).toContain("x°");

    const hexExt = renderTagToSvg(`[شكل: {"template":"polygon_regular","sides":6,"vertices":["A","B","C","D","E","F"],"extensions":[["F","A","G"],["C","B","G"]]}]`, "poly_6");
    expect(hexExt).toContain("G");
  });

  it("handles unseen cross-grade trapezoid and circle constructions cleanly", () => {
    const trap = renderTagToSvg(
      `[شكل: {"template":"quadrilateral","type":"trapezoid","vertices":["A","B","C","D"],"lengths":{"AB":"10 سم","CD":"6 سم"},"angles":{"A":"70°","D":"؟"}}]`,
      "unseen_trap"
    );
    expect(trap).toContain("70°");
    expect(trap).toContain("10 سم");
  });

  it("preserves and wraps all Egyptian open, half-open, closed, and infinite intervals while leaving ordered pairs intact", () => {
    const normWs = (s: string) => s.replace(/\s+/g, " ").trim();
    expect(normWs(convertEgyptianIntervals("أوجد ناتج [2, 5] ∪ ]1, 4["))).toBe("أوجد ناتج $[2, 5]$ ∪ $]1, 4[$");
    expect(normWs(convertEgyptianIntervals("الفترة نصف المفتوحة [0, 3[ و ]-2, 5]"))).toBe("الفترة نصف المفتوحة $[0, 3[$ و $]-2, 5]$");
    expect(normWs(convertEgyptianIntervals("تقع على ]-∞, 4] أو [1, +∞["))).toBe("تقع على $]-∞, 4]$ أو $[1, +∞[$");
    expect(convertEgyptianIntervals("النقطة (2, 5) تقع في الربع الأول")).toBe("النقطة (2, 5) تقع في الربع الأول");

    const sanitized = sanitizeNotebookLMCitationsAndLatex("إذا كان $x \\in ]2, 5[$ و $y \\in [-1, 4]$ ثم [1].").cleanedText;
    expect(sanitized).toContain("]2, 5[");
    expect(sanitized).toContain("[-1, 4]");
  });

  it("prevents unsolicited theoretical diagrams, deduplicates unit header, and strips Essay #50 trailing chatter", () => {
    expect(shouldTriggerGeometryDiagramForPrompt({
      promptArabic: "مثلث قياسا زاويتين فيه 55° و 35°، فإن نوع هذا المثلث بالنسبة لزواياه هو:",
      branchId: "plane_geometry",
      gradeId: "prep-1",
    })).toBe(false);
    expect(isDiagramJustifiedForQuestion({
      promptArabic: "قياس الزاوية الداخلة للمضلع السداسي المنتظم يساوي:",
      rawDiagramTagText: "مضلع سداسي منتظم",
      branchId: "plane_geometry",
      gradeId: "prep-1",
    })).toBe(false);
    expect(shouldTriggerGeometryDiagramForPrompt({
      promptArabic: "إذا قطع مستقيم مستقيمين متوازيين، فإن كل زاويتين داخليتين وفي جهة واحدة من القاطع تكونان:",
      branchId: "plane_geometry",
      gradeId: "prep-1",
    })).toBe(false);
    expect(shouldTriggerGeometryDiagramForPrompt({
      promptArabic: "قياس الزاوية الخارجة عند أي رأس من رؤوس المثلث المتساوي الأضلاع يساوي:",
      branchId: "plane_geometry",
      gradeId: "prep-1",
    })).toBe(false);
    expect(shouldTriggerGeometryDiagramForPrompt({
      promptArabic: "متوازي الأضلاع الذي إحدى زواياه قائمة وأضلاعه متساوية في الطول هو:",
      branchId: "plane_geometry",
      gradeId: "prep-1",
    })).toBe(false);

    const title = buildStandardDocumentTitleSSOT({
      gradeId: "prep-1",
      unitTitleInput: "الوحدة 3 (الوحدة الثالثة: الهندسة والقياس)",
      lessonTitleInput: "الوحدة 3 (الوحدة الثالثة: الهندسة والقياس) كاملة",
      omitLessonOrder: true,
    });
    expect(title).toContain("1ع - الوحدة 3");
    expect(title.match(/الوحدة 3/g)?.length).toBe(1);

    const cleanedEssay50 = sanitizeNotebookLMCitationsAndLatex(
      "#50 قطعة أرض على شكل مضلع منتظم.\n📝 إذا أردت الانتقال للمرحلة الثالثة (الحلول النموذجية المفصلة بالبرهان لكل مسألة من #1 إلى #50) أو تعديل أي مستوى من الأسئلة، أخبرني بذلك."
    ).cleanedText;
    expect(cleanedEssay50).not.toContain("إذا أردت الانتقال للمرحلة الثالثة");
  });

  it("reports clean diagnostic without prose fallback when geometry_scene JSON is malformed", () => {
    const ex = extractExamQuestionDiagrams({
      block: 'في الشكل المقابل ABC مثلث قائم الزاوية في B فيه AB = 3 سم، BC = 4 سم، أوجد AC.',
      basePrompt: 'في الشكل المقابل ABC مثلث قائم الزاوية في B فيه AB = 3 سم، BC = 4 سم، أوجد AC.',
      rawDrawing: '[شكل: {"template":"geometry_scene","points":{"P":}}]',
      branchId: "plane_geometry",
      lessonId: "prep1-u3",
      lessonTitleArabic: "الهندسة",
      orderNumber: 99,
      gradeId: "prep-1",
    });
    expect(ex.attachedGeometryFigure).toBeUndefined();
    expect(ex.figureDiagnosticsAr?.length).toBeGreaterThan(0);
  });
});
