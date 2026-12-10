import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { renderQuestionFigureSvg } from "../pdf-layout-engine/question-figure-svg-renderer";
import { enforceSvgMobileLegibilityFontFloor } from "../pdf-layout-engine/svg-mobile-legibility-font-floor";
import { buildEditorialGroupSplitVariants } from "../pdf-layout-engine/editorial-group-solution-splitter";
import SafeKaTeXBiDiMathRenderer from "../math-renderer/safe-katex-bidi-math-renderer";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import {
  isLongDivisionEssayPrompt,
  isStudentNumberLineDrawingPrompt,
  resolveMinimumAlgorithmAnswerLines,
} from "../pdf-layout-engine/long-division-and-algorithm-space-detector";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";

describe("Grade 6 Units 1-3 Real Output Regression (Venn Mobile Legibility, SVG Font Floor, Orphaned Final Result Split, BiDi Signs, Divisibility vs Number Line Space)", () => {
  it("1. Renders Venn diagrams with large readable mobile fonts, tight canvas, and LTR number ordering", () => {
    const vennRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"venn_diagram","setsCount":2,"relation":"intersecting","setLabels":["A","B"],"shade":"intersection","regions":{"leftOnly":"2","both":"3, 5","rightOnly":"2, 2"}}]`,
      figureId: "g6_venn_13",
      notationLanguage: "english",
    });

    expect(vennRes.handled).toBe(true);
    const renderedSvg = renderQuestionFigureSvg({ rawSvgMarkup: vennRes.rawSvgMarkup }, {});
    expect(renderedSvg).toBeTruthy();
    expect(renderedSvg).toContain('dir="ltr"');
    expect(renderedSvg).toContain('direction="ltr" unicode-bidi="isolate"');
    expect(renderedSvg).toContain("3, 5");
    expect(renderedSvg).toContain("2, 2");
    expect(renderedSvg).toContain('viewBox="0 0 248 152"');

    const fontSizes = Array.from((renderedSvg ?? "").matchAll(/font-size="([\d.]+)"/g)).map((m) =>
      Number(m[1])
    );
    expect(fontSizes.length).toBeGreaterThan(0);
    expect(Math.min(...fontSizes)).toBeGreaterThanOrEqual(13);
  });

  it("2. Enforces system-wide mobile legibility font floor across small-font SVGs while preserving axis furniture", () => {
    const sampleSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">' +
      '<text x="40" y="50" font-size="7.5">12</text>' +
      '<text x="80" y="90" style="font-size:8px">45</text>' +
      '<text data-furniture="1" x="10" y="170" font-size="6.4">0</text>' +
      "</svg>";

    const floored = enforceSvgMobileLegibilityFontFloor(sampleSvg);
    expect(floored).toContain('<svg dir="ltr"');
    expect(floored).toContain('font-size="13.4"');
    expect(floored).toContain('style="font-size:13.4px"');
    expect(floored).toContain('data-furniture="1" x="10" y="170" font-size="6.4"');

    const renderedViaPipeline = renderQuestionFigureSvg({ rawSvgMarkup: sampleSvg }, {});
    expect(renderedViaPipeline).toContain('font-size="13.4"');
  });

  it("3. Never splits an editorial solution group so that only the final-answer step is stranded on the next page", () => {
    const makeThreeStepQuestion = (num: number): PrintableMathQuestionItem => ({
      id: `g6-sol-${num}`,
      questionNumber: num,
      kind: "essay_algebra",
      branchBadgeAr: "الأعداد",
      marks: 2,
      promptAr: `أوجد قيمة التعبير في السؤال ${num}`,
      solutionStepsAr: [
        "نحسب القيمة داخل القيمة المطلقة $-|-7| = -7$",
        "نجمع $|5| + |-10| = 5 + 10 = 15$",
        "الناتج النهائي: المعكوس الجمعي = $7$، وقيمة المجموع $= 15$",
      ],
      modelAnswerAr: "7 و 15",
    });

    const variants = buildEditorialGroupSplitVariants({
      id: "grp-g6-41-42",
      kind: "editorial_question_group",
      span: "full",
      slots: [
        { question: makeThreeStepQuestion(41), displayNumber: 41, isSolved: true },
        { question: makeThreeStepQuestion(42), displayNumber: 42, isSolved: true },
      ],
    });

    // For a 3-step solution: k=1 (1 head step, 2 tail steps) is allowed, k=2 (2 head, 1 orphaned tail step) is forbidden!
    expect(variants.some((v) => v.k === 1)).toBe(true);
    expect(variants.some((v) => v.k === 2)).toBe(false);
  });

  it("4. Keeps trailing Arabic word glued to '= 15' and prevents '+ 7' from splitting after definitional cues", () => {
    const eqHtml = renderToStaticMarkup(
      React.createElement(SafeKaTeXBiDiMathRenderer, {
        text: "المعكوس الجمعي = $7$، وقيمة المجموع $= 15$",
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(eqHtml).toMatch(/inline-block whitespace-nowrap[^>]*>.*المجموع.*=/);

    const mixedUnaryCanonical = canonicalizeMathText("ثلاثة أمثال العدد $w$ تعني $3w$، ومضافًا إليه $7$ $تعني + 7$");
    expect(mixedUnaryCanonical).toContain("تعني $+ 7$");
    expect(mixedUnaryCanonical).not.toContain("تعني + $7$");

    // Binary Arabic expression addition outside definitional cues remains intact
    const binaryCanonical = canonicalizeMathText("$32 جزءًا من ألف + 14 جزءًا من مائة$");
    expect(binaryCanonical).toContain("ألف + $14$");
  });

  it("5. Distinguishes single-digit divisibility essays from multi-digit long division and gives number-line drawing 4 answer lines", () => {
    // Divisibility word problems with single-digit divisors (Grade 6 Unit 1) should NOT get 6 lines
    expect(
      isLongDivisionEssayPrompt("يرغب بنك الطعام في توزيع 116 كرتونة طعام، فهل يمكنه توزيعها على 4 قرى بالتساوي؟ وضح سبب إجابتك.")
    ).toBe(false);
    expect(
      isLongDivisionEssayPrompt("قامت إحدى المدارس باصطحاب 254 طالبًا، فهل يمكن توزيع الطلاب بالتساوي على 5 أتوبيسات؟")
    ).toBe(false);
    expect(
      isLongDivisionEssayPrompt("هل يمكن توزيع العدد 52 على 6 تلاميذ بالتساوي؟ أوجد الناتج والباقي إن وجد.")
    ).toBe(false);

    // Multi-digit division word problems (Grade 5 Unit 4) STILL get 6 lines
    expect(
      isLongDivisionEssayPrompt("مدرسة بها $2,142$ طالبًا، أرادت إدارة المدرسة تقسيمهم إلى $34$ صفًا دراسيًا بالتساوي.")
    ).toBe(true);

    // Number-line drawing prompt (Grade 6 Q26) gets 4 lines when no figure is attached
    const numLinePrompt = "ارسم خط الأعداد، ثم حدد الأعداد: $4$ ، $-3$ ، $2$ ، $-1$ ، $0$ عليه، ثم رتبها تصاعديًا.";
    expect(isStudentNumberLineDrawingPrompt(numLinePrompt, false)).toBe(true);
    expect(isStudentNumberLineDrawingPrompt(numLinePrompt, true)).toBe(false);
    expect(
      resolveMinimumAlgorithmAnswerLines({
        id: "g6-q26",
        questionNumber: 26,
        kind: "essay_algebra",
        branchBadgeAr: "الأعداد",
        marks: 2,
        promptAr: numLinePrompt,
        modelAnswerAr: "-3, -1, 0, 2, 4",
      })
    ).toBe(4);
  });
});
