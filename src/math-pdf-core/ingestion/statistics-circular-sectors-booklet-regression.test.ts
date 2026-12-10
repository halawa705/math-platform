import { describe, expect, it } from "vitest";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "./notebooklm-booklet-stages-merger";
import { buildPieChartSvgMarkup } from "../statistics-engine/pie-chart-svg-builder";
import {
  inferDotPlotFromProse,
  inferPieChartFromProse,
} from "../statistics-engine/statistics-prose-chart-inferrer";
import { synthesizeStatisticalConstructionSolutionSvg } from "../statistics-engine/statistics-construction-solution-svg-synthesizer";
import { extractStructuredFigurePayload } from "../structured-figures/structured-figure-json-extractor";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { splitProseByEditorialQuestionKeywords } from "../pdf-layout-engine/editorial-question-red-keywords-ssot";
import { evaluatePageCandidate } from "../pdf-layout-engine/flow-page-break-cost-evaluator";
import { FLOW_DENSITY_PROFILES } from "../pdf-layout-engine/flow-page-geometry-constants";
import { computePreExportIngestionAudit } from "../pdf-layout-engine/pre-export-ingestion-audit-pill";
import { buildSmartGeometryPromptGuidance } from "../prompts/smart-geometry-prompt-director";
import { buildPrepStageFigurePromptGuidance } from "../prompts/geometry-prompt-guidance-prep";
import { buildPrimaryStageFigurePromptGuidance } from "../prompts/geometry-prompt-guidance-primary";
import { buildCartesianFunctionsPromptGuidance } from "../prompts/geometry-prompt-guidance-functions";
import { buildStatisticsFigurePromptGuidance } from "../prompts/geometry-prompt-guidance-statistics";
import { auditPrintableSheetQualityGate } from "../validation/printable-sheet-quality-gate-auditor";
import type { FlowItem } from "../pdf-layout-engine/flow-item-model";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";

describe("Circular Sectors & Statistics Booklet Regression & Cross-Grade Hardening", () => {
  it("1. Pie chart SVG isolates color legend completely to the right of the circle with RTL text", () => {
    const svg = buildPieChartSvgMarkup(
      {
        chartType: "pie_chart",
        titleArabic: "توزيع إنفاق الأسرة",
        categories: [
          { label: "الطعام", value: 40, percentage: 40 },
          { label: "المسكن", value: 25, percentage: 25 },
          { label: "التعليم والمصروفات الدراسية الطويلة جداً", value: 15, percentage: 15 },
          { label: "أخرى", value: 20, percentage: 20 },
        ],
        rawText: "",
      },
      "western"
    );

    expect(svg).toContain('viewBox="0 0 360 ');
    // الدائرة على اليسار تنتهي عند cx+r = 76+62 = 138، والمربعات عند 339، والنص الكبير يبدأ RTL عند 332 (فجوة أمان وبلا أقواس متداخلة)
    expect(svg).toContain('x="339"');
    expect(svg).toContain('width="13"');
    expect(svg).toContain('x="332"');
    expect(svg).toContain('font-size="11.5"');
    expect(svg).toContain('font-size="11"');
    expect(svg).toContain('direction="rtl"');
    expect(svg).toContain('text-anchor="start"');
    expect(svg).not.toContain("((");
    expect(svg).toContain("…");
    expect(svg).toContain("40%");
  });

  it("2. Normalizes pie_chart with labels+values (array, comma-string, Eastern digits) & bar_chart labels alias", () => {
    const res1 = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"pie_chart","title":"هوايات الطلاب","labels":["كرة القدم","القراءة","الرسم"],"values":[50,30,20]}]`,
      figureId: "pie_arr",
    });
    expect(res1.handled).toBe(true);
    expect(res1.rawSvgMarkup).toContain("<svg");
    expect(res1.rawSvgMarkup).toContain("كرة القدم");
    expect(res1.rawSvgMarkup).toContain("50%");

    const res2 = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"pie_chart","categories":["أ","ب","ج"],"values":"٤٠، ٣٥، ٢٥"}]`,
      figureId: "pie_str",
    });
    expect(res2.handled).toBe(true);
    expect(res2.rawSvgMarkup).toContain("40%");

    const res3 = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"bar_chart","labels":["الرياضي","الفني","الثقافي"],"values":"35, 20, 15"}]`,
      figureId: "bar_alias",
    });
    expect(res3.handled).toBe(true);
    expect(res3.rawSvgMarkup).toContain("الرياضي");
  });

  it("3. Detects NotebookLM-stripped values:}, provides diagnostic, and recovers ONLY when all values exist in context", () => {
    const stage1 = `
### الفكرة الثامنة: تمثيل الجداول التكرارية | المستوى: تطبيقي | نوع المسألة: جداول | معرف الفكرة: idea-08
**مفهوم الفكرة:** تحويل الجدول التكراري إلى قطاعات دائرية.
**القاعدة الرياضية:** \\[\\text{الزاوية المركزية} = \\frac{\\text{التكرار}}{\\text{المجموع}} \\times 360^\\circ\\]

#### المثال 1 | معرف المثال: example-08-01
**نص المسألة:** الجدول التالي يوضح الأنشطة المدرسية:
| النشاط | الرياضي | الفني | الثقافي |
|---|---|---|---|
| عدد الطلاب | 35 | 20 | 15 |
مثل البيانات بالقطاعات الدائرية.
[شكل: {"template":"pie_chart","labels":["الرياضي","الفني","الثقافي"],"values":}]
**خطوات الحل:**
1. المجموع الكلي = 70 طالباً.
2. [شكل: {"template":"pie_chart","labels":["الرياضي","الفني","الثقافي"],"values":}]
**الناتج النهائي:**
1. زاوية النشاط الرياضي = 180°.
2. زاوية النشاط الفني = 102.9°.

#### المثال 2 | معرف المثال: example-08-02
**نص المسألة:** من شكل القطاعات الدائرية المقابل، أوجد قياس زاوية التعليم.
[شكل: {"template":"pie_chart","labels":["الطعام","المسكن","التعليم","أخرى"],"values":}]
**خطوات الحل:**
1. قطاع الطعام = 40%.
2. قطاع التعليم = 15%.
**الناتج النهائي:** قياس زاوية التعليم = 54°.
نهاية الفكرة الثامنة
`;
    const items = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: stage1,
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء والاحتمالات",
      unitId: "u4",
      lessonId: "circular_sectors",
      lessonTitleArabic: "القطاعات الدائرية",
    });

    const ex1 = items.find((q) => q.id.endsWith("-1-1"))!;
    const ex2 = items.find((q) => q.id.endsWith("-1-2"))!;

    // لا تسريب أبداً لـ [شكل: {...}] في المتن أو خطوات الحل أو سطر الناتج النهائي
    expect(ex1.promptAr).not.toContain('"pie_chart"');
    expect(ex1.promptAr).not.toContain("[شكل:");
    expect(ex1.solutionStepsAr?.join(" ")).not.toContain('"pie_chart"');
    expect(ex1.solutionStepsAr?.join(" ")).not.toContain("[شكل:");

    // الناتج النهائي متعدد الأسطر محفوظ بالكامل بجزأيه 1 و 2
    const lastStep = ex1.solutionStepsAr?.[ex1.solutionStepsAr.length - 1] ?? "";
    expect(lastStep).toContain("180^\\circ");
    expect(lastStep).toContain("102.9^\\circ");

    // استعادة كاملة للقيم من الجدول في رسم الحل للمثال 1 (مع عدم تسريب الرسم في نص مسألة الإنشاء)
    expect(ex1.rawSvgMarkup).toBeUndefined();
    expect(ex1.solutionRawSvgMarkup).toContain("<svg");
    expect(ex1.solutionRawSvgMarkup).toContain("الرياضي");

    // المثال 2 تنقصه قيمتا "المسكن" و"أخرى" -> يُمنع اختراع أرقام ويظهر تنبيه واضح
    expect(ex2.rawSvgMarkup).toBeUndefined();
    expect(ex2.figureDiagnosticsAr?.some((d) => d.includes("NotebookLM"))).toBe(true);

    // مثال قراءة رسم مقلوب القيم لكن جميع قيمه موجودة في خطوات الحل -> يُستعاد في متن المثال
    const readingItems = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: `
### الفكرة السادسة: قراءة القطاعات | المستوى: تطبيقي | نوع المسألة: قراءة | معرف الفكرة: idea-06
**مفهوم الفكرة:** حساب الإجمالي من النسب.
#### المثال 1 | معرف المثال: example-06-01
**نص المسألة:** من شكل القطاعات الدائرية المقابل، ما قطاع الطعام؟
[شكل: {"template":"pie_chart","labels":["الطعام","المسكن","أخرى"],"values":}]
**خطوات الحل:**
1. الطعام = 40%
2. المسكن = 35%
3. أخرى = 25%
**الناتج النهائي:** الطعام 40%.
نهاية الفكرة السادسة`,
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء والاحتمالات",
      unitId: "u4",
      lessonId: "circular_sectors_read",
      lessonTitleArabic: "القطاعات الدائرية",
    });
    expect(readingItems[0].rawSvgMarkup).toContain("<svg");
    expect(readingItems[0].rawSvgMarkup).toContain("الطعام");
  });

  it("4. Rejects meta-labels & duplicate fragments in prose pie chart inferrer (anti-hallucination)", () => {
    const bogus1 = inferPieChartFromProse("تمثيل بالقطاعات الدائرية: الزوايا هي: 180، ثم الزوايا هي: 180");
    expect(bogus1).toBeNull();

    const bogus2 = inferPieChartFromProse("القطاعات الدائرية: مجموع الأجزاء (2)، زاوية الشريك x (80)");
    expect(bogus2).toBeNull();

    // التحقق من مثال حقيقي لإنشاء القطاعات من جدول Markdown
    const constructedSvg = synthesizeStatisticalConstructionSolutionSvg({
      promptText: `مثل البيانات الآتية بالقطاعات الدائرية:\n| الفئة | ماء | يابسة |\n|---|---|---|\n| النسبة | 71% | 29% |`,
      solutionSteps: ["زاوية الماء = 255.6°"],
    });
    expect(constructedSvg).toContain("<svg");
    expect(constructedSvg).toContain("ماء");
    expect(constructedSvg).toContain("71%");
  });

  it("5. Keeps Arabic verbal sums & subtraction in natural RTL order while preserving symbolic fractional sums", () => {
    const idea1 = canonicalizeMathText(`\\[\\sum \\text{قياسات الزوايا المركزية} = 360^\\circ\\]`);
    expect(idea1).toContain("$\\sum$");
    expect(idea1).toContain("قياسات الزوايا المركزية");
    expect(idea1.indexOf("قياسات الزوايا المركزية")).toBeLessThan(idea1.indexOf("360^\\circ"));

    const idea4 = canonicalizeMathText(`\\[\\text{النسبة المئوية المجهولة} = 100\\% - \\sum (\\text{النسب المعطاة})\\]`);
    expect(idea4).toContain("النسبة المئوية المجهولة = $100\\%$ − $\\sum$ (النسب المعطاة)");

    const idea12 = canonicalizeMathText(`\\[\\sum \\text{المقادير الجبرية للزوايا} = 360^\\circ\\]`);
    expect(idea12).toContain("$\\sum$ قياسات".replace("قياسات", "المقادير الجبرية للزوايا"));

    // الحفاظ التام على الصيغة الرمزية لدرس الوسط الحسابي
    const symbolicMean = canonicalizeMathText(
      `\\[\\frac{\\sum \\text{القيم}}{n} = \\overline{x} \\implies \\sum \\text{القيم} = n \\times \\overline{x}\\]`
    );
    expect(symbolicMean).toContain("\\frac{\\sum \\text{القيم}}{n}");
    expect(symbolicMean).toContain("\\sum \\text{القيم} = n \\times \\overline{x}");
  });

  it("6. Mirrors both RTL arrows consistently to ← while leaving pure LTR mappings untouched", () => {
    const rule = canonicalizeMathText(
      `\\[\\text{ارتفاع العمود (أو عدد النقاط)} \\longrightarrow \\text{تكرار الفئة } (f) \\longrightarrow \\text{زاوية القطاع}\\]`
    );
    const arrowCount = (rule.match(/←/g) ?? []).length;
    expect(arrowCount).toBe(2);
    expect(rule).not.toContain("\\longrightarrow");

    const pureLtr = canonicalizeMathText(`النقطة $A(1, 2) \\rightarrow A'(2, 4)$`);
    expect(pureLtr).toContain("$A(1, 2) \\rightarrow A'(2, 4)$");
  });

  it("7. Does not highlight indefinite 'ما نسبة' inside a sentence while highlighting interrogative clauses", () => {
    const indefinite = splitProseByEditorialQuestionKeywords("في مدرسة ما نسبة 35% يفضلون كرة القدم.");
    expect(indefinite.some((s) => s.isKeyword && s.text.includes("ما نسبة"))).toBe(false);

    const directQ = splitProseByEditorialQuestionKeywords("ما نسبة الطلاب الناجحين؟");
    expect(directQ.some((s) => s.isKeyword && s.text.includes("ما نسبة"))).toBe(true);

    const conjQ = splitProseByEditorialQuestionKeywords("أكمل الجدول، وما قياس الزاوية المركزية؟");
    expect(conjQ.some((s) => s.isKeyword && s.text.includes("وما قياس"))).toBe(true);
  });

  it("8. Parses natural Arabic dot-plot descriptions including 'ساعتان' and 'نقطتان'", () => {
    const dot = inferDotPlotFromProse(
      "التمثيل بالنقاط لعدد ساعات المذاكرة: ساعة واحدة: فوقها نقطة، ساعتان: فوقها 3 نقاط، 3 ساعات: فوقها 4 نقاط، 4 ساعات: فوقها نقطتان."
    );
    expect(dot).not.toBeNull();
    expect(dot?.points).toEqual([
      { value: 1, count: 1 },
      { value: 2, count: 3 },
      { value: 3, count: 4 },
      { value: 4, count: 2 },
    ]);
  });

  it("9. Penalizes title-only homework banner (no concept/rule) when placed last on a non-last page", () => {
    const dummyBannerQ: PrintableMathQuestionItem = {
      id: "hw-banner-anchor",
      questionNumber: 1,
      kind: "essay_algebra",
      branchBadgeAr: "الإحصاء",
      marks: 2,
      promptAr: "سؤال واجب",
      modelAnswerAr: "حل",
      ideaBannerTitleAr: "الواجب المنزلي",
    };
    const prevQ: PrintableMathQuestionItem = {
      id: "prev-q",
      questionNumber: 2,
      kind: "essay_algebra",
      branchBadgeAr: "الإحصاء",
      marks: 2,
      promptAr: "سؤال تدريبي",
      modelAnswerAr: "حل",
    };
    const items: FlowItem[] = [
      { id: "q1", kind: "question", span: "full", question: prevQ },
      { id: "cap", kind: "idea_capsule", span: "full", ideaIndex: 99, anchorQuestion: dummyBannerQ },
    ];
    const heights = new Map<string, number>([
      ["q1", 650],
      ["cap", 40],
    ]);
    const ctx = {
      heights,
      heightOf: (it: FlowItem) => heights.get(it.id) ?? 40,
      stretchRoomOf: () => 0,
      budgets: { firstPagePx: 800, firstPageCompactPx: 850, nextPagePx: 820 },
      density: FLOW_DENSITY_PROFILES.standard_balanced,
      allowSubstantialCapsuleAtBottom: true,
    };
    const evalRes = evaluatePageCandidate(ctx, items, { isFirstPage: false, isLastPage: false });
    expect(evalRes.cost).toBeGreaterThanOrEqual(80000);
  });

  it("10. Routes statistics_probability circular sectors prompt directly to bracket-free stats guidance & surfaces figureDiagnosticsAr in audit", () => {
    const guidance = buildSmartGeometryPromptGuidance({
      branchId: "statistics_probability",
      lessonTitleArabic: "القطاعات الدائرية وزواياها",
      unitTitleArabic: "الوحدة الرابعة: الإحصاء",
      stage: "preparatory",
    });
    expect(guidance).toContain("بطاقة الرسم والجدول الإحصائي");
    expect(guidance).toContain("[شكل: {...}]");
    expect(guidance).not.toContain("[رسم إحصائي:");
    expect(guidance.length).toBeLessThan(450);

    const parsedPartial = extractStructuredFigurePayload(
      `[شكل: {"template":"pie_chart","labels":["أ","ب"],"values":}]`
    );
    expect(parsedPartial.parseErrorAr).toContain("NotebookLM");

    const audit = computePreExportIngestionAudit([
      {
        id: "broken-drill",
        questionNumber: 18,
        kind: "mcq",
        branchBadgeAr: "الإحصاء",
        marks: 1,
        promptAr: "من الشكل المقابل",
        modelAnswerAr: "أ",
        figureDiagnosticsAr: [parsedPartial.parseErrorAr!],
      },
    ]);
    expect(audit.figureDiagnosticsAr.length).toBe(1);
    expect(audit.figureDiagnosticsAr[0]).toContain("عدّل السؤال");
    expect(audit.figureDiagnosticsAr[0]).not.toContain("[رسم إحصائي:");
  });

  it("11. Preserves partialStatsFigureSpec for visual editing & clears red quality gate status once SVG is saved", () => {
    const items = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: `
### الفكرة الأولى: تمهيد | المستوى: تأسيسي | معرف الفكرة: idea-01
**مفهوم الفكرة:** مفهوم القطاعات.
#### المثال 1 | معرف المثال: example-01-01
**نص المسألة:** احسب نسبة النصف.
**خطوات الحل:** 1. النصف 50%.
**الناتج النهائي:** 50%.
نهاية الفكرة الأولى`,
      stage2Raw: `
### الفكرة الأولى: تمهيد | معرف الفكرة: idea-01
#### حاول بنفسك:
- **#1** [اختر] من شكل القطاعات الدائرية المقابل، ما نسبة الطعام؟
  [شكل: {"template":"pie_chart","labels":["الطعام","المسكن","أخرى"],"values":}]
  (أ) 20%
  (ب) 30%
  (جـ) 40%
  (د) 50% | معرف السؤال: practice-01-01
نهاية الفكرة الأولى`,
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء والاحتمالات",
      unitId: "u4",
      lessonId: "circular_sectors",
      lessonTitleArabic: "القطاعات الدائرية",
    });

    const drill = items.find((q) => q.id.includes("-drill-"))!;
    expect(drill).toBeDefined();
    expect(drill.partialStatsFigureSpec?.labels).toEqual(["الطعام", "المسكن", "أخرى"]);
    expect(drill.figureDiagnosticsAr?.[0]).toContain("عدّل السؤال");

    const beforeSave = auditPrintableSheetQualityGate({ questions: [drill] });
    expect(beforeSave.overallStatus).toBe("red");

    const fixedSvg = buildPieChartSvgMarkup({
      chartType: "pie_chart",
      titleArabic: "القطاعات الدائرية",
      categories: [
        { label: "الطعام", value: 40, percentage: 40 },
        { label: "المسكن", value: 35, percentage: 35 },
        { label: "أخرى", value: 25, percentage: 25 },
      ],
      rawText: "",
    });
    const afterSave = auditPrintableSheetQualityGate({
      questions: [
        {
          ...drill,
          rawSvgMarkup: fixedSvg,
          figureDiagnosticsAr: undefined,
          partialStatsFigureSpec: undefined,
        },
      ],
    });
    expect(afterSave.overallStatus).toBe("green");
    expect(afterSave.redCount).toBe(0);
  });

  it("12. All four prompt guidance builders strictly require complete figure values within character budgets", () => {
    const prep = buildPrepStageFigurePromptGuidance("english");
    const prim = buildPrimaryStageFigurePromptGuidance("english");
    const func = buildCartesianFunctionsPromptGuidance("english");
    const stat = buildStatisticsFigurePromptGuidance();

    expect(prep.length).toBeLessThan(800);
    expect(prim.length).toBeLessThan(500);
    expect(func.length).toBeLessThan(450);
    expect(stat.length).toBeLessThan(450);

    expect(prep).toContain("كاملة");
    expect(prim).toContain("كاملة");
    expect(func).toContain("كاملة");
    expect(stat).toContain("كاملة");
  });
});
