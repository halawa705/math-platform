import { describe, it, expect } from "vitest";
import { advisePageOrientationForQuestions } from "./page-orientation-advisor";
import { resolveExamAwarePDFSettings } from "./pdf-doc-autofit-defaults-resolver";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import { buildModernEditorialFlowItems } from "./modern-editorial-flow-builder";
import { packFlowItemsIntoPages } from "./flow-page-packer";
import { FLOW_DENSITY_PROFILES } from "./flow-page-geometry-constants";
import { estimateQuestionMinTableWidthPx } from "./ultra-wide-table-page-detector";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";

function makeWideTextComparisonTableQuestion(): PrintableMathQuestionItem {
  return {
    id: "q-wide-laws-1",
    questionNumber: 1,
    kind: "essay_geometry",
    branchBadgeAr: "الهندسة",
    marks: 2,
    ideaBannerTitleAr: "ملخص قوانين الأشكال الرباعية والمقارنة الشاملة",
    promptAr: "قارن بين خصائص الأشكال الرباعية",
    modelAnswerAr: "من الجدول",
    worksheetLawsTables: [
      {
        titleAr: "مقارنة شاملة بين المضلعات الرباعية",
        headerCells: [
          "الفكرة",
          "الخاصية الهندسية",
          "متوازي الأضلاع",
          "المستطيل",
          "المعين",
          "المربع",
          "شبه المنحرف",
          "الطائرة الورقية",
          "المضلع المنتظم",
        ],
        rows: [
          {
            ideaNumber: 1,
            labelAr: "توازي الأضلاع المتقابلة وتساويها في الطول",
            valueCells: [
              "كل ضلعين متقابلين متوازيان ومتساويان",
              "كل ضلعين متقابلين متوازيان ومتساويان",
              "كل ضلعين متقابلين متوازيان وجميعها متساوية",
              "جميع الأضلاع متساوية ومتوازية",
              "ضلعان فقط متوازيان غير متساويين",
              "كل ضلعين متجاورين متساويان",
              "جميع الأضلاع والزوايا متساوية",
            ],
          },
        ],
        ideaTitlesByNumber: { 1: "الخواص" },
        diagnosticsAr: [],
      },
    ],
  };
}

describe("page-orientation-advisor & per-page landscape rotation", () => {
  it("keeps global document portrait even when an ultra-wide textual table exists, and rotates ONLY that table page to landscape", () => {
    const wideTableQ = makeWideTextComparisonTableQuestion();
    const normalEssayQ: PrintableMathQuestionItem = {
      id: "q-normal-2",
      questionNumber: 2,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: "حلل تحليلاً تاماً: $x^2 - 25$",
      modelAnswerAr: "$(x - 5)(x + 5)$",
    };

    const advice = advisePageOrientationForQuestions([wideTableQ, normalEssayQ]);
    expect(advice.hasWideTable).toBe(true);
    expect(advice.recommendedOrientation).toBe("portrait");
    expect(advice.maxTableColumns).toBe(9);
    expect(advice.adviceMessageAr).toContain("ورقة الجدول العريض فقط بالعرض");

    const resolved = resolveExamAwarePDFSettings({
      persisted: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
      customTitle: "مراجعة النهائية في الهندسة",
      customQuestions: [wideTableQ, normalEssayQ],
    });
    expect(resolved.pageOrientation).toBe("portrait");

    const { items } = buildModernEditorialFlowItems({
      questions: [wideTableQ, normalEssayQ],
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });

    const pages = packFlowItemsIntoPages(items, new Map(), {
      budgets: { firstPagePx: 930, nextPagePx: 1035 },
      density: FLOW_DENSITY_PROFILES.ultra_compact,
      pageOrientation: "portrait",
    });

    expect(pages.length).toBeGreaterThanOrEqual(2);
    const landscapePages = pages.filter((p) => p.pageOrientation === "landscape");
    const portraitPages = pages.filter((p) => p.pageOrientation === "portrait");
    expect(landscapePages.length).toBe(1);
    expect(portraitPages.length).toBeGreaterThanOrEqual(1);
  });

  it("keeps 8-column numeric frequency / function tables 100% portrait without triggering landscape", () => {
    const numericTableQ: PrintableMathQuestionItem = {
      id: "q-num-table",
      questionNumber: 1,
      kind: "essay_algebra",
      branchBadgeAr: "الدوال",
      marks: 2,
      promptAr: [
        "مثل بيانياً الدالة مستخدماً الجدول التالي:",
        "| $x$ | -3 | -2 | -1 | 0 | 1 | 2 | 3 |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
        "| $f(x)$ | 9 | 4 | 1 | 0 | 1 | 4 | 9 |",
      ].join("\n"),
      modelAnswerAr: "من الرسم",
    };

    const assessment = estimateQuestionMinTableWidthPx(numericTableQ);
    expect(assessment.maxCols).toBe(8);
    expect(assessment.requiresLandscapePage).toBe(false);

    const advice = advisePageOrientationForQuestions([numericTableQ]);
    expect(advice.hasWideTable).toBe(false);
    expect(advice.recommendedOrientation).toBe("portrait");
  });
});
