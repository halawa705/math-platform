import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { buildStandardDocumentTitleSSOT } from "../ssot/curriculum-document-title-builder";
import { synthesizeQuadraticCurveFromPrompt } from "../geometry-engine/graph-compositor/quadratic-curve-prompt-synthesizer";
import { projectCartesianGraphToSVGMarkup } from "../geometry-engine/graph-compositor/graph-svg-projector";
import { extractExamQuestionDiagrams } from "./exam-question-diagram-extractor";
import { extractInlineThreeSubItems } from "../pdf-layout-engine/modern-editorial-adaptive-columns-solver";
import { splitProseByEditorialQuestionKeywords } from "../pdf-layout-engine/editorial-question-red-keywords-ssot";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import {
  resolvePrintThemePalette,
  type PrintableMathQuestionItem,
} from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { OfficialMcqAnswerKeySummaryTable } from "../pdf-layout-engine/official-mcq-answer-key-summary-table";
import { ModernEditorialMcqRow } from "../pdf-layout-engine/modern-editorial-mcq-row";

describe("Prep-3 Algebra Unit-2 Review — System-Wide Regression", () => {
  it("1. ejects Arabic commas/semicolons out of top-level math atoms so multi-part RTL answers stay in right-to-left order", () => {
    const out = canonicalizeMathText(
      String.raw`\(\text{القيمة} = 1\text{، } \text{رأس المنحنى} = (0, 1)\)`
    );
    expect(out).not.toMatch(/\\text\{[،؛]\}/);
    expect(out).toContain("،");
    const setOut = canonicalizeMathText(String.raw`\(x \in \{6, -6\}\)`);
    expect(setOut).toContain("\\{6, -6\\}");
  });

  it("2. splits set membership relations (\\in, \\notin, \\subset) cleanly around Arabic text", () => {
    const out = canonicalizeMathText(String.raw`\(5 \notin \text{المجال}\)`);
    expect(out).toContain("∉");
    expect(out).toContain("$5$");
    expect(out).toContain("المجال");
    expect(out.indexOf("5")).toBeLessThan(out.indexOf("∉"));
    expect(out.indexOf("∉")).toBeLessThan(out.indexOf("المجال"));
  });

  it("3. renders parenthetical equations like (t = 11) cleanly without dangling reversed parentheses", () => {
    const html = renderToStaticMarkup(
      React.createElement(SafeKaTeXBiDiMathRenderer, {
        text: "بالتعويض عند ( \\(t = 11\\) ) نجد الناتج.",
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(html).not.toContain("( (");
    expect(html).toContain("<bdi");
  });

  it("4. does not stamp Unit 1 title onto Unit 2 standalone review document titles", () => {
    const title = buildStandardDocumentTitleSSOT({
      gradeId: "prep-3",
      unitTitleInput: "",
      lessonTitleInput: "الوحدة 2 (الجبر) كاملة",
      omitLessonOrder: true,
    });
    expect(title).toContain("الوحدة 2 (الجبر) كاملة");
    expect(title).not.toContain("الأعداد والعمليات عليها");
  });

  it("5. synthesizes parabola & triangle ABC SVG for Prep-3 curve questions without leaking coordinates", () => {
    const prompt =
      "في الشكل المقابل يمثل منحنى الدالة التربيعية \\(f(x) = 4 - x^2\\) حيث المثلث أ ب جـ متساوي الساقين، أوجد مساحة المثلث أ ب جـ.";
    const spec = synthesizeQuadraticCurveFromPrompt(prompt);
    expect(spec).toBeDefined();
    expect(spec?.hideGridTicks).toBe(true);
    expect(spec?.polygons?.length).toBe(1);
    expect(spec?.points.every((p) => p.hideCoordinates === true)).toBe(true);

    const svg = projectCartesianGraphToSVGMarkup(spec!, {
      numeralMode: "western",
      notationLanguage: "arabic",
    });
    expect(svg).toContain("<polygon");
    expect(svg).toContain("<polyline");
    expect(svg).not.toContain("(0,4)");
    expect(svg).not.toContain("(-2,0)");

    const extracted = extractExamQuestionDiagrams({
      block: prompt,
      basePrompt: prompt,
      rawDrawing: "",
      branchId: "algebra",
      lessonId: "prep3_u2_review",
      lessonTitleArabic: "الوحدة 2 (الجبر) كاملة",
      orderNumber: 8,
      gradeId: "prep-3",
    });
    expect(extracted.graphSpec).toBeDefined();
  });

  it("6 & 7. strips trailing commas from 3-subitem columns, protects answer-key wrap, and expands compound MCQ choices", () => {
    const extracted = extractInlineThreeSubItems(
      "أوجد مجال كل مما يأتي: (1) f(x) = 1/x، (2) g(x) = 2/(x-1)، (3) h(x) = 3"
    );
    expect(extracted?.subItemsAr[0]).not.toMatch(/[،,.]$/);
    expect(extracted?.subItemsAr[1]).not.toMatch(/[،,.]$/);

    const palette = resolvePrintThemePalette("sky_editorial");
    const sampleQuestion: PrintableMathQuestionItem = {
      id: "q29",
      questionNumber: 29,
      kind: "mcq",
      branchBadgeAr: "جبر",
      marks: 1,
      promptAr: "مجال المعكوس الجمعي للدالة:",
      mcqChoicesAr: [
        String.raw`\(\mathbb{R} - \{2\}\)`,
        String.raw`\(\mathbb{R} - \{-2\}\)`,
        String.raw`\(\mathbb{R} - \{2, -2\}\)`,
        String.raw`\(\mathbb{R}\)`,
      ],
      correctMcqIndex: 2,
      modelAnswerAr: String.raw`\(\mathbb{R} - \{2, -2\}\)`,
    };

    const mcqHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialMcqRow, {
        question: sampleQuestion,
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
      })
    );
    expect(mcqHtml).toContain("grid-cols-2");

    const keyHtml = renderToStaticMarkup(
      React.createElement(OfficialMcqAnswerKeySummaryTable, {
        questions: [sampleQuestion],
        palette,
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(keyHtml).toContain('data-no-math-wrap="true"');
  });

  it("8. highlights ما رأس، ضع، فبين هل، فاكتب properly without swallowing inner keywords", () => {
    const check = (sentence: string, expectedRed: string) => {
      const segs = splitProseByEditorialQuestionKeywords(sentence);
      const reds = segs.filter((s) => s.isKeyword).map((s) => s.text.trim());
      expect(reds.some((r) => r.includes(expectedRed))).toBe(true);
    };

    check("ما رأس المنحنى للدالة التربيعية؟", "ما رأس");
    check("ضع الكسر الجبري التالي في أبسط صورة:", "ضع");
    check("فبين هل الدالتان متساويتان أم لا؟", "فبين هل");
    check("فاكتب مجال الدالة في أبسط صورة", "فاكتب");
  });
});
