/**
 * @file holistic-coord-systems-interactive-and-print-synergy.test.ts
 * @description اختبارات التحسينات الشاملة: نظام معادلتين خطيتين، المتباينات الخطية وتظليل منطقة الحل،
 * أداة الشبكة الإحداثية التفاعلية للواجب والاختبار، نقوش التهشير الأبيض والأسود وتضخيم خطوط الابتدائي، وتوجيه NotebookLM.
 */

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "@math-pdf-core/geometry-engine/vector-svg-figure-projector";
import { projectCartesianGraphToSVGMarkup } from "@math-pdf-core/geometry-engine/graph-compositor/graph-svg-projector";
import InteractiveCoordinatePlaneAnswerPad from "@/features/electronic-exams-hub/interactive-coordinate-plane-answer-pad";
import { buildDoubleBarChartSvgMarkup } from "@math-pdf-core/statistics-engine/double-bar-chart-svg-builder";
import { enhanceQuestionFigureSvgForPrint } from "@math-pdf-core/pdf-layout-engine/svg-monochrome-and-primary-print-enhancer";
import { buildPrimaryStageFigurePromptGuidance } from "@math-pdf-core/prompts/geometry-prompt-guidance-primary";
import { buildCartesianFunctionsPromptGuidance } from "@math-pdf-core/prompts/geometry-prompt-guidance-functions";
import { buildStatisticsFigurePromptGuidance } from "@math-pdf-core/prompts/geometry-prompt-guidance-statistics";
import StudioGeometryLabPrintPreviewToggles from "@/features/generation-studio-hub/studio-geometry-lab-print-preview-toggles";

describe("Holistic Enhancements — Systems, Inequalities, Interactive Grid & PDF Synergy", () => {
  it("plots system of 2 intersecting linear equations and linear inequality shading via structured cartesian_graph", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"cartesian_graph","xMin":-2,"xMax":6,"yMin":-2,"yMax":6,"functions":[{"kind":"linear","a":-1,"b":5,"label":"x+y=5"},{"kind":"linear","a":1,"b":-1,"label":"x-y=1"}]}]`,
      figureId: "sys_inter",
      notationLanguage: "english",
    });
    expect(res.graphSpec?.functions).toHaveLength(2);
    const svg = projectCartesianGraphToSVGMarkup(res.graphSpec!, { notationLanguage: "english" });
    expect(svg).toContain("<svg");

    const gridScene = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"A":[0,0],"B":[3,0],"C":[0,4]},"grid":true,"shaded":[["A","B","C"]],"polygons":[["A","B","C"]]}]`,
      figureId: "ineq_feas",
      notationLanguage: "english",
    });
    expect(gridScene.figure?.coordinateGrid?.enabled).toBe(true);
    expect(gridScene.figure?.shadedRegions?.length).toBe(1);
    const sceneSvg = projectGeometryFigureToSVGMarkup(gridScene.figure!, { notationLanguage: "english" });
    expect(sceneSvg).toContain("<polygon");
  });

  it("renders InteractiveCoordinatePlaneAnswerPad HTML with touch-friendly 44px controls & SVG grid", () => {
    const html = renderToStaticMarkup(
      createElement(InteractiveCoordinatePlaneAnswerPad, {
        quadrantMode: "first_quadrant",
        notationLanguage: "arabic",
        numeralMode: "eastern",
        onInsertAnswerText: () => {},
      })
    );
    expect(html).toContain("<svg");
    expect(html).toContain('data-coord-grid="1"');
    expect(html).toContain("min-h-[44px]");
    expect(html).toContain("تبديل إلى ٤ أرباع");
  });

  it("injects B&W laser hatch patterns on double bar charts and scales Primary strokes cleanly", () => {
    const svgMono = buildDoubleBarChartSvgMarkup(
      {
        titleArabic: "مقارنة",
        xLabelArabic: "المواد",
        yLabelArabic: "الدرجات",
        series1Label: "بنين",
        series2Label: "بنات",
        bars: [
          { categoryLabel: "علوم", series1Value: 10, series2Value: 12 },
          { categoryLabel: "رياضيات", series1Value: 14, series2Value: 11 },
        ],
      },
      { monochromePrintSafe: true }
    );
    expect(svgMono).toContain("double_bar_hatch_s1");
    expect(svgMono).toContain("double_bar_hatch_s2");
    expect(svgMono).toContain('fill="url(#double_bar_hatch_s1)"');

    const enhanced = enhanceQuestionFigureSvgForPrint(
      '<svg viewBox="0 0 100 100"><rect fill="#2563EB" stroke="#2563EB" stroke-width="1.2"/></svg>',
      { monochromePrintSafe: true, strokeWidthMultiplier: 1.35 }
    );
    expect(enhanced).toContain("print_hatch_s1");
    expect(enhanced).toContain('fill="url(#print_hatch_s1)"');
    expect(enhanced).toContain('stroke="#0F172A"');
    expect(enhanced).toContain('stroke-width="1.62"');
  });

  it("keeps upgraded NotebookLM Zero-DSL prompt guidance strings concise (< 500 chars)", () => {
    const gPrimaryAr = buildPrimaryStageFigurePromptGuidance("arabic");
    const gPrimaryEn = buildPrimaryStageFigurePromptGuidance("english");
    const gFuncAr = buildCartesianFunctionsPromptGuidance("arabic");
    const gFuncEn = buildCartesianFunctionsPromptGuidance("english");
    const gStats = buildStatisticsFigurePromptGuidance();

    for (const s of [gPrimaryAr, gPrimaryEn, gFuncAr, gFuncEn, gStats]) {
      expect(s.length).toBeLessThan(500);
    }
    expect(gFuncAr).toContain("cartesian_graph");
    expect(gFuncAr).toContain("number_line");
    expect(gStats).toContain("bar_chart");
  });

  it("renders Geometry Lab monochrome B&W & Primary stroke boost preview toggles with 44px touch height", () => {
    const html = renderToStaticMarkup(
      createElement(StudioGeometryLabPrintPreviewToggles, {
        monochromePrintSafe: true,
        primaryStrokeBoost: false,
        onToggleMonochrome: () => {},
        onTogglePrimaryStroke: () => {},
      })
    );
    expect(html).toContain("معاينة ليزرية");
    expect(html).toContain("سُمك خطوط الابتدائي");
    expect(html).toContain("min-h-[44px]");
    expect(html).toContain('aria-pressed="true"');
  });
});
