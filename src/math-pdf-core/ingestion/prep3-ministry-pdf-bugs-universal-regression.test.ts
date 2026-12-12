/**
 * @file prep3-ministry-pdf-bugs-universal-regression.test.ts
 * @description اختبارات انحدار شاملة للأخطاء الـ 6 المكتشفة في مراجعة نماذج الوزارة 3ع وتعميمها المستقبلي:
 * 1. تطبيع الجداول التكرارية بجميع أشكالها (أفقي في headers / أفقي في rows / عمودي).
 * 2. تحليل الدوال التربيعية بأي ترتيب للحدود وبالصيغ المحلّلة.
 * 3. تسميات المستوى الإحداثي (منع تكرار الإحداثي، تسميات رؤوس المضلعات، تسميات المستقيمات).
 * 4. عدم إلحاق «سم» بالأضلاع الرمزية أو المسائل الخالية من الوحدات، ونشر أسهم التوازي.
 * 5. منع تكرار الناتج النهائي للانحراف المعياري وتكرار أزواج النقاط تحت جدول التمثيل البياني.
 */

import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { parseQuadraticFunction } from "../geometry-engine/graph-compositor/quadratic-function-parser";
import { enrichGraphingQuestionWithTableAndSolutionGraph } from "../geometry-engine/graph-compositor/function-graphing-solution-synthesizer";
import { projectCartesianGraphToSVGMarkup } from "../geometry-engine/graph-compositor/graph-svg-projector";
import { enrichStandardDeviationSolutionWithTable } from "../statistics-engine/standard-deviation-solution-table-synthesizer";

describe("Universal Regression — All 6 Platform Fixes from Prep-3 Ministry PDF Audit", () => {
  it("1. normalizes horizontal frequency_table shapes (headers-row & 2-row) without truncating values or doubling المجموع", () => {
    const model4ShapeB = `[شكل: {"template":"frequency_table","title":"توزيع الأعمار","headers":["العمر","7","10","11","12","14","المجموع"],"rows":[["التكرار","1","2","3","2","2","10"]]}]`;
    const resB = resolveStructuredFigureFromInput({ rawText: model4ShapeB, figureId: "ft_b" });
    expect(resB.rawSvgMarkup).toBeDefined();
    for (const token of ["7", "10", "11", "12", "14", "المجموع"]) {
      expect(resB.rawSvgMarkup).toContain(token);
    }
    expect(resB.rawSvgMarkup!.match(/المجموع/g)?.length).toBe(1);

    const model9ShapeC = `[شكل: {"template":"frequency_table","headers":["عدد الأهداف","عدد المباريات"],"rows":[["0","1","2","3","4","5","المجموع"],["1","6","4","5","2","2","20"]]}]`;
    const resC = resolveStructuredFigureFromInput({ rawText: model9ShapeC, figureId: "ft_c" });
    expect(resC.rawSvgMarkup).toBeDefined();
    for (const token of ["0", "1", "2", "3", "4", "5", "6", "20"]) {
      expect(resC.rawSvgMarkup).toContain(token);
    }
    expect(resC.rawSvgMarkup!.match(/المجموع/g)?.length).toBe(1);
  });

  it("2. parses quadratic functions in any term order & factored forms and builds graphing table + solutionGraphSpec", () => {
    const formulas = [
      { raw: "f(x) = 2x - x^2", a: -1, b: 2, c: 0 },
      { raw: "f(x) = 4 - 2x - x^2", a: -1, b: -2, c: 4 },
      { raw: "f(x) = 3 + x^2 - 2x", a: 1, b: -2, c: 3 },
      { raw: "f(x) = x(2 - x)", a: -1, b: 2, c: 0 },
      { raw: "f(x) = (x - 1)(x + 3)", a: 1, b: 2, c: -3 },
    ];
    for (const f of formulas) {
      const parsed = parseQuadraticFunction(f.raw);
      expect(parsed).not.toBeNull();
      expect(parsed?.a).toBeCloseTo(f.a);
      expect(parsed?.b).toBeCloseTo(f.b);
      expect(parsed?.c).toBeCloseTo(f.c);
    }

    const enriched = enrichGraphingQuestionWithTableAndSolutionGraph({
      promptText: "مثل بيانياً الدالة f حيث f(x) = 2x - x^2 مستعيناً بالفترة [-1, 3]، وأوجد رأس المنحنى.",
      solutionSteps: [
        "الأزواج المرتبة هي (-1, -3), (0, 0), (1, 1), (2, 0), (3, -3)",
        "رأس المنحنى هو (1, 1) ومعادلة محور التماثل x = 1",
      ],
    });
    expect(enriched?.solutionGraphSpec).toBeDefined();
    expect(enriched?.solutionGraphSpec?.functions[0]?.a).toBe(-1);
    expect(enriched?.enrichedSteps[0]).toContain("| $x$ |");
    expect(enriched?.enrichedSteps.some((s) => s.includes("الأزواج المرتبة هي"))).toBe(false);
  });

  it("3. renders Cartesian graph without duplicate coords, displays polygon vertex labels & explicit line labels", () => {
    const spec = {
      xMin: -2,
      xMax: 8,
      yMin: -1,
      yMax: 9,
      functions: [
        { kind: "quadratic" as const, a: -1, b: 4, c: 0, vertexPoint: { x: 2, y: 4, label: "رأس المنحنى" } },
        { kind: "horizontal_line" as const, a: 2, b: 0, c: 0, label: "y = 2", dashed: true },
      ],
      points: [{ x: 2, y: 4, label: "(2, 4)" }],
      polygons: [
        {
          vertices: [
            { x: 0, y: 8, label: "A(0, 8)" },
            { x: 0, y: 2, label: "B(0, 2)" },
            { x: 6, y: 2, label: "C" },
          ],
        },
      ],
    };
    const svgEn = projectCartesianGraphToSVGMarkup(spec, { notationLanguage: "english" });
    expect(svgEn).not.toContain("(2, 4)(2, 4)");
    expect(svgEn.match(/\(2,\s*4\)/g)?.length).toBe(1);
    expect(svgEn).toContain("A(0, 8)");
    expect(svgEn).toContain("B(0, 2)");
    expect(svgEn).toContain(">C<");
    expect(svgEn).toContain("y = 2");

    const svgAr = projectCartesianGraphToSVGMarkup(spec, { notationLanguage: "arabic" });
    expect(svgAr).toContain(">جـ<");
    expect(svgAr).not.toContain("(2, 4)(2, 4)");
  });

  it("4. omits auto-appended سم on symbolic/unitless geometry prompts and propagates parallel arrows", () => {
    const symTri = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"x","BC":"x + 4","AC":20}}]`,
      figureId: "sym_tri",
      contextPromptArabic: "في الشكل المقابل مثلث قائم الزاوية، أوجد قيمة x.",
    });
    expect(symTri.figure).toBeDefined();
    for (const seg of symTri.figure!.segments) {
      expect(seg.lengthLabel?.unit).toBeUndefined();
    }

    const cmTri = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":6,"BC":8}}]`,
      figureId: "cm_tri",
      contextPromptArabic: "في الشكل المقابل AB = 6 سم، BC = 8 سم، أوجد AC.",
    });
    const segAB = cmTri.figure!.segments.find((s) => s.fromVertexId === "A" && s.toVertexId === "B");
    expect(segAB?.lengthLabel?.unit).toBe("سم");

    const parScene = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"A":[0,3],"B":[1,0],"C":[5,0],"D":[4,3]},"segments":[{"from":"A","to":"D","ray":true,"parallel":1},{"from":"B","to":"C"},{"from":"A","to":"B"}]}]`,
      figureId: "par_ray",
      contextPromptArabic: "في الشكل المقابل AD // BC ، أوجد قياس زاوية B.",
    });
    const segAD = parScene.figure?.segments.find((s) => s.fromVertexId === "A" && s.toVertexId === "D");
    const segBC = parScene.figure?.segments.find((s) => s.fromVertexId === "B" && s.toVertexId === "C");
    expect(segAD?.parallelArrows).toBe(1);
    expect(segBC?.parallelArrows).toBe(1);
  });

  it("5. synthesizes std-dev table from structured frequency_table tag without duplicating final σ calculation", () => {
    const res = enrichStandardDeviationSolutionWithTable({
      promptText: "أوجد الانحراف المعياري للتوزيع التكراري التالي:",
      rawDrawingTagArabic: `[شكل: {"template":"frequency_table","headers":["العمر","7","10","11","12","14","المجموع"],"rows":[["التكرار","1","2","3","2","2","10"]]}]`,
      solutionSteps: [
        "الوسط الحسابي $\\bar{x} = \\frac{110}{10} = 11$",
        "$\\sigma = \\sqrt{\\frac{38}{10}} \\approx 1.95$",
      ],
      modelAnswerText: "$\\sigma \\approx 1.95$",
      notationLanguage: "english",
    });
    expect(res).not.toBeNull();
    expect(res?.enrichedSteps[1]).toContain("| $7$ | $1$ |");
    expect(res?.enrichedSteps.some((s) => s.includes("الانحراف المعياري:"))).toBe(false);
  });
});
