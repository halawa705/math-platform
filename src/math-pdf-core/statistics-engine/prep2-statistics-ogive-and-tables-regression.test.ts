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
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import { ModernEditorialMcqRow } from "../pdf-layout-engine/modern-editorial-mcq-row";
import { ModernEditorialSolutionStepsList } from "../pdf-layout-engine/modern-editorial-solution-steps-list";
import { mergeLogicalSolutionSteps } from "../ingestion/notebooklm-exam-questions-parser";
import SafeKaTeXBiDiMathRenderer from "../math-renderer/safe-katex-bidi-math-renderer";
import { isStudentAskedToConstructStatsChart } from "./statistics-construction-solution-svg-synthesizer";
import { buildStemAndLeafPlotSvgMarkup } from "./stem-and-leaf-plot-svg-builder";
import {
  buildMonotoneCubicSplineSvgPath,
  solveMonotoneCubicSplineXForY,
} from "./monotone-cubic-spline-svg-path";
import { buildBlankStatsCanvasSvg } from "./statistics-blank-student-canvas-builder";
import { buildDoubleBarChartSvgMarkup } from "./double-bar-chart-svg-builder";
import { buildGrade6DotPlotSvgMarkup } from "./primary-grade6-dot-plot-svg-builder";
import { EmbeddedGeometrySVGDocker } from "../pdf-layout-engine/embedded-geometry-svg-docker";
import { MathMarkdownTableBlockRenderer } from "../math-renderer/math-markdown-table-block-renderer";
import { CURRENT_ENGINE_HEAL_VERSION } from "@/core/ssot/studio-edited-sheet-draft-storage";
import { rehealSavedDraftWithLatestEngine } from "@/core/ssot/studio-saved-draft-engine-rehealer";
import {
  clearStudioStateStorageSSOT,
  saveStudioBookletSettingsSSOT,
} from "@/core/ssot/studio-state-persistence-ssot";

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

  it("7. Uses Fritsch-Carlson monotone cubic spline without flat plateaus at interior rising dots", () => {
    const path = buildMonotoneCubicSplineSvgPath([
      { x: 40, y: 160 },
      { x: 80, y: 140 },
      { x: 120, y: 100 },
      { x: 160, y: 50 },
      { x: 200, y: 30 },
    ]);
    // Second segment starts at (80, 140) -> first control point must have y < 140 (continuous positive slope, not flat 140.0)
    const segs = path.split(" C ");
    expect(segs).toHaveLength(5);
    const secondCtrlY = Number(segs[2].split(",")[0].trim().split(" ")[1]);
    expect(secondCtrlY).toBeLessThan(140);
  });

  it("8. Renders wide frequency tables without 265px clamp in EmbeddedGeometrySVGDocker", () => {
    const freqRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"frequency_table","headers":["المجموعات","التكرار"],"rows":[["75-",11],["120-",24],["165-",10],["210-",3],["255-",2]]}]`,
      figureId: "wide_freq_docker",
    });
    const html = renderToStaticMarkup(
      React.createElement(EmbeddedGeometrySVGDocker, {
        questionId: "q-wide-tbl",
        geometryFigure: freqRes.figure,
        rawSvgMarkup: freqRes.rawSvgMarkup,
        borderHex: "#CBD5E1",
        softSurfaceHex: "#F8FAFC",
        primaryHex: "#0F172A",
        accentHex: "#2563EB",
        numeralMode: "western",
        editorialFrameless: true,
        columnsCount: 1,
      })
    );
    expect(html).toContain('data-wide-freq-table-box="true"');
    expect(html).not.toContain("min-width:265px");
    expect(html).toMatch(/max-width:(4[89]\d|5\d\d|6\d\d)px/);
  });

  it("9. Transposes 2-row horizontal cumulative table to vertical 2-column beside solution graph only when requested", () => {
    const rows = [
      ["الحدود العليا", "أقل من 0", "أقل من 10", "أقل من 20", "أقل من 30", "أقل من 40"],
      ["التكرار المتجمع الصاعد", "0", "4", "10", "23", "50"],
    ];
    const verticalHtml = renderToStaticMarkup(
      React.createElement(MathMarkdownTableBlockRenderer, {
        rows,
        preferVerticalTwoRowTable: true,
        renderCell: (t) => t,
      })
    );
    expect(verticalHtml).toContain('data-table-orientation="vertical-beside-chart"');
    expect(verticalHtml).toContain("الحدود العليا");
    expect(verticalHtml).toContain("أقل من 20");

    const horizontalHtml = renderToStaticMarkup(
      React.createElement(MathMarkdownTableBlockRenderer, {
        rows,
        preferVerticalTwoRowTable: false,
        renderCell: (t) => t,
      })
    );
    expect(horizontalHtml).not.toContain("vertical-beside-chart");
  });

  it("10. Auto-upgrades v4 saved booklet drafts to CURRENT_ENGINE_HEAL_VERSION and restores missing tables", () => {
    clearStudioStateStorageSSOT();
    expect(CURRENT_ENGINE_HEAL_VERSION).toBeGreaterThanOrEqual(5);
    saveStudioBookletSettingsSSOT({
      savedReplies: {
        1: `الفكرة الخامسة: تمثيل الجدول | معرف الفكرة: idea-05
مفهوم الفكرة: نرسم المنحنى.
القاعدة الرياضية: النقطة = (الحد، التكرار).
المثال 1 | معرف المثال: example-05-01
نص المسألة: مثّل الجدول التالي بيانياً:
| الحدود العليا | أقل من 0 | أقل من 10 | أقل من 20 |
| --- | :---: | :---: | :---: |
| التكرار المتجمع | 0 | 4 | 10 |
خطوات الحل:
1. نرسم المنحنى.
[شكل: {"template":"frequency_polygon","mode":"ogive_asc","labels":"0,10,20","values":"0,4,10"}]
الناتج النهائي: المنحنى المتجمع الصاعد
نهاية الفكرة الخامسة`,
        2: "",
        3: "",
      },
    });
    const healed = rehealSavedDraftWithLatestEngine(
      {
        tabId: "booklet",
        sheetTitle: "مذكرة الإحصاء",
        engineHealVersion: 4,
        savedAtIso: "2026-12-06T00:00:00.000Z",
        questions: [
          {
            id: "booklet-s1-example-1-1",
            questionNumber: 1,
            kind: "essay_algebra",
            branchBadgeAr: "الإحصاء والاحتمالات",
            marks: 2,
            isWorkedExample: true,
            promptAr: "مثّل الجدول التالي بيانياً:",
            modelAnswerAr: "المنحنى المتجمع الصاعد",
            solutionStepsAr: ["نرسم المنحنى."],
            solutionRawSvgMarkup: "<svg><text>175</text></svg>",
          },
        ],
      },
      { branchId: "statistics_probability", gradeId: "prep-2" }
    );
    expect(healed.draft.engineHealVersion).toBe(CURRENT_ENGINE_HEAL_VERSION);
    const q = healed.draft.questions?.[0];
    expect(q?.promptAr).toContain("| الحدود العليا | أقل من 0 |");
    expect(q?.solutionRawSvgMarkup).toContain("المنحنى التكراري المتجمع الصاعد");
    expect(q?.solutionRawSvgMarkup).not.toContain(">175<");
    clearStudioStateStorageSSOT();
  });

  it("11. Renders pie chart legend labels and degree values in separate columns with no nested RTL/LTR tspans", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"pie_chart","labels":"0-,15-,30-,45-","values":"30,120,120,90"}]`,
      figureId: "pie_legend_cols",
    });
    const svg = res.figure?.rawSvgMarkup ?? "";
    expect(svg).toContain('x="332"');
    expect(svg).toContain('x="276"');
    expect(svg).toContain("(30°)");
    expect(svg).not.toMatch(/<text[^>]*direction="rtl"[^>]*><tspan[^>]*direction="ltr"/);
  });

  it("12. Separates red الوسيط / المنوال labels cleanly from bottom axis titles", () => {
    const ogive = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"frequency_polygon","mode":"ogive_asc","medianLookup":true,"labels":"0,10,20,30,40,50,60","values":"0,2,7,15,34,48,50"}]`,
      figureId: "ogive_median_gap",
    });
    const ogiveSvg = ogive.figure?.rawSvgMarkup ?? "";
    const medianY = Number(ogiveSvg.match(/y="([0-9.]+)"[^>]*>الوسيط</)?.[1] ?? 0);
    const axisY = Number(ogiveSvg.match(/y="([0-9.]+)"[^>]*>المجموعات</)?.[1] ?? 0);
    expect(axisY - medianY).toBeGreaterThanOrEqual(14);

    const hist = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"histogram","labels":"30-,40-,50-,60-,70-","values":"12,18,28,20,10","showModeCross":true}]`,
      figureId: "hist_mode_gap",
    });
    const histSvg = hist.figure?.rawSvgMarkup ?? "";
    const modeY = Number(histSvg.match(/y="([0-9.]+)"[^>]*>المنوال</)?.[1] ?? 0);
    const fiaatY = Number(histSvg.match(/y="([0-9.]+)"[^>]*>الفئات</)?.[1] ?? 0);
    expect(fiaatY - modeY).toBeGreaterThanOrEqual(14);
  });

  it("13. Places MCQ wide frequency_table ABOVE options (أ)(ب)(جـ)(د)", () => {
    const freqRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"frequency_table","headers":["المجموعات","التكرار"],"rows":[["0-",8],["10-",2],["20-",4],["30-",6]]}]`,
      figureId: "mcq_freq_above",
    });
    const html = renderToStaticMarkup(
      React.createElement(ModernEditorialMcqRow, {
        question: {
          id: "mcq-freq-1",
          questionNumber: 5,
          kind: "mcq",
          branchBadgeAr: "الإحصاء",
          marks: 1,
          promptAr: "ما الوسط الحسابي للتوزيع التكراري المقابل؟",
          mcqChoicesAr: ["14", "19", "20", "15"],
          modelAnswerAr: "ب",
          geometryFigure: freqRes.figure,
          rawSvgMarkup: freqRes.rawSvgMarkup,
        },
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette: resolvePrintThemePalette("sky_editorial"),
      })
    );
    const tablePos = html.indexOf("data-wide-freq-table");
    const choicesPos = html.indexOf(">14<");
    expect(tablePos).toBeGreaterThan(-1);
    expect(choicesPos).toBeGreaterThan(tablePos);
  });

  it("14. Keeps خطوة badge inline with table lead prose and groups numbered sub-bullets cleanly", () => {
    const stepsHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialSolutionStepsList, {
        steps: [
          "1. نكوّن الجدول الرأسي:\n| المجموعات | التكرار |\n| :---: | :---: |\n| 10- | 8 |",
        ],
        palette: resolvePrintThemePalette("sky_editorial"),
        isPhotocopy: false,
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    const badgeEnd = stepsHtml.indexOf("خطوة 1");
    const leadPos = stepsHtml.indexOf("نكوّن الجدول الرأسي");
    expect(leadPos).toBeGreaterThan(badgeEnd);
    expect(stepsHtml.slice(badgeEnd, leadPos)).not.toContain("<table");

    const grouped = mergeLogicalSolutionSteps(
      "1. نكوّن الجدول المتجمع الصاعد:\n- أقل من 300: 0\n- أقل من 400: 8\n2. ترتيب الوسيط = 25"
    );
    expect(grouped).toHaveLength(2);
    expect(grouped[0]).toContain("أقل من 300");
    expect(grouped[0]).toContain("أقل من 400");

    const groupedFractions = mergeLogicalSolutionSteps(
      "1. نحسب تكرار كل مجموعة:\n- $0-$: $\\frac{30^\\circ}{360^\\circ} \\times 180 = 15$\n- $15-$: $\\frac{120^\\circ}{360^\\circ} \\times 180 = 60$\n2. نرسم المنحنى"
    );
    expect(groupedFractions).toHaveLength(2);
    expect(groupedFractions[0]).toContain("• $0-$");
    expect(groupedFractions[0]).toContain("• $15-$");
  });

  it("15. Mirrors standalone comparison operators between Arabic prose without touching equations", () => {
    const cmpHtml = renderToStaticMarkup(
      React.createElement(SafeKaTeXBiDiMathRenderer, {
        text: "الوسط الحسابي $(59.5)$ $<$ الوسيط $(60)$ $<$ المنوال $(62.2)$",
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(cmpHtml).toContain("&gt;");

    const eqHtml = renderToStaticMarkup(
      React.createElement(SafeKaTeXBiDiMathRenderer, {
        text: "إذا كان $x < 5$ فإن",
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(eqHtml).toContain("&lt;");
  });

  it("16. Detects «الجدول ... ومثله بيانياً» for blank grids and renders 3-row multi-series frequency_table", () => {
    expect(
      isStudentAskedToConstructStatsChart(
        "كوّن الجدول التكراري المتجمع الصاعد ومثّله بيانياً ثم قدّر الوسيط:"
      )
    ).toBe(true);

    const multiRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"frequency_table","headers":["المدة (ساعة)","تكرار النوع A","تكرار النوع B"],"rows":[["0-",3,1],["5-",5,4],["10-",5,4]]}]`,
      figureId: "multi_series_freq",
    });
    const multiSvg = multiRes.rawSvgMarkup ?? "";
    expect(multiSvg).toContain("تكرار النوع A");
    expect(multiSvg).toContain("تكرار النوع B");
    expect(multiSvg).toContain(">3<");
    expect(multiSvg).toContain(">5<");
    expect(multiSvg).toContain(">4<");
  });

  it("17. Places Histogram Mode intersection dot strictly on BOTH diagonals & shows uniform bar-edge boundaries", () => {
    const cases = [
      `[شكل: {"template":"histogram","labels":"10-,20-,30-,40-","values":"5,15,25,20","showModeCross":true}]`,
      `[شكل: {"template":"histogram","labels":"30-,40-,50-,60-,70-","values":"4,8,20,28,16","showModeCross":true}]`,
    ];
    for (const rawText of cases) {
      const res = resolveStructuredFigureFromInput({ rawText, figureId: "hist_exact" });
      const svg = res.rawSvgMarkup ?? "";
      const diagMatches = [...svg.matchAll(/<line x1="([0-9.]+)" y1="([0-9.]+)" x2="([0-9.]+)" y2="([0-9.]+)" stroke="#DC2626" stroke-width="1\.3"/g)];
      expect(diagMatches).toHaveLength(2);
      const dotMatch = svg.match(/<circle cx="([0-9.]+)" cy="([0-9.]+)" r="2\.6" fill="#DC2626"/);
      expect(dotMatch).not.toBeNull();
      const dotX = Number(dotMatch![1]);
      const dotY = Number(dotMatch![2]);
      for (const line of diagMatches) {
        const [, x1s, y1s, x2s, y2s] = line;
        const x1 = Number(x1s), y1 = Number(y1s), x2 = Number(x2s), y2 = Number(y2s);
        const yExpected = y1 + ((dotX - x1) / (x2 - x1)) * (y2 - y1);
        expect(Math.abs(dotY - yExpected)).toBeLessThan(0.15);
      }
    }
    const edgeSvg = resolveStructuredFigureFromInput({
      rawText: cases[0],
      figureId: "hist_edges",
    }).rawSvgMarkup ?? "";
    expect(edgeSvg).toContain(">10<");
    expect(edgeSvg).toContain(">50<");
  });

  it("18. Projects Ogive red median dot strictly onto the Fritsch-Carlson cubic spline", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"frequency_polygon","mode":"ogive_asc","medianLookup":true,"labels":"0,10,20,30,40,50,60","values":"0,2,7,15,34,48,50"}]`,
      figureId: "ogive_exact_dot",
    });
    const svg = res.rawSvgMarkup ?? "";
    const pathD = svg.match(/<path d="([^"]+)" fill="none" stroke="#2563EB"/)?.[1] ?? "";
    const dotMatch = svg.match(/<circle cx="([0-9.]+)" cy="([0-9.]+)" r="3\.2" fill="#DC2626"/);
    expect(dotMatch).not.toBeNull();
    const dotX = Number(dotMatch![1]);
    const dotY = Number(dotMatch![2]);

    const ptPairs = [...svg.matchAll(/<circle data-given-values="[^"]+" cx="([0-9.]+)" cy="([0-9.]+)"/g)];
    const pts = ptPairs.map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
    const solvedX = solveMonotoneCubicSplineXForY(pts, dotY);
    expect(solvedX).not.toBeNull();
    expect(Math.abs(dotX - solvedX!)).toBeLessThan(0.15);
    expect(pathD.startsWith("M ")).toBe(true);
  });

  it("19. Gives blank coordinate axes (never a circle) when converting Pie or Stem-Leaf into an Ogive", () => {
    const svg = buildBlankStatsCanvasSvg({
      promptText:
        "يوضح مخطط القطاعات الدائرية المقابل مدخرات 72 تلميذاً. كوّن الجدول التكراري المتجمع الصاعد ومثّله بيانياً:",
      numeralMode: "western",
    });
    expect(svg).toContain('data-blank-student-axis="true"');
    expect(svg).toContain("ارسم التمثيل البياني الإحصائي على المحاور");
    expect(svg).not.toContain("<circle");
  });

  it("20. Keeps Double Bar Chart grid >= maxVal and compacts dense Dot Plot columns below title", () => {
    const dBarSvg = buildDoubleBarChartSvgMarkup({
      titleArabic: "أعمدة مزدوجة",
      xLabelArabic: "الفئات",
      yLabelArabic: "التكرار",
      series1Label: "أ",
      series2Label: "ب",
      bars: [
        { categoryLabel: "1", series1Value: 10, series2Value: 23 },
        { categoryLabel: "2", series1Value: 8, series2Value: 12 },
      ],
    });
    expect(dBarSvg).toContain(">25<");

    const dotSvg = buildGrade6DotPlotSvgMarkup({
      titleArabic: "مخطط النقاط",
      xLabelArabic: "القيم",
      minVal: 1,
      maxVal: 5,
      step: 1,
      points: [{ value: 3, count: 18 }],
    });
    const ys = [...dotSvg.matchAll(/<circle[^>]*cy="([0-9.]+)"/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeGreaterThan(26);
  });
});
