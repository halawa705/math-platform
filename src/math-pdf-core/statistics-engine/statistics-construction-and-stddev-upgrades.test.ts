import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { splitExamIntoPublicAndKey } from "@/core/exam-grading/online-exam-public-key-splitter";
import { parseNotebookLMExamQuestionsToIR } from "../ingestion/notebooklm-exam-questions-parser";
import { healPrintableMathQuestionItem } from "../ingestion/printable-question-self-healer-ssot";
import { convertQuestionAssessmentIRToPrintableItem, resolvePrintThemePalette } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { SolutionCartesianGraphBox } from "../pdf-layout-engine/solution-cartesian-graph-box";
import { StructuredStepByStepSolutionBox } from "../pdf-layout-engine/structured-step-by-step-solution-box";
import { StudentAnswerSpaceDocker } from "../pdf-layout-engine/student-answer-space-docker";
import {
  clearStudioEditedSheetDraft,
  loadStudioEditedSheetDraft,
  saveStudioEditedSheetDraft,
} from "@/core/ssot/studio-edited-sheet-draft-storage";
import StudioPrintableQuestionsVisualEditor from "../../features/generation-studio-hub/studio-printable-questions-visual-editor";
import {
  createBlankPrintableQuestionItem,
  movePrintableQuestionInList,
} from "../../features/generation-studio-hub/studio-printable-questions-list-actions";
import StudioQuestionFigureControlsPanel from "../../features/generation-studio-hub/studio-question-figure-controls-panel";
import StudioUniversalStatsChartEditor from "../../features/generation-studio-hub/studio-universal-stats-chart-editor";
import { enrichStandardDeviationSolutionWithTable } from "./standard-deviation-solution-table-synthesizer";

describe("Grade 6 & Prep 3 Statistics Solution-Only Construction & Std-Dev Formula Upgrades", () => {
  it("1. Keeps student prompt free of Dot Plot while synthesizing exact solutionRawSvgMarkup for Grade 6 construction questions", () => {
    const questions = parseNotebookLMExamQuestionsToIR({
      rawText: [
        "=== [سؤال: 1] ===",
        "النوع: مقالي",
        "النص: مثل البيانات الآتية بمخطط النقاط: 14, 16, 14, 18, 20، ثم احسب المدى بيانياً.",
        "خطوات_الحل: أصغر قيمة = 14 وأكبر قيمة = 20؛ المدى = 20 - 14 = 6",
      ].join("\n"),
      branchId: "statistics_probability",
      unitId: "u6",
      lessonId: "dot-plot-prim6",
      lessonTitleArabic: "التمثيل بالنقاط",
      gradeId: "prim6",
      stage: "primary",
      numeralMode: "western",
      notationLanguage: "english",
    });

    expect(questions).toHaveLength(1);
    const q = questions[0];
    expect(q.attachedGeometryFigure).toBeUndefined();
    expect(q.rawSvgMarkup).toBeUndefined();
    expect(q.solutionRawSvgMarkup).toContain("<svg");
    expect(q.solutionRawSvgMarkup).toContain('data-given-values="14,2"');

    const printable = healPrintableMathQuestionItem(
      convertQuestionAssessmentIRToPrintableItem(q, "الإحصاء والاحتمالات")
    );
    expect(printable.geometryFigure).toBeUndefined();
    expect(printable.rawSvgMarkup).toBeUndefined();
    expect(printable.solutionRawSvgMarkup).toContain("<svg");

    const { publicQuestions, answerKey } = splitExamIntoPublicAndKey(questions);
    expect(publicQuestions[0]).not.toHaveProperty("solutionRawSvgMarkup");
    expect(answerKey[0].solutionRawSvgMarkup).toContain("<svg");
  });

  it("2. Synthesizes Box Plot SVG ONLY inside solutions for both 5-number summary and raw data construction questions", () => {
    const qs = parseNotebookLMExamQuestionsToIR({
      rawText: [
        "=== [سؤال: 1] ===",
        "النوع: مقالي",
        "النص: مثل بيانياً بمخطط صندوق تقريبي مجموعة بيانات إذا علمت أن: القيمة الدنيا = 20، الربيع الأول = 35، الوسيط = 50، الربيع الثالث = 65، القيمة القصوى = 80.",
        "خطوات_الحل: نحدد القيم الخمس على خط الأعداد ثم نرسم الصندوق والطرفين.",
        "=== [سؤال: 2] ===",
        "النوع: مقالي",
        "النص: مثل القيم الآتية بمخطط الصندوق: 12، 15، 18، 20، 22، 25، 30.",
        "خطوات_الحل: الوسيط = 20، الربيع الأدنى = 15، الربيع الأعلى = 25.",
      ].join("\n"),
      branchId: "statistics_probability",
      unitId: "u6",
      lessonId: "box-plot-prim6",
      lessonTitleArabic: "مخطط الصندوق",
      gradeId: "prim6",
      stage: "primary",
    });

    expect(qs).toHaveLength(2);
    expect(qs[0].attachedGeometryFigure).toBeUndefined();
    expect(qs[0].solutionRawSvgMarkup).toContain('data-given-values="20,35,50,65,80"');
    expect(qs[1].attachedGeometryFigure).toBeUndefined();
    expect(qs[1].solutionRawSvgMarkup).toContain('data-given-values="12,15,20,25,30"');
  });

  it("3. Renders solutionRawSvgMarkup cleanly inside SolutionCartesianGraphBox & StructuredStepByStepSolutionBox", () => {
    const qs = parseNotebookLMExamQuestionsToIR({
      rawText: [
        "=== [سؤال: 1] ===",
        "النوع: مقالي",
        "النص: مثل البيانات الآتية بمخطط النقاط: 10, 20, 20, 30.",
        "خطوات_الحل: المدى = 30 - 10 = 20",
      ].join("\n"),
      branchId: "statistics_probability",
      unitId: "u6",
      lessonId: "dot-render",
      lessonTitleArabic: "مخطط النقاط",
    });
    const item = convertQuestionAssessmentIRToPrintableItem(qs[0], "الإحصاء");
    const boxHtml = renderToStaticMarkup(
      React.createElement(SolutionCartesianGraphBox, {
        solutionRawSvgMarkup: item.solutionRawSvgMarkup,
      })
    );
    expect(boxHtml).toContain("التمثيل الإحصائي النموذجي");
    expect(boxHtml).toContain("<svg");

    const palette = resolvePrintThemePalette("sky_editorial");
    const solHtml = renderToStaticMarkup(
      React.createElement(StructuredStepByStepSolutionBox, {
        item,
        palette,
        themeId: "sky_editorial",
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(solHtml).toContain("التمثيل الإحصائي النموذجي");
    expect(solHtml).toContain("<svg");
  });

  it("4. Appends verified final Standard Deviation formula step automatically and supports Arabic notation", () => {
    const enResult = enrichStandardDeviationSolutionWithTable({
      promptText: "احسب الانحراف المعياري للقيم: 8، 9، 7، 6، 5.",
      solutionSteps: ["الوسط الحسابي = 7"],
      modelAnswerText: "7",
      notationLanguage: "english",
    });
    expect(enResult).not.toBeNull();
    expect(enResult!.enrichedSteps.some((s) => s.includes("\\sigma = \\sqrt{\\frac{10}{5}} \\approx 1.41"))).toBe(true);

    const arResult = enrichStandardDeviationSolutionWithTable({
      promptText: "احسب الانحراف المعياري للتوزيع: القيم (س): 1، 2، 3 ؛ التكرار (ك): 2، 6، 2",
      solutionSteps: ["الوسط الحسابي س̄ = 2"],
      modelAnswerText: "0.63",
      notationLanguage: "arabic",
    });
    expect(arResult).not.toBeNull();
    expect(arResult!.enrichedSteps.some((s) => s.includes("| س | ك | س × ك |"))).toBe(true);
    expect(arResult!.enrichedSteps.some((s) => s.includes("ع = √(4 ÷ 10)") && s.includes("0.63"))).toBe(true);
  });

  it("5. Generates empty graduated number line for students without leaking box/dots and renders edit/delete + PDF export UI", () => {
    const qs = parseNotebookLMExamQuestionsToIR({
      rawText: [
        "=== [سؤال: 1] ===",
        "النوع: مقالي",
        "النص: مثل القيم الآتية بمخطط الصندوق: 12، 15، 18، 20، 22، 25، 30.",
        "خطوات_الحل: الوسيط = 20، الربيع الأدنى = 15، الربيع الأعلى = 25.",
        "=== [سؤال: 2] ===",
        "النوع: مقالي",
        "النص: مثل البيانات الآتية بمخطط النقاط: 10, 20, 20, 30.",
        "خطوات_الحل: المدى = 20",
      ].join("\n"),
      branchId: "statistics_probability",
      unitId: "u6",
      lessonId: "blank-axis-check",
      lessonTitleArabic: "مخطط الصندوق والنقاط",
      gradeId: "prim6",
      stage: "primary",
    });

    expect(qs).toHaveLength(2);
    expect(qs[0].blankStudentAxisSvgMarkup).toContain('data-blank-student-axis="true"');
    expect(qs[0].blankStudentAxisSvgMarkup).not.toContain("<rect");
    expect(qs[1].blankStudentAxisSvgMarkup).toContain('data-blank-student-axis="true"');
    expect(qs[1].blankStudentAxisSvgMarkup).not.toContain("<circle");

    const studentSpaceHtml = renderToStaticMarkup(
      React.createElement(StudentAnswerSpaceDocker, {
        isBookletDrill: true,
        isBookletHomework: false,
        primaryHex: "#0284C7",
        answerSpaceStyle: "dotted",
        lineCount: 2,
        blankStudentAxisSvgMarkup: qs[0].blankStudentAxisSvgMarkup,
      })
    );
    expect(studentSpaceHtml).toContain('data-blank-student-axis="true"');

    const printableItems = qs.map((q) => convertQuestionAssessmentIRToPrintableItem(q, "الإحصاء"));
    const editorHtml = renderToStaticMarkup(
      React.createElement(StudioPrintableQuestionsVisualEditor, {
        questions: printableItems,
        notationLanguage: "english",
        onUpdateQuestions: () => {},
        onUpdateForms: () => {},
        onGoToPreview: () => {},
        onBackToBuilder: () => {},
      })
    );
    expect(editorHtml).toContain("طباعة / تصدير PDF");
    expect(editorHtml).toContain("تعديل");
    expect(editorHtml).toContain("حذف");

    const boxQuickHtml = renderToStaticMarkup(
      React.createElement(StudioUniversalStatsChartEditor, {
        solutionSvg: printableItems[0].solutionRawSvgMarkup,
        numeralMode: "western",
        onChangeSvg: () => {},
      })
    );
    expect(boxQuickHtml).toContain("محرر جميع الأشكال الإحصائية");
    expect(boxQuickHtml).toContain("الوسيط");
    expect(boxQuickHtml).toContain("الربيع الأول");

    const dotQuickHtml = renderToStaticMarkup(
      React.createElement(StudioUniversalStatsChartEditor, {
        solutionSvg: printableItems[1].solutionRawSvgMarkup,
        numeralMode: "western",
        onChangeSvg: () => {},
      })
    );
    expect(dotQuickHtml).toContain("أدخل جميع القيم مفصولة بفواصل");

    // تأكد من ظهور الأشكال داخل محرر الأسئلة على خلفية بيضاء صريحة (لا تتلاشى في الوضع الداكن)
    const figEditorHtml = renderToStaticMarkup(
      React.createElement(StudioPrintableQuestionsVisualEditor, {
        questions: [
          {
            ...printableItems[0],
            rawSvgMarkup: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" stroke="#0F172A" fill="none" /></svg>',
          },
        ],
        notationLanguage: "english",
        onUpdateQuestions: () => {},
        onUpdateForms: () => {},
        onGoToPreview: () => {},
        onBackToBuilder: () => {},
      })
    );
    expect(figEditorHtml).toContain("bg-white");
    expect(figEditorHtml).toContain("تكبير الشكل");
    expect(figEditorHtml).not.toContain("background-color:transparent");

    const figControlsHtml = renderToStaticMarkup(
      React.createElement(StudioQuestionFigureControlsPanel, {
        geometryFigure: {
          figureId: "tri_1",
          familyId: "triangle_family",
          branchId: "triangle_base_general",
          titleArabic: "مثلث",
          notationLanguage: "english",
          vertices: [
            { id: "v1", label: "A", position: { x: 10, y: 10 } },
            { id: "v2", label: "B", position: { x: 90, y: 10 } },
            { id: "v3", label: "C", position: { x: 50, y: 80 } },
          ],
          segments: [],
          angles: [],
        },
        hasAnyFigure: true,
        isFigureHidden: false,
        figureScaleOverride: 1.25,
        numeralMode: "western",
        notationLanguage: "english",
        onToggleHideFigure: () => {},
        onChangeGeometryFigure: () => {},
        onChangeFigureScaleOverride: () => {},
      })
    );
    expect(figControlsHtml).toContain("إخفاء الرسم");
    expect(figControlsHtml).toContain("تعديل أسماء النقاط");
    expect(figControlsHtml).toContain("مقاس الرسم");
    expect(figControlsHtml).toContain("كبير");
    expect(figControlsHtml).toContain("bg-white");

    // تأكد من عمل الحفظ التلقائي لمسودة الأسئلة واستعادتها ومسحها
    clearStudioEditedSheetDraft("review");
    saveStudioEditedSheetDraft({
      tabId: "review",
      sheetTitle: "مراجعة محفوظة",
      questions: printableItems,
      savedAtIso: "2026-12-02T11:00:00Z",
    });
    const loadedDraft = loadStudioEditedSheetDraft("review");
    expect(loadedDraft?.questions).toHaveLength(2);
    expect(loadedDraft?.sheetTitle).toBe("مراجعة محفوظة");

    const draftEditorHtml = renderToStaticMarkup(
      React.createElement(StudioPrintableQuestionsVisualEditor, {
        questions: printableItems,
        notationLanguage: "english",
        hasSavedDraft: true,
        onClearDraft: () => {},
        onUpdateQuestions: () => {},
        onUpdateForms: () => {},
        onGoToPreview: () => {},
        onBackToBuilder: () => {},
      })
    );
    expect(draftEditorHtml).toContain("محفوظ تلقائياً");
    expect(draftEditorHtml).toContain("مسح المسودة");
    expect(draftEditorHtml).toContain("➕ سؤال اختر");
    expect(draftEditorHtml).toContain("➕ سؤال مقالي");
    expect(draftEditorHtml).toContain("⬆");
    expect(draftEditorHtml).toContain("⬇");
    clearStudioEditedSheetDraft("review");

    // تأكد من إضافة سؤال جديد وتبديل الترتيب وإعادة الترقيم بدقة
    const addedMcq = createBlankPrintableQuestionItem("mcq", 3, "الإحصاء");
    expect(addedMcq.kind).toBe("mcq");
    expect(addedMcq.mcqChoicesAr).toHaveLength(4);
    const expanded = [...printableItems, addedMcq];
    const movedUp = movePrintableQuestionInList(expanded, addedMcq.id, "up");
    expect(movedUp.map((x) => x.id)).toEqual([printableItems[0].id, addedMcq.id, printableItems[1].id]);
    expect(movedUp.map((x) => x.questionNumber)).toEqual([1, 2, 3]);
  });
});
