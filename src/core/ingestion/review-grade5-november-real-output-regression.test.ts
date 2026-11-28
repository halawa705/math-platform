import { describe, expect, it } from "vitest";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "./notebooklm-booklet-stages-merger";
import { parseNotebookLMWorksheetResponse } from "./notebooklm-worksheet-parser";
import { buildFinalReviewNotebookLMPrompt } from "../prompts/final-review-prompt-builder";

const REAL_STAGE1_MCQ_SAMPLE = `
#1 قيمة \\(8 \\times 100 = \\dots\\)
(أ) \\(8\\)
(ب) \\(80\\)
(جـ) \\(800\\)
(د) \\(8,000\\)
الإجابة الصحيحة: (جـ) \\(800\\)

#4 [نموذج بصري: مستطيل مساحة مقسم إلى أربعة أجزاء؛ البعدان الأفقيان هما \\(30\\) و \\(8\\)، والبعدان الرأسيان هما \\(10\\) و \\(7\\)، ومساحات الأجزاء الناتجة هي \\(300\\) و \\(80\\) و \\(210\\) و \\(56\\). المطلوب: مسألة الضرب التي يُعبر عنها هذا النموذج]
(أ) \\(37 \\times 18\\)
(ب) \\(38 \\times 17\\)
(جـ) \\(30 \\times 87\\)
(د) \\(83 \\times 71\\)
الإجابة الصحيحة: (ب) \\(38 \\times 17\\)

#5 [نموذج بصري: مستطيل مساحة مقسم إلى أربعة أجزاء؛ البعدان الأفقيان هما \\(40\\) و \\(5\\)، والبعدان الرأسيان هما \\(20\\) و \\(3\\)، ومساحات الأجزاء المعطاة هي \\(800\\) و \\(100\\) و \\(120\\) والمستطيل الأخير قيمته \\(X\\). المطلوب: قيمة المجهول \\(X\\)]
(أ) \\(8\\)
(ب) \\(23\\)
(جـ) \\(15\\)
(د) \\(150\\)
الإجابة الصحيحة: (جـ) \\(15\\)

#27 [نموذج بصري: مستطيل مساحة يمثل عملية قسمة؛ المقسوم عليه \\(14\\) مكتوب على يسار المستطيل، وداخل المستطيل مقسم إلى جزأين بمساحة \\(700\\) و \\(56\\)، ومكتوب أعلى المستطيل خارجا القسمة الجزئيان \\(50\\) و \\(4\\). المطلوب: مسألة القسمة المعبر عنها بالنموذج]
(أ) \\(756 \\div 14 = 54\\)
(ب) \\(756 \\div 54 = 14\\)
(جـ) \\(700 \\div 14 = 50\\)
(د) \\(56 \\div 14 = 4\\)
الإجابة الصحيحة: (أ) \\(756 \\div 14 = 54\\)

#28 [نموذج بصري: مستطيل مساحة يمثل قسمة \\(450 \\div 12\\)؛ المقسوم عليه \\(12\\) على الجانب الأيسر، والأجزاء العليا هي \\(30\\) ثم \\(7\\)، والمتبقي بالأسفل \\(6\\). المطلوب: خارج قسمة المسألة وباقيها]
(أ) \\(30\\) والباقي \\(6\\)
(ب) \\(37\\) والباقي \\(0\\)
(جـ) \\(42\\) والباقي \\(6\\)
(د) \\(37\\) والباقي \\(6\\)
الإجابة الصحيحة: (د) \\(37\\) والباقي \\(6\\)

#45 [نموذج بصري: مستطيل مساحة يمثل ضرب \\(1.3 \\times 2.3\\)؛ البعدان الأفقيان هما \\(2\\) و \\(0.3\\)، والبعدان الرأسيان هما \\(1\\) و \\(0.3\\)، مساحات الأجزاء المحسوبة هي \\(2\\) و \\(0.3\\) و \\(0.6\\) والمستطيل الرابع الصغير به المجهول \\(Y\\). المطلوب: قيمة المجهول \\(Y\\)]
(أ) \\(0.9\\)
(ب) \\(0.09\\)
(جـ) \\(9\\)
(د) \\(0.009\\)
الإجابة الصحيحة: (ب) \\(0.09\\)

#46 [نموذج بصري: مستطيل مساحة مقسم إلى أربعة أجزاء؛ البعدان الأفقيان هما \\(3\\) و \\(0.5\\)، والبعدان الرأسيان هما \\(0.4\\) و \\(0.07\\). المطلوب: مسألة الضرب التي يمثلها هذا النموذج]
(أ) \\(35 \\times 47\\)
(ب) \\(0.35 \\times 0.47\\)
(جـ) \\(5.3 \\times 0.47\\)
(د) \\(3.5 \\times 0.47\\)
الإجابة الصحيحة: (د) \\(3.5 \\times 0.47\\)

#50 اشترى طارق \\(7\\) أقلام من نفس النوع، فإذا كان سعر القلم الواحد \\(6.5\\) جنيه، فإن إجمالي المبلغ الذي دفعه طارق يساوي:
(أ) \\(42.5\\) جنيهاً
(ب) \\(43.5\\) جنيهاً
(جـ) \\(46.5\\) جنيهاً
(د) \\(45.5\\) جنيهاً
الإجابة الصحيحة: (د) \\(45.5\\) جنيهاً

---
💡 يمكننا الآن الانتقال إلى المرحلة التالية لتجهيز بنك أسئلة (أكمل) أو (المسائل المقالية وخطوات الحل النموذجية) للوحدات نفسها لتغطية اختبار شهر نوفمبر بالكامل.
`;

const REAL_STAGE2_ESSAY_SAMPLE = `
#1 أوجد حاصل ضرب \\(75 \\times 89\\) باستخدام إستراتيجية نموذج مساحة المستطيل، موضحاً بالتحليل العددي أبعاد المستطيل والمساحات الجزئية الناتجة.

#2 باستخدام خاصية التوزيع في عملية الضرب، أوجد ناتج ضرب: \\(92 \\times 83\\) مع توضيح خطوات التفكيك وجمع نواتج الضرب الجزئية.

#3 [نموذج بصري: مستطيل مساحة مقسم إلى أربعة أجزاء لإيجاد حاصل ضرب \\(25 \\times 23\\)؛ البعدان الأفقيان هما \\(20\\) و \\(5\\)، والبعدان الرأسيان هما \\(20\\) و \\(3\\)؛ المساحات الجزئية الناتجة داخل المستطيل هي \\(400\\) و \\(100\\) و \\(60\\) والمستطيل الرابع به المجهول \\(X\\). المطلوب: إيجاد قيمة المجهول \\(X\\)، ثم حساب ناتج الضرب الكلي].

#4 استخدم الحساب العقلي وقوى العدد 10 لإيجاد حاصل ضرب: \\(36 \\times 99\\) دون إجراء الخوارزمية المعيارية، مع كتابة التعبير العددي المستخدم والشرح الرياضي لخطوات الحل.

#5 أوجد حاصل ضرب \\(5.7 \\times 9.1\\) باستخدام نموذج مساحة المستطيل، موضحاً تحليل كل عدد عشري إلى صيغته الممتدة وجمع المساحات الجزئية.
`;

const REAL_STAGE3_SOLUTION_SAMPLE = `
حل السؤال #1:
خطوات الحل:
- تحليل العددين بالصيغة الممتدة: \\(75 = 70 + 5\\)، و \\(89 = 80 + 9\\).
- حساب مساحات المستطيلات الجزئية:
  1. \\(70 \\times 80 = 5,600\\)
  2. \\(70 \\times 9 = 630\\)
  3. \\(5 \\times 80 = 400\\)
  4. \\(5 \\times 9 = 45\\)
- جمع المساحات الجزئية: \\(5,600 + 630 + 400 + 45 = 6,675\\).
الناتج النهائي: \\(6,675\\)

---

حل السؤال #2:
خطوات الحل:
- تطبيق خاصية التوزيع: \\((90 + 2) \\times (80 + 3) = (90 \\times 80) + (90 \\times 3) + (2 \\times 80) + (2 \\times 3)\\).
- جمع النواتج الجزئية: \\(7,200 + 270 + 160 + 6 = 7,636\\).
الناتج النهائي: \\(7,636\\)

---

حل السؤال #3:
خطوات الحل:
- المجهول \\(X = 3 \\times 5 = 15\\).
- ناتج الجمع: \\(400 + 100 + 60 + 15 = 575\\).
الناتج النهائي: قيمة المجهول \\(X = 15\\)، وحاصل الضرب الكلي \\(= 575\\)

---

حل السؤال #4:
خطوات الحل:
- كتابة العدد \\(99\\) في صورة \\((100 - 1)\\).
- إجراء الطرح: \\(3,600 - 36 = 3,564\\).
الناتج النهائي: \\(3,564\\)

---

حل السؤال #5:
خطوات الحل:
- كتابة العددين بالصيغة الممتدة: \\(5.7 = 5 + 0.7\\)، و \\(9.1 = 9 + 0.1\\).
- حساب المساحات الجزئية الأربعة داخل المستطيل:
  1. \\(5 \\times 9 = 45\\)
  2. \\(5 \\times 0.1 = 0.5\\)
  3. \\(0.7 \\times 9 = 6.3\\)
  4. \\(0.7 \\times 0.1 = 0.07\\)
- جمع المساحات: \\(45 + 0.5 + 6.3 + 0.07 = 51.87\\).
الناتج النهائي: \\(51.87\\)
`;

describe("Grade 5 November Real NotebookLM Output Cross-Hub Regression", () => {
  it("renders all 7 area models accurately as pure SVG without Euclidean cm rectangles, option leaks, or chatter", () => {
    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: REAL_STAGE1_MCQ_SAMPLE,
      stage2Raw: REAL_STAGE2_ESSAY_SAMPLE,
      stage3Raw: REAL_STAGE3_SOLUTION_SAMPLE,
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات",
      titleArabic: "مراجعة شهر 1",
      gradeId: "prim-5",
      stage: "primary",
    });

    expect(items).toHaveLength(13);

    const mcqs = items.filter((q) => q.kind === "mcq");
    expect(mcqs).toHaveLength(8);

    // 1. No MCQ prompt leaks (أ) or (ب) or ends up empty
    mcqs.forEach((mcq) => {
      expect(mcq.promptAr).not.toMatch(/\(\s*(?:أ|ب)\s*\)/);
      expect(mcq.promptAr.trim().length).toBeGreaterThan(8);
    });

    // 2. All 6 MCQ visual area models render rawSvgMarkup & have NO Euclidean geometryFigure (no سم)
    for (const qIdx of [1, 2, 3, 4, 5, 6]) {
      const m = mcqs[qIdx];
      expect(m.rawSvgMarkup).toContain("<svg");
      expect(m.geometryFigure).toBeUndefined();
      expect(m.promptAr).toContain("المطلوب:");
    }

    // 3. Unknowns X and Y stay hidden in SVG without answer leaks
    expect(mcqs[2].rawSvgMarkup).toContain(">X<");
    expect(mcqs[2].rawSvgMarkup).not.toContain(">15<");
    expect(mcqs[5].rawSvgMarkup).toContain(">Y<");
    expect(mcqs[5].rawSvgMarkup).not.toContain(">0.09<");

    // 4. Division #27 and #28 render divisor, partial quotients, and subtraction columns
    expect(mcqs[3].rawSvgMarkup).toContain(">14<");
    expect(mcqs[3].rawSvgMarkup).toContain(">700<");
    expect(mcqs[3].rawSvgMarkup).toContain(">56<");
    expect(mcqs[4].rawSvgMarkup).toContain(">12<");
    expect(mcqs[4].rawSvgMarkup).toContain(">450<");
    expect(mcqs[4].rawSvgMarkup).toContain("− 360");
    expect(mcqs[4].rawSvgMarkup).toContain(">6<");

    // 5. No trailing NotebookLM chatter in #50
    expect(mcqs[7].modelAnswerAr).not.toContain("يمكننا الآن الانتقال");
    expect(mcqs[7].solutionStepsAr?.join(" ") ?? "").not.toContain("يمكننا الآن الانتقال");

    // 6. Essay #3 area model + Stage 3 solutions integrity (no overwriting #1-#4 by #5's substeps)
    const essays = items.filter((q) => q.kind !== "mcq");
    expect(essays).toHaveLength(5);
    expect(essays[2].rawSvgMarkup).toContain("<svg");
    expect(essays[2].rawSvgMarkup).toContain(">X<");
    expect(essays[2].rawSvgMarkup).not.toContain(">15<");
    expect(essays[2].promptAr).toContain("المطلوب:");

    expect(essays[0].modelAnswerAr).toContain("6,675");
    expect(essays[0].modelAnswerAr).not.toContain("51.87");
    expect(essays[1].modelAnswerAr).toContain("7,636");
    expect(essays[2].modelAnswerAr).toContain("575");
    expect(essays[3].modelAnswerAr).toContain("3,564");
    expect(essays[4].modelAnswerAr).toContain("51.87");
  });

  it("handles [نموذج بصري: مستطيل مساحة ...] identically in Booklet and Worksheet hubs", () => {
    const bookletStage1 = `
الفكرة الأولى: نموذج مساحة المستطيل | المستوى: متوسط | معرف الفكرة: idea-01
مفهوم الفكرة: الضرب بالتجزئة.
القاعدة الرياضية: $(a+b)(c+d)$.
المثال 1 | معرف المثال: example-01-01
نص المسألة: [نموذج بصري: مستطيل مساحة مقسم إلى أربعة أجزاء؛ البعدان الأفقيان هما 30 و 8، والبعدان الرأسيان هما 10 و 7، ومساحات الأجزاء الناتجة هي 300 و 80 و 210 و X. المطلوب: قيمة X]
خطوات الحل:
- $X = 7 \\times 8 = 56$.
الناتج النهائي: $56$
نهاية الفكرة الأولى
`;
    const bookletItems = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: bookletStage1,
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات",
      unitId: "u3",
      lessonId: "l1",
      lessonTitleArabic: "نموذج مساحة المستطيل",
      gradeId: "prim-5",
      stage: "primary",
    });
    expect(bookletItems).toHaveLength(1);
    expect(bookletItems[0].rawSvgMarkup).toContain("<svg");
    expect(bookletItems[0].rawSvgMarkup).toContain(">X<");
    expect(bookletItems[0].promptAr).toContain("المطلوب:");

    const worksheetReply = `
=== [WORKSHEET_CORE] ===
اسم_الدرس: نموذج مساحة المستطيل
الفكرة_العامة: ضرب الأعداد بالتجزئة.
=== [QUESTION: 1] | الفكرة: 1 | النوع: MCQ | الدرجة: 1 ===
النص: [نموذج بصري: مستطيل مساحة مقسم إلى أربعة أجزاء؛ البعدان الأفقيان هما 40 و 5، والبعدان الرأسيان هما 20 و 3، ومساحات الأجزاء المعطاة هي 800 و 100 و 120 والمستطيل الأخير قيمته X. المطلوب: قيمة المجهول X]
البدائل: (أ) 8 | (ب) 23 | (جـ) 15 | (د) 150
الإجابة_الصحيحة: (جـ) 15
`;
    const wsItems = parseNotebookLMWorksheetResponse({
      rawText: worksheetReply,
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات",
      lessonTitleArabic: "نموذج مساحة المستطيل",
      gradeId: "prim-5",
      stage: "primary",
    });
    expect(wsItems).toHaveLength(1);
    expect(wsItems[0].rawSvgMarkup).toContain("<svg");
    expect(wsItems[0].rawSvgMarkup).toContain(">X<");
    expect(wsItems[0].promptAr).toContain("المطلوب:");
    expect(wsItems[0].promptAr).not.toContain("(أ)");
  });

  it("includes primary figure guidance in final review prompt for prim-5 numbers", () => {
    const prompt = buildFinalReviewNotebookLMPrompt({
      reviewScope: "monthly_revision",
      stageNumber: 1,
      gradeId: "prim-5",
      gradeNameArabic: "الصف الخامس الابتدائي",
      termNumber: 1,
      branchId: "numbers",
      coveredUnitsTitlesArabic: ["الوحدة الثالثة"],
      totalReviewQuestionsCount: 50,
      mcqCount: 50,
      essayCount: 40,
    });
    expect(prompt).toContain("نموذج بصري");
    expect(prompt).toContain("خارج الوسم");
  });
});
