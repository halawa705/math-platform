import { describe, expect, it } from "vitest";
import { extractExamQuestionDiagrams } from "./exam-question-diagram-extractor";
import { buildStandardDocumentTitleSSOT } from "../ssot/curriculum-document-title-builder";
import {
  DEFAULT_PDF_PRINT_SETTINGS_SSOT,
  loadPersistedPDFPrintSettingsSSOT,
  savePersistedPDFPrintSettingsSSOT,
} from "../ssot/pdf-print-settings-ssot";
import {
  isLongDivisionEssayPrompt,
  isStudentAreaModelDrawingPrompt,
  resolveMinimumAlgorithmAnswerLines,
} from "../pdf-layout-engine/long-division-and-algorithm-space-detector";
import { classifyEditorialSlotTier } from "../pdf-layout-engine/modern-editorial-adaptive-columns-solver";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";

describe("Grade 5 Units 1-3 Real Output Regression (bar_model, area_model, long division, multi-unit header)", () => {
  it("1. Normalizes bar_model 'total' -> 'whole' and NEVER renders 'undefined'", () => {
    const block =
      'في النموذج الشريطي المقابل: [شكل: {"template":"bar_model","total":"8.74","parts":["x","2.52"]}] قيمة \\(x\\) تساوي `.....`.';
    const res = extractExamQuestionDiagrams({
      block,
      basePrompt: block,
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "l1",
      lessonTitleArabic: "المعادلات",
      orderNumber: 26,
      gradeId: "prim-5",
    });

    expect(res.rawSvgMarkup).toContain("<svg");
    expect(res.rawSvgMarkup).toContain("8.74");
    expect(res.rawSvgMarkup).toContain("2.52");
    expect(res.rawSvgMarkup).toContain(">x<");
    expect(res.rawSvgMarkup).not.toContain("undefined");
  });

  it("2. Recovers MCQ #37 stripped area_model from multiplication expression in answer line (33 x 27)", () => {
    const block = [
      'مسألة الضرب التي تعبر عن نموذج مساحة المستطيل المقابل: [شكل: {"template":"area_model","rows":,"cols":,"cells":[,]}] هي `.....`.',
      "(أ) \\(33 \\times 27\\)",
      "(ب) \\(33 \\times 72\\)",
      "(جـ) \\(23 \\times 37\\)",
      "(د) \\(72 \\times 30\\)",
      "الإجابة الصحيحة: (أ) \\(33 \\times 27\\)",
    ].join("\n");

    const res = extractExamQuestionDiagrams({
      block,
      basePrompt: 'مسألة الضرب التي تعبر عن نموذج مساحة المستطيل المقابل: [شكل: {"template":"area_model","rows":,"cols":,"cells":[,]}] هي `.....`.',
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "l3",
      lessonTitleArabic: "نموذج مساحة المستطيل",
      orderNumber: 37,
      gradeId: "prim-5",
    });

    expect(res.rawSvgMarkup).toContain("<svg");
    expect(res.rawSvgMarkup).toContain(">30<");
    expect(res.rawSvgMarkup).toContain(">3<");
    expect(res.rawSvgMarkup).toContain(">20<");
    expect(res.rawSvgMarkup).toContain(">7<");
    expect(res.rawSvgMarkup).toContain(">600<");
    expect(res.rawSvgMarkup).toContain(">210<");
    expect(res.rawSvgMarkup).toContain(">60<");
    expect(res.rawSvgMarkup).toContain(">21<");
  });

  it("3. Recovers MCQ #38 and #39 partial-row stripped area_model while preserving unknowns 'x' and 'b'", () => {
    const block38 = [
      'قيمة المجهول \\(x\\) في نموذج مساحة المستطيل المقابل: [شكل: {"template":"area_model","rows":,"cols":,"cells":[,["x",20]]}] هي `.....`.',
      "(أ) \\(30\\)",
      "(ب) \\(300\\)",
      "(جـ) \\(150\\)",
      "(د) \\(15\\)",
      "الإجابة الصحيحة: (جـ) \\(150\\)",
    ].join("\n");

    const res38 = extractExamQuestionDiagrams({
      block: block38,
      basePrompt: 'قيمة المجهول \\(x\\) في نموذج مساحة المستطيل المقابل:',
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "l3",
      lessonTitleArabic: "نموذج مساحة المستطيل",
      orderNumber: 38,
      gradeId: "prim-5",
    });
    expect(res38.rawSvgMarkup).toContain("<svg");
    expect(res38.rawSvgMarkup).toContain(">x<");
    expect(res38.rawSvgMarkup).toContain(">20<");
    expect(res38.rawSvgMarkup).toContain(">5<");
    expect(res38.rawSvgMarkup).toContain(">30<");
    expect(res38.rawSvgMarkup).toContain(">4<");
    expect(res38.rawSvgMarkup).not.toContain(">150<");

    const block39 = [
      'في نموذج مساحة المستطيل المقابل: [شكل: {"template":"area_model","rows":,"cols":,"cells":[,[100,"b"]]}] قيمة \\(b\\) تساوي `.....`.',
      "(أ) \\(10\\)",
      "(ب) \\(16\\)",
      "(جـ) \\(20\\)",
      "(د) \\(24\\)",
      "الإجابة الصحيحة: (ب) \\(16\\)",
    ].join("\n");

    const res39 = extractExamQuestionDiagrams({
      block: block39,
      basePrompt: 'في نموذج مساحة المستطيل المقابل:',
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "l3",
      lessonTitleArabic: "نموذج مساحة المستطيل",
      orderNumber: 39,
      gradeId: "prim-5",
    });
    expect(res39.rawSvgMarkup).toContain("<svg");
    expect(res39.rawSvgMarkup).toContain(">100<");
    expect(res39.rawSvgMarkup).toContain(">b<");
    expect(res39.rawSvgMarkup).toContain(">50<");
    expect(res39.rawSvgMarkup).toContain(">8<");
    expect(res39.rawSvgMarkup).not.toContain(">16<");
  });

  it("4. Recovers Essay #50 (54 x 33) leftParts without leaking A, B, C, and flags Essay #51 stripped error-analysis", () => {
    const prompt50 =
      'في نموذج مساحة المستطيل المقابل لعملية الضرب \\(54 \\times 33\\): [شكل: {"template":"area_model","rows":,"cols":[30,"A"],"cells":[[1500,"B"],[120,"C"]]}] أوجد قيمة كل من \\(A, B, C\\)، ثم أوجد ناتج الضرب الكلي.';

    const res50 = extractExamQuestionDiagrams({
      block: prompt50,
      basePrompt: prompt50,
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "l3",
      lessonTitleArabic: "نموذج مساحة المستطيل",
      orderNumber: 50,
      gradeId: "prim-5",
    });
    expect(res50.rawSvgMarkup).toContain("<svg");
    expect(res50.rawSvgMarkup).toContain(">50<");
    expect(res50.rawSvgMarkup).toContain(">4<");
    expect(res50.rawSvgMarkup).toContain(">30<");
    expect(res50.rawSvgMarkup).toContain(">A<");
    expect(res50.rawSvgMarkup).toContain(">1500<");
    expect(res50.rawSvgMarkup).toContain(">B<");
    expect(res50.rawSvgMarkup).toContain(">120<");
    expect(res50.rawSvgMarkup).toContain(">C<");
    expect(res50.rawSvgMarkup).not.toContain(">150<");
    expect(res50.rawSvgMarkup).not.toContain(">12<");

    const prompt51 =
      'حلل الأخطاء في نموذج مساحة المستطيل المقابل لإيجاد ناتج \\(320 \\times 56\\): [شكل: {"template":"area_model","rows":,"cols":,"cells":[,]}] ثم أعد حله بطريقة صحيحة.';
    const res51 = extractExamQuestionDiagrams({
      block: prompt51,
      basePrompt: prompt51,
      rawDrawing: "",
      branchId: "numbers",
      lessonId: "l3",
      lessonTitleArabic: "نموذج مساحة المستطيل",
      orderNumber: 51,
      gradeId: "prim-5",
    });
    expect(res51.figureDiagnosticsAr?.length).toBeGreaterThan(0);
    expect(res51.figureDiagnosticsAr?.[0]).toContain("تحليل الخطأ");
  });

  it("5. Allocates >= 6 lines for long division and >= 4 lines for area-model drawing essays without 3-col squeezing", () => {
    const longDivQ: PrintableMathQuestionItem = {
      id: "ld-1",
      questionNumber: 1,
      kind: "essay_algebra",
      branchBadgeAr: "الأعداد",
      marks: 3,
      promptAr: "أوجد خارج القسمة والباقي باستخدام القسمة المطولة: $3,456 \\div 16$",
      modelAnswerAr: "216",
    };
    const areaDrawQ: PrintableMathQuestionItem = {
      id: "am-1",
      questionNumber: 2,
      kind: "essay_algebra",
      branchBadgeAr: "الأعداد",
      marks: 2,
      promptAr: "باستخدام نموذج مساحة المستطيل، أوجد حاصل ضرب: $75 \\times 89$.",
      modelAnswerAr: "6,675",
    };

    expect(isLongDivisionEssayPrompt(longDivQ.promptAr)).toBe(true);
    expect(resolveMinimumAlgorithmAnswerLines(longDivQ)).toBe(6);
    expect(classifyEditorialSlotTier(longDivQ, false, "ed-pr")).toBeLessThanOrEqual(2);

    expect(isStudentAreaModelDrawingPrompt(areaDrawQ.promptAr, false)).toBe(true);
    expect(resolveMinimumAlgorithmAnswerLines(areaDrawQ)).toBe(4);
    expect(classifyEditorialSlotTier(areaDrawQ, false, "ed-pr")).toBeLessThanOrEqual(2);
  });

  it("6. Prevents Unit 1 name leakage in multi-unit review titles and drops document-specific header persistence", () => {
    const multiUnitTitle = buildStandardDocumentTitleSSOT({
      gradeId: "prim-5",
      unitTitleInput: "",
      lessonTitleInput:
        "الوحدة 1 (القيمة المكانية للأعداد العشرية وحسابها) كاملة + الوحدة 2 (العلاقات بين الأعداد) كاملة + الوحدة 3 (عملية الضرب) كاملة",
      omitLessonOrder: true,
    });
    expect(multiUnitTitle).toBe("5ب - تطبيقات الوحدات (1، 2، 3)");
    expect(multiUnitTitle).not.toContain("القيمة المكانية");

    const store = new Map<string, string>();
    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
        },
      },
    });
    try {
      savePersistedPDFPrintSettingsSSOT({
        ...DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        customDocumentTitle: "مراجعة شهر • عنوان قديم",
        headerCustomSubtitle: "سطر فرعي قديم",
        headerCustomBrandName: "منصة الفارس",
      });
      const reloaded = loadPersistedPDFPrintSettingsSSOT();
      expect(reloaded.customDocumentTitle).toBe(DEFAULT_PDF_PRINT_SETTINGS_SSOT.customDocumentTitle);
      expect(reloaded.headerCustomSubtitle).toBe("");
      expect(reloaded.headerCustomBrandName).toBe("منصة الفارس");
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, value: prevWindow });
    }
  });
});
