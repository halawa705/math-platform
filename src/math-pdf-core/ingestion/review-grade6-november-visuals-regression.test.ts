import { describe, expect, it } from "vitest";
import { detectAndBuildAreaModelSvg } from "../geometry-engine/arithmetic-area-model/area-model-arithmetic-svg-builder";
import { projectCartesianGraphToSVGMarkup } from "../geometry-engine/graph-compositor/graph-svg-projector";
import { extractCoordinatePointsFromText } from "../geometry-engine/analytic-function-family/coordinate-plane-polygon-plotter";
import { extractExamQuestionDiagrams, cleanExamStudentPromptArabic } from "./exam-question-diagram-extractor";
import { sanitizeNotebookLMCitationsAndLatex } from "./notebooklm-citation-latex-sanitizer";
import { stripNotebookLMStageEnvelope } from "./notebooklm-stage-envelope-cleaner";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { buildModernEditorialFlowItems } from "../pdf-layout-engine/modern-editorial-flow-builder";
import { resolvePrintThemePalette } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { renderEditorialHighlightedPrompt } from "../pdf-layout-engine/editorial-highlighted-prompt-renderer";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";

describe("Grade 6 November Review Visuals & Parser Regression", () => {
  it("2. Algebraic distributive area model #3 renders area model SVG instead of ABCD rectangle", () => {
    const block3 = `نموذج مساحة مستطيل مقسم إلى جزأين، العرض الخارجي المشترك يساوي 4، ومساحة الجزء الأول 4x ومساحة الجزء الثاني 12. [شكل: {"template":"area_model","operation":"multiplication","topParts":["x","3"],"leftParts":[4],"cells":[["4x","12"]]}]
المطلوب:
أولاً: اكتب المقدار الجبري الذي يعبر عن المساحة الكلية للمستطيل.`;
    const extracted = extractExamQuestionDiagrams({
      block: block3,
      basePrompt: block3,
      rawDrawing: "",
      branchId: "algebra",
      lessonId: "g6-u3",
      lessonTitleArabic: "المقادير الجبرية",
      orderNumber: 3,
      gradeId: "prim6",
      stage: "primary",
      notationLanguage: "english",
      numeralMode: "western",
    });

    expect(extracted.rawSvgMarkup).toBeTruthy();
    expect(extracted.rawSvgMarkup).toContain(">4<");
    expect(extracted.rawSvgMarkup).toContain(">4x<");
    expect(extracted.rawSvgMarkup).toContain(">12<");

    const directSvg = detectAndBuildAreaModelSvg(
      "نموذج مساحة مستطيل مقسم إلى جزأين، العرض الخارجي المشترك يساوي 4، ومساحة الجزء الأول 4x ومساحة الجزء الثاني 12",
      { numeralMode: "western", notationLanguage: "english" }
    );
    expect(directSvg).not.toBeNull();
  });

  it("3. Structured Cartesian graph #37 renders line d=10t and stays out of Geometry section", () => {
    const block37 = `[شكل: {"template":"cartesian_graph","xMin":0,"xMax":4,"yMin":0,"yMax":35,"functions":[{"kind":"linear","a":10,"b":0,"label":"d=10t"}],"points":[{"x":0,"y":0},{"x":1,"y":10},{"x":2,"y":20},{"x":3,"y":30}]}]\nالمطلوب: استنتج سرعة الحركة.`;
    const extracted = extractExamQuestionDiagrams({
      block: block37,
      basePrompt: block37,
      rawDrawing: "",
      branchId: "algebra",
      lessonId: "g6-u5",
      lessonTitleArabic: "المتغيرات التابعة والمستقلة",
      orderNumber: 37,
      gradeId: "prim6",
      stage: "primary",
      notationLanguage: "english",
      numeralMode: "western",
    });

    expect(extracted.graphSpec).toBeDefined();
    expect(extracted.attachedGeometryFigure).toBeUndefined();
    expect(extracted.graphSpec!.points).toHaveLength(4);
    expect(extracted.graphSpec!.functions).toHaveLength(1);

    const svg37 = projectCartesianGraphToSVGMarkup(extracted.graphSpec!, {
      numeralMode: "western",
      notationLanguage: "english",
    });
    expect(svg37).toContain("<polyline");

    const pts = extractCoordinatePointsFromText("يبدأ من النقطة (0, 0) ويمر بالنقاط (1, 10)");
    expect(pts).toEqual([]);

    const flow = buildModernEditorialFlowItems({
      questions: [
        {
          id: "q-37",
          questionNumber: 37,
          kind: "essay_algebra",
          branchBadgeAr: "الجبر",
          promptAr: cleanExamStudentPromptArabic(block37, true),
          graphSpec: extracted.graphSpec,
          marks: 2,
          modelAnswerAr: "d = 10t",
          solutionStepsAr: ["d = 10t"],
        },
      ],
      columnsCount: 1,
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });
    const hasGeoSubBanner = flow.items.some(
      (it) => it.kind === "editorial_sub_banner" && Boolean(it.instructionAr?.includes("الهندسة"))
    );
    expect(hasGeoSubBanner).toBe(false);
  });

  it("5. Strips NotebookLM conversational outros from #39 and solution #39", () => {
    const rawQ39 = `خزان مياه يحتوي على 50 لترًا.\n---\n🎯 جاهز للمتابعة إلى **المرحلة ٣: نموذج الإجابة النموذجي والبرهان الكامل بالخطوات والدرجات** لهذه المسائل متى أردت البدء.`;
    const cleanedQ39 = stripNotebookLMStageEnvelope(rawQ39);
    expect(cleanedQ39).toBe("خزان مياه يحتوي على 50 لترًا.");

    const rawSol39 = `الناتج النهائي: 10 دقائق\n---\n📄 يمكنني تنظيم كامل هذه المراجعة (المراحل الثلاث: أسئلة الاختيار، والمسائل المقالية، ونموذج الإجابة المفصل) في مستند منسق وجاهز للطباعة والمذاكرة إذا أردت ذلك.`;
    const cleanedSol = sanitizeNotebookLMCitationsAndLatex(rawSol39).cleanedText;
    expect(cleanedSol).not.toContain("يمكنني تنظيم");
    expect(cleanedSol).toContain("10 دقائق");
  });

  it("6. Preserves \\dots inside KaTeX for english notation and protects [نموذج بصري: ...] in canonicalizer", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        "div",
        null,
        renderEditorialHighlightedPrompt(
          "$x = 0 \\implies y = \\dots$",
          "western",
          "english",
          resolvePrintThemePalette("sky_editorial"),
          false
        )
      )
    );
    // In english notation, dots remain inside the single KaTeX expression rather than breaking out as trailing text
    expect(html).not.toContain("> ...<");

    const canon = canonicalizeMathText(
      "#3 [نموذج بصري: جدول قيم يربط بين $x$ و $y$، قيم $x$ هي: $1, 2$]"
    );
    expect(canon).toContain("[نموذج بصري: جدول قيم يربط بين $x$ و $y$، قيم $x$ هي: $1, 2$]");
  });
});
