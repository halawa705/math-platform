import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseNotebookLMExamQuestionsToIR } from "./notebooklm-exam-questions-parser";
import { extractExamQuestionDiagrams } from "./exam-question-diagram-extractor";
import { isLongDivisionEssayPrompt } from "../pdf-layout-engine/long-division-and-algorithm-space-detector";
import { packEditorialQuestionsAdaptive } from "../pdf-layout-engine/modern-editorial-adaptive-columns-solver";
import { buildModernEditorialFlowItems } from "../pdf-layout-engine/modern-editorial-flow-builder";
import { ModernEditorialItemRenderer } from "../pdf-layout-engine/modern-editorial-item-renderer";
import { resolvePrintThemePalette, type PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import { DEFAULT_OWNER_TEACHER_IDENTITY_SSOT } from "../ssot/pdf-teacher-branding-contract";

describe("Grade 5 Units 4-6 Real Output Regression (Table MCQ #50, Hoisted Prefix, Long Division, Monotonic Order, Empty Area Model)", () => {
  it("1. Preserves MCQ #50 containing a Markdown input/output table without swallowing it into MCQ #49", () => {
    const raw = [
      "#49 إذا كان المدخل \\(84\\)، والمخرج \\(12\\)، فإن قاعدة النمط هي `.....`.",
      "(أ) \\(n \\times 7\\)",
      "(ب) \\(n - 7\\)",
      "(جـ) \\(n + 7\\)",
      "(د) \\(n \\div 7\\)",
      "الإجابة الصحيحة: (د) \\(n \\div 7\\)",
      "",
      "#50 من جدول المدخلات والمخرجات التالي:",
      "| المدخل | \\(2\\) | \\(4\\) | \\(6\\) | \\(8\\) |",
      "| --- | --- | --- | --- | --- |",
      "| المخرج | \\(3\\) | \\(7\\) | \\(11\\) | \\(15\\) |",
      "قاعدة النمط هي `.....`.",
      "(أ) \\((n \\times 2) - 1\\)",
      "(ب) \\(n + 1\\)",
      "(جـ) \\((n \\times 2) + 1\\)",
      "(د) \\(n \\times 2\\)",
      "الإجابة الصحيحة: (أ) \\((n \\times 2) - 1\\)",
    ].join("\n");

    const parsed = parseNotebookLMExamQuestionsToIR({
      rawText: raw,
      branchId: "numbers",
      unitId: "u6",
      lessonId: "l1",
      lessonTitleArabic: "الأنماط العددية",
      gradeId: "prim-5",
    });

    expect(parsed).toHaveLength(2);
    expect(parsed[1].promptArabic).toContain("| المدخل |");
    expect(parsed[1].mcqChoicesArabic).toHaveLength(4);
    expect(parsed[1].correctMcqChoiceIndex).toBe(0);
  });

  it("2. Preserves hoisted stripped promptAr in ModernEditorialItemRenderer instead of duplicating banner text", () => {
    const q1: PrintableMathQuestionItem = {
      id: "rev-essay-52",
      questionNumber: 52,
      kind: "essay_algebra",
      branchBadgeAr: "الأعداد",
      marks: 3,
      promptAr: "أوجد قيمة التعبير العددي: $15 \\div 5 \\times 3 + 4$ باستخدام ترتيب العمليات الحسابية.",
      modelAnswerAr: "13",
    };
    const q2: PrintableMathQuestionItem = {
      id: "rev-essay-53",
      questionNumber: 53,
      kind: "essay_algebra",
      branchBadgeAr: "الأعداد",
      marks: 3,
      promptAr: "أوجد قيمة التعبير العددي: $64 \\div 0.32 + 0.1 \\times 3.2$.",
      modelAnswerAr: "200.32",
    };

    const { items } = buildModernEditorialFlowItems({
      questions: [q1, q2],
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });

    const subBanner = items.find((it) => it.kind === "editorial_sub_banner");
    expect(subBanner?.kind).toBe("editorial_sub_banner");
    if (subBanner?.kind === "editorial_sub_banner") {
      expect(subBanner.instructionAr).toContain("أوجد قيمة التعبير العددي:");
    }

    const groupItem = items.find((it) => it.kind === "editorial_question_group");
    expect(groupItem).toBeDefined();
    const html = renderToStaticMarkup(
      React.createElement(ModernEditorialItemRenderer, {
        item: groupItem!,
        settings: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, answerVisibilityMode: "questions_only" },
        palette: resolvePrintThemePalette("sky_editorial"),
        identity: DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
        questions: [q1, q2],
      })
    );
    expect(html).toContain("15");
    expect(html).not.toContain("أوجد قيمة التعبير العددي:");
  });

  it("3. Restricts isLongDivisionEssayPrompt to real long-division and division word problems", () => {
    expect(isLongDivisionEssayPrompt("في مسألة القسمة $323 \\div 17 = 19$، حدد كلًا من: المقسوم، والمقسوم عليه.")).toBe(false);
    expect(isLongDivisionEssayPrompt("أوجد خارج قسمة كل مما يلي: $36.9 \\div 0.01$ ، $2.75 \\div 10$ ، $745 \\div 100$.")).toBe(false);
    expect(isLongDivisionEssayPrompt("ضع قوى العدد 10 المناسبة: $625.7 \\div ..... = 6.257$")).toBe(false);
    expect(isLongDivisionEssayPrompt("أوجد قيمة التعبير العددي: $15 \\div 5 \\times 3 + 4$")).toBe(false);
    expect(isLongDivisionEssayPrompt("أوجد قيمة التعبير العددي: $64 \\div 0.32 + 0.1 \\times 3.2$")).toBe(false);
    expect(isLongDivisionEssayPrompt("التعبير العددي $[1.78 + 1.02 \\div 0.02] \\times 0.1 + 0.5$")).toBe(false);

    expect(isLongDivisionEssayPrompt("أوجد ناتج عملية القسمة التالية باستخدام خوارزمية القسمة المعيارية: $504 \\div 14$.")).toBe(true);
    expect(isLongDivisionEssayPrompt("أوجد ناتج عملية القسمة التالية والباقي باستخدام خوارزمية القسمة المعيارية: $7,157 \\div 23$.")).toBe(true);
    expect(isLongDivisionEssayPrompt("مدرسة بها $2,142$ طالبًا، أرادت إدارة المدرسة تقسيمهم إلى $34$ صفًا دراسيًا بالتساوي.")).toBe(true);
    expect(isLongDivisionEssayPrompt("تمت طباعة $2,679$ ورقة اختبار، ووضعت الأوراق في ملفات يحتوي كل ملف على $25$ ورقة.")).toBe(true);
    expect(isLongDivisionEssayPrompt("أوجد خارج القسمة باستخدام الخوارزمية المعيارية: $45.5 \\div 14$ ، $250 \\div 40$.")).toBe(true);
    expect(isLongDivisionEssayPrompt("أوجد ناتج القسمة باستخدام الخوارزمية المعيارية: $6.816 \\div 0.32$ ، $28.5 \\div 0.75$.")).toBe(true);
  });

  it("4. Packs mixed 2-col and 1-col essays in strict monotonic order without backwards jumps (67, 68, 69, 70)", () => {
    const makeEssay = (num: number, promptAr: string): PrintableMathQuestionItem => ({
      id: `q-${num}`,
      questionNumber: num,
      kind: "essay_algebra",
      branchBadgeAr: "الأعداد",
      marks: 2,
      promptAr,
      modelAnswerAr: "ج",
    });

    const qs = [
      makeEssay(67, "إذا كانت قاعدة النمط هي $n \\times 6$، وكان المخرج هو 24، فأوجد المدخل."),
      makeEssay(68, "لاحظ جدول المدخلات والمخرجات التالي، وأوجد قيمة A:\n| المدخل | 2 | 4 |\n| --- | --- | --- |\n| المخرج | 3 | 7 |"),
      makeEssay(69, "لاحظ جدول المدخلات والمخرجات التالي، وأوجد قيمة B:\n| المدخل | 1 | 2 |\n| --- | --- | --- |\n| المخرج | 7 | 8 |"),
      makeEssay(70, "يقول كمال إن قاعدة النمط: $4, 8, 16, 32$ هي $n + 4$. هل توافقه؟"),
    ];

    const packed = packEditorialQuestionsAdaptive({
      questions: qs,
      startNumber: 67,
      isSolved: false,
      idPrefix: "ed-pr",
    });

    const displayOrder = packed.flatMap((it) =>
      it.kind === "editorial_question_group" ? it.slots.map((s) => s.displayNumber) : []
    );
    expect(displayOrder).toEqual([67, 68, 69, 70]);
  });

  it("5. Emits clear diagnostic warning when NotebookLM strips all numbers from division area_model (Essay #2)", () => {
    const block =
      'اكتب مسألة القسمة التي يعبر عنها نموذج مساحة المستطيل المقابل: [شكل: {"template":"area_model","rows":,"cols":,"cells":[]}] ثم أوجد خارج القسمة.';
    const res = extractExamQuestionDiagrams({
      block,
      basePrompt: block,
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "l1",
      lessonTitleArabic: "القسمة",
      orderNumber: 2,
      gradeId: "prim-5",
    });

    expect(res.figureDiagnosticsAr?.length).toBeGreaterThan(0);
    expect(res.figureDiagnosticsAr?.[0]).toContain("نموذج مساحة المستطيل");
  });
});
