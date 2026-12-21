/**
 * @file area-model-solution-and-print-guard-regression.test.ts
 * @description اختبارات الانحدار الشاملة للتحسينات الثلاثة:
 * (1) رسم نموذج مساحة المستطيل تلقائياً داخل بطاقة الحل فقط (ضرب وقسمة وأعداد عشرية ومسائل لفظية) دون تسريبه لورقة الطالب.
 * (2) تخصيص العرض الكامل (tier 1) لأسئلة المقال التي تطلب من الطالب رسم نموذج مساحة المستطيل.
 * (3) تعطيل زر الطباعة برسالة انتظار أثناء إعادة تجهيز الصفحات والإجابات.
 */

import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { mergeFinalReviewThreeStagesToPrintableItems } from "../ingestion/notebooklm-final-review-parser";
import { synthesizeAreaModelSolutionSvg } from "../geometry-engine/arithmetic-area-model/area-model-solution-svg-synthesizer";
import { SolutionCartesianGraphBox } from "./solution-cartesian-graph-box";
import { classifyEditorialSlotTier } from "./modern-editorial-adaptive-columns-solver";
import PDFPreviewTopActionBar from "@/features/pdf-preview-controls/pdf-preview-top-action-bar";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";

describe("Area Model Solution SVG Synthesizer, Full-Width Student Space & Print Busy Guard", () => {
  it("synthesizes Area Model SVGs ONLY inside solutionRawSvgMarkup for Grade 5 essays #18, #22, #24, and #28 with zero leak on student prompts", () => {
    const stage1 = String.raw`#1 إذا كان ناتج الضرب باستخدام نموذج مساحة المستطيل يعبر عنه بالتعبير: \((58 \times 3) + (58 \times 50) + (58 \times 400)\)، فإن مسألة الضرب هي \(58 \times\) ........ .
(أ) \(354\)
(ب) \(345\)
(جـ) \(543\)
(د) \(453\)
الإجابة الصحيحة: (د) \(453\)`;

    const stage2 = String.raw`#1 أوجد حاصل ضرب \(26 \times 23\) باستخدام نموذج مساحة المستطيل.

#2 استخدم خاصية التوزيع في إيجاد حاصل ضرب \(28 \times 39\).

#3 أوجد خارج قسمة \(405 \div 15\) باستخدام نموذج مساحة المستطيل.

#4 وزّع مؤمن مبلغ \(10,800\) جنيه على \(25\) أسرة بالتساوي. احسب نصيب كل أسرة باستخدام نموذج مساحة المستطيل.

#5 استخدم نموذج مساحة المستطيل لإيجاد ناتج ضرب \(6.2 \times 0.38\).`;

    const stage3 = String.raw`حل السؤال #1:
خطوات الحل:
- تحليل العددين: \(26 = 20 + 6\)، و\(23 = 20 + 3\)
- جمع النواتج الجزئية: \(400 + 120 + 60 + 18 = 598\)
الناتج النهائي: \(598\)

حل السؤال #2:
خطوات الحل:
- تطبيق التوزيع: \((28 \times 40) - (28 \times 1) = 1,120 - 28 = 1,092\)
الناتج النهائي: \(1,092\)

حل السؤال #3:
خطوات الحل:
- طرح \(15 \times 20 = 300\) ثم \(15 \times 7 = 105\)
الناتج النهائي: \(27\)

حل السؤال #4:
خطوات الحل:
- طرح \(25 \times 400 = 10,000\) ثم \(25 \times 30 = 750\) ثم \(25 \times 2 = 50\)
الناتج النهائي: \(432\) جنيهًا

حل السؤال #5:
خطوات الحل:
- تحليل العددين: \(6.2 = 6 + 0.2\)، و\(0.38 = 0.3 + 0.08\)
- جمع النواتج الجزئية: \(1.8 + 0.48 + 0.06 + 0.016 = 2.356\)
الناتج النهائي: \(2.356\)`;

    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: stage1,
      stage2Raw: stage2,
      stage3Raw: stage3,
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات",
      titleArabic: "مراجعة ليلة الامتحان",
      gradeId: "prim-5",
      numeralMode: "western",
      notationLanguage: "english",
    });

    const mcq = items[0];
    expect(mcq.kind).toBe("mcq");
    expect(mcq.rawSvgMarkup).toBeUndefined();
    expect(mcq.solutionRawSvgMarkup).toBeUndefined();

    const e18 = items[1]; // 26 x 23
    expect(e18.rawSvgMarkup).toBeUndefined();
    expect(e18.solutionRawSvgMarkup).toContain('data-area-model-svg="true"');
    expect(e18.solutionRawSvgMarkup).toContain(">400<");
    expect(e18.solutionRawSvgMarkup).toContain(">120<");
    expect(e18.solutionRawSvgMarkup).toContain(">60<");
    expect(e18.solutionRawSvgMarkup).toContain(">18<");

    const e19 = items[2]; // distributive only — no area model!
    expect(e19.rawSvgMarkup).toBeUndefined();
    expect(e19.solutionRawSvgMarkup).toBeUndefined();

    const e22 = items[3]; // 405 ÷ 15
    expect(e22.rawSvgMarkup).toBeUndefined();
    expect(e22.solutionRawSvgMarkup).toContain('data-area-model-svg="true"');
    expect(e22.solutionRawSvgMarkup).toContain(">15<");
    expect(e22.solutionRawSvgMarkup).toContain(">20<");
    expect(e22.solutionRawSvgMarkup).toContain(">7<");
    expect(e22.solutionRawSvgMarkup).toContain(">405<");
    expect(e22.solutionRawSvgMarkup).toContain("− 300");
    expect(e22.solutionRawSvgMarkup).toContain("− 105");

    const e24 = items[4]; // 10,800 ÷ 25 word problem
    expect(e24.rawSvgMarkup).toBeUndefined();
    expect(e24.solutionRawSvgMarkup).toContain('data-area-model-svg="true"');
    expect(e24.solutionRawSvgMarkup).toContain(">25<");
    expect(e24.solutionRawSvgMarkup).toContain(">400<");
    expect(e24.solutionRawSvgMarkup).toContain(">30<");
    expect(e24.solutionRawSvgMarkup).toContain(">2<");
    expect(e24.solutionRawSvgMarkup).toContain(">10800<");

    const e28 = items[5]; // 6.2 x 0.38 decimal
    expect(e28.rawSvgMarkup).toBeUndefined();
    expect(e28.solutionRawSvgMarkup).toContain('data-area-model-svg="true"');
    expect(e28.solutionRawSvgMarkup).toContain(">1.8<");
    expect(e28.solutionRawSvgMarkup).toContain(">0.48<");
    expect(e28.solutionRawSvgMarkup).toContain(">0.06<");
    expect(e28.solutionRawSvgMarkup).toContain(">0.016<");
  });

  it("handles unseen future Grade 4-6 cases and respects all safety guards", () => {
    const divRem = synthesizeAreaModelSolutionSvg({
      promptText: "استخدم نموذج مساحة المستطيل لإيجاد خارج قسمة والباقي: $485 \\div 12$.",
      solutionSteps: ["485 - 480 = 5"],
    });
    expect(divRem).toContain('data-area-model-svg="true"');
    expect(divRem).toContain("باقي 5");

    const mul3x1 = synthesizeAreaModelSolutionSvg({
      promptText: "أوجد ناتج $345 \\times 7$ باستخدام نموذج مساحة المستطيل.",
      solutionSteps: ["2100 + 280 + 35 = 2415"],
    });
    expect(mul3x1).toContain('data-area-model-svg="true"');
    expect(mul3x1).toContain(">2100<");
    expect(mul3x1).toContain(">280<");
    expect(mul3x1).toContain(">35<");

    const mulDec = synthesizeAreaModelSolutionSvg({
      promptText: "استخدم نموذج مساحة المستطيل لإيجاد حاصل ضرب الكسرين العشريين: $2.4 \\times 1.6$.",
      solutionSteps: ["2 + 1.2 + 0.4 + 0.24 = 3.84"],
    });
    expect(mulDec).toContain('data-area-model-svg="true"');
    expect(mulDec).toContain(">0.24<");

    // الحراس: لا يُنشأ رسم بدون حل أو لسؤال اختر أو لسؤال به رسم مسبق أو تحليل أخطاء
    expect(
      synthesizeAreaModelSolutionSvg({
        promptText: "أوجد حاصل ضرب $26 \\times 23$ باستخدام نموذج مساحة المستطيل.",
      })
    ).toBeNull();
    expect(
      synthesizeAreaModelSolutionSvg({
        promptText: "أوجد حاصل ضرب $26 \\times 23$ باستخدام نموذج مساحة المستطيل.",
        solutionSteps: ["598"],
        isMcq: true,
      })
    ).toBeNull();
    expect(
      synthesizeAreaModelSolutionSvg({
        promptText: "في نموذج مساحة المستطيل المقابل لعملية الضرب $26 \\times 23$",
        solutionSteps: ["598"],
      })
    ).toBeNull();
    expect(
      synthesizeAreaModelSolutionSvg({
        promptText: "حلل الأخطاء في نموذج مساحة المستطيل لإيجاد ناتج $320 \\times 56$.",
        solutionSteps: ["17920"],
      })
    ).toBeNull();
  });

  it("renders Area Model caption and converts digits dynamically to Eastern mode in SolutionCartesianGraphBox", () => {
    const svg = synthesizeAreaModelSolutionSvg({
      promptText: "أوجد حاصل ضرب $26 \\times 23$ باستخدام نموذج مساحة المستطيل.",
      solutionSteps: ["598"],
    })!;

    const easternHtml = renderToStaticMarkup(
      React.createElement(SolutionCartesianGraphBox, {
        solutionRawSvgMarkup: svg,
        numeralMode: "eastern",
      })
    );
    expect(easternHtml).toContain("نموذج مساحة المستطيل النموذجي");
    expect(easternHtml).toContain(">٢٠<");
    expect(easternHtml).toContain(">٤٠٠<");
    expect(easternHtml).not.toContain(">400<");
  });

  it("assigns full-width tier 1 to student area-model drawing essays", () => {
    const q18: PrintableMathQuestionItem = {
      id: "rev-essay-18",
      questionNumber: 18,
      kind: "essay_algebra",
      branchBadgeAr: "الأعداد",
      marks: 3,
      promptAr: "أوجد حاصل ضرب $26 \\times 23$ باستخدام نموذج مساحة المستطيل.",
      modelAnswerAr: "598",
    };
    expect(classifyEditorialSlotTier(q18, false, "ed-pr")).toBe(1);
  });

  it("disables the Print button with waiting message during layout sweeping", () => {
    const busyHtml = renderToStaticMarkup(
      React.createElement(PDFPreviewTopActionBar, {
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, answerVisibilityMode: "questions_with_answers" },
        isToolsOpen: false,
        driveFeedback: null,
        isLayoutSweeping: true,
        onUpdateSettings: () => {},
        onPrintNow: () => {},
        onSaveToDrive: () => {},
        onToggleTools: () => {},
      })
    );
    expect(busyHtml).toContain("disabled");
    expect(busyHtml).toContain("جارٍ تجهيز الصفحات والإجابات...");

    const readyHtml = renderToStaticMarkup(
      React.createElement(PDFPreviewTopActionBar, {
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, answerVisibilityMode: "questions_with_answers" },
        isToolsOpen: false,
        driveFeedback: null,
        isLayoutSweeping: false,
        onUpdateSettings: () => {},
        onPrintNow: () => {},
        onSaveToDrive: () => {},
        onToggleTools: () => {},
      })
    );
    expect(readyHtml).not.toContain("disabled=");
    expect(readyHtml).toContain("طباعة / تصدير A4 PDF");
  });
});
