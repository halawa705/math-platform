import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { localizeCanonicalLatex } from "../math-text/math-latex-notation-and-numeral-localizer";
import { findResidualLeaks } from "../math-text/math-leak-final-gate";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import { buildModernEditorialFlowItems } from "../pdf-layout-engine/modern-editorial-flow-builder";
import { buildReorderedEditorialItems } from "../pdf-layout-engine/modern-editorial-boundary-pack-optimizer";
import { ModernEditorialMcqRow } from "../pdf-layout-engine/modern-editorial-mcq-row";
import { resolvePrintThemePalette } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import { buildIsolatedA4PrintCss } from "../../features/pdf-preview-controls/pdf-print-stylesheet-builder";
import { buildPieChartSvgMarkup } from "../statistics-engine/pie-chart-svg-builder";
import { loadStudioEditedSheetDraft, saveStudioEditedSheetDraft, clearStudioEditedSheetDraft } from "@/core/ssot/studio-edited-sheet-draft-storage";
import type { FlowItem } from "../pdf-layout-engine/flow-item-model";

describe("Prep-1 Unit-1 Monthly/Final Review & Math Rendering Hardening", () => {
  it("1. Disables 2-column MCQ pairing in reviews and prevents A ∪ B choice wrapping", () => {
    const s1 = String.raw`
#1 إذا كانت المجموعتان \\(A\\) و \\(B\\) مجموعتين متباعدتين، فإن \\(A \cap B\\) يساوي:
(أ) \\(A\\)
(ب) \\(B\\)
(جـ) \\(A \cup B\\)
(د) \\(\emptyset\\)
الإجابة الصحيحة: (د) \\(\emptyset\\)

---

#2 إذا كان مقياس الرسم أكبر من \\(1\\) (\\(> 1\\)) ، فإنه يدل على:
(أ) التصغير
(ب) التطابق
(جـ) التكبير
(د) التساوي
الإجابة الصحيحة: (جـ) التكبير
`;
    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: s1,
      stage2Raw: "",
      stage3Raw: "",
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات عليها",
      titleArabic: "مراجعة شهر",
      gradeId: "prep-1",
    });
    expect(items).toHaveLength(2);

    const { items: flowItems } = buildModernEditorialFlowItems({
      questions: items,
      includeAnswerKey: true,
      answerVisibilityMode: "questions_with_answers",
    });
    const mcqFlowItems = flowItems.filter((it) => it.kind === "question");
    expect(mcqFlowItems).toHaveLength(2);
    expect(mcqFlowItems.every((it) => it.span === "full")).toBe(true);

    const palette = resolvePrintThemePalette("sky_editorial");
    const mcqHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialMcqRow, {
        question: items[0],
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
        isSolvedMode: true,
      })
    );
    expect(mcqHtml).toContain("∪");
    expect(mcqHtml).not.toContain("</span><wbr><span class=\"base\"><span class=\"strut\" style=\"height:0.6833em;\"></span><span class=\"mord mathnormal\" style=\"margin-right:0.0502em;\">B</span>");
  });

  it("2. Preserves exact review essay order and sorts Answer Key ascending", () => {
    const revItems = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: "",
      stage2Raw: "#1 أوجد قيمة \\(x\\): \\(\\frac{x}{12} = \\frac{15}{36}\\)\n\n#2 احسب: \\(8 - (-4)\\)\n\n#3 مثل بالقطاعات الدائرية.",
      stage3Raw: "حل السؤال #1:\n- \\(x = 5\\)\n\nحل السؤال #2:\n- \\(12\\)\n\nحل السؤال #3:\n- تم",
      branchId: "numbers",
      branchNameAr: "الأعداد",
      titleArabic: "مراجعة شهر",
      gradeId: "prep-1",
    });
    const { items: revFlow } = buildModernEditorialFlowItems({
      questions: revItems,
      includeAnswerKey: true,
      answerVisibilityMode: "questions_with_answers",
    });
    const heights = new Map<string, number>();
    revFlow.forEach((it, idx) => heights.set(it.id, 500 - idx * 80));
    const reorderedRev = buildReorderedEditorialItems(revFlow, heights, "desc");
    expect(reorderedRev.hasAnyReorder).toBe(false);

    const makeUnsolved = (id: string, num: number): FlowItem => ({
      id: `u-${num}`,
      kind: "editorial_question_group",
      span: "full",
      slots: [
        {
          question: {
            id,
            questionNumber: num,
            kind: "essay_algebra",
            branchBadgeAr: "جبر",
            marks: 2,
            promptAr: `سؤال ${num}`,
            modelAnswerAr: `${num}`,
          },
          displayNumber: num,
          isSolved: false,
        },
      ],
    });
    const makeSolved = (id: string, num: number): FlowItem => ({
      id: `s-${num}`,
      kind: "editorial_question_group",
      span: "full",
      slots: [
        {
          question: {
            id,
            questionNumber: num,
            kind: "essay_algebra",
            branchBadgeAr: "جبر",
            marks: 2,
            promptAr: `سؤال ${num}`,
            modelAnswerAr: `${num}`,
          },
          displayNumber: num,
          isSolved: true,
        },
      ],
    });
    const bookletItems: FlowItem[] = [
      makeUnsolved("q-1", 1),
      makeUnsolved("q-2", 2),
      makeUnsolved("q-3", 3),
      makeSolved("q-1", 1),
      makeSolved("q-2", 2),
      makeSolved("q-3", 3),
    ];
    const bHeights = new Map<string, number>([
      ["u-1", 120],
      ["u-2", 420],
      ["u-3", 280],
    ]);
    const sortedBooklet = buildReorderedEditorialItems(bookletItems, bHeights, "desc");
    const solvedDisplayNums = sortedBooklet.items
      .filter((it): it is Extract<FlowItem, { kind: "editorial_question_group" }> =>
        it.kind === "editorial_question_group" && it.slots.every((s) => s.isSolved)
      )
      .flatMap((it) => it.slots.map((s) => s.displayNumber));
    expect(solvedDisplayNums).toEqual([1, 2, 3]);
  });

  it("3. Keeps KaTeX LTR isolated, protects short ratios from <wbr>, and uses standard ∅", () => {
    const html = renderToStaticMarkup(
      React.createElement(SafeKaTeXBiDiMathRenderer, {
        text: String.raw`المقياس \(1 : 1000\) والناتج \(-5 - (-3)\) و \((-72) \div (-9)\) والمجموعة \(\emptyset\)`,
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(html).toContain('<span class="katex" dir="ltr">');
    expect(html).not.toContain("1000</span><wbr>");
    expect(html).not.toContain("−5−</span><wbr>");

    const printCss = buildIsolatedA4PrintCss({
      settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
      isAppleWebKit: false,
    });
    expect(printCss).toContain(".math-fit-box, .katex, .katex-html");
    expect(printCss).toContain(".katex .base { white-space: nowrap !important; direction: ltr !important; }");

    expect(localizeCanonicalLatex("\\emptyset", "western", "english")).toBe("\\varnothing");
    expect(localizeCanonicalLatex("\\varnothing", "eastern", "arabic")).toBe("\\varnothing");
  });

  it("4. Preserves °C/°F temperatures, set-builder notation, RTL arrows, and tanween colons", () => {
    const temp = canonicalizeMathText(
      String.raw`بلغت \(8^\circ\text{C}\) نهاراً، وسجلت \(-4^\circ\text{C}\)، والمقدار \(= 8 - (-4) = 12^\circ\text{C}\) وفهرنهايت \(98.6^\circ\text{F}\)`
    );
    expect(temp).toContain("$8^\\circ\\text{م}$");
    expect(temp).toContain("$-4^\\circ\\text{م}$");
    expect(temp).toContain("12^\\circ\\text{م}$");
    expect(temp).toContain("98.6^\\circ\\text{ف}");
    expect(temp).toContain("المقدار:");
    expect(findResidualLeaks(temp)).toEqual([]);
    expect(canonicalizeMathText(temp)).toBe(temp);

    const tempHtml = renderToStaticMarkup(
      React.createElement(SafeKaTeXBiDiMathRenderer, {
        text: temp,
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(tempHtml).not.toContain("8^");
    expect(tempHtml).not.toContain(">M<");

    const setBuilder = canonicalizeMathText(String.raw`\[A = \{x : x \in \mathbb{N} \text{ ، } 2 \le x < 7\}\]`);
    expect(setBuilder).toBe(String.raw`$A = \{x : x \in \mathbb{N} ,\; 2 \le x < 7\}$`);
    expect(findResidualLeaks(setBuilder)).toEqual([]);
    expect(canonicalizeMathText(setBuilder)).toBe(setBuilder);

    const gtOne = canonicalizeMathText(String.raw`أكبر من \(1\) (\(> 1\))`);
    expect(gtOne).toContain("$> 1$");

    const arrow1 = canonicalizeMathText(String.raw`\(\because \text{مقياس الرسم} < 1 \implies\) يدل على التصغير`);
    expect(arrow1).toContain("⇐ يدل على التصغير");

    const arrow2 = canonicalizeMathText(String.raw`\(\because (27)^2 + (36)^2 = (45)^2 \implies\) المثلث قائم الزاوية`);
    expect(arrow2).toContain("⇐ المثلث قائم الزاوية");

    const tanweenEq = canonicalizeMathText(String.raw`قطاع جيد جداً $= 20 \times 7.2^\circ = 144^\circ$`);
    expect(tanweenEq).toBe(String.raw`قطاع جيد جداً: $20 \times 7.2^\circ = 144^\circ$`);

    const dupColonEq = canonicalizeMathText(String.raw`- باستخدام خاصية الإبدال: \(= (-25) \times (-4) \times 17\)`);
    expect(dupColonEq).not.toContain(": =");
  });

  it("5. Renders pie chart % in western mode with LTR tspan isolation", () => {
    const svgWestern = buildPieChartSvgMarkup(
      {
        chartType: "pie_chart",
        titleArabic: "الأنشطة الرياضية",
        categories: [
          { label: "كرة القدم", value: 35, percentage: 35 },
          { label: "كرة السلة", value: 30, percentage: 30 },
          { label: "كرة اليد", value: 35, percentage: 35 },
        ],
        rawText: "",
      },
      "western"
    );
    expect(svgWestern).toContain("35%");
    expect(svgWestern).toContain('<tspan direction="ltr" unicode-bidi="isolate">35%</tspan>');

    const svgEastern = buildPieChartSvgMarkup(
      {
        chartType: "pie_chart",
        titleArabic: "الأنشطة الرياضية",
        categories: [
          { label: "كرة القدم", value: 35, percentage: 35 },
          { label: "كرة السلة", value: 65, percentage: 65 },
        ],
        rawText: "",
      },
      "eastern"
    );
    expect(svgEastern).toContain("٣٥٪");
  });

  it("6. Heals already-split saved-draft set-builder notation and updates draft sheetTitle cleanly", () => {
    // مسودة محفوظة سابقاً كانت تحتوي على الصفة المميزة مقسومة إلى جزأين عبر علامتي $
    const shatteredSaved = String.raw`$A = \{x : x \in \mathbb{N}$ ، $2 \le x < 7\}$`;
    const healed = canonicalizeMathText(shatteredSaved);
    expect(healed).toBe(String.raw`$A = \{x : x \in \mathbb{N} ,\; 2 \le x < 7\}$`);
    expect(canonicalizeMathText(healed)).toBe(healed);

    // تعدد الشروط وروابط العربية (و / حيث) داخل الصفة المميزة المقسومة
    const multiClause = canonicalizeMathText(String.raw`$A = \{x : x \in \mathbb{Z}$ ، $x > -2$ حيث $x \le 5\}$`);
    expect(multiClause).toBe(String.raw`$A = \{x : x \in \mathbb{Z} ,\; x > -2 \text{ حيث } x \le 5\}$`);

    const withWaw = canonicalizeMathText(String.raw`$B = \{x : x \in \mathbb{N}$ و $x < 4\}$`);
    expect(withWaw).toBe(String.raw`$B = \{x : x \in \mathbb{N} \text{ و } x < 4\}$`);

    // مجموعتان متزنتان متجاورتان لا يتم دمجهما خطأً
    const twoBalancedSets = canonicalizeMathText(String.raw`$A = \{1, 2\}$ ، $B = \{3, 4\}$`);
    expect(twoBalancedSets).toBe(String.raw`$A = \{1, 2\}$ ، $B = \{3, 4\}$`);

    // تحديث عنوان المسودة المحفوظة يحفظ العنوان الجديد بدون بقاء العنوان القديم
    clearStudioEditedSheetDraft("review");
    saveStudioEditedSheetDraft({
      tabId: "review",
      sheetTitle: "8 - 1ع - الوحدة الثالثة: الهندسة والقياس - الإحداثيات",
      questions: [
        {
          id: "q-test-1",
          questionNumber: 1,
          kind: "mcq",
          branchBadgeAr: "الجبر",
          marks: 1,
          promptAr: "سؤال تجريبي",
          modelAnswerAr: "إجابة",
          answerLinesCount: 0,
        },
      ],
      savedAtIso: "2026-12-04T19:00:00.000Z",
    });
    const existing = loadStudioEditedSheetDraft("review");
    expect(existing).not.toBeNull();
    saveStudioEditedSheetDraft({
      ...existing!,
      sheetTitle: "مراجعة شهر • 1ع - الوحدة الأولى: الأعداد والعمليات عليها - القطاعات الدائرية",
      savedAtIso: "2026-12-04T20:00:00.000Z",
    });
    const updated = loadStudioEditedSheetDraft("review");
    expect(updated?.sheetTitle).toBe("مراجعة شهر • 1ع - الوحدة الأولى: الأعداد والعمليات عليها - القطاعات الدائرية");
    clearStudioEditedSheetDraft("review");
  });
});
