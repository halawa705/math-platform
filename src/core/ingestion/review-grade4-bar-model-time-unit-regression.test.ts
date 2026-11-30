import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SafeKaTeXBiDiMathRenderer from "../../components/global-ui/safe-katex-bidi-math-renderer";
import { parseMathBarModelFacts } from "../geometry-engine/elementary-visuals/math-bar-model-fact-parser";
import { buildMathBarModelSvgMarkup } from "../geometry-engine/elementary-visuals/math-bar-model-svg-builder";
import { tryBuildElapsedTimeNumberLineSvg } from "../geometry-engine/elementary-visuals/math-elapsed-time-number-line-svg-builder";
import { extractArabicLengthUnit } from "../geometry-engine/quadrilateral-family/rectangle-square-perimeter-area-builder";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";

const GRADE4_STAGE1_REGRESSION = `
#15 [نموذج بصري: النموذج الشريطي مقسم إلى مستطيل علوي كلي به المتغير \\(x\\)، ومستطيلين سفليين بهما القيمتان: \\(4,200\\) و \\(1,800\\)]. قيمة \\(x\\) في هذا النموذج تساوي:
(أ) \\(2,400\\)
(ب) \\(6,000\\)
(جـ) \\(5,000\\)
(د) \\(7,000\\)
الإجابة الصحيحة: (ب) \\(6,000\\)

#27 [نموذج بصري: خط أعداد يوضح الوقت المنقضي من الساعة \\(2:15\\) ظهراً حتى الساعة \\(3:45\\) ظهراً]. ما مقدار الوقت المستغرق؟
(أ) ساعة واحدة و \\(15\\) دقيقة
(ب) ساعتان و \\(30\\) دقيقة
(جـ) ساعة واحدة و \\(30\\) دقيقة
(د) ساعتان
الإجابة الصحيحة: (جـ) ساعة واحدة و \\(30\\) دقيقة

#38 [نموذج بصري: شكل مركب مقسم إلى مستطيلين؛ الأول أبعاده \\(4\\) م و \\(5\\) م، والثاني أبعاده \\(2\\) م و \\(3\\) م]. مساحة الشكل الكلية تساوي:
(أ) \\(26\\) م\\(^2\\)
(ب) \\(20\\) م\\(^2\\)
(جـ) \\(14\\) م\\(^2\\)
(د) \\(34\\) م\\(^2\\)
الإجابة الصحيحة: (أ) \\(26\\) م\\(^2\\)
`;

const GRADE4_STAGE2_REGRESSION = `
#8 [نموذج بصري: النموذج الشريطي يحتوي في المستطيل العلوي (الكل) على العدد \\(6,420\\)، وفي المستطيلين السفليين (الأجزاء) يحتوي أحدهما على المتغير \\(x\\) والآخر على العدد \\(2,180\\)].
المطلوب: كتابة المعادلة الرياضية المعبرة عن هذا النموذج الشريطي، ثم إيجاد قيمة المتغير \\(x\\).

#9 [نموذج بصري: النموذج الشريطي مقسم إلى مستطيل علوي كلي به المتغير \\(m\\)، ومستطيلين سفليين بهما القيمتان: \\(4,350\\) و \\(3,650\\)].
المطلوب: كتابة المعادلة التي تعبر عن الكل، وحساب قيمة المتغير \\(m\\).

#16 [نموذج بصري: خط أعداد مرسوم يوضح الوقت المنقضي لحساب زمن مذاكرة تلميذ؛ حيث بدأت المذاكرة الساعة \\(4:15\\) عصراً وانتهت الساعة \\(6:40\\) مساءً].
المطلوب: حساب الوقت الإجمالي المنقضي الذي استغرقه التلميذ في المذاكرة بالساعات والدقائق.
`;

describe("Grade 4 system-level regression — bar models, elapsed time, unit substrings, stray dots & unit glue", () => {
  it("parses all three natural-Arabic bar models without falling back to Euclidean rectangle ABCD", () => {
    const q15Facts = parseMathBarModelFacts(
      "النموذج الشريطي مقسم إلى مستطيل علوي كلي به المتغير x، ومستطيلين سفليين بهما القيمتان: 4,200 و 1,800"
    );
    expect(q15Facts).not.toBeNull();
    expect(q15Facts?.whole).toEqual({ kind: "symbol", symbol: "x", unit: undefined });

    const e8Facts = parseMathBarModelFacts(
      "النموذج الشريطي يحتوي في المستطيل العلوي (الكل) على العدد 6,420، وفي المستطيلين السفليين (الأجزاء) يحتوي أحدهما على المتغير x والآخر على العدد 2,180"
    );
    expect(e8Facts).not.toBeNull();
    expect(e8Facts?.whole).toEqual({ kind: "number", value: "6,420", unit: undefined });
  });

  it("extracts meter unit instead of matching سم inside مقسم, and builds elapsed-time SVG", () => {
    expect(
      extractArabicLengthUnit(
        "شكل مركب مقسم إلى مستطيلين؛ الأول أبعاده 4 م و 5 م، والثاني أبعاده 2 م و 3 م"
      )
    ).toBe("م");

    const timeSvg = tryBuildElapsedTimeNumberLineSvg(
      "خط أعداد يوضح الوقت المنقضي من الساعة 2:15 ظهراً حتى الساعة 3:45 ظهراً"
    );
    expect(timeSvg).toContain("<svg");
    expect(timeSvg).toContain("2:15");
    expect(timeSvg).toContain("3:45");
    expect(timeSvg).not.toContain("-∞");
  });

  it("integrates all Grade 4 questions with bar models, elapsed-time SVGs, no Euclidean rectangle fallbacks, and clean prompts", () => {
    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: GRADE4_STAGE1_REGRESSION,
      stage2Raw: GRADE4_STAGE2_REGRESSION,
      stage3Raw: "",
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات",
      titleArabic: "مراجعة شهر نوفمبر",
      gradeId: "prim-4",
    });

    expect(items.length).toBe(6);

    // س15 و مقالي #8 و #9 لا تتحول لمستطيل هندسي ABCD
    for (const idx of [0, 3, 4]) {
      const fig = items[idx].geometryFigure;
      expect(fig?.branchId).toBe("primary_bar_model");
      expect(fig?.rawSvgMarkup).toContain("<svg");
      expect(fig?.vertices.some((v) => v.label === "A")).toBe(false);
      expect(items[idx].promptAr.trim().startsWith(".")).toBe(false);
    }

    // س27 و مقالي #16 ترسم خط أعداد الوقت المنقضي مع الساعات الصحيحة وليس -∞ A B +∞
    const q27Svg = items[1].geometryFigure?.rawSvgMarkup ?? "";
    expect(q27Svg).toContain("2:15");
    expect(q27Svg).toContain("3:45");
    expect(items[1].promptAr.trim().startsWith(".")).toBe(false);

    const e16Svg = items[5].geometryFigure?.rawSvgMarkup ?? "";
    expect(e16Svg).toContain("4:15");
    expect(e16Svg).toContain("6:40");
    expect(items[5].promptAr.trim().startsWith(".")).toBe(false);

    // س38 شكل مركب بوحدة م وليس سم
    const q38Labels =
      items[2].geometryFigure?.segments
        .map((s) => `${s.lengthLabel?.value ?? ""} ${s.lengthLabel?.unit ?? ""}`.trim())
        .filter(Boolean) ?? [];
    expect(q38Labels.length).toBeGreaterThan(0);
    expect(q38Labels.every((lbl) => /\bم$|[\s0-9]م$/.test(lbl) && !lbl.includes("سم"))).toBe(true);
    expect(items[2].promptAr.trim().startsWith(".")).toBe(false);
  });

  it("preserves measurement units when glued after '=' or '≈' in SafeKaTeXBiDiMathRenderer", () => {
    const html1 = renderToStaticMarkup(
      React.createElement(SafeKaTeXBiDiMathRenderer, {
        text: "الكتلة الكلية = $6,250$ كجم",
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect(html1).toContain("كجم");

    const html2 = renderToStaticMarkup(
      React.createElement(SafeKaTeXBiDiMathRenderer, {
        text: "عرض البرواز = $6$ سم | محيط البرواز = $30$ سم",
        numeralMode: "western",
        notationLanguage: "english",
      })
    );
    expect((html2.match(/سم/g) ?? []).length).toBe(2);
  });

  it("supports 3-part and 4-part bar models and rejects arithmetically inconsistent multi-part sums", () => {
    const threePart = parseMathBarModelFacts(
      "النموذج الشريطي: الكل: 8,750؛ الأجزاء: 3,200، 2,850، x"
    );
    expect(threePart).not.toBeNull();
    expect(threePart?.parts.length).toBe(3);
    const svg3 = buildMathBarModelSvgMarkup(threePart!, "western");
    expect((svg3.match(/<rect/g) ?? []).length).toBe(4);
    expect(svg3).toContain("3,200");
    expect(svg3).toContain("2,850");
    expect(svg3).toContain("x");

    const fourPart = parseMathBarModelFacts(
      "النموذج الشريطي: الكل: 100؛ الجزء الأول: 25؛ الجزء الثاني: 25؛ الجزء الثالث: 20؛ الجزء الرابع: y"
    );
    expect(fourPart).not.toBeNull();
    expect(fourPart?.parts.length).toBe(4);
    const svg4 = buildMathBarModelSvgMarkup(fourPart!, "western");
    expect((svg4.match(/<rect/g) ?? []).length).toBe(5);

    const inconsistent = parseMathBarModelFacts(
      "النموذج الشريطي: الكل: 100؛ الأجزاء: 20، 30، 40"
    );
    expect(inconsistent).toBeNull();
  });
});
