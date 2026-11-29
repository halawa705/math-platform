import { describe, expect, it } from "vitest";
import { tryBuildMathBalanceScaleSvg } from "../geometry-engine/elementary-visuals/math-balance-scale-svg-builder";
import { tryBuildMathValueTableSvg } from "../geometry-engine/elementary-visuals/math-value-table-svg-builder";
import { detectAndBuildAreaModelSvg } from "../geometry-engine/arithmetic-area-model/area-model-arithmetic-svg-builder";
import { parseCartesianGraphDescription } from "../geometry-engine/graph-compositor/graph-fact-parser";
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
  it("1. Balance scale renders algebra tile x and countable unit squares without ؟", () => {
    const desc15 =
      "ميزان ذو كفتين متوازن، الكفة اليسرى تحتوي على مستطيل يمثل الرمز \\(x\\) مع \\(5\\) مربعات صغيرة يمثل كل منها العدد \\(1\\)، والكفة اليمنى تحتوي على \\(11\\) مربعًا صغيرًا يمثل كل منها العدد \\(1\\)";
    const svg15 = tryBuildMathBalanceScaleSvg(desc15, "western");
    expect(svg15).not.toBeNull();
    expect(svg15).not.toContain("؟");
    expect(svg15).toContain(">x<");
    expect((svg15!.match(/>1</g) ?? []).length).toBe(16);

    const desc24 = "ميزان ذو كفتين متزن، الكفة اليسرى بها 3 مستطيلات تمثل المتغير x، والكفة اليمنى بها ثقل وزنه 8";
    const svg24 = tryBuildMathBalanceScaleSvg(desc24, "western");
    expect(svg24).not.toBeNull();
    expect(svg24).not.toContain("؟");
    expect((svg24!.match(/>x</g) ?? []).length).toBe(3);
    expect(svg24).toContain(">8<");

    const unparseable = tryBuildMathBalanceScaleSvg("ميزان ذو كفتين متزن بدون أي أوزان محددة", "western");
    expect(unparseable).toBeNull();
  });

  it("2. Algebraic distributive area model #3 renders area model SVG instead of ABCD rectangle", () => {
    const block3 = `[نموذج بصري: نموذج مساحة مستطيل مقسم إلى جزأين، العرض الخارجي المشترك يساوي \\(4\\)، ومساحة الجزء الأول \\(4x\\) ومساحة الجزء الثاني \\(12\\)]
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
    expect(extracted.attachedGeometryFigure).toBeUndefined();
    expect(extracted.rawSvgMarkup).toContain(">4<");
    expect(extracted.rawSvgMarkup).toContain(">4x<");
    expect(extracted.rawSvgMarkup).toContain(">12<");

    const directSvg = detectAndBuildAreaModelSvg(
      "نموذج مساحة مستطيل مقسم إلى جزأين، العرض الخارجي المشترك يساوي 4، ومساحة الجزء الأول 4x ومساحة الجزء الثاني 12",
      { numeralMode: "western", notationLanguage: "english" }
    );
    expect(directSvg).not.toBeNull();
  });

  it("3. Coordinate graph #37 parses all 4 points, infers line d=10t, labels t/d, and stays out of Geometry section", () => {
    const tag37 =
      "تمثيل بياني بمستوى إحداثي يوضح خطًا مستقيمًا يبدأ من النقطة \\((0, 0)\\) ويمر بالنقاط: \\((1, 10)\\) ، \\((2, 20)\\) ، \\((3, 30)\\)، حيث المحور الأفقي يمثل عدد الساعات \\(t\\) والمحور الرأسي يمثل المسافة المقطوعة بالكيلومترات \\(d\\)";
    const block37 = `[نموذج بصري: ${tag37}]\nالمطلوب: استنتج سرعة الحركة.`;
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
    expect(extracted.graphSpec!.functions[0].kind).toBe("linear");
    expect(extracted.graphSpec!.functions[0].a).toBe(10);
    expect(extracted.graphSpec!.functions[0].b).toBe(0);
    expect(extracted.graphSpec!.xAxisLabel).toBe("t");
    expect(extracted.graphSpec!.yAxisLabel).toBe("d");

    const svg37 = projectCartesianGraphToSVGMarkup(extracted.graphSpec!, {
      numeralMode: "western",
      notationLanguage: "english",
    });
    expect(svg37).toContain("<polyline");
    expect(svg37).toContain(">t<");
    expect(svg37).toContain(">d<");
    expect(svg37).not.toContain("ة");

    // Ensure polygon plotter does not capture 'ة' from 'النقطة'
    const pts = extractCoordinatePointsFromText("يبدأ من النقطة (0, 0) ويمر بالنقاط (1, 10)");
    expect(pts).toEqual([]);

    // Ensure modern-editorial-flow-builder keeps #37 in non-geometry essay section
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

  it("4. Value table renders SVG for paired lists (#33, #47) and ordered pairs (#46)", () => {
    const desc33 =
      "جدول قيم يربط بين المتغيرين \\(x\\) و \\(y\\)، حيث قيم \\(x\\) هي: \\(1, 2, 3, 4\\)، وقيم \\(y\\) المقابلة لها هي: \\(5, 8, 11, 14\\)";
    const svg33 = tryBuildMathValueTableSvg(desc33, "western");
    expect(svg33).not.toBeNull();
    expect(svg33).toContain(">x<");
    expect(svg33).toContain(">y<");
    expect(svg33).toContain(">14<");

    const desc46 =
      "جدول قيم يوضح العلاقة بين المدخل x والمخرج y، حيث أزواج القيم هي: (1, 4) ، (2, 5) ، (3, 6) ، (4, 7)";
    const svg46 = tryBuildMathValueTableSvg(desc46, "western");
    expect(svg46).not.toBeNull();
    expect(svg46).toContain(">7<");

    const parsedSpec = parseCartesianGraphDescription(desc33);
    expect(parsedSpec).toBeNull();

    const extracted15 = extractExamQuestionDiagrams({
      block:
        "[نموذج بصري: ميزان ذو كفتين متوازن، الكفة اليسرى تحتوي على مستطيل يمثل الرمز \\(x\\) مع \\(5\\) مربعات صغيرة يمثل كل منها العدد \\(1\\)، والكفة اليمنى تحتوي على \\(11\\) مربعًا صغيرًا يمثل كل منها العدد \\(1\\)]\nالمطلوب: كتابة المعادلة.",
      basePrompt:
        "[نموذج بصري: ميزان ذو كفتين متوازن، الكفة اليسرى تحتوي على مستطيل يمثل الرمز \\(x\\) مع \\(5\\) مربعات صغيرة يمثل كل منها العدد \\(1\\)، والكفة اليمنى تحتوي على \\(11\\) مربعًا صغيرًا يمثل كل منها العدد \\(1\\)]\nالمطلوب: كتابة المعادلة.",
      rawDrawing: "",
      branchId: "algebra",
      lessonId: "g6-u4",
      lessonTitleArabic: "المعادلات",
      orderNumber: 15,
      gradeId: "prim6",
      stage: "primary",
      notationLanguage: "english",
      numeralMode: "western",
    });
    expect(extracted15.attachedGeometryFigure?.rawSvgMarkup).toContain(">x<");
    expect(extracted15.attachedGeometryFigure?.rawSvgMarkup).not.toContain("؟");

    const extracted33 = extractExamQuestionDiagrams({
      block: `[نموذج بصري: ${desc33}]\nالمطلوب: اكتشف النمط.`,
      basePrompt: `[نموذج بصري: ${desc33}]\nالمطلوب: اكتشف النمط.`,
      rawDrawing: "",
      branchId: "algebra",
      lessonId: "g6-u5",
      lessonTitleArabic: "المتغيرات",
      orderNumber: 33,
      gradeId: "prim6",
      stage: "primary",
      notationLanguage: "english",
      numeralMode: "western",
    });
    expect(extracted33.attachedGeometryFigure?.rawSvgMarkup).toContain(">14<");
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
