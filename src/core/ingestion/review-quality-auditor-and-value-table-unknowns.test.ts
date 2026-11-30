import { describe, expect, it } from "vitest";
import { auditFinalReviewStagesQuality } from "./review-stages-quality-auditor";
import { tryBuildMathValueTableSvg } from "../geometry-engine/elementary-visuals/math-value-table-svg-builder";
import { parseFreeformExamMarkdownToIR } from "./notebooklm-freeform-exam-markdown-fallback";

const SAMPLE_STAGE1 = `
#1 العدد الأولي الزوجي الوحيد هو:
(أ) \\(1\\)
(ب) \\(2\\)
(جـ) \\(3\\)
(د) \\(5\\)
الإجابة الصحيحة: (ب) \\(2\\)
`;

const SAMPLE_STAGE2 = `
#1 أوجد (ع. م. أ) للعددين \\(12\\) و \\(18\\).

#2 حل المعادلة: \\(x + 5 = 11\\).
`;

const SAMPLE_STAGE3_COMPLETE = `
حل السؤال #1:
خطوات الحل:
- العوامل المشتركة: \\(2 \\times 3 = 6\\)
الناتج النهائي: \\(6\\)

حل السؤال #2:
خطوات الحل:
- \\(x = 11 - 5 = 6\\)
الناتج النهائي: \\(x = 6\\)
`;

const SAMPLE_STAGE3_MISSING_Q2 = `
حل السؤال #1:
خطوات الحل:
- العوامل المشتركة: \\(2 \\times 3 = 6\\)
الناتج النهائي: \\(6\\)
`;

describe("Review quality auditor, completion value tables & freeform fallback hardening", () => {
  it("reports status ok when MCQ/essay counts and Stage 3 solutions match", () => {
    const report = auditFinalReviewStagesQuality({
      stage1Raw: SAMPLE_STAGE1,
      stage2Raw: SAMPLE_STAGE2,
      stage3Raw: SAMPLE_STAGE3_COMPLETE,
      expectedMcqCount: 1,
      expectedEssayCount: 2,
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات",
      titleArabic: "مراجعة شهر نوفمبر",
      gradeId: "prim-6",
    });

    expect(report.hasAnyReply).toBe(true);
    expect(report.status).toBe("ok");
    expect(report.extractedMcqCount).toBe(1);
    expect(report.extractedEssayCount).toBe(2);
    expect(report.matchedEssaySolutionsCount).toBe(2);
    expect(report.missingSolutionEssayNumbers).toEqual([]);
    expect(report.warningsAr).toEqual([]);
  });

  it("reports count mismatches and missing Stage 3 essay solution numbers", () => {
    const report = auditFinalReviewStagesQuality({
      stage1Raw: SAMPLE_STAGE1,
      stage2Raw: SAMPLE_STAGE2,
      stage3Raw: SAMPLE_STAGE3_MISSING_Q2,
      expectedMcqCount: 5,
      expectedEssayCount: 4,
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات",
      titleArabic: "مراجعة شهر نوفمبر",
      gradeId: "prim-6",
    });

    expect(report.status).toBe("warning");
    expect(report.missingSolutionEssayNumbers).toEqual([2]);
    expect(report.warningsAr.some((w) => w.includes("(1)") && w.includes("(5)"))).toBe(true);
    expect(report.warningsAr.some((w) => w.includes("(2)") && w.includes("(4)"))).toBe(true);
    expect(report.warningsAr.some((w) => w.includes("#2"))).toBe(true);
  });

  it("renders highlighted unknown cells (؟ / ?) in completion value tables", () => {
    const clauseSvg = tryBuildMathValueTableSvg(
      "جدول قيم يوضح العلاقة: عندما x = 1 فإن y = 4، وعندما x = 2 فإن y = ؟، وعندما x = 3 فإن y = 6",
      "western"
    );
    expect(clauseSvg).toContain("<svg");
    expect(clauseSvg).toContain("#FEF3C7");
    expect(clauseSvg).toContain("؟");

    const listSvg = tryBuildMathValueTableSvg(
      "جدول قيم حيث قيم x هي: 1، 2، 3 وقيم y هي: 4، ...، 6",
      "western"
    );
    expect(listSvg).toContain("<svg");
    expect(listSvg).toContain("#FEF3C7");
    expect(listSvg).toContain("?");
  });

  it("ignores colloquial NotebookLM footers and rejects duplicate-letter choices in freeform fallback", () => {
    const raw = `
1. ناتج جمع 2 + 3 يساوي:
- (أ) 4
- (ب) 5
- (جـ) 6
- (د) 7

2. فقرة بعلامة مكررة:
- (أ) قيمة أولى
- (أ) قيمة مكررة
- (جـ) ثالثة
- (د) رابعة

📋 تحب نجمع بنك الأسئلة بالكامل؟
### مفتاح الإجابات السريع
1. (ب)
`;
    const items = parseFreeformExamMarkdownToIR({
      rawText: raw,
      branchId: "numbers",
      unitId: "u1",
      lessonId: "l1",
      lessonTitleArabic: "العمليات",
    });
    expect(items.length).toBe(1);
    expect(items[0].correctMcqChoiceIndex).toBe(1);
    expect(items[0].promptArabic).not.toContain("تحب نجمع");
  });
});
