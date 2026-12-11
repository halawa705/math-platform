import { describe, expect, it } from "vitest";
import { extractExamQuestionDiagrams } from "../ingestion/exam-question-diagram-extractor";
import { mergeFinalReviewThreeStagesToPrintableItems } from "../ingestion/notebooklm-final-review-parser";
import { reverseLatexForEasternRtl } from "../math-text/math-eastern-rtl-expression-reverser";
import { localizeCanonicalLatex } from "../math-text/math-latex-notation-and-numeral-localizer";
import { buildGrade6BarChartSvgMarkup } from "../statistics-engine/primary-grade6-bar-chart-svg-builder";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";

describe("Grade 3 Complete Visuals & Auto-Synthesis Regression", () => {
  it("1. auto-synthesizes meter tape SVG directly on import for Grade 3 prose Q33 & Q34 without [شكل: ...]", () => {
    const q33 = extractExamQuestionDiagrams({
      block: "",
      basePrompt: "أشار السهم على شريط القياس إلى العلامة رقم $85$ على يسار العدد $9$ م، فقالت شيرين إن قراءة الطول هي $9$ م و $85$ سم.",
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "prim3_u5",
      lessonTitleArabic: "قياس الأطوال",
      orderNumber: 33,
      gradeId: "prim-3",
      stage: "primary",
      notationLanguage: "arabic",
      numeralMode: "eastern",
    });
    expect(q33.rawSvgMarkup).toContain("<svg");
    expect(q33.rawSvgMarkup).toContain("٩ م");
    expect(q33.rawSvgMarkup).toContain("٨٠");
    expect(q33.rawSvgMarkup).not.toContain("سم</text>");

    const q34 = extractExamQuestionDiagrams({
      block: "",
      basePrompt: "أشار السهم على شريط القياس إلى عدد يقع بين $4$ م و $5$ م؛ والسهم عند العلامة السابعة بعد $4$ م. ما قراءة السهم بالمتر والسنتيمتر؟",
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "prim3_u5",
      lessonTitleArabic: "قياس الأطوال",
      orderNumber: 34,
      gradeId: "prim-3",
      stage: "primary",
      notationLanguage: "arabic",
      numeralMode: "eastern",
    });
    expect(q34.rawSvgMarkup).toContain("<svg");
    expect(q34.rawSvgMarkup).toContain("٤ م");
    expect(q34.rawSvgMarkup).not.toContain("سم</text>");
  });

  it("2. auto-synthesizes distance route map SVG directly on import for Q38 & Q39 without [شكل: ...]", () => {
    const q39 = extractExamQuestionDiagrams({
      block: "",
      basePrompt: "في خريطة توضح المسار من المنزل إلى السوبر ماركت، يبلغ طول المسار الفعلي عبر نقطتين $840$ م و $610$ م، بينما يبلغ طول الخط المستقيم (أقصر مسافة) $1000$ م.",
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "prim3_u5",
      lessonTitleArabic: "تطبيقات القياس",
      orderNumber: 39,
      gradeId: "prim-3",
      stage: "primary",
      notationLanguage: "arabic",
      numeralMode: "eastern",
    });
    expect(q39.rawSvgMarkup).toContain("<svg");
    expect(q39.rawSvgMarkup).toContain("٨٤٠ م");
    expect(q39.rawSvgMarkup).toContain("٦١٠ م");
    expect(q39.rawSvgMarkup).toContain("١٠٠٠ م");
    expect(q39.rawSvgMarkup).toContain("السوبر ماركت");
  });

  it("3. renders all 5 new Grade 3 templates cleanly in Eastern numerals with zero answer leaks", () => {
    const stopwatchAnalog = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"stopwatch_timer","mode":"analog","seconds":35}]`,
      figureId: "sw_a",
      numeralMode: "eastern",
    });
    expect(stopwatchAnalog.handled).toBe(true);
    expect(stopwatchAnalog.rawSvgMarkup).toContain("٦٠");
    expect(stopwatchAnalog.rawSvgMarkup).not.toContain("٣٥ ثانية");

    const stopwatchDigital = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"ساعة_إيقاف","mode":"digital","minutes":0,"seconds":55}]`,
      figureId: "sw_d",
      numeralMode: "eastern",
    });
    expect(stopwatchDigital.handled).toBe(true);
    expect(stopwatchDigital.rawSvgMarkup).toContain("٠٠:٥٥");

    const routeMap = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"distance_route_map","startLabel":"بيت دينا","endLabel":"المدرسة","leg1Label":"500 م","leg2Label":"770 م","directLabel":"1100 م"}]`,
      figureId: "rm_1",
      numeralMode: "eastern",
    });
    expect(routeMap.handled).toBe(true);
    expect(routeMap.rawSvgMarkup).toContain("١١٠٠ م");

    const tally = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"tally_chart","rows":[{"label":"الرياضيات","count":7},{"label":"اكتشف","count":3}],"includeEmptyCountTable":true}]`,
      figureId: "tl_1",
      numeralMode: "eastern",
    });
    expect(tally.handled).toBe(true);
    expect(tally.rawSvgMarkup).toContain("علامات العدّ");
    expect(tally.rawSvgMarkup).toContain("المجموع");

    const blankGrid = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"blank_bar_chart_grid","categories":["دجاج","بيتزا","أسماك","أخرى"],"maxScale":10}]`,
      figureId: "bg_1",
      numeralMode: "eastern",
    });
    expect(blankGrid.handled).toBe(true);
    expect(blankGrid.rawSvgMarkup).toContain("١٠");
    expect(blankGrid.rawSvgMarkup).toContain("بيتزا");

    const numLine = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"large_number_line_arrows","start":20000,"end":40000,"ticksCount":20,"pointers":[{"label":"(أ)","tickIndex":2},{"label":"(ب)","tickIndex":9}]}]`,
      figureId: "lnl_1",
      numeralMode: "eastern",
    });
    expect(numLine.handled).toBe(true);
    expect(numLine.rawSvgMarkup).toContain("٢٠٠٠٠");
    expect(numLine.rawSvgMarkup).toContain("٤٠٠٠٠");
    expect(numLine.rawSvgMarkup).toContain("(أ)");
    expect(numLine.rawSvgMarkup).not.toContain("٢٢٠٠٠");
  });

  it("4. fixes Bar Chart Eastern numerals & title-vs-axis separation and Final Review prim-3 Eastern propagation", () => {
    const svg = buildGrade6BarChartSvgMarkup(
      {
        titleArabic: "عدد العلب الفارغة المجمعة (علبة)",
        xLabelArabic: "الفئات",
        yLabelArabic: "التكرار",
        bars: [
          { categoryLabel: "الفصل 1", frequency: 90 },
          { categoryLabel: "الفصل 2", frequency: 70 },
          { categoryLabel: "الفصل 3", frequency: 40 },
          { categoryLabel: "الفصل 4", frequency: 60 },
        ],
      },
      { numeralMode: "eastern" }
    );
    expect(svg).toContain("الفصل ١");
    expect(svg).toContain("الفصل ٤");
    expect(svg).not.toContain(">90<");
    expect(svg).toContain(">٩٠<");
    expect(svg).toContain('y="32"');

    const reviewItems = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: `#1 يوضح الرسم التالي:\n[شكل: {"template":"bar_chart","labels":"الفصل 1،الفصل 2","values":"90,70","title":"عدد العلب"}]\n(أ) 10\n(ب) 20\n(جـ) 30\n(د) 40\nالإجابة الصحيحة: (أ) 10`,
      branchId: "numbers",
      branchNameAr: "الأعداد",
      titleArabic: "مراجعة ٣ب",
      gradeId: "prim-3",
    });
    expect(reviewItems).toHaveLength(1);
    expect(reviewItems[0].rawSvgMarkup).toContain("الفصل ١");
    expect(reviewItems[0].rawSvgMarkup).toContain(">٩٠<");
  });

  it("5. reverses standalone triangle placeholders and single-variable equations while preserving geometry triangles", () => {
    expect(reverseLatexForEasternRtl("8\\triangle 400 > 84000")).toBe("84000 < 8\\triangle 400");
    expect(reverseLatexForEasternRtl("\\triangle \\div 10 = 90000")).toBe("90000 = 10 \\div \\triangle");
    expect(localizeCanonicalLatex("x + 30 = 78", "eastern", "arabic")).toBe("٧٨ = ٣٠ + \\text{س}");
    expect(localizeCanonicalLatex("2 \\times 45 \\times 5 = x \\times 10", "eastern", "arabic")).toBe(
      "١٠ \\times \\text{س} = ٥ \\times ٤٥ \\times ٢"
    );
    // مثلث هندسي برؤوس ثلاثية لا يُعكس
    expect(reverseLatexForEasternRtl("\\triangle ABC")).toBe("\\triangle ABC");
  });

  it("6. auto-synthesizes large_number_line_arrows from Grade 3 Units 6-10 prose Q27, Q28, Q29 without leaking answers", () => {
    const q28 = extractExamQuestionDiagrams({
      block: "",
      basePrompt: "على خط أعداد، إذا كانت المسافة بين $20000$ و $30000$ مقسمة إلى $10$ أقسام متساوية، فما العدد الذي يقع عند العلامة الثامنة قبل $30000$؟",
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "prim3_u8",
      lessonTitleArabic: "خط الأعداد الكبيرة",
      orderNumber: 28,
      gradeId: "prim-3",
      stage: "primary",
      notationLanguage: "arabic",
      numeralMode: "eastern",
    });
    expect(q28.rawSvgMarkup).toContain("<svg");
    expect(q28.rawSvgMarkup).toContain("٢٠٠٠٠");
    expect(q28.rawSvgMarkup).toContain("٣٠٠٠٠");
    expect(q28.rawSvgMarkup).not.toContain("٢٢٠٠٠");

    const q29 = extractExamQuestionDiagrams({
      block: "",
      basePrompt: "على خط الأعداد المقسم إلى $10$ أجزاء متساوية بين $10000$ و $20000$، أشارت العلامة $A$ إلى القسم الرابع بعد $10000$.",
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "prim3_u8",
      lessonTitleArabic: "خط الأعداد الكبيرة",
      orderNumber: 29,
      gradeId: "prim-3",
      stage: "primary",
      notationLanguage: "arabic",
      numeralMode: "eastern",
    });
    expect(q29.rawSvgMarkup).toContain("<svg");
    expect(q29.rawSvgMarkup).toContain("١٠٠٠٠");
    expect(q29.rawSvgMarkup).toContain("٢٠٠٠٠");
    expect(q29.rawSvgMarkup).toContain(">أ<");
    expect(q29.rawSvgMarkup).not.toContain("١٤٠٠٠");
  });
});
