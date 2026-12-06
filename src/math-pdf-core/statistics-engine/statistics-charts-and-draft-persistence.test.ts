import { describe, expect, it } from "vitest";
import { buildPieChartSvgMarkup } from "./pie-chart-svg-builder";
import { buildGrade6BarChartSvgMarkup } from "./primary-grade6-bar-chart-svg-builder";
import { buildDoubleBarChartSvgMarkup } from "./double-bar-chart-svg-builder";
import { buildGrade6HistogramSvgMarkup } from "./primary-grade6-histogram-svg-builder";
import { buildFrequencyPolygonOrCurveSvgMarkup } from "./frequency-polygon-curve-svg-builder";
import {
  clearStudioEditedSheetDraft,
  loadStudioEditedSheetDraft,
  loadStudioEditedSheetDraftAsync,
  saveStudioEditedSheetDraft,
} from "@/core/ssot/studio-edited-sheet-draft-storage";
import {
  loadStudioGlobalContextSSOT,
  saveStudioGlobalContextSSOT,
} from "@/core/ssot/studio-state-persistence-ssot";

describe("Statistics SVGs (Enlarged Pie Legend & Non-Overlapping Y-Axis) & Draft Persistence", () => {
  it("renders enlarged pie legend and slice percentages with clean horizontal buffer", () => {
    const svg = buildPieChartSvgMarkup({
      chartType: "pie_chart",
      titleArabic: "القطاعات الدائرية",
      categories: [
        { label: "الحافلة المدرسية", value: 18 },
        { label: "السيارة الخاصة", value: 12 },
        { label: "مشياً", value: 6 },
        { label: "الدراجة", value: 4 },
      ],
      rawText: "",
    });

    expect(svg).toContain("M 76 ");
    expect(svg).toContain("A 62 62");
    expect(svg).toContain('x="339"');
    expect(svg).toContain('width="13"');
    expect(svg).toContain('x="332"');
    expect(svg).toContain('font-size="11.5"');
    expect(svg).toContain('font-size="11"');
    expect(svg).not.toContain("((");
  });

  it("isolates Y-axis tick numbers left of axis and centers Arabic Y-axis label safely inside canvas across all axis charts", () => {
    const barSvg = buildGrade6BarChartSvgMarkup({
      titleArabic: "التمثيل بالأعمدة",
      xLabelArabic: "الفئات",
      yLabelArabic: "التكرار / القيمة",
      bars: [
        { categoryLabel: "الموسيقي", frequency: 12 },
        { categoryLabel: "الرسم", frequency: 10 },
      ],
    });
    expect(barSvg).toContain('direction="ltr"');
    expect(barSvg).toContain('x="42.0"');
    expect(barSvg).toContain('<text x="84" y="24" direction="rtl" unicode-bidi="embed" text-anchor="middle"');

    const doubleBarSvg = buildDoubleBarChartSvgMarkup({
      titleArabic: "أعمدة مزدوجة",
      xLabelArabic: "الفئات",
      yLabelArabic: "التكرار",
      series1Label: "أول",
      series2Label: "ثان",
      bars: [{ categoryLabel: "أ", series1Value: 5, series2Value: 8 }],
    });
    expect(doubleBarSvg).toContain('direction="ltr"');
    expect(doubleBarSvg).toContain('x="42.0"');
    expect(doubleBarSvg).toContain('x="84"');

    const histSvg = buildGrade6HistogramSvgMarkup({
      titleArabic: "المدرج التكراري",
      xLabelArabic: "الفترات",
      yLabelArabic: "التكرار",
      intervals: [
        { intervalLabel: "10-", frequency: 5, lowerBound: 10, upperBound: 20 },
        { intervalLabel: "20-", frequency: 9, lowerBound: 20, upperBound: 30 },
      ],
    });
    expect(histSvg).toContain('direction="ltr"');
    expect(histSvg).toContain('x="42.0"');
    expect(histSvg).toContain('x="84"');

    const polySvg = buildFrequencyPolygonOrCurveSvgMarkup({
      chartType: "frequency_polygon",
      titleArabic: "المضلع التكراري",
      categories: [
        { label: "15", value: 4 },
        { label: "25", value: 8 },
      ],
      rawText: "",
    });
    expect(polySvg).toContain('direction="ltr"');
    expect(polySvg).toContain('x="37.0"');
  });

  it("persists edited questions and activePane cleanly across reloads (sync + async mirror)", async () => {
    clearStudioEditedSheetDraft("booklet");
    saveStudioGlobalContextSSOT({ activeTabId: "booklet", activePane: "inspect" });
    saveStudioEditedSheetDraft({
      tabId: "booklet",
      sheetTitle: "القطاعات الدائرية",
      questions: [
        {
          id: "q-saved-1",
          questionNumber: 31,
          kind: "mcq",
          branchBadgeAr: "الإحصاء",
          marks: 1,
          promptAr: "سؤال معدل",
          modelAnswerAr: "أ",
          rawSvgMarkup: "<svg></svg>",
        },
      ],
      savedAtIso: new Date().toISOString(),
    });

    const syncLoaded = loadStudioEditedSheetDraft("booklet");
    const asyncLoaded = await loadStudioEditedSheetDraftAsync("booklet");
    const persistedCtx = loadStudioGlobalContextSSOT();

    expect(syncLoaded?.questions?.[0]?.rawSvgMarkup).toBe("<svg></svg>");
    expect(asyncLoaded?.questions?.[0]?.questionNumber).toBe(31);
    expect(persistedCtx.activePane).toBe("inspect");
    clearStudioEditedSheetDraft("booklet");
  });
});
