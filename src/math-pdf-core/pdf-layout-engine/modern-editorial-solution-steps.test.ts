import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT, loadPersistedPDFPrintSettingsSSOT } from "../ssot/pdf-print-settings-ssot";
import { resolvePrintThemePalette, type PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { ModernEditorialPairedSolutionStrip } from "./modern-editorial-paired-solution-strip";
import { ModernEditorialItemRenderer } from "./modern-editorial-item-renderer";
import { ModernEditorialMcqRow } from "./modern-editorial-mcq-row";
import { CompactTextbookMcqRow } from "./compact-textbook-mcq-row";
import { resolveMobileExamMcqGridClass } from "./mcq-arabic-word-safe-grid-helper";
import { DEFAULT_OWNER_TEACHER_IDENTITY_SSOT } from "../ssot/pdf-teacher-branding-contract";
import { StructuredStepByStepSolutionBox } from "./structured-step-by-step-solution-box";
import { buildEditorialGroupSplitVariants } from "./editorial-group-solution-splitter";
import StudentNumberedSolutionStepsList from "../../components/global-ui/student-numbered-solution-steps-list";

function makeWorkedExample(steps: readonly string[]): PrintableMathQuestionItem {
  return {
    id: "booklet-s1-example-1-1",
    questionNumber: 1,
    kind: "essay_algebra",
    branchBadgeAr: "الجبر",
    marks: 2,
    isWorkedExample: true,
    promptAr: "حل المعادلة التالية: $2x + 4 = 10$",
    modelAnswerAr: steps[steps.length - 1] ?? "",
    solutionStepsAr: steps,
  };
}

describe("Modern Editorial Solution Step Badges (خطوة 1، خطوة 2، الناتج النهائي)", () => {
  const palette = resolvePrintThemePalette("sky_editorial");

  it("1. Renders خطوة 1, خطوة 2, and الناتج النهائي for multi-step examples in Western and Eastern numerals", () => {
    const q = makeWorkedExample([
      "1. نطرح 4 من الطرفين: $2x = 6$",
      "خطوة 2: نقسم الطرفين على 2",
      "الناتج النهائي: $x = 3$",
    ]);

    const westernHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPairedSolutionStrip, {
        slots: [{ question: q, displayNumber: 1, isSolved: true }],
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, numeralMode: "western" },
        palette,
      })
    );
    expect(westernHtml).toContain("خطوة 1");
    expect(westernHtml).toContain("خطوة 2");
    expect(westernHtml).toContain("الناتج النهائي");
    expect(westernHtml).not.toContain("▪");
    expect(westernHtml).not.toContain("خطوة 2:");

    const easternHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPairedSolutionStrip, {
        slots: [{ question: q, displayNumber: 1, isSolved: true }],
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, numeralMode: "eastern" },
        palette,
      })
    );
    expect(easternHtml).toContain("خطوة ١");
    expect(easternHtml).toContain("خطوة ٢");
    expect(easternHtml).toContain("الناتج النهائي");
  });

  it("2. Continues step numbering accurately across page splits (head 1-2, tail 3-الناتج النهائي)", () => {
    const q = makeWorkedExample([
      "نرتب البيانات تصاعدياً",
      "نحدد القيمة الصغرى والعظمى",
      "نحسب الوسيط للقيم الوسطى",
      "الوسيط = 15",
    ]);

    const variants = buildEditorialGroupSplitVariants({
      id: "grp-1",
      kind: "editorial_question_group",
      span: "full",
      slots: [{ question: q, displayNumber: 1, isSolved: true }],
    });

    const splitAt2 = variants.find((v) => v.k === 2);
    expect(splitAt2).toBeDefined();
    if (!splitAt2 || splitAt2.head.kind !== "editorial_question_group" || splitAt2.tail.kind !== "editorial_question_group") {
      return;
    }

    const headHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPairedSolutionStrip, {
        slots: splitAt2.head.slots,
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, numeralMode: "western" },
        palette,
      })
    );
    expect(headHtml).toContain("خطوة 1");
    expect(headHtml).toContain("خطوة 2");
    expect(headHtml).not.toContain("الناتج النهائي");

    const tailHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPairedSolutionStrip, {
        slots: splitAt2.tail.slots,
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, numeralMode: "western" },
        palette,
        isContinuationTail: true,
      })
    );
    expect(tailHtml).toContain("خطوة 3");
    expect(tailHtml).toContain("الناتج النهائي");
    expect(tailHtml).not.toContain("خطوة 1");
  });

  it("3. Handles single-step final vs single-step procedural badges accurately", () => {
    const explicitFinalQ = makeWorkedExample(["الناتج النهائي: 12 سم"]);
    const finalHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPairedSolutionStrip, {
        slots: [{ question: explicitFinalQ, displayNumber: 2, isSolved: true }],
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
      })
    );
    expect(finalHtml).toContain("الناتج النهائي");
    expect(finalHtml).not.toContain("خطوة 1");

    const proceduralSingleQ = makeWorkedExample(["بالتعويض المباشر في القانون نجد أن الناتج هو 5"]);
    const procHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPairedSolutionStrip, {
        slots: [{ question: proceduralSingleQ, displayNumber: 3, isSolved: true }],
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
      })
    );
    expect(procHtml).toContain("خطوة 1");
  });

  it("4. Supports compact_bullets toggle in both Modern Editorial and Sovereign templates & restores numbered_badges cleanly", () => {
    const q = makeWorkedExample(["نجمع الحدود المتشابهة", "نقسم على المعامل", "الناتج النهائي: 4"]);
    const compactEditorialHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPairedSolutionStrip, {
        slots: [{ question: q, displayNumber: 1, isSolved: true }],
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, solutionStepsStyle: "compact_bullets" },
        palette,
      })
    );
    expect(compactEditorialHtml).toContain("▪");
    expect(compactEditorialHtml).not.toContain("خطوة 1");

    const compactSovereignHtml = renderToStaticMarkup(
      React.createElement(StructuredStepByStepSolutionBox, {
        item: q,
        palette,
        numeralMode: "western",
        notationLanguage: "english",
        solutionStepsStyle: "compact_bullets",
      })
    );
    expect(compactSovereignHtml).toContain("▪");
    expect(compactSovereignHtml).not.toContain("خطوة 1");
    expect(compactSovereignHtml).toContain("الناتج النهائي");
  });

  it("5. Renders unified خطوة 1 / خطوة 2 / الناتج النهائي badges in StudentNumberedSolutionStepsList and validates SSOT persistence", () => {
    const interactiveHtml = renderToStaticMarkup(
      React.createElement(StudentNumberedSolutionStepsList, {
        steps: ["1. نحسب الميل", "2. نعوض بالنقطة", "المعادلة هي ص = 2س + 1"],
        numeralMode: "eastern",
        notationLanguage: "arabic",
      })
    );
    expect(interactiveHtml).toContain("خطوة ١");
    expect(interactiveHtml).toContain("خطوة ٢");
    expect(interactiveHtml).toContain("الناتج النهائي");

    const store = new Map<string, string>([
      [
        "math_platform_pdf_print_settings_ssot_v4",
        JSON.stringify({ solutionStepsStyle: "compact_bullets" }),
      ],
    ]);
    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { localStorage: { getItem: (k: string) => store.get(k) ?? null } },
    });
    try {
      expect(loadPersistedPDFPrintSettingsSSOT().solutionStepsStyle).toBe("compact_bullets");
      store.set("math_platform_pdf_print_settings_ssot_v4", JSON.stringify({ solutionStepsStyle: "invalid" }));
      expect(loadPersistedPDFPrintSettingsSSOT().solutionStepsStyle).toBe("numbered_badges");
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, value: prevWindow });
    }
  });

  it("6. Preserves split ~headK and ~tailK solution slices inside ModernEditorialItemRenderer without duplicating steps", () => {
    const fullQ = makeWorkedExample([
      "الخطوة الأولى: نفرض العدد n",
      "الخطوة الثانية: نكون المعادلة",
      "الخطوة الثالثة: نوحد المقامات",
      "الخطوة الرابعة: نبسط المعادلة",
      "الخطوة الخامسة: نحلل المقدار",
      "8 أضلاع",
    ]);
    const variants = buildEditorialGroupSplitVariants({
      id: "grp-split",
      kind: "editorial_question_group",
      span: "full",
      slots: [{ question: fullQ, displayNumber: 20, isSolved: true }],
    });
    const splitAt1 = variants.find((v) => v.k === 1);
    expect(splitAt1).toBeDefined();
    if (!splitAt1) return;

    const headHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialItemRenderer, {
        item: splitAt1.head,
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, numeralMode: "western" },
        palette,
        identity: DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
        questions: [fullQ],
      })
    );
    expect(headHtml).toContain("خطوة 1");
    expect(headHtml).not.toContain("خطوة 2");
    expect(headHtml).not.toContain("الناتج النهائي");
    expect(headHtml).not.toContain("الخطوة الخامسة");

    const tailHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialItemRenderer, {
        item: splitAt1.tail,
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, numeralMode: "western" },
        palette,
        identity: DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
        questions: [fullQ],
      })
    );
    expect(tailHtml).toContain("تابع الحـــــــــل");
    expect(tailHtml).toContain("خطوة 2");
    expect(tailHtml).toContain("خطوة 5");
    expect(tailHtml).toContain("الناتج النهائي");
    expect(tailHtml).not.toContain("خطوة 1");
    expect(tailHtml).not.toContain("خطوة 6");
    expect(tailHtml.match(/الناتج النهائي/g)?.length).toBe(1);
  });

  it("7. Renders word-safe MCQ choices in grid-cols-2 when narrow and short numbers in grid-cols-4 when full width", () => {
    const wordChoicesQ: PrintableMathQuestionItem = {
      id: "hw-07-01",
      questionNumber: 13,
      kind: "mcq",
      branchBadgeAr: "الهندسة",
      marks: 1,
      promptAr: "ما المضلع المحدب الذي ليس له أقطار؟",
      mcqChoicesAr: ["السداسي", "الخماسي", "الرباعي", "المثلث"],
      correctMcqIndex: 3,
      modelAnswerAr: "المثلث",
    };
    const numericChoicesQ: PrintableMathQuestionItem = {
      id: "hw-08-01",
      questionNumber: 15,
      kind: "mcq",
      branchBadgeAr: "الهندسة",
      marks: 1,
      promptAr: "المضلع المحدب الذي عدد أقطاره يساوي عدد أضلاعه له ..... أضلاع.",
      mcqChoicesAr: ["5", "4", "6", "7"],
      correctMcqIndex: 0,
      modelAnswerAr: "5",
    };
    const wordHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialMcqRow, {
        question: wordChoicesQ,
        displayQuestionNumber: 13,
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, numeralMode: "western" },
        palette,
        isInsideNarrowHalfColumn: true,
      })
    );
    const numHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialMcqRow, {
        question: numericChoicesQ,
        displayQuestionNumber: 15,
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, numeralMode: "western" },
        palette,
      })
    );
    expect(wordHtml).toContain("grid-cols-2");
    expect(numHtml).toContain("grid-cols-4");
  });

  it("8. Unifies word-safe MCQ grid across CompactTextbookMcqRow (reviews/worksheets) and mobile electronic exams", () => {
    const reviewWordQ: PrintableMathQuestionItem = {
      id: "rev-07-01",
      questionNumber: 1,
      kind: "mcq",
      branchBadgeAr: "الهندسة",
      marks: 1,
      promptAr: "ما المضلع المحدب الذي ليس له أقطار؟",
      mcqChoicesAr: ["السداسي", "الخماسي", "الرباعي", "المثلث"],
      correctMcqIndex: 3,
      modelAnswerAr: "المثلث",
    };

    const compactNarrowHtml = renderToStaticMarkup(
      React.createElement(CompactTextbookMcqRow, {
        question: reviewWordQ,
        displayQuestionNumber: 1,
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
        isInsideNarrowHalfColumn: true,
      })
    );
    expect(compactNarrowHtml).toContain("grid-cols-2");
    expect(compactNarrowHtml).not.toContain("grid-cols-4");

    expect(resolveMobileExamMcqGridClass(["5", "4", "6", "7"])).toBe("grid-cols-2 gap-2.5");
    expect(resolveMobileExamMcqGridClass(["السداسي", "الخماسي", "الرباعي", "المثلث"])).toBe(
      "grid-cols-1 sm:grid-cols-2 gap-2.5"
    );
    expect(
      resolveMobileExamMcqGridClass([
        "مجموع قياسات الزوايا الداخلة يساوي مثلي الخارجة",
        "قياس الزاوية الخارجة للمنتظم يساوي نصف الداخلة",
        "عدد أقطار الخماسي يساوي عدد أضلاع السداسي",
        "لا يمكن تحديد العلاقة من المعطيات",
      ])
    ).toBe("grid-cols-1 gap-2.5");
  });
});
