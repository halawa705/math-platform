import { describe, expect, it } from "vitest";
import { buildWorksheetDrillNotebookLMPrompt } from "./worksheet-drill-prompt-builder";
import { buildWorksheetLawsEncyclopediaPrompt } from "./worksheet-laws-reference-prompt-builder";
import { buildRemedialWorksheetNotebookLMPrompt } from "./remedial-worksheet-prompt-builder";
import { parseNotebookLMWorksheetResponse } from "../ingestion/notebooklm-worksheet-parser";
import { buildModernEditorialFlowItems } from "../pdf-layout-engine/modern-editorial-flow-builder";
import { buildFlowItems } from "../pdf-layout-engine/flow-items-builder";

describe("worksheet three modes & laws-only rendering", () => {
  it("enforces one law per row and parenthetical usage in Mode 1 (concept_and_drills)", () => {
    const prompt = buildWorksheetDrillNotebookLMPrompt({
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      branchId: "analytic_geometry",
      lessonTitleArabic: "معادلة الخط المستقيم",
      workedExamplesCount: 2,
      quickMcqCount: 8,
      quickEssayCount: 4,
      durationMinutes: 25,
    });

    expect(prompt).toContain("كل قانون في صف/سطر مستقل لوحده");
    expect(prompt).toContain("(يُستخدم في:");
  });

  it("builds Mode 2 Laws Encyclopedia prompt covering core + small laws with lesson dividers", () => {
    const prompt = buildWorksheetLawsEncyclopediaPrompt({
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      branchId: "analytic_geometry",
      lessonTitleArabic: "معادلة الخط المستقيم، الميل",
      targetPagesCount: 4,
    });

    expect(prompt).toContain("قوانين فقط — بدون أسئلة");
    expect(prompt).toContain("القوانين الأساسية");
    expect(prompt).toContain("القوانين الصغيرة والفرعية");
    expect(prompt).toContain("كل قانون في صف/سطر مستقل تماماً لوحده");
    expect(prompt).toContain("(يُستخدم في:");
    expect(prompt).toContain("=== [LAWS_TABLE: 1]");
    expect(prompt).toContain("=== [LAWS_TABLE: 2]");
  });

  it("parses multi-lesson Laws-Only output and emits lesson dividers + laws tables with ZERO empty questions", () => {
    const rawLawsOnly = [
      "=== [WORKSHEET_CORE] ===",
      "اسم_الدرس: موسوعة القوانين — الهندسة التحليلية",
      "الفكرة_العامة: جميع القوانين الأساسية والفرعية مع استخدام كل قانون.",
      "حصر_الأفكار:",
      "- الفكرة 1: معادلة الخط المستقيم | عدد_الأسئلة: 0",
      "- الفكرة 2: البعد بين نقطتين | عدد_الأسئلة: 0",
      "=== [LAWS_TABLE: 1] | العنوان: الدرس 1: معادلة الخط المستقيم | الأبعاد: 3 × 2 ===",
      "| نوع واسم القانون | القانون الرياضي (في ماذا يُستخدم) |",
      "| --- | --- |",
      "| أساسي — صورة الميل والمقطع | $y = mx + b$ (يُستخدم في: كتابة معادلة الخط بمعلومية الميل والجزء المقطوع) |",
      "| أساسي — نقطة وميل | $y - y_1 = m(x - x_1)$ (يُستخدم في: كتابة معادلة الخط بمعلومية نقطة والميل) |",
      "| فرعي — الميل من المعادلة العامة | $m = -\\frac{a}{b}$ (يُستخدم في: حساب الميل مباشرة من معادلة $ax+by+c=0$) |",
      "=== [LAWS_TABLE: 2] | العنوان: الدرس 2: البعد بين نقطتين والمنتصف | الأبعاد: 2 × 2 ===",
      "| نوع واسم القانون | القانون الرياضي (في ماذا يُستخدم) |",
      "| --- | --- |",
      "| أساسي — قانون البعد | $d = \\sqrt{(x_2-x_1)^2+(y_2-y_1)^2}$ (يُستخدم في: حساب طول قطعة مستقيمة) |",
      "| فرعي — نقطة المنتصف | $M = (\\frac{x_1+x_2}{2}, \\frac{y_1+y_2}{2})$ (يُستخدم في: إيجاد منتصف قطعة مستقيمة) |",
    ].join("\n");

    const parsed = parseNotebookLMWorksheetResponse({
      rawText: rawLawsOnly,
      branchId: "analytic_geometry",
      branchNameAr: "الهندسة التحليلية",
      lessonTitleArabic: "الهندسة التحليلية",
      gradeId: "prep-3",
    });

    expect(parsed).toHaveLength(2);
    expect(parsed[0].isLawsOnlyAnchor).toBe(true);
    expect(parsed[1].isLawsOnlyAnchor).toBe(true);
    expect(parsed[0].ideaBannerTitleAr).toContain("الدرس 1");
    expect(parsed[1].ideaBannerTitleAr).toContain("الدرس 2");
    expect(parsed[0].worksheetLawsTables?.[0].rows).toHaveLength(3);
    expect(parsed[1].worksheetLawsTables?.[0].rows).toHaveLength(2);

    const editorialFlow = buildModernEditorialFlowItems({
      questions: parsed,
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });
    const edCapsules = editorialFlow.items.filter((i) => i.kind === "idea_capsule");
    const edQuestions = editorialFlow.items.filter(
      (i) => i.kind === "question" || i.kind === "editorial_question_group"
    );
    expect(edCapsules.length).toBeGreaterThanOrEqual(2);
    expect(edQuestions).toHaveLength(0);

    const editorialAnsOnly = buildModernEditorialFlowItems({
      questions: parsed,
      includeAnswerKey: true,
      answerVisibilityMode: "answer_key_only",
    });
    expect(editorialAnsOnly.items.filter((i) => i.kind === "idea_capsule").length).toBeGreaterThanOrEqual(2);

    const classicFlow = buildFlowItems({
      questions: parsed,
      columnsCount: 2,
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });
    expect(classicFlow.items.filter((i) => i.kind === "idea_capsule")).toHaveLength(2);
    expect(classicFlow.items.filter((i) => i.kind === "question")).toHaveLength(0);
  });

  it("builds Mode 3 Hybrid Remedial prompt with condensed laws, parenthetical usage, worked examples, and drills", () => {
    const prompt = buildRemedialWorksheetNotebookLMPrompt({
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      lessons: [
        {
          lessonTitleAr: "الميل والتوازي",
          branchId: "analytic_geometry",
          examineeErrorPct: 68,
          topCommonMistakeAr: "نسيان إشارة السالب عند حساب الميل",
        },
      ],
      workedExamplesCount: 2,
      mcqCount: 12,
      essayCount: 6,
      targetPagesCount: 6,
    });

    expect(prompt).toContain("كل قانون في صف/سطر مستقل لوحده");
    expect(prompt).toContain("(يُستخدم في:");
    expect(prompt).toContain("(2) أمثلة محلولة");
    expect(prompt).toContain("=== [EXAMPLE: 1]");
    expect(prompt).toContain("(12) اختيار من متعدد [MCQ] + (6) مقالي [ESSAY]");
    expect(prompt).toContain("68٪");
  });
});
