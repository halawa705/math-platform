import { describe, expect, it } from "vitest";
import { reverseLatexForEasternRtl } from "../math-text/math-eastern-rtl-expression-reverser";
import { localizeCanonicalLatex } from "../math-text/math-latex-notation-and-numeral-localizer";
import { parseGradeRibbonInfo } from "../pdf-layout-engine/modern-editorial-page-chrome";
import { getDefaultNumeralAndNotationForGradeSSOT } from "../ssot/numeral-and-unit-ssot";
import { renderMathMeterTapeMeasureSvg } from "../geometry-engine/elementary-visuals/math-meter-tape-measure-svg-builder";
import {
  buildUpgradedMeterTapeQuestionPatch,
  detectMeterTapeReadingFromQuestionText,
} from "../geometry-engine/elementary-visuals/meter-tape-prose-quick-upgrader";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";

describe("Grade 3 Primary Eastern-RTL Hardening & Meter Tape Measure Regression", () => {
  it("1. reverses comparison expressions around \\dots without scrambling terms across the blank", () => {
    const q5 = reverseLatexForEasternRtl("(10 \\times 0) + 5 \\quad \\dots \\quad (1 \\times 5) + 0");
    expect(q5).toBe("0 + (5 \\times 1) \\quad \\dots \\quad 5 + (0 \\times 10)");

    // عندما تكون النقط بعد عملية حسابية (مثل #2)، تبقى النقط كمعامل ولا تعامل كفاصل
    const q2 = reverseLatexForEasternRtl("9 \\times 8 = (8 \\times 8) + \\dots");
    expect(q2).toBe("\\dots + (8 \\times 8) = 8 \\times 9");

    // قوائم الأرقام في الوضع المشرقي تستخدم الفاصلة العربية وتتماسك نقطتا الساعة الرقمية
    const listLocalized = localizeCanonicalLatex("9, 7, 6, 3", "eastern", "arabic");
    expect(listLocalized).toContain("\\text{،}");
    expect(listLocalized).not.toMatch(/\\d,\\d/);

    const timeLocalized = localizeCanonicalLatex("6:40", "eastern", "arabic");
    expect(timeLocalized).toBe("٦{:}٤٠");
  });

  it("2. parses Grade 3 ribbon info with both Western (3ب) and Eastern (٣ب) digits", () => {
    expect(parseGradeRibbonInfo("مراجعة ليلة الامتحان • ٣ب - تطبيقات الوحدات (١، ٢، ٣)", "")).toEqual({
      gradeNumber: "3",
      stageLabelAr: "ابتدائي",
    });
    expect(parseGradeRibbonInfo("3ب", "")).toEqual({
      gradeNumber: "3",
      stageLabelAr: "ابتدائي",
    });
  });

  it("3. auto-defaults Grades 1-3 Primary to Eastern numerals and Grade 4+ to Western numerals", () => {
    expect(getDefaultNumeralAndNotationForGradeSSOT("prim-1")).toEqual({
      numeralMode: "eastern",
      notationLanguage: "arabic",
    });
    expect(getDefaultNumeralAndNotationForGradeSSOT("prim-2")).toEqual({
      numeralMode: "eastern",
      notationLanguage: "arabic",
    });
    expect(getDefaultNumeralAndNotationForGradeSSOT("prim-3")).toEqual({
      numeralMode: "eastern",
      notationLanguage: "arabic",
    });
    expect(getDefaultNumeralAndNotationForGradeSSOT("prim-4")).toEqual({
      numeralMode: "western",
      notationLanguage: "english",
    });
    expect(getDefaultNumeralAndNotationForGradeSSOT("prim-6")).toEqual({
      numeralMode: "western",
      notationLanguage: "english",
    });
  });

  it("4. renders all Grade 3 meter_tape_measure cases (after, exact, before meter) with zero answer leaks", () => {
    const cases = [
      { id: "c1_after_4m20", card: `{"template":"meter_tape_measure","meters":4,"cm":20}`, expectTick: "٤ م", expectNum: "٢٠" },
      { id: "c2_after_3m5", card: `{"template":"meter_tape_measure","meters":3,"cm":5}`, expectTick: "٣ م", expectNum: "١٠" },
      { id: "c3_before_7m98", card: `{"template":"meter_tape_measure","meters":7,"cm":98}`, expectTick: "٨ م", expectNum: "٩٠" },
      { id: "c5_exact_13m", card: `{"template":"meter_tape_measure","meters":13,"cm":0}`, expectTick: "١٣ م", expectNum: "١٠" },
      { id: "c7_before_8m90", card: `{"template":"meter_tape_measure","meters":8,"cm":90}`, expectTick: "٩ م", expectNum: "٨٠" },
      { id: "c8_before_11m80", card: `{"template":"meter_tape_measure","meters":11,"cm":80}`, expectTick: "١٢ م", expectNum: "٨٠" },
    ];

    for (const c of cases) {
      const res = resolveStructuredFigureFromInput({
        rawText: `[شكل: ${c.card}]`,
        figureId: c.id,
        notationLanguage: "arabic",
        numeralMode: "eastern",
      });
      expect(res.handled, c.id).toBe(true);
      expect(res.diagnosticsAr ?? [], c.id).toHaveLength(0);
      expect(res.rawSvgMarkup, c.id).toContain("<svg");
      expect(res.rawSvgMarkup, c.id).toContain(c.expectTick);
      expect(res.rawSvgMarkup, c.id).toContain(c.expectNum);
      expect(res.rawSvgMarkup, c.id).toContain('stroke-dasharray="3 2"');
      // بدون طلب إظهار الإجابة لا تتسرب جملة "م و ... سم"
      expect(res.rawSvgMarkup, c.id).not.toContain("سم</text>");
    }

    // التحقق من العمل بالأرقام الغربية عند الطلب ودعم المرادف العربي
    const aliasRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"مقياس_المتر","meters":4,"cm":95}]`,
      figureId: "alias_west",
      numeralMode: "western",
    });
    expect(aliasRes.handled).toBe(true);
    expect(aliasRes.rawSvgMarkup).toContain("5 م");
    expect(aliasRes.rawSvgMarkup).toContain("90");

    // التحقق من دالة البناء المباشرة مع إظهار التسمية الاختيارية
    const labeledSvg = renderMathMeterTapeMeasureSvg({ meters: 4, cm: 7, showAnswerLabel: true }, "eastern");
    expect(labeledSvg).toContain("٤ م و ٧ سم");
  });

  it("5. detects legacy meter-tape prose questions and upgrades them in one click without leaking answers", () => {
    expect(
      detectMeterTapeReadingFromQuestionText(
        "أشار السهم على شريط القياس إلى العلامة رقم $85$ على يسار العدد $9$ م، فقالت شيرين إن قراءة الطول هي $9$ م و $85$ سم."
      )
    ).toEqual({ meters: 8, cm: 85, previewLabelAr: "8 م و 85 سم" });

    expect(
      detectMeterTapeReadingFromQuestionText(
        "أشار السهم على شريط القياس إلى عدد يقع بين $4$ م و $5$ م؛ والسهم عند العلامة السابعة بعد $4$ م."
      )
    ).toEqual({ meters: 4, cm: 7, previewLabelAr: "4 م و 7 سم" });

    expect(
      detectMeterTapeReadingFromQuestionText(
        "أي قراءة مما يلي تدل على قياس قبل $6$ م على شريط القياس؟"
      )
    ).toEqual({ meters: 5, cm: 95, previewLabelAr: "5 م و 95 سم" });

    expect(
      detectMeterTapeReadingFromQuestionText(
        "المسافة بين بيت عادل والمدرسة تساوي $1670$ م، وأقصر مسافة تساوي $950$ م."
      )
    ).toBeNull();

    const upgraded = buildUpgradedMeterTapeQuestionPatch(
      {
        id: "q33_tape",
        questionNumber: 33,
        kind: "essay_algebra",
        branchBadgeAr: "الأعداد",
        marks: 2,
        promptAr: "أشار السهم على شريط القياس إلى العلامة رقم ٨٥ على يسار العدد ٩ م.",
        modelAnswerAr: "٨ م و ٨٥ سم",
      },
      "eastern"
    );

    expect(upgraded.rawSvgMarkup).toContain("<svg");
    expect(upgraded.rawSvgMarkup).toContain("٩ م");
    expect(upgraded.rawSvgMarkup).not.toContain("سم</text>");
    expect(upgraded.geometryFigure?.rawSvgMarkup).toContain("<svg");
  });
});
