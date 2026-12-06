import { describe, expect, it } from "vitest";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "./notebooklm-booklet-stages-merger";
import { buildFlowItems } from "../pdf-layout-engine/flow-items-builder";
import { buildModernEditorialFlowItems } from "../pdf-layout-engine/modern-editorial-flow-builder";
import { splitTextIntoProseAndTableSegments } from "@math-pdf-core/math-renderer/math-markdown-table-block-renderer";
import {
  parseBoxPlotSpecFromText,
  parseDotPlotSpecFromText,
  parseDoubleBarChartSpecFromText,
  parseHistogramSpecFromText,
} from "../statistics-engine/statistics-natural-arabic-fact-parser";

const STAGE1_EXCERPT = `
الفكرة الثالثة: حساب المدى من التمثيلات البيانية | المستوى: متوسط | نوع المسألة: تمثيل بياني | معرف الفكرة: idea-03
مفهوم الفكرة: قراءة البيانات الإحصائية من مخطط النقاط.
القاعدة الرياضية:
\\[R = x_{\\max} - x_{\\min}\\]

المثال 1 | معرف المثال: example-03-02
نص المسألة: يمثل مخطط النقاط التالي درجات حرارة مقاسة بالكلفن:
[رسم إحصائي: نوع=مخطط نقاط ; تدريج=220، 225، 230، 235، 240، 245، 250، 255، 260، 265، 270 ; نقاط=(220:1)، (230:2)، (245:3)، (260:1)، (270:2)]
أوجد مدى مجموعة البيانات.
خطوات الحل:
1. أصغر قيمة: \\(x_{\\min} = 220\\).
2. أكبر قيمة: \\(x_{\\max} = 270\\).
الناتج النهائي: \\(R = 50\\)
نهاية الفكرة الثالثة

---

الفكرة السادسة: حساب الربيعات والمدى الربيعي من مخطط الصندوق | المستوى: متوسط | نوع المسألة: تمثيل بياني | معرف الفكرة: idea-06
مفهوم الفكرة: يتكون مخطط الصندوق من خمس قيم.
القاعدة الرياضية:
$$IQR = Q_3 - Q_1$$

المثال 1 | معرف المثال: example-06-02
نص المسألة: في الشكل المقابل:
[رسم إحصائي: نوع=مخطط صندوق ; أدنى=4 ; ربيع_أول=8 ; وسيط=12 ; ربيع_ثالث=16 ; أقصى=22]
ما قيمة المدى الربيعي لهذه البيانات؟
(أ) $10$
(ب) $12$
(جـ) $8$
(د) $18$
خطوات الحل:
1. $Q_1 = 8$ و $Q_3 = 16$.
الناتج النهائي: الاختيار الصحيح هو (جـ) $8$
نهاية الفكرة السادسة

---

الفكرة السابعة: المسائل العكسية على المدى الربيعي ومخطط الصندوق | المستوى: متقدم | نوع المسألة: مسائل عكسية | معرف الفكرة: idea-07
مفهوم الفكرة: استخدام العلاقة $IQR = Q_3 - Q_1$.
القاعدة الرياضية:
$$Q_1 = Q_3 - IQR$$

المثال 1 | معرف المثال: example-07-02
نص المسألة: من المخطط الصندوقي المقابل:
[رسم إحصائي: نوع=مخطط صندوق ; أدنى=10 ; ربيع_أول=k ; وسيط=24 ; ربيع_ثالث=40 ; أقصى=55]
إذا كان المدى الربيعي يساوي $22$، فإن الربيع الأدنى $k$ يساوي:
خطوات الحل:
1. $Q_3 = 40$ و $Q_1 = k$.
2. $\\therefore 22 = 40 - k \\implies k = 18$.
الناتج النهائي: $k = 18$
نهاية الفكرة السابعة

---

الفكرة الثامنة: حساب الانحراف المعياري لمجموعة من المفردات الخام | المستوى: متوسط | نوع المسألة: مسائل مباشرة | معرف الفكرة: idea-08
مفهوم الفكرة: الانحراف المعياري ($\\sigma$).
القاعدة الرياضية:
$$\\sigma = \\sqrt{\\frac{\\sum (x - \\bar{x})^2}{n}}$$

المثال 1 | معرف المثال: example-08-01
نص المسألة: احسب الوسط الحسابي والانحراف المعياري للقيم: $13, 15, 17, 18, 12$.
خطوات الحل:
1. نحسب الوسط الحسابي:
$$\\bar{x} = \\frac{13 + 15 + 17 + 18 + 12}{5} = 15$$
2. ننشئ جدول الانحرافات ومربعاتها:
| \\(x\\) | \\(x - \\bar{x}\\) | \\((x - \\bar{x})^2\\) |
| :---: | :---: | :---: |
| \\(13\\) | \\(-2\\) | \\(4\\) |
| \\(15\\) | \\(0\\) | \\(0\\) |
| \\(17\\) | \\(2\\) | \\(4\\) |
| \\(18\\) | \\(3\\) | \\(9\\) |
| \\(12\\) | \\(-3\\) | \\(9\\) |
| **المجموع** | \\(0\\) | \\(26\\) |
3. نطبق قانون الانحراف المعياري:
$$\\sigma = \\sqrt{\\frac{26}{5}} \\approx 2.28$$
الناتج النهائي: $\\sigma \\approx 2.28$
نهاية الفكرة الثامنة

---

الفكرة التاسعة: خواص الانحراف المعياري | المستوى: متقدم | نوع المسألة: خصائص | معرف الفكرة: idea-09
مفهوم الفكرة: ثبات التشتت عند إضافة ثابت.
القاعدة الرياضية:
$$\\sigma(x + c) = \\sigma(x)$$

المثال 1 | معرف المثال: example-09-02
نص المسألة: احسب الانحراف المعياري للقيم: $a + 3, a + 8, a + 7, a + 2, a + 5$.
خطوات الحل:
1. نحسب الوسط الحسابي:
$$\\bar{x} = a + 5$$
2. نوجد انحراف كل قيمة عن وسطها الحسابي:
   - $(a + 3) - (a + 5) = -2 \\implies (-2)^2 = 4$
   - $(a + 8) - (a + 5) = 3 \\implies 3^2 = 9$
   - $(a + 7) - (a + 5) = 2 \\implies 2^2 = 4$
الناتج النهائي: $\\sigma = \\sqrt{5.2}$
نهاية الفكرة التاسعة

---

الفكرة الثالثة عشرة: المدرج التكراري | المستوى: متقدم | نوع المسألة: تمثيل بياني | معرف الفكرة: idea-13
مفهوم الفكرة: قراءة الفئات والتكرارات من المدرج التكراري.
القاعدة الرياضية:
$$\\text{ارتفاع العمود} = f$$

المثال 1 | معرف المثال: example-13-01
نص المسألة: يمثل المدرج التكراري التالي كتل مجموعة من اللاعبين:
[رسم إحصائي: نوع=مدرج تكراري ; فئات=50-، 60-، 70-، 80-، 90-، 100-110 ; تكرار=2، 6، 12، 14، 10، 6]
استخرج جدول التوزيع التكراري، ثم احسب الوسط الحسابي للكتل.
خطوات الحل:
1. مجموع التكرارات $\\sum f = 50$.
الناتج النهائي: $\\bar{x} = 83.4$ كجم
نهاية الفكرة الثالثة عشرة

---

الفكرة الرابعة عشرة: المقارنة الإحصائية بين مجموعتين | المستوى: متقدم | نوع المسألة: تحليل | معرف الفكرة: idea-14
مفهوم الفكرة: المجموعة الأقل تشتتاً أكثر تجانساً.
القاعدة الرياضية:
$$\\sigma_A < \\sigma_B$$

المثال 1 | معرف المثال: example-14-02
نص المسألة: يوضح الشكل التالي توزيع درجات مجموعتين:
[رسم إحصائي: أعمدة مزدوجة: الفئات المجموعة 1، المجموعة 2 ؛ السلسلة 1 (الربيع الأول) 8، 4 ؛ السلسلة 2 (الربيع الثالث) 16، 14]
احسب المدى الربيعي لكل مجموعة.
خطوات الحل:
1. $IQR_1 = 8$، $IQR_2 = 10$.
الناتج النهائي: المجموعة الثانية أكثر تشتتاً
نهاية الفكرة الرابعة عشرة
`;

const STAGE2_EXCERPT = `
### الفكرة الثالثة: حساب المدى من التمثيلات البيانية | معرف الفكرة: idea-03
#### حاول بنفسك:
#1 يمثل مخطط النقاط التالي درجات $15$ طالباً:
[رسم إحصائي: نوع=مخطط نقاط ; تدريج=10، 11، 12، 13، 14، 15، 16، 17، 18، 19، 20 ; نقاط=(11:2)، (13:3)، (15:4)، (18:5)، (20:1)]
أوجد مدى الدرجات من واقع المخطط. | معرف السؤال: practice-03-01

#### تمارين الواجب المنزلي:
#1 [اختر] من مخطط النقاط الآتي:
[رسم إحصائي: نوع=مخطط نقاط ; تدريج=1، 2، 3، 4، 5، 6، 7، 8، 9 ; نقاط=(2:3)، (4:2)، (6:1)، (7:4)، (9:2)]
المدى يساوي:
(أ) \\(9\\)
(ب) \\(7\\)
(جـ) \\(5\\)
(د) \\(2\\) | معرف السؤال: homework-03-01
#2 [مقالي] مثل البيانات الآتية بمخطط النقاط: $14, 16, 14, 18, 20$، ثم احسب المدى بيانياً. | معرف السؤال: homework-03-04
نهاية الفكرة الثالثة

### الفكرة السادسة: مخطط الصندوق | معرف الفكرة: idea-06
#### حاول بنفسك:
#1 مثل بيانياً بمخطط صندوق تقريبي مجموعة بيانات إذا علمت أن: القيمة الدنيا $= 20$، الربيع الأول $= 35$، الوسيط $= 50$، الربيع الثالث $= 65$، القيمة القصوى $= 80$. | معرف السؤال: practice-06-04
نهاية الفكرة السادسة

### الفكرة السابعة: المسائل العكسية على مخطط الصندوق | معرف الفكرة: idea-07
#### حاول بنفسك:
#1 من مخطط الصندوق المقابل:
[رسم إحصائي: نوع=مخطط صندوق ; أدنى=12 ; ربيع_أول=2m ; وسيط=30 ; ربيع_ثالث=5m ; أقصى=65]
إذا كان المدى الربيعي يساوي $27$، فأوجد قيمة $m$. | معرف السؤال: practice-07-04
نهاية الفكرة السابعة

### الفكرة العاشرة: المسائل العكسية على الانحراف المعياري | معرف الفكرة: idea-10
#### تمارين الواجب المنزلي:
#1 [اختر] الجذر التربيعي الموجب لمتوسط مربعات انحرافات القيم عن وسطها الحسابي يسمى:
(أ) المدى
(ب) الانحراف المعياري
(جـ) الوسط الحسابي
(د) المدى الربيعي | معرف السؤال: homework-08-01
#2 [مقالي] إذا كان الانحراف المعياري لدرجات $25$ طالباً هو $1.6$، احسب مجموع مربعات انحرافات درجات هؤلاء الطلاب عن متوسطهم الحسابي. | معرف السؤال: homework-10-03
نهاية الفكرة العاشرة

### الفكرة الثالثة عشرة: المدرج التكراري | معرف الفكرة: idea-13
#### تمارين الواجب المنزلي:
#1 [اختر] في المدرج التكراري، يعبر ارتفاع كل مستطيل عن:
(أ) مركز المجموعة
(ب) طول المجموعة
(جـ) تكرار المجموعة
(د) وسيط المجموعة | معرف السؤال: homework-13-01
#2 [مقالي] بالاعتماد على المدرج التكراري المقابل:
[رسم إحصائي: نوع=مدرج تكراري ; فئات=20-، 40-، 60-، 80-100 ; تكرار=3، 8، 6، 3]
احسب الوسط الحسابي والانحراف المعياري. | معرف السؤال: homework-13-03
نهاية الفكرة الثالثة عشرة
`;

describe("3rd Prep Statistics Dispersion Booklet System-Level Regression", () => {
  it("parses all 4 statistical chart tag formats into real specs without bogus frequency tables", () => {
    const dot = parseDotPlotSpecFromText(
      "نوع=مخطط نقاط ; تدريج=220، 225، 230، 235، 240، 245، 250، 255، 260، 265، 270 ; نقاط=(220:1)، (230:2)، (245:3)، (260:1)، (270:2)"
    );
    expect(dot).not.toBeNull();
    expect(dot!.step).toBe(5);
    expect(dot!.points).toHaveLength(5);

    const box = parseBoxPlotSpecFromText(
      "نوع=مخطط صندوق ; أدنى=12 ; ربيع_أول=2m ; وسيط=30 ; ربيع_ثالث=5m ; أقصى=65"
    );
    expect(box).not.toBeNull();
    expect(box!.q1Label).toBe("2m");
    expect(box!.q3Label).toBe("5m");
    expect(box!.minVal).toBe(12);
    expect(box!.medianVal).toBe(30);
    expect(box!.maxVal).toBe(65);

    const hist = parseHistogramSpecFromText(
      "نوع=مدرج تكراري ; فئات=50-، 60-، 70-، 80-، 90-، 100-110 ; تكرار=2، 6، 12، 14، 10، 6"
    );
    expect(hist).not.toBeNull();
    expect(hist!.intervals).toHaveLength(6);
    expect(hist!.intervals[0].lowerBound).toBe(50);
    expect(hist!.intervals[0].upperBound).toBe(60);

    const dbl = parseDoubleBarChartSpecFromText(
      "أعمدة مزدوجة: الفئات المجموعة 1، المجموعة 2 ؛ السلسلة 1 (الربيع الأول) 8، 4 ؛ السلسلة 2 (الربيع الثالث) 16، 14"
    );
    expect(dbl).not.toBeNull();
    expect(dbl!.bars).toHaveLength(2);
    expect(dbl!.series1Label).toBe("الربيع الأول");
    expect(dbl!.series2Label).toBe("الربيع الثالث");
  });

  it("preserves Markdown tables, prevents equation merging, stops Square/Rectangle hallucination, and fixes #1 + HW numbering across all 3 templates", () => {
    const items = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: STAGE1_EXCERPT,
      stage2Raw: STAGE2_EXCERPT,
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء والاحتمالات",
      unitId: "u4",
      lessonId: "dispersion",
      lessonTitleArabic: "تشتت البيانات",
      gradeId: "prep3",
      stage: "preparatory",
    });

    // 1. Standard deviation Markdown table is preserved intact inside solutionStepsAr
    const exStdDev = items.find((i) => i.id.startsWith("booklet-s1-example-") && i.promptAr.includes("13, 15, 17, 18, 12"));
    expect(exStdDev).toBeDefined();
    const tableStep = exStdDev!.solutionStepsAr!.find((s) => s.includes("|") && s.includes("---"));
    expect(tableStep).toBeDefined();
    expect(tableStep).not.toContain("::::::");
    const segs = splitTextIntoProseAndTableSegments(tableStep!);
    expect(segs.some((seg) => seg.kind === "table" && seg.rows.length === 7)).toBe(true);

    // 2. Sub-step equations in Idea 9 are kept separate (never concatenated onto one line)
    const exShift = items.find((i) => i.id.startsWith("booklet-s1-example-") && i.promptAr.includes("a + 3"));
    expect(exShift).toBeDefined();
    expect(exShift!.solutionStepsAr!.filter((s) => s.includes("\\implies")).length).toBeGreaterThanOrEqual(3);

    // 3. All 4 statistical figure types render SVG without bogus frequency tables or raw tag leaks
    const exDot = items.find((i) => i.id.startsWith("booklet-s1-example-") && i.promptAr.includes("بالكلفن"));
    expect(exDot?.geometryFigure?.branchId).toBe("stats_dot_plot");
    expect(exDot?.geometryFigure?.rawSvgMarkup).toContain("<circle");
    expect(exDot?.promptAr).not.toContain("نوع=مخطط نقاط");

    const exBox = items.find((i) => i.id.startsWith("booklet-s1-example-") && i.promptAr.includes("المدى الربيعي لهذه البيانات"));
    expect(exBox?.geometryFigure?.branchId).toBe("stats_boxplot_and_quartiles");
    expect(exBox?.geometryFigure?.rawSvgMarkup).not.toContain("المجموع");

    const exBoxSym = items.find((i) => i.id.startsWith("booklet-s1-example-") && i.promptAr.includes("k"));
    expect(exBoxSym?.geometryFigure?.branchId).toBe("stats_boxplot_and_quartiles");
    expect(exBoxSym?.geometryFigure?.rawSvgMarkup).toContain(">k<");

    const drillBoxSym = items.find((i) => i.id.includes("-drill-") && i.promptAr.includes("27"));
    expect(drillBoxSym?.geometryFigure?.branchId).toBe("stats_boxplot_and_quartiles");
    expect(drillBoxSym?.geometryFigure?.rawSvgMarkup).toContain(">2m<");
    expect(drillBoxSym?.geometryFigure?.rawSvgMarkup).toContain(">5m<");

    const exHist = items.find((i) => i.id.startsWith("booklet-s1-example-") && i.promptAr.includes("اللاعبين"));
    expect(exHist?.geometryFigure?.branchId).toBe("stats_histogram_columns");
    expect(exHist?.geometryFigure?.rawSvgMarkup).toContain("<rect");

    const exDbl = items.find((i) => i.id.startsWith("booklet-s1-example-") && i.promptAr.includes("مجموعتين"));
    expect(exDbl?.geometryFigure?.branchId).toBe("stats_bar_chart");
    expect(exDbl?.geometryFigure?.rawSvgMarkup).toContain("الربيع الأول");

    // 4. Zero Square ABCD / Rectangle ABCD hallucinations on statistics questions
    const noHallucinationPrompts = [
      "مجموع مربعات انحرافات",
      "يعبر ارتفاع كل مستطيل",
      "مثل بيانياً بمخطط صندوق",
      "مثل البيانات الآتية بمخطط النقاط",
    ];
    for (const phrase of noHallucinationPrompts) {
      const q = items.find((i) => i.promptAr.includes(phrase));
      expect(q).toBeDefined();
      expect(q!.geometryFigure).toBeUndefined();
      expect(q!.rawSvgMarkup).toBeUndefined();
    }

    // 5. No leaked '#1 ' prefix in any practice/drill prompt
    for (const drill of items.filter((i) => i.id.includes("-drill-"))) {
      expect(drill.promptAr.trim().startsWith("#1")).toBe(false);
    }

    // 6. All 3 templates build clean flows and Modern Editorial Homework numbering is sequential 1..N and 1..M
    for (const templateId of ["classic_sovereign", "modern_editorial_handout", "official_school_exam"] as const) {
      const flow =
        templateId === "modern_editorial_handout"
          ? buildModernEditorialFlowItems({
              questions: items,
              includeAnswerKey: true,
              answerVisibilityMode: "questions_with_answers",
            })
          : buildFlowItems({
              questions: items,
              columnsCount: 2,
              includeAnswerKey: true,
              paperTemplateId: templateId,
              answerVisibilityMode: "questions_with_answers",
            });
      expect(flow.items.length).toBeGreaterThan(0);

      if (templateId === "modern_editorial_handout") {
        const hwMcqs = flow.items.filter(
          (f) => f.kind === "question" && f.question.id.startsWith("booklet-s2-hw-")
        );
        expect(hwMcqs.map((m) => (m.kind === "question" ? m.sectionLocalNumber : undefined))).toEqual([1, 2, 3]);

        const hwEssayGroups = flow.items.filter(
          (f) =>
            f.kind === "editorial_question_group" &&
            !f.id.startsWith("ed-ans-") &&
            f.slots.some((s) => s.question.id.startsWith("booklet-s2-hw-"))
        );
        const hwEssayNums = hwEssayGroups.flatMap((g) =>
          g.kind === "editorial_question_group" ? g.slots.map((s) => s.displayNumber) : []
        );
        expect(hwEssayNums).toEqual([1, 2, 3]);

        // Standard deviation example group must NOT be split into 2 columns (span=full with 1 slot)
        const stdDevGroup = flow.items.find(
          (f) =>
            f.kind === "editorial_question_group" &&
            f.slots.some((s) => s.question.id === exStdDev!.id)
        );
        expect(stdDevGroup?.kind).toBe("editorial_question_group");
        if (stdDevGroup?.kind === "editorial_question_group") {
          expect(stdDevGroup.slots).toHaveLength(1);
        }
      }
    }
  });
});
