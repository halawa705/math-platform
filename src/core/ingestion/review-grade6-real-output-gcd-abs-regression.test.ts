import { describe, expect, it } from "vitest";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";
import {
  buildFinalReviewNotebookLMPrompt,
  extractEssayQuestionsFromReviewStage2Reply,
} from "../prompts/final-review-prompt-builder";

const REAL_STAGE_1_EXCERPT = `
#1 العدد الذي يقبل القسمة على \\(2\\) و \\(3\\) معاً مما يلي هو:
(أ) \\(12\\)
(ب) \\(15\\)
(جـ) \\(8\\)
(د) \\(25\\)
الإجابة الصحيحة: (أ) \\(12\\)

#2 العامل المشترك الأكبر (ع. م. أ) للعددين \\(9\\) و \\(12\\) هو:
(أ) \\(6\\)
(ب) \\(3\\)
(جـ) \\(1\\)
(د) \\(36\\)
الإجابة الصحيحة: (ب) \\(3\\)

#6 التعبير العددي الذي يعبر عن جمع العددين \\(18 + 12\\) باستخدام خاصية التوزيع و(ع. م. أ) هو:
(أ) \\(3(6 + 4)\\)
(ب) \\(2(9 + 6)\\)
(جـ) \\(6(3 + 2)\\)
(د) \\(6(2 + 1)\\)
الإجابة الصحيحة: (جـ) \\(6(3 + 2)\\)

#7 المضاعف المشترك الأصغر (م. م. أ) للعددين \\(6\\) و \\(8\\) هو:
(أ) \\(12\\)
(ب) \\(14\\)
(جـ) \\(48\\)
(د) \\(24\\)
الإجابة الصحيحة: (د) \\(24\\)

#59 [نموذج بصري: جدول قيم يوضح العلاقة بين المدخل والمخرج؛ المدخل \\(x\\) يقابله المخرج \\(y\\) كالتالي: عندما \\(x = 1\\) فإن \\(y = 4\\)، وعندما \\(x = 2\\) فإن \\(y = 5\\)، وعندما \\(x = 3\\) فإن \\(y = 6\\)]
المعادلة التي توضح العلاقة بين المتغيرين \\(x\\) و \\(y\\) من الجدول المقابل هي:
(أ) \\(y = 4x\\)
(ب) \\(y = x + 3\\)
(جـ) \\(y = 3x + 1\\)
(د) \\(y = x - 3\\)
الإجابة الصحيحة: (ب) \\(y = x + 3\\)

***

📝 تحب نبدأ في المرحلة الثانية (أسئلة أكمل وأسئلة المقال القصير المقررة بالتقييمات لنفس الوحدات)؟
`;

const REAL_STAGE_2_EXCERPT = `
#1 أوجد العامل المشترك الأكبر (ع. م. أ) والمضاعف المشترك الأصغر (م. م. أ) للعددين \\(12\\) و \\(18\\) باستخدام تحليل كل منهما إلى عوامله الأولية.

#7 [نموذج بصري: مخطط فن يتكون من دائرتين متقاطعتين تمثلان العددين \\(A\\) و \\(B\\)؛ منطقة التقاطع المشتركة بينهما تحتوي على العاملين الأوليين \\(2\\) و \\(3\\)، والمنطقة المنفردة بالعدد \\(A\\) تحتوي على العامل الأولي \\(2\\)، بينما المنطقة المنفردة بالعدد \\(B\\) تحتوي على العامل الأولي \\(5\\)]
المطلوب من خلال مخطط فن المقابل:
أ) إيجاد قيمة كل من العدد \\(A\\) والعدد \\(B\\).
ب) إيجاد العامل المشترك الأكبر (ع. م. أ) للعددين.
ج) إيجاد المضاعف المشترك الأصغر (م. م. أ) للعددين.

#9 اكتب كلاً من الأعداد النسبية الآتية في صورة كسر اعتيادي \\(\\frac{a}{b}\\) في أبسط صورة:
أ) \\(-2.5\\)
ب) \\(0.75\\)
ج) \\(-0.3\\)
د) \\(5\\)

#11 رتب الأعداد الآتية ترتيباً تنازلياً من الأكبر إلى الأصغر:
\\[|-9| \\text{ ، } -12 \\text{ ، } 3 \\text{ ، } -18 \\text{ ، } |-5| \\text{ ، } 0\\]

#13 إذا كان \\(|x| = 24\\)، فأوجد جميع قيم \\(x\\) الممكنة. وإذا كان \\(|y| = 0\\)، فأوجد قيمة \\(y\\).

#14 احسب القيمة العددية للعملية الحسابية التالية موضحاً الخطوات:
\\[|-9| + |-7| - |12|\\]

#16 اكتب ثلاثة أعداد صحيحة سالبة تكون القيمة المطلقة لكل منها أكبر من العدد \\(10\\).

#36 [نموذج بصري: جدول قيم يوضح العلاقة بين المتغير المدخل \\(x\\) والمتغير المخرج \\(y\\) كالتالي: عندما \\(x = 1\\) فإن \\(y = 5\\)، وعندما \\(x = 2\\) فإن \\(y = 6\\)، وعندما \\(x = 3\\) فإن \\(y = 7\\)، وعندما \\(x = 4\\) فإن \\(y = 8\\)]
المطلوب من الجدول المقابل:
أ) كتابة المعادلة التي تمثل العلاقة بين المتغيرين \\(x\\) و \\(y\\) حيث \\(x\\) متغير مستقل.
ب) إيجاد قيمة المخرج \\(y\\) عندما يكون المدخل \\(x = 10\\).

***

💡 جاهز الآن للانتقال إلى المرحلة الثالثة لإعداد الحلول النموذجية والخطوات المنهجية الكاملة لكل مسألة من المسائل السابقة؟
`;

const REAL_STAGE_3_EXCERPT = `
حل السؤال #1:
خطوات الحل:
- \\(\\because 12 = 2 \\times 2 \\times 3\\)
- \\(\\because 18 = 2 \\times 3 \\times 3\\)
الناتج النهائي: \\(\\text{ع. م. أ} = 6\\) ، \\(\\text{م. م. أ} = 36\\)

---

حل السؤال #2:
خطوات الحل:
- حساب القيم المطلقة للأعداد أولاً:
  \\(\\because |-9| = 9\\)
  \\(\\because |-5| = 5\\)
- أصبحت مجموعة الأعداد: \\(9\\) ، \\(-12\\) ، \\(3\\) ، \\(-18\\) ، \\(5\\) ، \\(0\\)
الناتج النهائي: \\(|-9|\\) ، \\(|-5|\\) ، \\(3\\) ، \\(0\\) ، \\(-12\\) ، \\(-18\\)

---

حل السؤال #4:
خطوات الحل:
- حساب القيم المطلقة للأعداد أولاً:
  \\(\\because |-9| = 9\\)
  \\(\\because |-5| = 5\\)
- الترتيب التنازلي: \\(9 > 5 > 3 > 0 > -12 > -18\\)
الناتج النهائي: \\(|-9|\\) ، \\(|-5|\\) ، \\(3\\) ، \\(0\\) ، \\(-12\\) ، \\(-18\\)

---

حل السؤال #5:
خطوات الحل:
- إيجاد قيمة \\(x\\):
  \\(\\because |x| = 24\\)
  \\(\\therefore x = 24 \\text{ أو } x = -24\\)
- إيجاد قيمة \\(y\\):
  \\(\\because |y| = 0\\)
  \\(\\therefore y = 0\\)
الناتج النهائي: \\(x = \\pm 24\\) ، \\(y = 0\\)

---

حل السؤال #6:
خطوات الحل:
- فك وحساب القيمة المطلقة لكل حد في المقدار:
  \\(\\because |-9| = 9\\)
  \\(\\because |-7| = 7\\)
  \\(\\because |12| = 12\\)
- التعويض: \\(\\therefore 9 + 7 - 12 = 4\\)
الناتج النهائي: \\(4\\)

---

حل السؤال #7:
خطوات الحل:
- معرفة شرط المسألة: القيمة المطلقة للعدد الصحيح السالب \\(n\\) يجب أن تكون أكبر من \\(10\\):
  \\(|n| > 10\\)
- أمثلة: \\(|-11| = 11 > 10\\) ، \\(|-12| = 12 > 10\\) ، \\(|-15| = 15 > 10\\)
الناتج النهائي: \\(-11\\) ، \\(-12\\) ، \\(-15\\)

***

📋 تحب نجمع بنك الأسئلة بالكامل في مستند واحد للمراجعة النهائية مع مفتاح إجابات مصغر ومقنن للاختبار؟
`;

describe("Grade 6 real NotebookLM output regression — GCD parens, Stage 2 Venn, abs pipes, value tables & >40 essays", () => {
  it("prevents (ع. م. أ) and (م. م. أ) from being misread as option (أ) and preserves all 4 choices cleanly", () => {
    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: REAL_STAGE_1_EXCERPT,
      stage2Raw: REAL_STAGE_2_EXCERPT,
      stage3Raw: REAL_STAGE_3_EXCERPT,
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات",
      titleArabic: "مراجعة شهر نوفمبر",
      gradeId: "prim-6",
    });

    const mcqs = items.filter((q) => q.kind === "mcq");
    const essays = items.filter((q) => q.kind !== "mcq");

    expect(mcqs.length).toBe(5);
    expect(essays.length).toBe(8);

    // س2: (ع. م. أ) لا ينشق إلى خيار (أ)
    expect(mcqs[1].promptAr).toContain("للعددين");
    expect(mcqs[1].promptAr).toContain("هو:");
    expect(mcqs[1].mcqChoicesAr).toEqual(["$6$", "$3$", "$1$", "$36$"]);
    expect(mcqs[1].correctMcqIndex).toBe(1); // (ب)

    // س6: (ع. م. أ) لا يكسر خيارات خاصية التوزيع ولا يكرر (د)
    expect(mcqs[2].promptAr).toContain("و(ع. م. أ) هو:");
    expect(mcqs[2].mcqChoicesAr).toEqual(["$3(6 + 4)$", "$2(9 + 6)$", "$6(3 + 2)$", "$6(2 + 1)$"]);
    expect(mcqs[2].correctMcqIndex).toBe(2); // (جـ)

    // س7: (م. م. أ) لا يكسر خيارات المضاعف المشترك الأصغر
    expect(mcqs[3].promptAr).toContain("للعددين");
    expect(mcqs[3].mcqChoicesAr).toEqual(["$12$", "$14$", "$48$", "$24$"]);
    expect(mcqs[3].correctMcqIndex).toBe(3); // (د)

    // س59: جدول القيم يُرسم كـ SVG ولا يتسرب النص الحواري الختامي
    const q59 = mcqs[4];
    expect(q59.geometryFigure?.rawSvgMarkup || q59.rawSvgMarkup).toContain("<svg");
    expect(q59.mcqChoicesAr?.join(" ")).not.toContain("تحب نبدأ");

    // المرحلة 2: سؤال #7 (مخطط فن) وسؤال #9 يبقيان مقاليين ولا يتحولان لاختر
    const essayVenn = essays[1];
    expect(essayVenn.kind).not.toBe("mcq");
    expect(essayVenn.geometryFigure?.rawSvgMarkup || essayVenn.rawSvgMarkup).toContain("<svg");
    expect(essays[2].kind).not.toBe("mcq");

    // مقالي #36 (الترتيب 8 في القائمة المختصرة): جدول القيم يرسم SVG
    const essayValueTable = essays[7];
    expect(essayValueTable.geometryFigure?.rawSvgMarkup || essayValueTable.rawSvgMarkup).toContain("<svg");

    // المرحلة 3: عدم تمزيق القيمة المطلقة |-9| و |x| و |n| إلى أسطر مبتورة، وعدم تسرب الخاتمة الحوارية
    const absSortSteps = essays[3].solutionStepsAr ?? [];
    expect(absSortSteps.some((s) => s.includes("|-9|") && s.includes("= 9"))).toBe(true);
    expect(absSortSteps.some((s) => s.trim() === "9-")).toBe(false);

    const absSolveSteps = essays[4].solutionStepsAr ?? [];
    expect(absSolveSteps.some((s) => s.includes("|x| = 24"))).toBe(true);

    const absCondSteps = essays[6].solutionStepsAr ?? [];
    expect(absCondSteps.some((s) => s.includes("|n| > 10"))).toBe(true);

    for (const item of items) {
      const joined = `${item.promptAr} ${(item.solutionStepsAr ?? []).join(" ")} ${item.modelAnswerAr}`;
      expect(joined).not.toContain("تحب نبدأ");
      expect(joined).not.toContain("جاهز الآن للانتقال");
      expect(joined).not.toContain("تحب نجمع");
    }
  });

  it("supports extracting and prompting > 40 essay questions (up to 100) without truncation or prompt bloat", () => {
    const sixtyEssaysReply = Array.from({ length: 65 }, (_, i) => `#${i + 1} أوجد قيمة المقدار الجبري عندما س = ${i + 1}`).join("\n");
    const extracted = extractEssayQuestionsFromReviewStage2Reply(sixtyEssaysReply);
    expect(extracted.length).toBe(65);

    const stage3Prompt = buildFinalReviewNotebookLMPrompt({
      reviewScope: "final_exam_night_capsule",
      stageNumber: 3,
      gradeId: "prim-6",
      gradeNameArabic: "الصف السادس الابتدائي",
      termNumber: 1,
      branchId: "algebra",
      coveredUnitsTitlesArabic: ["جميع الوحدات"],
      totalReviewQuestionsCount: 125,
      mcqCount: 60,
      essayCount: 65,
      extractedStage2EssayQuestions: extracted,
    });
    expect(stage3Prompt).toContain("(65)");
    expect(stage3Prompt).toContain("#65");
    expect(stage3Prompt.length).toBeLessThan(2150);
  });
});
