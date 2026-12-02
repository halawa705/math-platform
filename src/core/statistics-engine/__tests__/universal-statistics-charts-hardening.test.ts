import { describe, expect, it } from "vitest";
import { matchAndRenderStatisticsFigure } from "../statistics-orchestrator";
import { extractExamQuestionDiagrams } from "../../ingestion/exam-question-diagram-extractor";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "../../ingestion/notebooklm-booklet-stages-merger";
import { parseNotebookLMExamQuestionsToIR } from "../../ingestion/notebooklm-exam-questions-parser";
import { cleanStudentFacingMathPromptSSOT } from "../../ingestion/notebooklm-citation-latex-sanitizer";

describe("Universal Statistics Charts & Prep 1 Unit 4 Hardening", () => {
  it("1. Renders explicit Bar Chart tag with parallel الفئات & التكرار lists", () => {
    const res = extractExamQuestionDiagrams({
      block: "[رسم إحصائي: نوع=أعمدة ; الفئات=الرسم،التمثيل،القراءة،الموسيقى ; التكرار=4،3،6،2]",
      basePrompt: "من مخطط الأعمدة المقابل، ما الهواية الأكثر تفضيلاً؟",
      rawDrawing: "",
      branchId: "statistics_probability",
      lessonId: "stat_bar_1",
      lessonTitleArabic: "تنظيم البيانات",
      orderNumber: 1,
    });
    expect(res.attachedGeometryFigure?.branchId).toBe("stats_bar_chart");
    expect(res.attachedGeometryFigure?.rawSvgMarkup).toContain("<svg");
    expect(res.attachedGeometryFigure?.rawSvgMarkup).toContain("القراءة");
  });

  it("2. Converts Dot Plot mislabeled نوع=أعمدة in NotebookLM to a real Dot Plot SVG", () => {
    const res = extractExamQuestionDiagrams({
      block: "مخطط النقاط الآتي يوضح عدد ساعات المذاكرة.\n[رسم إحصائي: نوع=أعمدة ; الفئات=1،2،3،4،5،6 ; التكرار=2،4،1،3،5،2]",
      basePrompt: "مخطط النقاط الآتي يوضح عدد ساعات المذاكرة. أوجد المنوال والوسيط.",
      rawDrawing: "",
      branchId: "statistics_probability",
      lessonId: "stat_dot_1",
      lessonTitleArabic: "تنظيم البيانات",
      orderNumber: 2,
    });
    expect(res.attachedGeometryFigure?.branchId).toBe("stats_dot_plot");
    expect(res.attachedGeometryFigure?.rawSvgMarkup).toContain("<circle");
  });

  it("3 & 4. Renders Box Plot when Q1/Q3 are outside tag (بداية المستطيل/نهايته or $Q_1$/$Q_3$)", () => {
    const splitPrompt =
      "في مخطط الصندوق المقابل حيث بداية المستطيل عند 27 ونهايته عند 49، أوجد المدى والمدى الربيعي.\n[رسم إحصائي: نوع=مخطط صندوق ; أدنى=18 ; وسيط=40 ; أقصى=58]";
    const fig1 = extractExamQuestionDiagrams({
      block: splitPrompt,
      basePrompt: "في مخطط الصندوق المقابل حيث بداية المستطيل عند 27 ونهايته عند 49، أوجد المدى والمدى الربيعي.",
      rawDrawing: "",
      branchId: "statistics_probability",
      lessonId: "stat_box_1",
      lessonTitleArabic: "المخطط الصندوقي",
      orderNumber: 3,
    });
    expect(fig1.attachedGeometryFigure?.branchId).toBe("stats_boxplot_and_quartiles");
    expect(fig1.attachedGeometryFigure?.rawSvgMarkup).toContain('data-given-values="18,27,40,49,58"');

    const qNotationPrompt =
      "في مخطط الصندوق المجاور: $Q_1 = 20$ و $Q_3 = 50$. [رسم إحصائي: نوع=مخطط صندوق ; أدنى=12 ; وسيط=34 ; أقصى=65]";
    const fig2 = extractExamQuestionDiagrams({
      block: qNotationPrompt,
      basePrompt: "في مخطط الصندوق المجاور: $Q_1 = 20$ و $Q_3 = 50$.",
      rawDrawing: "",
      branchId: "statistics_probability",
      lessonId: "stat_box_2",
      lessonTitleArabic: "المخطط الصندوقي",
      orderNumber: 4,
    });
    expect(fig2.attachedGeometryFigure?.rawSvgMarkup).toContain('data-given-values="12,20,34,50,65"');
  });

  it("5. Infers Bar Charts from all 4 natural Arabic prose patterns globally", () => {
    const p1 = matchAndRenderStatisticsFigure("الأعمدة: الطول 4 سم: التكرار = 6، الطول 6 سم: التكرار = 2، الطول 8 سم: التكرار = 5");
    const p2 = matchAndRenderStatisticsFigure("الدرجة 10 تكرارها 7، والدرجة 15 تكرارها 11، والدرجة 20 تكرارها 12");
    const p3 = matchAndRenderStatisticsFigure("توزيع الأطوال بالأعمدة: 15 سم (التكرار 4)، 20 سم (التكرار 9)، 25 سم (التكرار 6)");
    const p4 = matchAndRenderStatisticsFigure("عمود الفئة A يرتفع إلى التكرار 14، وعمود الفئة B يرتفع إلى التكرار 8، وعمود الفئة C يرتفع إلى التكرار 18");
    for (const fig of [p1, p2, p3, p4]) {
      expect(fig?.branchId).toBe("stats_bar_chart");
      expect(fig?.rawSvgMarkup).toContain("<svg");
    }
  });

  it("6. Infers Histograms from prose periods and math-delimited parallel lists", () => {
    const h1 = matchAndRenderStatisticsFigure(
      "يمثل المدرج التكراري الزمن بالثواني: الفترة 40- ثانية: التكرار = 2، الفترة 50- ثانية: التكرار = 5، الفترة 60- ثانية: التكرار = 8"
    );
    const h2 = matchAndRenderStatisticsFigure("المدرج التكراري: الفئة 15- تكرارها 3، والفئة 20- تكرارها 8، والفئة 25- تكرارها 4");
    const h3 = matchAndRenderStatisticsFigure("مدرج تكراري: الفئات: $2-، $4-، $6- ; التكرار: $5، $9، $14");
    for (const fig of [h1, h2, h3]) {
      expect(fig?.branchId).toBe("stats_histogram_columns");
      expect(fig?.rawSvgMarkup).toContain("<svg");
    }
  });

  it("7 & 8. Infers Dot Plot and Pie Chart from prose descriptions", () => {
    const dot = matchAndRenderStatisticsFigure(
      "في مخطط النقاط: عدد النقاط فوق القيمة 4 هو 5 نقاط، وفوق القيمة 6 هو 3 نقاط، وفوق القيمة 8 هو نقطتان."
    );
    expect(dot?.branchId).toBe("stats_dot_plot");
    expect(dot?.rawSvgMarkup).toContain("<circle");

    const pie = matchAndRenderStatisticsFigure(
      "يمثل التوزيع بالقطاعات الدائرية: كرة القدم: 40%، السباحة: 25%، القراءة: 35%"
    );
    expect(pie?.branchId).toBe("stats_pie_circular_sectors");
    expect(pie?.rawSvgMarkup).toContain("<path");
  });

  it("9. Never leaks solution-step [رسم إحصائي:] tags onto worked-example prompts (Ex 14 / Ex 17)", () => {
    const s1 = `
### الفكرة السابعة: مخطط الساق والأوراق | معرف الفكرة: idea-07
مفهوم الفكرة: تنظيم البيانات بالساق والأوراق.
القاعدة الرياضية: نضع العشرات في الساق والآحاد في الأوراق.
#### المثال 1 | معرف المثال: example-07-01
**نص المسألة:**
مثل البيانات الآتية باستخدام مخطط الساق والأوراق: 12، 15، 21، 24، 30، 32.
**خطوات الحل:**
1. نرتب الأوراق تصاعدياً.
[رسم إحصائي: نوع=مخطط الساق والأوراق ; 1: 2، 5 ; 2: 1، 4 ; 3: 0، 2 ; المفتاح=1 | 2 تعني 12]
**الناتج النهائي:** تم تمثيل المخطط بنجاح.
`;
    const items = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: s1,
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء والاحتمالات",
      unitId: "u4",
      lessonId: "stat_u4",
      lessonTitleArabic: "تنظيم البيانات",
    });
    expect(items.length).toBeGreaterThan(0);
    const ex = items[0];
    expect(ex.geometryFigure).toBeUndefined();
    expect(ex.rawSvgMarkup).toBeUndefined();
    expect(ex.solutionRawSvgMarkup).toContain("<svg");
    expect(ex.blankStudentAxisSvgMarkup).toContain("الساق");
  });

  it("10. Produces blank student templates without leaking answers for Stem-and-Leaf and Bar construction tasks", () => {
    const examQs = parseNotebookLMExamQuestionsToIR({
      rawText: `
=== [سؤال: 1] ===
النوع: مقالي
النص: نظم البيانات التالية بمخطط الساق والأوراق: 23، 25، 31، 34، 42، 48.
خطوات_الحل: 2: 3، 5 ; 3: 1، 4 ; 4: 2، 8
=== [سؤال: 2] ===
النوع: مقالي
النص: مثل البيانات التالية بالأعمدة البيانية: العربي: 8، العلوم: 6، الرياضيات: 10.
خطوات_الحل: نرسم عموداً لكل مادة بارتفاع تكرارها.
`,
      branchId: "statistics_probability",
      unitId: "u4",
      lessonId: "stat_construct",
      lessonTitleArabic: "تنظيم البيانات",
    });
    expect(examQs).toHaveLength(2);
    expect(examQs[0].rawSvgMarkup).toBeUndefined();
    expect(examQs[0].blankStudentAxisSvgMarkup).toContain("الساق");
    expect(examQs[0].solutionRawSvgMarkup).toContain("<svg");

    expect(examQs[1].rawSvgMarkup).toBeUndefined();
    expect(examQs[1].blankStudentAxisSvgMarkup).toContain("data-blank-student-axis");
    expect(examQs[1].solutionRawSvgMarkup).toContain("<svg");
  });

  it("11. Suppresses unsolicited charts on Misleading Graphs and Statistical vs Non-statistical questions", () => {
    const misleading = matchAndRenderStatisticsFigure(
      "لماذا يُعد هذا المخطط مضللاً؟ لأن التدريج الرأسي لا يبدأ من الصفر مما يوحي بفارق كبير بين الأعمدة."
    );
    const statConcept = matchAndRenderStatisticsFigure(
      "صنف كلاً من الأسئلة الآتية إلى سؤال إحصائي أو سؤال غير إحصائي: ما أطوال طلاب فصلك؟"
    );
    expect(misleading).toBeNull();
    expect(statConcept).toBeNull();
  });

  it("12. Cleans technical prompt leakage and colon spacing in student-facing prompts", () => {
    const cleaned = cleanStudentFacingMathPromptSSOT(
      "بناءً على بيانات الفصول:أوجد المنوال ثم اكتب التوجيه البرمجي للرسم الإحصائي بصيغة الرسم الإحصائي المعتمدة."
    );
    expect(cleaned).not.toContain("التوجيه البرمجي");
    expect(cleaned).not.toContain("بصيغة الرسم الإحصائي المعتمدة");
    expect(cleaned).toContain("الفصول: أوجد");
  });
});
