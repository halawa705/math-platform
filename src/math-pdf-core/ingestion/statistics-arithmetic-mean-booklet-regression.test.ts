import { describe, expect, it } from "vitest";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "./notebooklm-booklet-stages-merger";
import { buildModernEditorialFlowItems } from "../pdf-layout-engine/modern-editorial-flow-builder";
import { buildReorderedEditorialItems } from "../pdf-layout-engine/modern-editorial-boundary-pack-optimizer";
import { classifyEditorialSlotTier } from "../pdf-layout-engine/modern-editorial-adaptive-columns-solver";
import { splitProseByEditorialQuestionKeywords } from "../pdf-layout-engine/editorial-question-red-keywords-ssot";
import { splitTextIntoProseAndTableSegments } from "@math-pdf-core/math-renderer/math-markdown-table-block-renderer";
import { normalizeInlineFrequencyTablesToMarkdown } from "../statistics-engine/statistics-inline-frequency-table-normalizer";
import { buildGrade6BarChartSvgMarkup } from "../statistics-engine/primary-grade6-bar-chart-svg-builder";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { findResidualLeaks } from "../math-text/math-leak-final-gate";
import { localizeCanonicalLatex } from "../math-text/math-latex-notation-and-numeral-localizer";
import type { FlowItem } from "../pdf-layout-engine/flow-item-model";

const MEAN_STAGE1_SAMPLE = `
### الفكرة الثالثة: إيجاد المتغير المجهول \\(x\\) داخل المفردات | المستوى: متوسط | نوع المسألة: معادلات | معرف الفكرة: idea-03
**مفهوم الفكرة:** صياغة معادلة خطية.
**القاعدة الرياضية:**
\\[\\frac{\\sum \\text{القيم}}{n} = \\overline{x} \\implies \\sum \\text{القيم} = n \\times \\overline{x}\\]

#### المثال 1 | معرف المثال: example-03-01
**نص المسألة:** إذا كان الوسط الحسابي للأعداد: \\(2, 8, 9, x, 7, 6\\) هو \\(6\\)، فما قيمة \\(x\\)؟
**خطوات الحل:**
1. \\(\\frac{x + 32}{6} = 6\\)
**الناتج النهائي:** قيمة \\(x = 4\\).
نهاية الفكرة الثالثة

---

### الفكرة السادسة: الوسط الحسابي لجدول تكراري | المستوى: تطبيقي | نوع المسألة: توزيعات تكرارية | معرف الفكرة: idea-06
**مفهوم الفكرة:** حساب الوسط من الجدول التكراري.
**القاعدة الرياضية:**
\\[\\overline{x} = \\frac{\\sum (f \\cdot x)}{\\sum f}\\]

#### المثال 1 | معرف المثال: example-06-01
**نص المسألة:**
الجدول التكراري التالي يوضح المصروف اليومي بالجنيه لطالب خلال أسبوع:
[رسم إحصائي: نوع=أعمدة ; الفئات=16،20،25،30 ; التكرار=2،3،1،1]
احسب الوسط الحسابي لمصروف هذا الطالب اليومي.
**خطوات الحل:**
1. \\(\\sum f = 7\\)
**الناتج النهائي:** متوسط المصروف اليومي = \\(21\\) جنيهاً.

#### المثال 2 | معرف المثال: example-06-02
**نص المسألة:**
يوضح الجدول التكراري التالي عدد ساعات مذاكرة مادة الرياضيات لـ \\(20\\) طالباً في أحد الأيام:
- الساعات (\\(x\\)): \\(8\\)، التكرار (\\(f\\)): \\(3\\)
- الساعات (\\(x\\)): \\(9\\)، التكرار (\\(f\\)): \\(4\\)
- الساعات (\\(x\\)): \\(10\\)، التكرار (\\(f\\)): \\(7\\)
- الساعات (\\(x\\)): \\(11\\)، التكرار (\\(f\\)): \\(4\\)
- الساعات (\\(x\\)): \\(12\\)، التكرار (\\(f\\)): \\(2\\)
احسب الوسط الحسابي لعدد ساعات المذاكرة لهؤلاء الطلاب.
**خطوات الحل:**
1. \\(\\overline{x} = \\frac{198}{20} = 9.9\\) ساعة.
**الناتج النهائي:** الوسط الحسابي = \\(9.9\\) ساعة.
نهاية الفكرة السادسة

---

### الفكرة التاسعة: أثر إضافة أو استبعاد قيمة | المستوى: متقدم | نوع المسألة: خواص الوسط | معرف الفكرة: idea-09
**مفهوم الفكرة:** يتأثر الوسط الحسابي فورياً بأي تغيير.
**القاعدة الرياضية:**
- عند حذف قيمة $c$: $c < \\overline{x} \\implies \\overline{x}_{\\text{جديد}} > \\overline{x}$

#### المثال 1 | معرف المثال: example-09-01
**نص المسألة:**
حصلت ساندي على الدرجات التالية في خمسة اختبارات:
$$15, 16, 17, 18, 18$$
إذا قامت المعلمة بحذف الدرجة الصغرى، فأي من العبارات الآتية تكون صحيحة؟
(أ) المتوسط يقل.
(ب) الوسيط يقل.
(جـ) المتوسط يزداد.
(د) الوسيط لا يتغير.
**خطوات الحل:**
1. المتوسط الأصلي = $16.8$ درجة.
2. المتوسط الجديد = $17.25$ درجة.
**الناتج النهائي:** العبارة الصحيحة: (جـ) المتوسط يزداد.

#### المثال 2 | معرف المثال: example-09-02
**نص المسألة:**
إذا كانت أعمار $5$ لاعبين هي: $15, 15, 16, 21, 23$، وأضيف عمر $13$ سنة؛ بين ماذا يحدث للوسط الحسابي.
**خطوات الحل:**
1. $\\overline{x}_1 = 18$ سنة.
2. $\\overline{x}_2 \\approx 17.17$ سنة.
**الناتج النهائي:** الوسط الحسابي يقل.
نهاية الفكرة التاسعة
`;

const MEAN_STAGE2_SAMPLE = `
### الفكرة الثالثة: إيجاد المتغير المجهول | معرف الفكرة: idea-03
#### حاول بنفسك:
- **#1** إذا كان الوسط الحسابي للقيم: \\(3, 5, x, 9, 8\\) هو \\(6\\)؛ فأوجد قيمة \\(x\\). | معرف السؤال: practice-03-01
- **#2** إذا كان الوسط الحسابي للأعداد: \\(x-1, x+1, x+3\\) يساوي \\(8\\)؛ فاحسب قيمة \\(x\\) ثم استنتج هذه الأعداد الثلاثة. | معرف السؤال: practice-03-04
#### تمارين الواجب المنزلي:
- **#1** [اختر] إذا كان الوسط الحسابي للقيم: \\(2, 7, x, 6\\) هو \\(5\\)، فإن قيمة \\(x\\) تساوي:
  (أ) \\(3\\)
  (ب) \\(5\\)
  (جـ) \\(7\\)
  (د) \\(10\\) | معرف السؤال: homework-03-01
- **#2** [مقالي] إذا كان الوسط الحسابي لدرجات خمسة طلاب هو \\(16\\) درجة، والدرجات هي: \\(14, 18, 12, 2x+1, 15\\)؛ أوجد قيمة \\(x\\). | معرف السؤال: homework-03-03

### الفكرة الثامنة: التكرار المجهول | معرف الفكرة: idea-08
#### تمارين الواجب المنزلي:
- **#1** [اختر] في الجدول التكراري الآتي:
  $x$: $1, 3, 5$
  $f$: $2, k, 1$
  إذا كان الوسط الحسابي $\\overline{x} = 3$؛ فإن قيمة $k$ تساوي:
  (أ) $1$
  (ب) $2$
  (جـ) أي عدد موجب
  (د) صفر | معرف السؤال: homework-08-01
- **#2** [مقالي] يوضح الجدول التكراري الآتي عدد الحواسيب المباعة يومياً:
  عدد الحواسيب (\\(x\\)): $10, 12, 15, 18, 20$
  عدد الأيام (\\(f\\)): $4, 6, k, 8, 2$
  إذا كان متوسط عدد الحواسيب $14.8$؛ احسب قيمة $k$. | معرف السؤال: homework-08-03
`;

describe("Statistics Arithmetic Mean Booklet & Platform-Wide Hardening Regression", () => {
  it("preserves MCQ worked examples in exact order, solved in Student Edition, with choices & full solution steps", () => {
    const items = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: MEAN_STAGE1_SAMPLE,
      stage2Raw: MEAN_STAGE2_SAMPLE,
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء والاحتمالات",
      unitId: "u4",
      lessonId: "arithmetic_mean",
      lessonTitleArabic: "الوسط الحسابي",
      gradeId: "prep1",
      stage: "preparatory",
    });

    const flow = buildModernEditorialFlowItems({
      questions: items,
      includeAnswerKey: true,
      answerVisibilityMode: "questions_only",
    });

    // Worked examples of Idea 9: Sandy (MCQ #1) MUST precede #2 and be inside an editorial_question_group with isSolved=true
    const idea9WorkedGroups = flow.items.filter(
      (it): it is Extract<FlowItem, { kind: "editorial_question_group" }> =>
        it.kind === "editorial_question_group" && it.id.startsWith("ed-ex-3-")
    );
    expect(idea9WorkedGroups.length).toBeGreaterThanOrEqual(2);
    const firstWorkedSlot = idea9WorkedGroups[0].slots[0];
    expect(firstWorkedSlot.question.promptAr).toContain("ساندي");
    expect(firstWorkedSlot.isSolved).toBe(true);
    expect(firstWorkedSlot.question.mcqChoicesAr).toHaveLength(4);
    expect(firstWorkedSlot.question.correctMcqIndex).toBe(2);
    expect(firstWorkedSlot.question.solutionStepsAr?.length).toBeGreaterThanOrEqual(2);
    expect(classifyEditorialSlotTier(firstWorkedSlot.question, true, "ed-ex-3")).toBe(1);

    // Homework section dividers must appear between HW MCQs and HW Essays
    const hwRibbons = flow.items.filter(
      (it) => it.kind === "editorial_ribbon_banner" && it.id.startsWith("ed-hw-ribbon-")
    );
    expect(hwRibbons).toHaveLength(2);
  });

  it("locks Try Yourself (-drill-) order while still allowing paper-saving reorder on Homework essays", () => {
    const items = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: MEAN_STAGE1_SAMPLE,
      stage2Raw: MEAN_STAGE2_SAMPLE,
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء والاحتمالات",
      unitId: "u4",
      lessonId: "arithmetic_mean",
      lessonTitleArabic: "الوسط الحسابي",
    });
    const flow = buildModernEditorialFlowItems({
      questions: items,
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });

    const heights = new Map<string, number>();
    for (const it of flow.items) {
      if (it.kind === "editorial_question_group") {
        const isHw = it.slots.some((s) => s.question.id.startsWith("booklet-s2-hw-"));
        heights.set(it.id, isHw ? (it.slots[0].question.promptAr.includes("الحواسيب") ? 280 : 120) : 200);
      }
    }
    // Give the two drills distinct heights to verify they are NEVER reordered
    const drillGroups = flow.items.filter(
      (it): it is Extract<FlowItem, { kind: "editorial_question_group" }> =>
        it.kind === "editorial_question_group" && it.slots.some((s) => s.question.id.includes("-drill-"))
    );
    if (drillGroups.length >= 2) {
      heights.set(drillGroups[0].id, 120);
      heights.set(drillGroups[1].id, 300);
    }

    const reordered = buildReorderedEditorialItems(flow.items, heights, "desc");
    const drillIdsBefore = drillGroups.map((g) => g.id);
    const drillIdsAfter = reordered.items
      .filter(
        (it): it is Extract<FlowItem, { kind: "editorial_question_group" }> =>
          it.kind === "editorial_question_group" && it.slots.some((s) => s.question.id.includes("-drill-"))
      )
      .map((g) => g.id);
    expect(drillIdsAfter).toEqual(drillIdsBefore);

    // Homework essays ARE still reorderable for paper saving
    const hwIdsAfter = reordered.items
      .filter(
        (it): it is Extract<FlowItem, { kind: "editorial_question_group" }> =>
          it.kind === "editorial_question_group" &&
          !it.id.startsWith("ed-ans-") &&
          it.slots.some((s) => s.question.id.startsWith("booklet-s2-hw-"))
      )
      .map((g) => g.slots[0].question.promptAr);
    expect(hwIdsAfter[0]).toContain("الحواسيب");
  });

  it("canonicalizes sum-of-Arabic expressions without splitting, preserves multi-clause commas, converts Celsius, and formats thousands lists", () => {
    const formula = "\\[\\frac{\\sum \\text{القيم}}{n} = \\overline{x} \\implies \\sum \\text{القيم} = n \\times \\overline{x}\\]";
    const c1 = canonicalizeMathText(formula);
    expect(c1).toBe("$\\frac{\\sum \\text{القيم}}{n} = \\overline{x} \\implies \\sum \\text{القيم} = n \\times \\overline{x}$");
    expect(canonicalizeMathText(c1)).toBe(c1);
    expect(findResidualLeaks(c1)).toEqual([]);

    const multi1 = canonicalizeMathText("\\[\\because \\text{الوسط الحسابي} = 15, \\quad n = 10\\]");
    expect(multi1).toBe("$\\because$ الوسط الحسابي = $15$ ، $n = 10$");
    expect(canonicalizeMathText(multi1)).toBe(multi1);
    expect(findResidualLeaks(multi1)).toEqual([]);

    const multi2 = canonicalizeMathText("\\[\\because \\text{المدى} = 6, \\quad \\text{أصغر عدد} = 10\\]");
    expect(multi2).toBe("$\\because$ المدى = $6$ ، أصغر عدد = $10$");
    expect(canonicalizeMathText(multi2)).toBe(multi2);
    expect(findResidualLeaks(multi2)).toEqual([]);

    const temps = canonicalizeMathText("\\(21^\\circ\\text{C}, 24^\\circ\\text{C}, 20^\\circ\\text{C}\\)");
    expect(temps).toContain("^\\circ\\text{م}");
    expect(temps).not.toContain("\\text{C}");
    expect(canonicalizeMathText(temps)).toBe(temps);
    expect(findResidualLeaks(temps)).toEqual([]);

    const localizedSalaries = localizeCanonicalLatex("2,000, 2,200, 27,000", "western", "english");
    expect(localizedSalaries).toBe("2{,}000,\\;2{,}200,\\;27{,}000");
  });

  it("never highlights kilometer unit كم in red while still highlighting interrogative كم/فكم", () => {
    expect(splitProseByEditorialQuestionKeywords("\u00A0كم؛", { precededByMathOrNumber: true }).some((s) => s.isKeyword)).toBe(false);
    expect(splitProseByEditorialQuestionKeywords("5 كم؟").some((s) => s.isKeyword)).toBe(false);
    expect(splitProseByEditorialQuestionKeywords("فكم درجة يجب أن ينال").filter((s) => s.isKeyword).map((s) => s.text.trim())).toContain("فكم");
    expect(splitProseByEditorialQuestionKeywords("كم ساعة يجب أن يذاكر").filter((s) => s.isKeyword).map((s) => s.text.trim())).toContain("كم");
  });

  it("converts inline 2-row, grouped-interval, Arabic-symbol, and vertical bulleted frequency lists into Markdown tables without false positives", () => {
    // Pattern A: x / f with unknown
    const twoRow = normalizeInlineFrequencyTablesToMarkdown("$x$: $2, 4, 6, 8$\n$f$: $3, k, 5, 2$");
    expect(twoRow).toContain("| $x$ | $2$ | $4$ | $6$ | $8$ |");
    expect(twoRow).toContain("| $f$ | $3$ | $k$ | $5$ | $2$ |");

    // Unseen variation: grouped class intervals + Arabic symbols س / ك
    const groupedIntervals = normalizeInlineFrequencyTablesToMarkdown("المجموعات: 10-, 20-, 30-, 40-50\nالتكرار: 4, 8, 12, 6");
    expect(groupedIntervals).toContain("| المجموعات | 10- | 20- | 30- | 40-50 |");
    expect(groupedIntervals).toContain("| التكرار | 4 | 8 | 12 | 6 |");

    const arabicVars = normalizeInlineFrequencyTablesToMarkdown("س: 2, 4, 6\nك: 3, 2k, k+1");
    expect(arabicVars).toContain("| س | 2 | 4 | 6 |");
    expect(arabicVars).toContain("| ك | 3 | 2k | k+1 |");

    // Pattern B: vertical bulleted pairs (both colon style and equation style)
    const verticalEq = normalizeInlineFrequencyTablesToMarkdown(
      "- الأجر $x = 50$، التكرار $f = 7$\n- الأجر $x = 60$، التكرار $f = 5$\n- الأجر $x = 70$، التكرار $f = k$"
    );
    const segs = splitTextIntoProseAndTableSegments(verticalEq);
    expect(segs).toHaveLength(1);
    expect(segs[0].kind).toBe("table");
    if (segs[0].kind === "table") {
      expect(segs[0].rows[0]).toEqual(["الأجر ($x$)", "$50$", "$60$", "$70$"]);
      expect(segs[0].rows[1]).toEqual(["التكرار ($f$)", "$7$", "$5$", "$k$"]);
    }

    // Negative guard: MCQ choices or prose with colons must NEVER become a table
    const proseOnly = "احسب الوسط الحسابي للدرجات: 10, 20, 30\nثم قارن النتائج: 5, 10, 15";
    expect(normalizeInlineFrequencyTablesToMarkdown(proseOnly)).toBe(proseOnly);
  });

  it("renders tighter yMax and direct numeric labels on bar charts", () => {
    const svg = buildGrade6BarChartSvgMarkup({
      titleArabic: "المصروف اليومي",
      xLabelArabic: "الفئات",
      yLabelArabic: "التكرار",
      bars: [
        { categoryLabel: "16", frequency: 2 },
        { categoryLabel: "20", frequency: 3 },
        { categoryLabel: "25", frequency: 1 },
        { categoryLabel: "30", frequency: 1 },
      ],
    });
    expect(svg).toContain(">4<");
    expect(svg).not.toContain(">6<");
    expect(svg).toContain(">3<");
    expect(svg).toContain('font-size="9.5"');
  });
});
