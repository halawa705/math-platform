/**
 * @file graph-exponents-and-dilation-grid-hardening.test.ts
 * @description اختبارات انحدار شاملة للإصلاحات الثلاثة في محرك الرسومات:
 * 1) تمرير الفروع المتعددة (`piecewise`/`branches`) و`domain` و`hideCoordinates` في `cartesian_graph`.
 * 2) تحويل الأسس داخل تسميات الأشكال الهندسية (`3^(x-1)`, `2^{x+3}`, `x^2`) إلى أسس مرتفعة حقيقية.
 * 3) توليد الشبكة الإحداثية الفارغة تلقائياً لكل أسئلة الرسم بالتحويلات الهندسية ورمز المثلث `△`.
 */

import { describe, expect, it } from "vitest";
import { buildStructuredCartesianGraph } from "./structured-graph-figure-builder";
import { projectCartesianGraphToSVGMarkup } from "../geometry-engine/graph-compositor/graph-svg-projector";
import { formatSvgMathExponentsMarkup } from "../geometry-engine/figure-label-symbol-localizer";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { synthesizeBlankStudentCoordinateGridSvg } from "../geometry-engine/analytic-function-family/blank-coordinate-grid-and-solution-synthesizer";

describe("cartesian piecewise & hideCoordinates forwarding", () => {
  it("preserves branches, domain, and hideCoordinates and renders curves without leaking point coordinates", () => {
    const graph = buildStructuredCartesianGraph({
      template: "cartesian_graph",
      xMin: -3,
      xMax: 3,
      yMin: -2,
      yMax: 3,
      functions: [
        {
          kind: "piecewise",
          a: 1,
          b: 0,
          c: 0,
          branches: [
            { kind: "quadratic", a: 1, b: 3, c: 2, domain: { min: -2.45, max: -0.5 } },
            { kind: "quadratic", a: -1.667, b: 0.333, c: 1.333, domain: { min: -0.5, max: 1.55 } },
          ],
        },
      ],
      points: [
        { x: -2, y: 0, hideCoordinates: true },
        { x: -1, y: 0, hideCoordinates: true },
        { x: 1, y: 0, hideCoordinates: true },
      ],
    });

    expect(graph.functions[0].kind).toBe("piecewise");
    expect(graph.functions[0].branches).toHaveLength(2);
    expect(graph.points.every((p) => p.hideCoordinates === true)).toBe(true);

    const svg = projectCartesianGraphToSVGMarkup(graph, {
      notationLanguage: "english",
      numeralMode: "western",
    });
    expect(svg).toContain("<polyline");
    expect(svg).not.toContain("(-2, 0)");
    expect(svg).not.toContain("(-1, 0)");
    expect(svg).not.toContain("(1, 0)");
  });
});

describe("SVG mathematical exponents rendering", () => {
  it("converts parenthesized, braced, and bare exponents into crisp SVG superscripts with no raw caret", () => {
    for (const raw of ["3^(x-1)", "2^{x+3}", "x^2", "10^-2"]) {
      const formatted = formatSvgMathExponentsMarkup(raw);
      expect(formatted).toContain('<tspan dy="-3.2" font-size="72%">');
      expect(formatted).not.toContain("^");
    }

    const svg = projectGeometryFigureToSVGMarkup(
      {
        figureId: "fig-exp-test",
        branchId: "quad_parallelogram_diagonals",
        familyId: "quadrilateral_family",
        titleArabic: "متوازي أضلاع",
        notationLanguage: "english",
        vertices: [
          { id: "A", label: "A", position: { x: 0, y: 0 } },
          { id: "B", label: "B", position: { x: 10, y: 0 } },
          { id: "C", label: "C", position: { x: 12, y: 5 } },
          { id: "D", label: "D", position: { x: 2, y: 5 } },
        ],
        segments: [
          { id: "s1", fromVertexId: "A", toVertexId: "B", lengthLabel: { value: "3^(x-1)", labelKind: "given" } },
          { id: "s2", fromVertexId: "D", toVertexId: "C", lengthLabel: { value: "27", labelKind: "given" } },
          { id: "s3", fromVertexId: "A", toVertexId: "D" },
          { id: "s4", fromVertexId: "B", toVertexId: "C" },
        ],
        angles: [],
      },
      {
        notationLanguage: "english",
        numeralMode: "western",
      }
    );

    expect(svg).toContain('<tspan dy="-3.2" font-size="72%">x-1</tspan>');
    expect(svg).not.toContain("3^(x-1)");
  });
});

describe("blank coordinate grid synthesis for geometric transformations", () => {
  it("generates blank coordinate grids for triangle symbol prompts and unseen transformation variations", () => {
    const prompts = [
      "ارسم في المستوى الإحداثي $\\triangle ABC$ الذي رؤوسه $A(-4, 4)$، $B(4, 0)$، $C(-2, -6)$، ثم ارسم صورته بتمدد مركزه نقطة الأصل $O$ ومعامله $k = \\frac{1}{2}$.",
      "ارسم في المستوى الإحداثي △XYZ ثم ارسم صورته بانعكاس في محور السينات.",
      "ارسم صورة المربع ABCD في الشبكة التربيعية بدوران حول نقطة الأصل.",
      "ارسم في المستوى الإحداثي الشكل الرباعي ثم ارسم صورتها بانتقال (2, -3).",
    ];

    for (const promptText of prompts) {
      const svg = synthesizeBlankStudentCoordinateGridSvg({
        promptText,
        numeralMode: "western",
        notationLanguage: "english",
      });
      expect(svg).not.toBeNull();
      expect(svg).toContain('data-blank-student-axis="true"');
    }
  });
});
