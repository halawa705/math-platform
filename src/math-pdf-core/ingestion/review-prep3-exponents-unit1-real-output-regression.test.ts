import { describe, expect, it } from "vitest";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { findResidualLeaks } from "../math-text/math-leak-final-gate";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";
import { buildModernEditorialFlowItems } from "../pdf-layout-engine/modern-editorial-flow-builder";
import { buildEditorialGroupSplitVariants } from "../pdf-layout-engine/editorial-group-solution-splitter";
import { buildSolutionSplitVariants } from "../pdf-layout-engine/flow-solution-split-variants-builder";
import { splitProseByEditorialQuestionKeywords } from "../pdf-layout-engine/editorial-question-red-keywords-ssot";
import { buildStandardDocumentTitleSSOT } from "../ssot/curriculum-document-title-builder";

const STAGE1_SAMPLE = `#8 ما قيمة المقدار \\((n^2 m^3)^3\\) عندما يكون \\(n = m = 2\\)؟
(أ) \\(2^8\\)
(ب) \\(2^{11}\\)
(جـ) \\(2^{18}\\)
(د) \\(2^{15}\\)
الإجابة الصحيحة: (د) \\(2^{15}\\)

#26 ما مجموعة حل المعادلة \\((3^x)^x = 81\\) في \\(\\mathbb{R}\\)؟
(أ) \\(\\{2\\}\\)
(ب) \\(\\{4, -4\\}\\)
(جـ) \\(\\{2, -2\\}\\)
(د) \\(\\{9, -9\\}\\)
الإجابة الصحيحة: (جـ) \\(\\{2, -2\\}\\)`;

const STAGE2_SAMPLE = `#2 احسب قيمة المقدار \\((n^2 m^3)^3\\) عندما يكون \\(n = m = 2\\).
#4 ضع المقدار الآتي في أبسط صورة: \\(-a^5 \\times (-a^6)^2\\)
#12 ضع المقدار الآتي في أبسط صورة: \\(\\frac{36^n \\times 5^{2n}}{30^{2n}}\\)
#14 اختصر المقدار الآتي لأبسط صورة: \\((\\frac{4m^2 n^{-3}}{n^{-4} m^3})^{-2}\\) حيث \\(m \\ne 0, n \\ne 0\\).
#23 أثبت أن: \\(\\frac{(3^2 x^4)^{-3} \\times (6^3 x^2 y^{-1})^4}{6^6 (x^{-2} y^{-2})^2} = 64\\) حيث \\(x \\ne 0, y \\ne 0\\).
#24 أثبت أن: \\(\\frac{25^{x+1} \\times 9^x}{15^{2x-1}} = 375\\)
#28 إذا كان \\(a = 5^{30}\\)، \\(b = 3^{45}\\)، \\(c = 2^{60}\\)، فرتّب الأعداد \\(a, b, c\\) ترتيباً تصاعدياً موضحاً خطوات التفكير.
#29 صُممت لوحة إعلانات إلكترونية مربعة الشكل طول ضلعها \\(3xy\\) وحدة طول، ثم احسب عدد وحدات الإضاءة اللازمة لتغطية اللوحة في أبسط صورة.
#33 حل المعادلة الآتية في \\(\\mathbb{R}\\): \\(2^{2x-1} = 8\\)
#34 حل المعادلة الآتية في \\(\\mathbb{R}\\): \\(5^{2x-1} = \\frac{1}{125}\\)
#35 حل المعادلة الآتية في \\(\\mathbb{R}\\): \\(6^{2x-1} = 36\\)
#36 حل المعادلة الآتية في \\(\\mathbb{R}\\): \\(7^{2x-1} = \\frac{1}{49}\\)
#37 أوجد مجموعة الحل في \\(\\mathbb{R}\\) للمعادلة: \\((\\frac{1}{8})^{\\frac{x}{2}} = 128\\)
#40 حل المعادلة الآتية في \\(\\mathbb{R}\\): \\((\\frac{2}{3})^{x+2} = \\frac{27}{8}\\)
#41 حل المعادلة الآتية في \\(\\mathbb{R}\\): \\((\\frac{3}{2})^{5-3x} = (\\frac{4}{9})^{2x-7}\\)
#42 أوجد قيمة \\(n\\) التي تحقق المعادلة: \\(\\frac{5^n \\times 49^n}{35^n} = 343\\)
#43 أوجد قيمة \\(n\\) التي تحقق المعادلة: \\(\\frac{16^n \\times 9^n}{36^n} = 64\\)
#45 حل المعادلة الآتية في \\(\\mathbb{R}\\): \\((125)^{x+1} = (625)^{x-1}\\)
#46 حل المعادلة الآتية في \\(\\mathbb{R}\\): \\(2^{x^2} = 16^{3-x}\\)
#47 أوجد مجموعة حل المعادلة الآتية في \\(\\mathbb{R}\\): \\(2^{x^2} \\times 2^x = 1\\)
#48 أوجد مجموعة حل المعادلة الآتية في \\(\\mathbb{R}\\): \\(9 \\times 5^{x-1} = 25 \\times 3^{x-1}\\)`;

const STAGE3_SAMPLE = `حل السؤال #1:
خطوات الحل: - بتوزيع الأس الخارجي: $(n^2 m^3)^3 = n^6 m^9$ | - بالتعويض عن $n = 2$ و $m = 2$: الناتج $= 2^{15}$
الناتج النهائي: $2^{15} = 32768$

حل السؤال #2:
خطوات الحل: - $(-a^6)^2 = a^{12}$ | - $-a^5 \\times a^{12} = -a^{17}$
الناتج النهائي: $-a^{17}$

حل السؤال #3:
خطوات الحل: - $36^n \\times 5^{2n} = 6^{2n} \\times 25^n$ | - $30^{2n} = 6^{2n} \\times 25^n$ | - بالقسمة $= 1$
الناتج النهائي: $1$

حل السؤال #4:
خطوات الحل: - $\\frac{4m^2 n^{-3}}{n^{-4} m^3} = \\frac{4n}{m}$ | - $(\\frac{4n}{m})^{-2} = \\frac{m^2}{16n^2}$
الناتج النهائي: $\\frac{m^2}{16n^2}$

حل السؤال #8:
خطوات الحل: - مساحة المربع = $(\\text{طول الضلع})^2$ | - مساحة اللوحة الكلية $= (3xy)^2 = 9x^2 y^2$
الناتج النهائي: $9$ وحدات`;

describe("Prep-3 Unit-1 Exponents Review Real-Output Regression", () => {
  it("preserves algebraic variable m inside math while converting outside English units", () => {
    const q8 = canonicalizeMathText("ما قيمة المقدار \\((n^2 m^3)^3\\) عندما يكون \\(n = m = 2\\)؟");
    expect(q8).toContain("$(n^2 m^3)^3$");
    expect(q8).not.toContain("م^3");
    expect(q8).not.toContain("م^");

    const q14 = canonicalizeMathText(
      "اختصر المقدار الآتي لأبسط صورة: \\((\\frac{4m^2 n^{-3}}{n^{-4} m^3})^{-2}\\) حيث \\(m \\ne 0, n \\ne 0\\)."
    );
    expect(q14).toContain("4m^2");
    expect(q14).toContain("m^3");
    expect(q14).not.toMatch(/4\s*م/);
    expect(findResidualLeaks(q14)).toEqual([]);

    const geoMixed = canonicalizeMathText("أوجد طول CM حيث $AB = 6$ cm و $BC = 8$ m والمحيط 14 cm^2");
    expect(geoMixed).toContain("CM");
    expect(geoMixed).toContain("سم");
    expect(geoMixed).toContain("سم²");
    expect(geoMixed).toContain("م");
    expect(canonicalizeMathText(geoMixed)).toBe(geoMixed);
  });

  it("keeps exponent attached to Arabic parenthetical base in formulas", () => {
    const squareLaw = canonicalizeMathText("- مساحة المربع = $(\\text{طول الضلع})^2$");
    expect(squareLaw).toContain("$(\\text{طول الضلع})^2$");
    expect(squareLaw).not.toMatch(/\$\s*\^2/);
    expect(canonicalizeMathText(squareLaw)).toBe(squareLaw);
    expect(findResidualLeaks(squareLaw)).toEqual([]);
  });

  it("strips leading markdown bullets from Stage 3 steps and preserves negative numbers", () => {
    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: STAGE1_SAMPLE,
      stage2Raw: STAGE2_SAMPLE,
      stage3Raw: STAGE3_SAMPLE,
      branchId: "algebra",
      branchNameAr: "الجبر",
      titleArabic: "مراجعة اختبار الشهر",
      gradeId: "prep-3",
    });

    const essays = items.filter((q) => q.kind !== "mcq");
    expect(essays.length).toBeGreaterThan(0);
    for (const q of essays) {
      for (const step of q.solutionStepsAr ?? []) {
        expect(step).not.toMatch(/^[-•*]\s+/);
      }
    }
    expect(essays[1].solutionStepsAr?.[1]).toContain("-a^5");
    expect(essays[3].promptAr).toContain("4m^2");
    expect(essays[3].promptAr).not.toContain("4م");
  });

  it("uses full Arabic ordinals beyond 6, hoists solve/prove stems, and packs 4-item runs as 2+2", () => {
    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: STAGE1_SAMPLE,
      stage2Raw: STAGE2_SAMPLE,
      stage3Raw: STAGE3_SAMPLE,
      branchId: "algebra",
      branchNameAr: "الجبر",
      titleArabic: "مراجعة اختبار الشهر",
      gradeId: "prep-3",
    });

    const { items: flowItems } = buildModernEditorialFlowItems({
      questions: items,
      includeAnswerKey: true,
      answerVisibilityMode: "questions_with_answers",
    });

    const subBanners = flowItems.filter(
      (it): it is Extract<typeof it, { kind: "editorial_sub_banner" }> =>
        it.kind === "editorial_sub_banner"
    );
    expect(subBanners.length).toBeGreaterThanOrEqual(7);
    expect(subBanners.some((b) => b.badgeLabelAr === "السؤال السابع")).toBe(true);
    expect(subBanners.some((b) => /\d/.test(b.badgeLabelAr))).toBe(false);
    expect(subBanners.some((b) => b.instructionAr?.includes("أثبت أن:"))).toBe(true);
    expect(subBanners.some((b) => b.instructionAr?.includes("حل المعادلة الآتية"))).toBe(true);

    // The 4 equations (#33-#36) under hoisted "حل المعادلة الآتية في R:" must pack as 2+2, not 3+1
    const solveBannerIdx = flowItems.findIndex(
      (it) => it.kind === "editorial_sub_banner" && it.instructionAr?.includes("حل المعادلة الآتية")
    );
    expect(solveBannerIdx).toBeGreaterThan(-1);
    const g1 = flowItems[solveBannerIdx + 1];
    const g2 = flowItems[solveBannerIdx + 2];
    expect(g1.kind === "editorial_question_group" && g1.slots.length).toBe(2);
    expect(g2.kind === "editorial_question_group" && g2.slots.length).toBe(2);

    // Split variants on text-only solved groups must never produce k=0 and must set isContinuedOnNextPage
    const solvedGroup = flowItems.find(
      (it): it is Extract<typeof it, { kind: "editorial_question_group" }> =>
        it.kind === "editorial_question_group" &&
        it.slots.some((s) => s.isSolved && (s.question.solutionStepsAr?.length ?? 0) >= 2)
    );
    expect(solvedGroup).toBeDefined();
    if (solvedGroup) {
      const splits = buildEditorialGroupSplitVariants(solvedGroup);
      expect(splits.every((v) => v.k >= 1)).toBe(true);
      expect(
        splits.every(
          (v) =>
            v.head.kind === "editorial_question_group" &&
            v.head.slots.every((s, idx) => {
              const totalSteps = solvedGroup.slots[idx].question.solutionStepsAr?.length ?? 0;
              return s.isContinuedOnNextPage === (totalSteps > v.k);
            })
        )
      ).toBe(true);
    }
  });

  it("highlights 'ما مجموعة' and 'ضع المقدار الآتي في أبسط صورة' and 'فرتّب' in red", () => {
    const cases: readonly { text: string; expected: string }[] = [
      { text: "ما مجموعة حل المعادلة (3^x)^x = 81 في R؟", expected: "ما مجموعة" },
      { text: "ضع المقدار الآتي في أبسط صورة:", expected: "ضع المقدار الآتي في أبسط صورة:" },
      { text: "فرتّب الأعداد a, b, c ترتيباً تصاعدياً", expected: "فرتّب" },
    ];
    for (const c of cases) {
      const kws = splitProseByEditorialQuestionKeywords(c.text)
        .filter((s) => s.isKeyword)
        .map((s) => s.text.trim());
      expect(kws).toContain(c.expected);
    }
  });

  it("builds deduplicated review title without bogus '1 -' lesson order", () => {
    const title = buildStandardDocumentTitleSSOT({
      gradeId: "prep-3",
      unitTitleInput: "",
      lessonTitleInput: "الوحدة 1 (الأعداد والعمليات عليها) كاملة",
      rawReplyText: "",
      omitLessonOrder: true,
    });
    expect(title).toBe("3ع - الوحدة 1 (الأعداد والعمليات عليها) كاملة");
    expect(title).not.toMatch(/^1\s*-/);
  });

  it("propagates isContinuedOnNextPage on Classic Sovereign split variants (true on head, false on tail)", () => {
    const variantsMap = buildSolutionSplitVariants([
      {
        id: "sov-q-1",
        kind: "question",
        span: "full",
        isWorkedExample: true,
        question: {
          id: "q-1",
          questionNumber: 1,
          kind: "essay_algebra",
          branchBadgeAr: "الجبر",
          marks: 2,
          isWorkedExample: true,
          promptAr: "اختصر لأبسط صورة",
          modelAnswerAr: "1",
          solutionStepsAr: ["خطوة ١", "خطوة ٢", "الناتج النهائي: 1"],
        },
      },
    ]);
    const variants = variantsMap.get("sov-q-1") ?? [];
    expect(variants.length).toBe(3);
    for (const v of variants) {
      expect(v.head.kind === "question" && v.head.solutionSlice?.isContinuedOnNextPage).toBe(true);
      expect(v.tail.kind === "question" && v.tail.solutionSlice?.isContinuedOnNextPage).toBe(false);
    }
  });
});
