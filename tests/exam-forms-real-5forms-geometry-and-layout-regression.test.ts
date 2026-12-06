import { describe, expect, it } from "vitest";
import { parseNotebookLMExamForms } from "@math-pdf-core/ingestion/notebooklm-exam-forms-parser";
import { shouldTriggerGeometryDiagramForPrompt } from "@math-pdf-core/ingestion/unsolicited-diagram-guard";
import { evaluatePageCandidate } from "@math-pdf-core/pdf-layout-engine/flow-page-break-cost-evaluator";
import { FLOW_DENSITY_PROFILES } from "@math-pdf-core/pdf-layout-engine/flow-page-geometry-constants";
import type { FlowItem } from "@math-pdf-core/pdf-layout-engine/flow-item-model";

describe("real 5-form NotebookLM parser, layout, and anti-diagram regressions", () => {
  it("parses form letters cleanly without [FORM: 1] bleed and strips duplicate (ب)/(جـ)/(د) choice prefixes", () => {
    const sample = [
      "=== [FORM: 1] | النموذج: أ ===",
      "=== [QUESTION: 1] | النموذج: أ | النوع: MCQ | الدرس: المربع الكامل | الدرجة: 1 ===",
      "النص: إذا كان المقدار $4x^2 + kx + 25$ مربعاً كاملاً، فإن قيمة $k$ تساوي:",
      "الرسم: ",
      "البدائل: (أ) $\\pm 10$ | (ب) $\\pm 20$ | (جـ) $20$ | (د) $\\pm 100$",
      "الإجابة_الصحيحة: (ب) $\\pm 20$",
      "=== [FORM: 5] | النموذج: هـ ===",
      "=== [QUESTION: 1] | النموذج: هـ | النوع: MCQ | الدرس: المربع الكامل | الدرجة: 1 ===",
      "النص: إذا كان المقدار $25x^2 + kx + 1$ مربعاً كاملاً، فإن القيمة الموجبة لـ $k$ هي:",
      "الرسم: ",
      "البدائل: (أ) $5$ | (ب) $10$ | (جـ) $20$ | (د) $50$",
      "الإجابة_الصحيحة: (ب) $10$",
    ].join("\n");

    const forms = parseNotebookLMExamForms({
      rawText: sample,
      branchId: "plane_geometry",
      unitId: "u1",
      lessonId: "l1",
      lessonTitleArabic: "اختبار شهر",
      expectedFormsCount: 2,
      gradeId: "prep2",
      notationLanguage: "english",
      numeralMode: "western",
    });

    expect(forms).toHaveLength(2);
    expect(forms[0].formTitleAr).toBe("النموذج (أ)");
    expect(forms[1].formTitleAr).toBe("النموذج (هـ)");
    expect(forms[0].questions[0].mcqChoicesArabic).toEqual([
      "$\\pm 10$",
      "$\\pm 20$",
      "$20$",
      "$\\pm 100$",
    ]);
    expect(forms[0].questions[0].attachedGeometryFigure).toBeUndefined();
  });

  it("suppresses unsolicited empty diagrams on theoretical geometry and algebra factoring MCQs", () => {
    const prompts = [
      "في $\\triangle ABC$ إذا كان $(AC)^2 = (AB)^2 + (BC)^2 + 5$ ، فإن $\\angle B$ تكون:",
      "الأعداد التي تصلح أن تكون أطوال أضلاع مثلث قائم الزاوية هي:",
      "الشعاع المرسوم من منتصف أحد أضلاع مثلث موازياً أحد الضلعين الآخرين:",
      "عدد متوسطات المثلث القائم الزاوية يساوي:",
      "نقطة تقاطع متوسطات المثلث تقسم كلاً منها بنسبة .......... من جهة القاعدة.",
      "القطعة المستقيمة الواصلة بين منتصفي ضلعين في مثلث .......... الضلع الثالث.",
      "النسبة بين طول متوسط المثلث القائم الخارج من رأس القائمة وطول وتر هذا المثلث هي:",
      "حلل بإكمال المربع تحليلاً كاملاً: $x^4 + 4y^4$",
    ];
    for (const p of prompts) {
      expect(
        shouldTriggerGeometryDiagramForPrompt({
          promptArabic: p,
          hasExplicitTag: false,
          branchId: "plane_geometry",
          gradeId: "prep2",
        }),
        p
      ).toBe(false);
    }
  });

  it("penalizes orphaned exam_section_banner at the bottom of a non-last page", () => {
    const banner: FlowItem = { kind: "exam_section_banner", id: "sec2", title: "السؤال الثاني", subtitle: "" };
    const dummyQ: FlowItem = {
      kind: "question",
      id: "q1",
      span: "column",
      question: {} as never,
      displayNumber: 1,
      isWorkedExample: false,
    };
    const res = evaluatePageCandidate(
      {
        heights: new Map([["sec2", 34], ["q1", 100]]),
        heightOf: (it) => (it.id === "sec2" ? 34 : 100),
        stretchRoomOf: () => 0,
        budgets: { firstPagePx: 900, firstPageCompactPx: 940, nextPagePx: 960, headerStdPx: 80, headerCompactPx: 50, footerPx: 25, sheetHeightPx: 1122 },
        density: FLOW_DENSITY_PROFILES.standard_balanced,
      },
      [dummyQ, banner],
      { isFirstPage: true, isLastPage: false }
    );
    expect(res.cost).toBeGreaterThanOrEqual(500);
  });
});
