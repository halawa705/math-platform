/**
 * @file mcq-explanations-and-pdf-v3-fixes-regression.test.ts
 * @description اختبارات الانحدار الشاملة لجولة الفحص الثالثة (26 صفحة):
 * 1) منع توليد جداول انحراف معياري خاطئة للأسئلة الرمزية/العكسية/المفاهيمية (مقالي #15 و #16 و #35).
 * 2) إزالة الشرطة الفارغة «خطوة 1 -» قبل الجداول واستمرارية الترقيم عبر الصفحات بعد جدول الزوايا الخاصة.
 * 3) تصنيف كراسة الإجابة (مفتاح الإجابات السريع ← أولاً: شرح الاختياري ← ثانياً: شرح المقالي).
 * 4) تفعيل خيار «إضافة شرح للاختيار من متعدد» في برومبت المرحلة ١ وباقي البرومبتات دون تجاوز السقف.
 * 5) إخراج تسمية القطعة الجزئية `2 سم` على الضلع الخارجي في اختر #30 خارج المثلث.
 */

import { describe, expect, it } from "vitest";
import { enrichStandardDeviationSolutionWithTable } from "../statistics-engine/standard-deviation-solution-table-synthesizer";
import { mergeFinalReviewThreeStagesToPrintableItems } from "../ingestion/notebooklm-final-review-parser";
import { buildEditorialGroupSplitVariants } from "./editorial-group-solution-splitter";
import { buildModernEditorialFlowItems } from "./modern-editorial-flow-builder";
import { buildFinalReviewNotebookLMPrompt } from "../prompts/final-review-prompt-builder";
import { buildOfficialExamNotebookLMPrompt } from "../prompts/official-exam-prompt-builder";
import { solveSegmentPillOrBracketPlacement } from "../geometry-engine/svg-label-collision-layout-solver";
import { hasMeaningfulMcqExplanation } from "./mcq-explanation-extractor-helper";
import { buildIsolatedA4PrintCss } from "../../features/pdf-preview-controls/pdf-print-stylesheet-builder";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";

const mkItem = (overrides: Partial<PrintableMathQuestionItem> & { id: string }): PrintableMathQuestionItem => ({
  questionNumber: 1,
  branchBadgeAr: "رياضيات",
  kind: "essay_algebra",
  promptAr: "سؤال",
  modelAnswerAr: "إجابة",
  marks: 1,
  answerLinesCount: 2,
  ...overrides,
});

describe("MCQ Explanations & PDF v3 (26-page) Fixes Regression", () => {
  it("skips auto std-dev table for symbolic frequency table (#15), conceptual stem-and-leaf (#16), and inverse ungrouped (#35)", () => {
    const r15 = enrichStandardDeviationSolutionWithTable({
      promptText:
        'الجدول التالي يمثل التوزيع التكراري لدرجات 20 طالباً: [شكل: {"template":"frequency_table","headers":["الدرجة","التكرار"],"rows":[["4",3],["6","a"],["8",5],["10","b"]]}] فإذا كان الوسط الحسابي يساوي 7، فأوجد قيمتي a و b ثم احسب الانحراف المعياري.',
      solutionSteps: ["a + b = 12", "3a + 5b = 44", "a = 8, b = 4", "الناتج النهائي: $\\sigma \\approx 1.95$"],
    });
    expect(r15).toBeNull();

    const r16 = enrichStandardDeviationSolutionWithTable({
      promptText:
        'من مخطط الساق والأوراق المقابل لدرجات 15 طالباً: [شكل: {"template":"stem_and_leaf","stems":"1|2,5,8;2|0,1,4,6,8,9;3|1,3,5,7;4|0,2","key":"2|4 = 24"}] أوجد: (1) الربيعات الثلاثة والمدى الربيعي، (2) أيهما يتغير: المدى أم المدى الربيعي؟ (3) إذا أضيف 3 درجات لكل طالب فما أثر ذلك على المدى والمدى الربيعي والانحراف المعياري؟',
      solutionSteps: ["Q1 = 20, Q2 = 28, Q3 = 35", "تظل مقاييس التشتت ثابتة"],
    });
    expect(r16).toBeNull();

    const r35 = enrichStandardDeviationSolutionWithTable({
      promptText:
        "إذا كان الوسط الحسابي للقيم 4, 7, 10, a, b يساوي 8، وكان الانحراف المعياري لهذه القيم يساوي √10، فأوجد قيمتي a و b.",
      solutionSteps: ["a + b = 19", "a = 6, b = 13"],
    });
    expect(r35).toBeNull();
  });

  it("strips lone dash step before markdown table in Stage 3 (Essay #39) and keeps continuous stepOffset after table", () => {
    const s2 = `#1 في المثلث القائم أوجد طول AB`;
    const s3 = [
      "حل السؤال #1:",
      "خطوات الحل: -",
      "| الزاوية | \\(\\sin\\) (جا) | \\(\\cos\\) (جتا) | \\(\\tan\\) (ظا) |",
      "| :--- | :---: | :---: | :---: |",
      "| \\(30^\\circ\\) | \\(\\frac{1}{2}\\) | \\(\\frac{\\sqrt{3}}{2}\\) | \\(\\frac{1}{\\sqrt{3}}\\) |",
      "- بفرض $AB = h$: $BD = h$",
      "- $\\tan 30^\\circ = \\frac{h}{h+10}$",
      "- $h = 5(\\sqrt{3}+1)$",
      "- المساحة $= 25(\\sqrt{3}+1)$",
      "الناتج النهائي: $AB = 5(\\sqrt{3}+1)$",
    ].join("\n");

    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: "",
      stage2Raw: s2,
      stage3Raw: s3,
      branchId: "trigonometry",
      branchNameAr: "حساب المثلثات",
      titleArabic: "مراجعة",
      gradeId: "prep-3",
    });

    const steps = items[0].solutionStepsAr ?? [];
    expect(steps.some((st) => st.trim() === "-" || st.trim() === "–")).toBe(false);
    expect(steps[0]).toContain("| الزاوية |");

    const variants = buildEditorialGroupSplitVariants({
      id: "grp-1",
      kind: "editorial_question_group",
      span: "full",
      slots: [
        {
          question: items[0],
          displayNumber: 39,
          isSolved: true,
        },
      ],
    });
    // Splitting at k = 4 (table + 3 numbered steps) must give tail stepOffset = 3 (NOT 4)
    const v4 = variants.find((v) => v.k === 4);
    expect(v4).toBeDefined();
    if (v4 && v4.tail.kind === "editorial_question_group") {
      expect(v4.tail.slots[0].stepOffset).toBe(3);
      expect(v4.tail.slots[0].totalStepsCount).toBe(5);
    }
  });

  it("classifies Answer Booklet into key table -> أولاً: شرح الاختياري -> ثانياً: شرح المقالي", () => {
    const mcqWithExp = mkItem({
      id: "m1",
      questionNumber: 1,
      kind: "mcq",
      mcqChoicesAr: ["2", "1", "0.5", "6"],
      correctMcqIndex: 1,
      modelAnswerAr: "(ب) 1",
      solutionStepsAr: ["بضرب المعادلتين نحصل على $xy = z(x+y)$", "إذن المقدار يساوي $1$"],
    });
    const mcqBare = mkItem({
      id: "m2",
      questionNumber: 2,
      kind: "mcq",
      mcqChoicesAr: ["2", "3", "4", "5"],
      correctMcqIndex: 3,
      modelAnswerAr: "(د) 5",
      solutionStepsAr: ["الإجابة الصحيحة: (د) 5"],
    });
    const essay = mkItem({
      id: "e1",
      questionNumber: 3,
      kind: "essay_algebra",
      solutionStepsAr: ["نحلل المعادلة", "الناتج النهائي: $\\{-1, 2\\}$"],
    });

    expect(hasMeaningfulMcqExplanation(mcqWithExp)).toBe(true);
    expect(hasMeaningfulMcqExplanation(mcqBare)).toBe(false);

    const { items } = buildModernEditorialFlowItems({
      questions: [mcqWithExp, mcqBare, essay],
      answerVisibilityMode: "questions_with_answers",
      includeAnswerKey: true,
      includeAccreditation: false,
    });

    const keyIdx = items.findIndex((i) => i.kind === "mcq_answer_key");
    const mcqExpRibbonIdx = items.findIndex(
      (i) => i.kind === "editorial_ribbon_banner" && i.titleArabic.includes("أولاً: شرح وخطوات حل أسئلة الاختيار من متعدد")
    );
    const mcqExpPairIdx = items.findIndex((i) => i.kind === "mcq_explanation_pair");
    const essayRibbonIdx = items.findIndex(
      (i) => i.kind === "editorial_ribbon_banner" && i.titleArabic.includes("ثانياً: شرح وإجابات الأسئلة المقالية والبرهان")
    );

    expect(keyIdx).toBeGreaterThanOrEqual(0);
    expect(mcqExpRibbonIdx).toBeGreaterThan(keyIdx);
    expect(mcqExpPairIdx).toBeGreaterThan(mcqExpRibbonIdx);
    expect(essayRibbonIdx).toBeGreaterThan(mcqExpPairIdx);
    const pairItem = items[mcqExpPairIdx];
    if (pairItem.kind === "mcq_explanation_pair") {
      expect(pairItem.entries).toHaveLength(1);
      expect(pairItem.entries[0].question.id).toBe("m1");
    }
  });

  it("includes MCQ explanation directive in Stage 1 and exam prompts only when checkbox is enabled", () => {
    const offPrompt = buildFinalReviewNotebookLMPrompt({
      reviewScope: "final_exam_night_capsule",
      stageNumber: 1,
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "algebra",
      coveredUnitsTitlesArabic: ["الوحدة الأولى"],
      totalReviewQuestionsCount: 20,
      mcqCount: 20,
      essayCount: 20,
      includeMcqExplanations: false,
    });
    const onPrompt = buildFinalReviewNotebookLMPrompt({
      reviewScope: "final_exam_night_capsule",
      stageNumber: 1,
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "algebra",
      coveredUnitsTitlesArabic: ["الوحدة الأولى"],
      totalReviewQuestionsCount: 20,
      mcqCount: 20,
      essayCount: 20,
      includeMcqExplanations: true,
    });
    expect(offPrompt).not.toContain("شرح الاختياري:");
    expect(onPrompt).toContain("شرح الاختياري:");
    expect(onPrompt).toContain("خطوات الحل:");
    expect(onPrompt.length).toBeLessThanOrEqual(2700);

    const examPrompt = buildOfficialExamNotebookLMPrompt({
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "algebra",
      targetedLessonTitlesArabic: ["الأسس"],
      mcqQuestionsCount: 5,
      essayAndProofQuestionsCount: 5,
      totalMarks: 20,
      durationTextArabic: "ساعة",
      difficultyProfile: "medium",
      includeMcqExplanations: true,
    });
    expect(examPrompt).toContain("إلزامي لأسئلة اختر والمقالي معاً");
  });

  it("keeps outer sub-segment label (2 سم) outside the triangle instead of flipping onto interior segment", () => {
    // Triangle center around (120, 100); outer left edge F(95,80) -> D(82,110) with vertex labels blocking immediate normal
    const res = solveSegmentPillOrBracketPlacement({
      seg: { fromId: "F", toId: "D", x1: 95, y1: 80, x2: 82, y2: 110, isInteriorSpan: false },
      textStr: "2 سم",
      centerSx: 125,
      centerSy: 105,
      occupiedBoxes: [{ minX: 60, minY: 84, maxX: 84, maxY: 100 }],
      allSegments: [
        { fromId: "F", toId: "D", x1: 95, y1: 80, x2: 82, y2: 110 },
        { fromId: "F", toId: "E", x1: 95, y1: 80, x2: 145, y2: 102, isInteriorSpan: true },
        { fromId: "D", toId: "E", x1: 82, y1: 110, x2: 145, y2: 102, isInteriorSpan: true },
      ],
      bounds: { width: 240, height: 180 },
    });
    // Must stay on the outer (left) side of edge FD (x < 88), never flipping right inside triangle
    expect(res.lx).toBeLessThan(88);
  });

  it("uses mix-blend-mode: normal for front watermark during print to prevent rasterized 94MB PDF bloat", () => {
    const css = buildIsolatedA4PrintCss({
      settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
      isAppleWebKit: false,
    });
    expect(css).toContain('[data-pdf-watermark="true"][data-watermark-front="true"]');
    expect(css).toContain("z-index: 50 !important; mix-blend-mode: normal !important;");
    expect(css).not.toContain("mix-blend-mode: multiply");
  });
});
