/**
 * @file grade3-audit-and-perf-fixes-regression.test.ts
 * @description اختبارات الانحدار الشاملة لجولة مراجعة الصف الثالث الابتدائي وتحسين الأداء:
 * 1) عاكس الأرقام المشرقية مع رموز المقارنة (`□`, `\square`, `○`, `\bigcirc`) دون كسر `8 × □ = 72`.
 * 2) منع إضافة عمود «المجموع» أو عنوان «جدول التوزيع التكراري» للجداول ثنائية البُعد أو عند سؤال الطالب عن المجموع.
 * 3) اتساع أرقام ساعة الإيقاف التناظرية بلا أي تداخل (`>= 17px` بين الأرقام المتجاورة).
 * 4) عدم قص كلمة «التكرار» على المحور الرأسي في رسومات الأعمدة البيانية.
 * 5) تكبير خط الأعداد الكبيرة وتمييزه للعرض الكامل (`data-wide-number-line="true"`).
 * 6) الحفاظ على حروف `(أ) (ب) (جـ)` للفروع الثلاثة وعنوان قسم إجابات المقالي بدون «ثانياً» أو «والبرهان» للاِبتدائي.
 * 7) منع ترك سؤال محلول بلا خطوات (`k=0`) أسفل الصفحة.
 */

import { describe, expect, it } from "vitest";
import { reverseLatexForEasternRtl } from "../math-text/math-eastern-rtl-expression-reverser";
import { buildStructuredStatisticsFigure } from "../structured-figures/structured-statistics-figure-builder";
import { renderMathStopwatchTimerSvg } from "../geometry-engine/elementary-visuals/math-stopwatch-timer-svg-builder";
import { buildGrade6BarChartSvgMarkup } from "../statistics-engine/primary-grade6-bar-chart-svg-builder";
import { renderMathLargeNumberLineArrowsSvg } from "../geometry-engine/elementary-visuals/math-large-number-line-arrows-svg-builder";
import {
  classifyEditorialSlotTier,
  extractInlineThreeSubItems,
} from "./modern-editorial-adaptive-columns-solver";
import { buildModernEditorialFlowItems } from "./modern-editorial-flow-builder";
import { buildEditorialGroupSplitVariants } from "./editorial-group-solution-splitter";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";

const mkQ = (overrides: Partial<PrintableMathQuestionItem> & { id: string }): PrintableMathQuestionItem => ({
  questionNumber: 1,
  branchBadgeAr: "رياضيات ٣ب",
  kind: "essay_algebra",
  promptAr: "احسب ناتج الجمع",
  modelAnswerAr: "٥",
  marks: 1,
  answerLinesCount: 2,
  ...overrides,
});

describe("Grade 3 Audit & Performance Fixes Regression", () => {
  it("reverses comparison expressions around \\square / □ / \\bigcirc properly without breaking multiplication unknowns", () => {
    expect(reverseLatexForEasternRtl("700000 - 500000 \\quad \\square \\quad 200000")).toBe(
      "200000 \\quad \\square \\quad 500000 - 700000"
    );
    expect(reverseLatexForEasternRtl("500 + 300 \\quad \\bigcirc \\quad 900 - 100")).toBe(
      "100 - 900 \\quad \\bigcirc \\quad 300 + 500"
    );
    expect(reverseLatexForEasternRtl("8 \\times \\square = 72")).toBe("72 = \\square \\times 8");
  });

  it("omits auto Total column and uses 'جدول البيانات' for 2-way cross tables & sum-asked prompts while keeping classic 2-col freq tables", () => {
    const crossTable = buildStructuredStatisticsFigure(
      {
        template: "frequency_table",
        headers: ["المكان", "أبريل", "مايو", "يونيو"],
        rows: [
          ["الملعب", 8, 9, 7],
          ["صالة الألعاب", 10, 4, 2],
          ["الفصل", 12, 3, 16],
          ["الممر", 6, 14, 10],
        ],
      },
      "tbl-29",
      "arabic",
      "eastern",
      "كم مجموع التلاميذ الذين أصيبوا في شهر يونيو؟"
    );
    expect(crossTable?.rawSvgMarkup).toContain("جدول البيانات");
    expect(crossTable?.rawSvgMarkup).not.toContain("جدول التوزيع التكراري");
    expect(crossTable?.rawSvgMarkup).not.toContain(">المجموع<");
    expect(crossTable?.rawSvgMarkup).not.toContain(">٣٥<");

    const sumAsked2Col = buildStructuredStatisticsFigure(
      {
        template: "frequency_table",
        headers: ["النوع", "العدد"],
        rows: [
          ["تفاح", 8],
          ["موز", 10],
        ],
      },
      "tbl-sum",
      "arabic",
      "eastern",
      "ما مجموع الفاكهة التي يفضلها التلاميذ؟"
    );
    expect(sumAsked2Col?.rawSvgMarkup).not.toContain(">المجموع<");

    const classicPrepFreq = buildStructuredStatisticsFigure(
      {
        template: "frequency_table",
        headers: ["المجموعات", "التكرار"],
        rows: [
          ["10-", 4],
          ["20-", 6],
        ],
      },
      "tbl-prep3",
      "english",
      "western",
      "احسب الوسط الحسابي والانحراف المعياري للبيانات التالية."
    );
    expect(classicPrepFreq?.rawSvgMarkup).toContain("جدول التوزيع التكراري");
    expect(classicPrepFreq?.rawSvgMarkup).toContain(">المجموع<");
  });

  it("renders analog stopwatch with spacious non-overlapping 5-second labels around the entire dial", () => {
    const svg = renderMathStopwatchTimerSvg({ mode: "analog", seconds: 35 }, "eastern");
    expect(svg).toContain('viewBox="0 0 156 144"');
    const coords = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>[٠-٩]+<\/text>/g)].map((m) => ({
      x: Number(m[1]),
      y: Number(m[2]),
    }));
    expect(coords).toHaveLength(12);
    let minDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
      for (let j = i + 1; j < coords.length; j++) {
        const d = Math.hypot(coords[i].x - coords[j].x, coords[i].y - coords[j].y);
        if (d < minDist) minDist = d;
      }
    }
    expect(minDist).toBeGreaterThanOrEqual(17);
  });

  it("centers bar chart Y-axis label safely inside the SVG canvas so 'التكرار' is never clipped", () => {
    const svg = buildGrade6BarChartSvgMarkup({
      titleArabic: "الفاكهة المفضلة",
      xLabelArabic: "الفئات",
      yLabelArabic: "التكرار",
      bars: [
        { categoryLabel: "برتقال", frequency: 10 },
        { categoryLabel: "تفاح", frequency: 8 },
      ],
    });
    expect(svg).toContain('<text x="50" y="31" direction="rtl" unicode-bidi="embed" text-anchor="middle"');
  });

  it("enlarges large_number_line_arrows SVG and marks it full-width for editorial layout", () => {
    const svg = renderMathLargeNumberLineArrowsSvg(
      { start: 70000, end: 110000, ticksCount: 8, pointers: [{ label: "(أ)", tickIndex: 2 }] },
      "eastern"
    );
    expect(svg).toContain('data-wide-number-line="true"');
    expect(svg).toContain('font-size="13.5"');
    expect(svg).toContain('x="34"');

    const tier = classifyEditorialSlotTier(
      mkQ({ id: "nl-41", rawSvgMarkup: svg, promptAr: "اكتب العدد" }),
      false,
      "ed-q"
    );
    expect(tier).toBe(1);
  });

  it("preserves (أ)(ب)(جـ) labelStyle for 3 inline sub-items vs numeric 1)2)3)", () => {
    const alpha = extractInlineThreeSubItems("أوجد ناتج كل مما يأتي: (أ) $254 \\times 10$ (ب) $49 \\times 100$ (جـ) $3070 \\div 10$");
    expect(alpha?.labelStyle).toBe("arabic_letters");
    const num = extractInlineThreeSubItems("أوجد ناتج كل مما يأتي: 1) $2+3$ 2) $4+5$ 3) $6+7$");
    expect(num?.labelStyle).toBe("numbers");
  });

  it("omits 'ثانياً:' and 'والبرهان' on primary answer booklet when no MCQ explanation section exists", () => {
    const flow = buildModernEditorialFlowItems({
      questions: [
        mkQ({
          id: "m1",
          kind: "mcq",
          mcqChoicesAr: ["4", "7", "11", "28"],
          correctMcqIndex: 1,
          modelAnswerAr: "(ب) 7",
        }),
        mkQ({
          id: "e1",
          questionNumber: 1,
          promptAr: "احسب خارج قسمة $29 \\div 5$ والباقي.",
          solutionStepsAr: ["$5 \\times 5 = 25$", "الناتج النهائي: $5$ والباقي $4$"],
        }),
      ],
      includeAnswerKey: true,
      includeAccreditation: false,
      answerVisibilityMode: "questions_with_answers",
    });
    const ribbon = flow.items.find((it) => it.id === "ed-ans-essay-ribbon");
    expect(ribbon?.kind).toBe("editorial_ribbon_banner");
    if (ribbon?.kind === "editorial_ribbon_banner") {
      expect(ribbon.titleArabic).toBe("شرح وإجابات الأسئلة المقالية");
      expect(ribbon.titleArabic).not.toContain("ثانياً");
      expect(ribbon.titleArabic).not.toContain("البرهان");
    }
  });

  it("never emits a 0-step orphan split variant (k=0) for solved questions with diagrams", () => {
    const variants = buildEditorialGroupSplitVariants({
      id: "grp-sw-11",
      kind: "editorial_question_group",
      span: "full",
      slots: [
        {
          question: mkQ({
            id: "sw-11",
            promptAr: "كم ثانية تظهرها ساعة الإيقاف؟",
            rawSvgMarkup: "<svg></svg>",
            solutionStepsAr: ["الساعة تظهر 45 ثانية", "95 ثانية = 1 دقيقة و35 ثانية"],
          }),
          displayNumber: 11,
          isSolved: true,
        },
      ],
    });
    expect(variants.some((v) => v.k === 0)).toBe(false);
    expect(variants[0]?.k).toBe(1);
  });
});
