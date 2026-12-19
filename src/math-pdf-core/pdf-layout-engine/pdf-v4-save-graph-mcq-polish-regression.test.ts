/**
 * @file pdf-v4-save-graph-mcq-polish-regression.test.ts
 * @description اختبارات الانحدار الشاملة لتحسينات الجولة الرابعة:
 * 1) استنتاج ورسم النقاط والمثلثات داخل المنحنيات التربيعية والخطية (`△OVA`, `△VBC`, `△ABC`, `△AOB`).
 * 2) تنسيق الاختيارات المركّبة («على الترتيب») وحساب الطول المرئي الحقيقي للبدائل الطويلة (س 27).
 * 3) حماية الأقواس والعبارات القصيرة من الكسر عبر سطرين في KaTeX.
 * 4) مطابقة السجل المحفوظ في خزينة الموقع لإظهار علامة الصح (✓) المستمرة والتحديث فوق نفس النسخة.
 */

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildStructuredCartesianGraph } from "../structured-figures/structured-graph-figure-builder";
import {
  formatCompoundMcqChoiceForDisplay,
  isCompoundMultiPartMcqChoice,
} from "./mcq-compound-choice-display-formatter";
import { estimateVisualChoiceLength } from "./compact-mcq-inline-prompt-renderer";
import { McqExplanationsClassifiedGridCard } from "./mcq-explanations-classified-grid-card";
import { protectCompactKatexGroupsFromMidBreak } from "../math-renderer/math-katex-nobreak-group-protector";
import { renderKatexHtmlCached } from "../math-renderer/math-katex-cached-html-renderer";
import {
  findMatchingOvermathDriveRecord,
  saveDocumentToOvermathDriveVault,
} from "../../features/curriculum-library-hub/overmath-google-drive-vault";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import { resolvePrintThemePalette } from "./a4-vector-html-sheet-renderer";

describe("PDF v4 Polish: Saved Checkmark, Graph Triangles, Compound Choices, MCQ Stem & KaTeX No-Break", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("enriches MCQ #4 parabola with labeled O, V, A (hidden coords) and shaded △OVA polygon", () => {
    const graph = buildStructuredCartesianGraph(
      {
        template: "cartesian_graph",
        xMin: -1,
        xMax: 7,
        yMin: -10,
        yMax: 3,
        functions: [{ kind: "quadratic", a: 1, b: -6, c: 0, label: "f(x)" }],
      },
      "في الشكل المقابل، منحنى الدالة التربيعية \\(f(x) = x^2 - 6x\\)، رأسه \\(V\\) ويقطع محور \\(x\\) عند نقطة الأصل \\(O\\) والنقطة \\(A(6, 0)\\). ما مساحة \\(\\triangle OVA\\)؟"
    );

    const labels = graph.points.map((p) => p.label).sort();
    expect(labels).toEqual(["A", "O", "V"]);
    expect(graph.points.every((p) => p.hideCoordinates === true)).toBe(true);
    const vPt = graph.points.find((p) => p.label === "V");
    expect(vPt?.x).toBeCloseTo(3, 3);
    expect(vPt?.y).toBeCloseTo(-9, 3);
    expect(graph.polygons).toHaveLength(1);
    expect(graph.polygons?.[0].vertices.map((v) => v.label)).toEqual(["O", "V", "A"]);
  });

  it("enriches Essay #4 parabola respecting 'B تقع على يمين A' and draws shaded △VBC", () => {
    const graph = buildStructuredCartesianGraph(
      {
        template: "cartesian_graph",
        xMin: -1,
        xMax: 6,
        yMin: -2,
        yMax: 10,
        functions: [{ kind: "quadratic", a: 1, b: -6, c: 8, label: "f(x)" }],
      },
      "منحنى الدالة التربيعية \\(f(x) = x^2 - 6x + 8\\) يقطع محور \\(x\\) في النقطتين \\(A\\) و \\(B\\) (حيث \\(B\\) تقع على يمين \\(A\\))، ويقطع محور \\(y\\) في النقطة \\(C\\)، ورأسه \\(V\\). أوجد مساحة \\(\\triangle VBC\\)."
    );

    const ptA = graph.points.find((p) => p.label === "A");
    const ptB = graph.points.find((p) => p.label === "B");
    const ptC = graph.points.find((p) => p.label === "C");
    const ptV = graph.points.find((p) => p.label === "V");
    expect(ptA?.x).toBeCloseTo(2, 3);
    expect(ptB?.x).toBeCloseTo(4, 3);
    expect(ptC?.x).toBeCloseTo(0, 3);
    expect(ptC?.y).toBeCloseTo(8, 3);
    expect(ptV?.x).toBeCloseTo(3, 3);
    expect(ptV?.y).toBeCloseTo(-1, 3);
    expect(graph.polygons).toHaveLength(1);
    expect(graph.polygons?.[0].vertices.map((v) => v.label)).toEqual(["V", "B", "C"]);
  });

  it("enriches unseen symmetric parabola (9 - x^2) △ABC and linear (y = -2x + 6) △AOB", () => {
    const symQuad = buildStructuredCartesianGraph(
      {
        template: "cartesian_graph",
        xMin: -4,
        xMax: 4,
        yMin: -2,
        yMax: 10,
        functions: [{ kind: "quadratic", a: -1, b: 0, c: 9 }],
      },
      "منحنى الدالة \\(f(x) = 9 - x^2\\) يقطع محور \\(y\\) في النقطة \\(A\\)، ويقطع محور \\(x\\) في النقطتين \\(B\\) و \\(C\\)، أوجد مساحة المثلث \\(ABC\\)."
    );
    expect(symQuad.points.map((p) => p.label).sort()).toEqual(["A", "B", "C"]);
    expect(symQuad.polygons).toHaveLength(1);

    const linear = buildStructuredCartesianGraph(
      {
        template: "cartesian_graph",
        xMin: -1,
        xMax: 5,
        yMin: -1,
        yMax: 7,
        functions: [{ kind: "linear", a: -2, b: 6, label: "l" }],
      },
      "في الشكل المقابل، المستقيم \\(l\\) معادلته \\(y = -2x + 6\\)، أوجد مساحة \\(\\triangle AOB\\)."
    );
    expect(linear.points.map((p) => p.label).sort()).toEqual(["A", "B", "O"]);
    expect(linear.polygons).toHaveLength(1);
  });

  it("formats compound set+value MCQ choices cleanly and measures visual length without LaTeX bloat", () => {
    expect(isCompoundMultiPartMcqChoice("\\(\\{-3\\}\\)، \\(15\\)")).toBe(true);
    expect(formatCompoundMcqChoiceForDisplay("\\(\\{-3\\}\\)، \\(15\\)")).toBe("\\(\\{-3\\}\\) ؛ \\(15\\)");
    expect(formatCompoundMcqChoiceForDisplay("\\(65\\)")).toBe("\\(65\\)");
    expect(isCompoundMultiPartMcqChoice("\\(65\\)")).toBe(false);

    const longDomainLatex = "\\(\\mathbb{R} - \\{-3, -2, 0, 2, 3\\}\\)";
    expect(estimateVisualChoiceLength(longDomainLatex)).toBeLessThanOrEqual(24);
  });

  it("renders MCQ explanation card with question stem and full answer value for long domain choice (#27)", () => {
    const palette = resolvePrintThemePalette(DEFAULT_PDF_PRINT_SETTINGS_SSOT.colorThemeId);
    const html = renderToStaticMarkup(
      React.createElement(McqExplanationsClassifiedGridCard, {
        entries: [
          {
            displayNumber: 27,
            question: {
              id: "mcq-27",
              questionNumber: 27,
              branchBadgeAr: "جبر",
              kind: "mcq",
              promptAr: "ما المجال المشترك للدالتين \\(f(x)\\) و \\(g(x)\\)؟",
              mcqChoicesAr: [
                "\\(\\mathbb{R} - \\{-3, 3\\}\\)",
                "\\(\\mathbb{R} - \\{-3, -2, 0, 2, 3\\}\\)",
                "\\(\\mathbb{R} - \\{0, 3\\}\\)",
                "\\(\\mathbb{R}\\)",
              ],
              correctMcqIndex: 1,
              modelAnswerAr: "(ب)",
              solutionStepsAr: ["نحلل المقامين ونستبعد جميع الأصفار."],
              marks: 1,
              answerLinesCount: 0,
            },
          },
        ],
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        palette,
      })
    );

    expect(html).toContain("ما المجال المشترك للدالتين");
    expect(html).toContain("الإجابة: (ب)");
    const plain = html.replace(/<[^>]+>/g, "");
    expect(plain).toContain("R−{−3,−2,0,2,3}");
    expect(html).toContain("نحلل المقامين");
  });

  it("keeps compact parenthesized factors and short arrow clauses inside a single KaTeX base span", () => {
    const protectedFactor = protectCompactKatexGroupsFromMidBreak("(3u - 1)(u - 9) = 0 \\implies u = \\frac{1}{3}");
    expect(protectedFactor).toContain("{(3u - 1)}");
    expect(protectedFactor).toContain("{(u - 9)}");

    const renderedFactor = renderKatexHtmlCached("(3u - 1)(u - 9) = 0 \\implies u = \\frac{1}{3}");
    expect(renderedFactor).not.toContain("katex-error");
    expect(renderedFactor).toMatch(/<span class="base">[^<]*.*\(.*3.*u.*−.*1.*\).*<\/span><wbr>/s);
    const basesFactor = renderedFactor.split('<wbr>');
    expect(basesFactor[0]).toContain("3");
    expect(basesFactor[0]).toContain("u");
    expect(basesFactor[0]).toContain("1");
    expect(basesFactor[0]).toContain("9");

    const renderedQuad = renderKatexHtmlCached("x^2 - 4x = 0 \\implies x(x - 4) = 0 \\implies x = 0");
    expect(renderedQuad).not.toContain("katex-error");
    const basesQuad = renderedQuad.split('<wbr>');
    expect(basesQuad.length).toBeGreaterThanOrEqual(2);
    // The middle clause x(x - 4) = 0 must not be split inside parentheses across <wbr>
    expect(basesQuad.some((chunk) => chunk.includes("(") && chunk.includes(")") && chunk.includes("4"))).toBe(true);
  });

  it("matches previously saved vault record and overwrites cleanly in place", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
      dispatchEvent: () => true,
      CustomEvent: class {
        constructor(public type: string) {}
      },
    });

    expect(
      findMatchingOvermathDriveRecord({
        titleAr: "مراجعة ليلة الامتحان",
        docKind: "final_review",
        gradeAr: "الصف الثالث الإعدادي",
        termNumber: 1,
        difficultyLevel: "gifted",
      })
    ).toBeUndefined();

    const first = saveDocumentToOvermathDriveVault({
      titleAr: "مراجعة ليلة الامتحان",
      docKind: "final_review",
      branchAr: "الرياضيات",
      gradeAr: "الصف الثالث الإعدادي",
      termNumber: 1,
      difficultyLevel: "gifted",
      pagesCount: 29,
      fontUsed: "Cairo 12pt",
    });

    const found = findMatchingOvermathDriveRecord({
      titleAr: "مراجعة ليلة الامتحان",
      docKind: "final_review",
      gradeAr: "الصف الثالث الإعدادي",
      termNumber: 1,
      difficultyLevel: "gifted",
    });
    expect(found?.id).toBe(first.id);

    const updated = saveDocumentToOvermathDriveVault({
      titleAr: "مراجعة ليلة الامتحان",
      docKind: "final_review",
      branchAr: "الرياضيات",
      gradeAr: "الصف الثالث الإعدادي",
      termNumber: 1,
      difficultyLevel: "gifted",
      pagesCount: 31,
      fontUsed: "Cairo 12pt",
    });
    expect(updated.id).toBe(first.id);
    expect(updated.pagesCount).toBe(31);
  });
});
