import { describe, it, expect } from "vitest";
import { resolvePrintThemePalette } from "./a4-vector-html-sheet-renderer";
import type { PrintColorThemeId } from "../ssot/pdf-print-settings-ssot";
import { splitProseByEditorialQuestionKeywords } from "./editorial-question-red-keywords-ssot";
import {
  classifyEditorialSlotTier,
  extractInlineThreeSubItems,
} from "./modern-editorial-adaptive-columns-solver";
import { buildModernEditorialFlowItems } from "./modern-editorial-flow-builder";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";

describe("Modern Editorial ('الدحيح') Themes, Red Keywords & Adaptive 3/2/1 Columns", () => {
  it("provides 7 distinct balanced themes with complementary questionKeywordHex and Claude Code orange", () => {
    const allThemes: readonly PrintColorThemeId[] = [
      "sky_editorial",
      "navy_gold",
      "amber_gold",
      "emerald_moasser",
      "royal_indigo",
      "math_teal",
      "photocopy_black",
    ];
    const primarySet = new Set<string>();
    for (const id of allThemes) {
      const p = resolvePrintThemePalette(id);
      expect(p.primaryHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(p.questionKeywordHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      primarySet.add(p.primaryHex.toLowerCase());
    }
    expect(primarySet.size).toBe(7);

    expect(resolvePrintThemePalette("sky_editorial").questionKeywordHex).toBe("#C81E1E");
    expect(resolvePrintThemePalette("amber_gold").primaryHex).toBe("#C65D3B");
    expect(resolvePrintThemePalette("amber_gold").accentHex).toBe("#D97757");
    expect(resolvePrintThemePalette("amber_gold").questionKeywordHex).toBe("#1E40AF");
    expect(resolvePrintThemePalette("math_teal").questionKeywordHex).toBe("#0369A1");
    expect(resolvePrintThemePalette("photocopy_black").questionKeywordHex).toBe("#000000");
  });

  it("highlights all interrogative and command keywords with strict Arabic word boundaries and zero false positives", () => {
    const samples: readonly { readonly text: string; readonly expectedKeyword: string }[] = [
      { text: "إذا كان المستقيمان متوازيين فإن الزاويتين متبادلتان", expectedKeyword: "فإن" },
      { text: "أيهما أكبر مساحة؟", expectedKeyword: "أيهما" },
      { text: "ما الصيغة الرياضية التي تعبر عن المساحة؟", expectedKeyword: "ما الصيغة" },
      { text: "فما قياس الزاوية الخارجة؟", expectedKeyword: "فما قياس" },
      { text: "أى مما يلى يساوى 8y؟", expectedKeyword: "أى مما يلى" },
      { text: "هل الشعاعان على استقامة واحدة؟", expectedKeyword: "هل" },
      { text: "ولماذا؟", expectedKeyword: "ولماذا" },
      { text: "اذكر نوع المثلث ثم أوجد محيطه", expectedKeyword: "اذكر" },
      { text: "اثبت أن المثلثين متطابقان وبرهن أن الضلعين متساويان", expectedKeyword: "اثبت أن" },
      { text: "بكم طريقة يمكن اختيار فريق من 3 طلاب؟", expectedKeyword: "بكم" },
      { text: "في أي ربع تقع النقطة (-3, 4)؟", expectedKeyword: "في أي" },
      { text: "متى يكون المستقيمان متعامدين؟", expectedKeyword: "متى" },
      { text: "ماذا تلاحظ على أطوال الأضلاع المتقابلة؟", expectedKeyword: "ماذا" },
      { text: "ما إحداثيا نقطة منتصف القطعة المستقيمة؟", expectedKeyword: "ما إحداثيا" },
      { text: "ما مجال الدالة الكسرية؟", expectedKeyword: "ما مجال" },
      { text: "ما الوسط الحسابي للقيم الآتية؟", expectedKeyword: "ما الوسط" },
      { text: "حل المعادلة: 2x - 5 = 9", expectedKeyword: "حل المعادلة:" },
      { text: "ادرس اطراد الدالة ثم استنتج القيمة العظمى", expectedKeyword: "ادرس" },
      { text: "اكتب معادلة المستقيم المار بالنقطة (1, 2)", expectedKeyword: "اكتب" },
      { text: "بين نوع المثلث بالنسبة لزواياه", expectedKeyword: "بين نوع" },
      { text: "ضع في أبسط صورة المقدار التالي:", expectedKeyword: "ضع في أبسط صورة" },
      { text: "عبر عن المساحة بدلالة x", expectedKeyword: "عبر عن" },
      { text: "قرب لأقرب جزء من مائة", expectedKeyword: "قرب لأقرب" },
    ];

    for (const { text, expectedKeyword } of samples) {
      const segs = splitProseByEditorialQuestionKeywords(text);
      const highlighted = segs.filter((s) => s.isKeyword).map((s) => s.text.trim());
      expect(highlighted).toContain(expectedKeyword);
    }

    // Must NOT falsely highlight homographs inside non-interrogative phrases
    const safeProseCases = [
      "بينما نجد كل مما يحيط بالشكل",
      "النسبة بين عدد الأولاد وعدد البنات",
      "بدوران ما حول نقطة الأصل",
      "أي أن المستقيم يوازي المحور",
    ];
    for (const safeText of safeProseCases) {
      const segs = splitProseByEditorialQuestionKeywords(safeText);
      expect(segs.some((s) => s.isKeyword)).toBe(false);
    }

    // In "مجموعة حل المعادلة:", only "أوجد" highlights — NOT noun "حل المعادلة"
    const solveNounSegs = splitProseByEditorialQuestionKeywords("أوجد مجموعة حل المعادلة:");
    expect(solveNounSegs.filter((s) => s.isKeyword).map((s) => s.text.trim())).toEqual(["أوجد"]);
  });

  it("hoists shared imperative prefixes and packs short items in 3 cols, medium/geometry in 2 cols, and long word problems in 1 col regardless of columnsCount", () => {
    const factoringItems: PrintableMathQuestionItem[] = Array.from({ length: 6 }, (_, idx) => ({
      id: `fac-${idx + 1}`,
      questionNumber: idx + 1,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 1,
      promptAr: `حلل تحليلاً تاماً: $x^2 + ${idx + 2}x + ${idx + 1}$`,
      modelAnswerAr: "محللة",
    }));

    const longWordProblem: PrintableMathQuestionItem = {
      id: "word-long-1",
      questionNumber: 7,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 3,
      promptAr:
        "ملعب كرة قدم على شكل مستطيل طوله يقل 15 متراً عن ضعف عرضه فإذا كان محيطه 330 متراً أوجد بعدي الملعب.",
      modelAnswerAr: "العرض 60 م والطول 105 م",
    };

    const geo1: PrintableMathQuestionItem = {
      id: "geo-1",
      questionNumber: 8,
      kind: "essay_geometry",
      branchBadgeAr: "الهندسة",
      marks: 2,
      promptAr: "في الشكل المقابل: $ABCD$ متوازي أضلاع أوجد قيمة $x$",
      modelAnswerAr: "10",
      geometryFigure: {
        figureId: "f1",
        familyId: "quadrilateral_family",
        branchId: "quad_parallelogram_diagonals",
        titleArabic: "متوازي أضلاع",
        notationLanguage: "english",
        vertices: [
          { id: "A", label: "A", position: { x: 0, y: 0 } },
          { id: "B", label: "B", position: { x: 4, y: 0 } },
          { id: "C", label: "C", position: { x: 5, y: 3 } },
          { id: "D", label: "D", position: { x: 1, y: 3 } },
        ],
        segments: [],
        angles: [],
      },
    };

    const geo2: PrintableMathQuestionItem = {
      ...geo1,
      id: "geo-2",
      questionNumber: 9,
      promptAr: "في الشكل المقابل: $ABCD$ مستطيل أوجد $m(\\angle CED)$",
    };

    expect(classifyEditorialSlotTier(longWordProblem, false, "ed-alg")).toBe(1);
    expect(classifyEditorialSlotTier(geo1, false, "ed-geo")).toBe(2);

    // Even when columnsCount: 1 (Classic Sovereign setting) is passed, Modern Editorial stays completely isolated!
    const { items } = buildModernEditorialFlowItems({
      questions: [...factoringItems, longWordProblem, geo1, geo2],
      columnsCount: 1,
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });

    const subBanners = items.filter((it) => it.kind === "editorial_sub_banner");
    expect(
      subBanners.some(
        (b) => b.kind === "editorial_sub_banner" && b.instructionAr?.includes("حلل")
      )
    ).toBe(true);

    const groups = items.filter((it) => it.kind === "editorial_question_group");
    const threeColGroups = groups.filter(
      (g) => g.kind === "editorial_question_group" && g.slots.length === 3
    );
    expect(threeColGroups.length).toBe(2);

    const longGroup = groups.find(
      (g) =>
        g.kind === "editorial_question_group" &&
        g.slots.some((s) => s.question.id === "word-long-1")
    );
    expect(longGroup?.kind === "editorial_question_group" && longGroup.slots.length).toBe(1);

    const geoGroup = groups.find(
      (g) =>
        g.kind === "editorial_question_group" &&
        g.slots.some((s) => s.question.id === "geo-1")
    );
    expect(geoGroup?.kind === "editorial_question_group" && geoGroup.slots.length).toBe(2);
  });

  it("extracts 3 compact inline sub-items for 3-column sub-grid rendering", () => {
    const extracted = extractInlineThreeSubItems(
      "في كل مما يأتي، اذكر نوع المثلث بالنسبة لزواياه إذا كانت أطوال أضلاعه كالتالي: 1) 4 سم، 5 سم، 7 سم  2) 10 سم، 26 سم، 24 سم  3) 11 سم، 4√5 سم، 3√5 سم"
    );
    expect(extracted).not.toBeNull();
    expect(extracted?.subItemsAr.length).toBe(3);
    expect(extracted?.stemPromptAr).toContain("اذكر نوع المثلث");
  });
});
