import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "../ingestion/notebooklm-booklet-stages-merger";
import { splitRawSolutionStepsMathSafe } from "../ingestion/math-safe-solution-steps-splitter";
import { parseStage2ByIdeas } from "../ingestion/notebooklm-stage-parsers-helper";
import { estimateQuestionMinTableWidthPx } from "../pdf-layout-engine/ultra-wide-table-page-detector";
import { ModernEditorialSideHatchedRails } from "../pdf-layout-engine/modern-editorial-page-chrome";
import { resolvePrintThemePalette } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { buildStemAndLeafPlotSvgMarkup } from "./stem-and-leaf-plot-svg-builder";

describe("Prep 2 Statistics (Ogive, Frequency Tables, Stem-Leaf, Pie, A4 Rails) Hardening", () => {
  it("1. Renders already-cumulative ogive_asc without double-summing Y-axis or adding extra X tick", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"frequency_polygon","mode":"ogive_asc","labels":"0,10,20,30,40,50,60","values":"0,4,10,23,38,48,50"}]`,
      figureId: "ogive_pre_cum",
    });
    const svg = res.figure?.rawSvgMarkup ?? "";
    expect(svg).toContain("المنحنى التكراري المتجمع الصاعد");
    expect(svg).not.toContain(">70<");
    expect(svg).not.toContain(">175<");
    expect(svg).toContain(">50<");
    expect(svg).toContain(">60<");
    expect(svg).toContain('data-given-values="50"');
  });

  it("2. Still accumulates raw interval frequencies (0-, 10-, ...) cleanly into an ogive", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"frequency_polygon","mode":"ogive_asc","labels":"0-,10-,20-,30-","values":"4,6,13,15"}]`,
      figureId: "ogive_raw_freq",
    });
    const svg = res.figure?.rawSvgMarkup ?? "";
    expect(svg).toContain(">40<");
    expect(svg).toContain('data-given-values="15"');
  });

  it("3. Renders frequency_table with algebraic unknowns (NaN-free), custom headers, no duplicate total, and cumulative safety", () => {
    const unknownTable = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"frequency_table","headers":["الفترات","التكرار"],"rows":[["2-",6],["6-",11],["10-","k"],["14-",7],["18-",1],["22-",8],["26-","k²+1"],["المجموع",40]]}]`,
      figureId: "freq_alg",
    });
    const algSvg = unknownTable.figure?.rawSvgMarkup ?? "";
    expect(algSvg).toContain('data-wide-freq-table="true"');
    expect(algSvg).not.toContain("NaN");
    expect(algSvg).toContain("k²+1");
    expect(algSvg.match(/المجموع/g)?.length).toBe(1);

    const cumTable = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"frequency_table","headers":["الحدود العليا","التكرار المتجمع الصاعد"],"rows":[["أقل من 5",0],["أقل من 10",10],["أقل من 15",36],["أقل من 20",61],["أقل من 25",79],["أقل من 30",89],["أقل من 35",95],["أقل من 40",100]]}]`,
      figureId: "freq_cum",
    });
    const cumSvg = cumTable.figure?.rawSvgMarkup ?? "";
    expect(cumSvg).toContain("التكرار المتجمع الصاعد");
    expect(cumSvg).not.toContain("470");
    expect(cumSvg).not.toContain(">المجموع<");
  });

  it("4. Preserves given stem_and_leaf, histogram, pie_chart, frequency_table & Markdown tables when prompt asks «ومثّله بيانياً»", () => {
    const stage1 = `
الفكرة الخامسة: تمثيل الجدول | معرف الفكرة: idea-05
مفهوم الفكرة: نحدد الحدود العليا والتكرارات المتجمعة الصاعدة.
القاعدة الرياضية: النقطة = (الحد الأعلى، التكرار المتجمع).
المثال 1 | معرف المثال: example-05-01
نص المسألة: مثّل الجدول التالي بالمنحنى المتجمع الصاعد:
| المجموعات | 10- | 20- |
| --- | :---: | :---: |
| التكرار | 4 | 6 |
خطوات الحل:
1. التكرارات المتجمعة: 0، 4، 10.
الناتج النهائي: تم التمثيل
نهاية الفكرة الخامسة

الفكرة السادسة: تحويل الساق والأوراق | معرف الفكرة: idea-06
مفهوم الفكرة: نقرأ المفردات من الساق والأوراق وننظمها في جدول تكراري.
القاعدة الرياضية: نقرأ المفتاح أولاً.
المثال 1 | معرف المثال: example-06-01
نص المسألة: من مخطط الساق والأوراق التالي اكتب المدى، والمفتاح 1|2 = 12.
خطوات الحل:
1. أصغر قيمة 12.
الناتج النهائي: 12
نهاية الفكرة السادسة

الفكرة الثامنة: تحويل القطاعات الدائرية | معرف الفكرة: idea-08
مفهوم الفكرة: نحول الزوايا إلى تكرارات.
القاعدة الرياضية: التكرار = (الزاوية / 360) × الكلي.
المثال 1 | معرف المثال: example-08-01
نص المسألة: يوضح مخطط القطاعات الدائرية المقابل درجات $120$ طالباً (قياسات الزوايا: $30^\\circ$ للفئة $0-$، $90^\\circ$ للفئة $15-$، $150^\\circ$ للفئة $30-$، $90^\\circ$ للفئة $45-$):
[شكل: {"template":"pie_chart","labels":"0-,15-,30-,45-","values":"30,90,150,90"}]
كوّن الجدول التكراري المتجمع الصاعد ومثّله بيانياً.
خطوات الحل:
1. نكوّن الجدول المتجمع الصاعد:
   | الحدود العليا | أقل من 0 | أقل من 15 | أقل من 30 | أقل من 45 | أقل من 60 |
   | --- | :---: | :---: | :---: | :---: | :---: |
   | التكرار المتجمع الصاعد | 0 | 10 | 40 | 90 | 120 |
[شكل: {"template":"frequency_polygon","mode":"ogive_asc","labels":"0,15,30,45,60","values":"0,10,40,90,120"}]
الناتج النهائي: المنحنى المتجمع الصاعد
نهاية الفكرة الثامنة`;

    const stage2 = `
الفكرة السادسة: تحويل الساق والأوراق | معرف الفكرة: idea-06
حاول بنفسك:
#2 مخطط الساق والأوراق المقابل يمثل أعمار معلمي الرياضيات:
[شكل: {"template":"stem_and_leaf","stems":"2|4,5;3|0,2","key":"3|2 = 32"}]
كوّن الجدول التكراري ومثّله بيانياً. | معرف السؤال: practice-06-02
الفكرة الثامنة: تحويل القطاعات الدائرية | معرف الفكرة: idea-08
حاول بنفسك:
#1 يوضح مخطط القطاعات الدائرية المقابل مدخرات $720$ طفلاً:
[شكل: {"template":"pie_chart","labels":"0-,100-,200-,300-","values":"36,198,72,54"}]
كوّن الجدول التكراري المتجمع الصاعد ومثّله بيانياً. | معرف السؤال: practice-08-01
الفكرة الخامسة: تمثيل الجدول | معرف الفكرة: idea-05
حاول بنفسك:
#2 الجدول التالي يمثل الأجور اليومية:
| المجموعات | 50- | 100- | 150- |
| --- | :---: | :---: | :---: |
| التكرار | 10 | 12 | 30 |
ارسم المنحنى التكراري المتجمع الصاعد. | معرف السؤال: practice-05-02`;

    const items = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: stage1,
      stage2Raw: stage2,
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء والاحتمالات",
      unitId: "u4",
      lessonId: "ogive",
      lessonTitleArabic: "المنحنى المتجمع الصاعد",
    });

    const ex = items.find((q) => q.promptAr.includes("القطاعات الدائرية المقابل درجات"));
    expect(ex?.rawSvgMarkup || ex?.geometryFigure?.rawSvgMarkup).toContain("<path");
    expect(ex?.rawSvgMarkup || ex?.geometryFigure?.rawSvgMarkup).toContain("30°");
    expect(ex?.rawSvgMarkup || ex?.geometryFigure?.rawSvgMarkup).toContain("150°");
    expect(ex?.solutionStepsAr?.[0]).toContain("نكوّن الجدول المتجمع الصاعد");
    expect(ex?.solutionStepsAr?.[0]).toContain("| الحدود العليا |");

    const drillStem = items.find((q) => q.promptAr.includes("معلمي الرياضيات"));
    expect(drillStem?.rawSvgMarkup || drillStem?.geometryFigure?.rawSvgMarkup).toContain("الساق");

    const drillPie = items.find((q) => q.promptAr.includes("مدخرات"));
    expect(drillPie?.rawSvgMarkup || drillPie?.geometryFigure?.rawSvgMarkup).toContain("<path");

    const drillTable = items.find((q) => q.promptAr.includes("الأجور اليومية"));
    expect(drillTable?.promptAr).toContain("| المجموعات | 50- |");
  });

  it("5. Fixes Stem-and-Leaf BiDi key isolation, merges intro+table solution steps, keeps rails at page edges & keeps 8-col stats tables portrait", () => {
    const stemSvg = buildStemAndLeafPlotSvgMarkup({
      titleArabic: "مخطط الساق والأوراق",
      keyArabic: "3|6 = 63",
      rows: [
        { stem: "5", leaves: ["0", "2"] },
        { stem: "6", leaves: ["3", "4"] },
      ],
    });
    expect(stemSvg).toContain("\u20666 | 3 = 63\u2069");

    const mergedSteps = splitRawSolutionStepsMathSafe(
      "1. نكوّن الجدول المتجمع الصاعد:\n| الحدود | أقل من 0 | أقل من 10 |\n| --- | :---: | :---: |\n| التكرار | 0 | 4 |"
    );
    expect(mergedSteps).toHaveLength(1);
    expect(mergedSteps[0]).toContain("نكوّن الجدول المتجمع الصاعد");
    expect(mergedSteps[0]).toContain("| الحدود |");

    const railsHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialSideHatchedRails, {
        palette: resolvePrintThemePalette("sky_editorial"),
        pageKey: 1,
      })
    );
    expect(railsHtml).toContain('data-editorial-rail="left"');
    expect(railsHtml).toContain('data-editorial-rail="right"');
    expect(railsHtml).not.toContain("<svg");

    const assess = estimateQuestionMinTableWidthPx({
      id: "cum-8col",
      questionNumber: 1,
      kind: "essay_algebra",
      branchBadgeAr: "الإحصاء",
      marks: 2,
      promptAr:
        "جدول:\n| الحدود العليا | أقل من 2 | أقل من 6 | أقل من 10 | أقل من 14 | أقل من 18 | أقل من 22 | أقل من 26 | أقل من 30 |\n| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |\n| التكرار | 0 | 4 | 9 | 16 | 36 | 44 | 49 | 50 |",
      modelAnswerAr: "تم",
    });
    expect(assess.maxCols).toBe(9);
    expect(assess.requiresLandscapePage).toBe(false);
  });

  it("6. Deduplicates accidental double-pasted Stage 2 ideas and replaces truncated table copies", () => {
    const doublePasted = `
الفكرة التاسعة: قراءة الجدول | معرف الفكرة: idea-09
تمارين الواجب المنزلي:
#2 [اختر] الجدول المقابل يبين التوزيع التكراري المتجمع الصاعد لنتائج 100 سباح:
| الحدود العليا | أقل من 30 | أقل من 35 |
| --- | :---: | :---: |الفكرة الأولى: تنظيم البيانات | معرف الفكرة: idea-01
حاول بنفسك:
#1 سؤال أول | معرف السؤال: practice-01-01
الفكرة التاسعة: قراءة الجدول | معرف الفكرة: idea-09
تمارين الواجب المنزلي:
#2 [اختر] الجدول المقابل يبين التوزيع التكراري المتجمع الصاعد لنتائج 100 سباح:
[شكل: {"template":"frequency_table","headers":["الحدود العليا","التكرار"],"rows":[["أقل من 30",0],["أقل من 35",22]]}]
(أ) 56 (ب) 22 (جـ) 100 (د) 85 | معرف السؤال: homework-09-02`;

    const parsed = parseStage2ByIdeas(doublePasted);
    expect(parsed.allHomework).toHaveLength(1);
    expect(parsed.allHomework[0].qCode).toBe("homework-09-02");
    expect(parsed.allHomework[0].rawText).toContain("frequency_table");
  });
});
