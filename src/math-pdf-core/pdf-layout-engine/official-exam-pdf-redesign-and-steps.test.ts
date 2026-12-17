import { describe, expect, it } from "vitest";
import type { PrintColorThemeId } from "../ssot/pdf-print-settings-ssot";
import { resolvePrintThemePalette, type PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { buildFlowItems } from "./flow-items-builder";
import {
  cleanOfficialStepPrefix,
  groupOfficialSolutionStepsIntoRows,
  isShortSingleLineStep,
} from "./official-exam-solution-steps-list";

const BOOKLET_WITH_IDEAS_AND_HW: readonly PrintableMathQuestionItem[] = [
  {
    id: "booklet-s1-ex-1",
    questionNumber: 1,
    kind: "essay_algebra",
    branchBadgeAr: "المستوى: تأسيسي",
    marks: 2,
    ideaBannerTitleAr: "الفكرة الأولى: تساوي الأساسات يؤدي إلى تساوي الأسس",
    conceptExplanationAr: "إذا تساوى أساسا قوتين في طرفي المعادلة يتساوى الأس في الطرفين.",
    framedRuleAr: "إذا كان $a^x = a^y$ فإن $x = y$",
    promptAr: "أوجد مجموعة حل المعادلة الآتية في $\\mathbb{R}$: $3^{2x-1} = 81$",
    modelAnswerAr: "$\\{2.5\\}$",
    solutionStepsAr: [
      "نحلل العدد $81 = 3^4$",
      "تصبح المعادلة: $3^{2x-1} = 3^4$",
      "إذن الأسس متساوية: $2x - 1 = 4$",
      "ننقل $1$ بعكس الإشارة: $2x = 5 \\implies x = 2.5$",
      "الناتج النهائي: مجموعة الحل $= \\{2.5\\}$",
    ],
    isWorkedExample: true,
  },
  {
    id: "booklet-s1-drill-1",
    questionNumber: 2,
    kind: "essay_algebra",
    branchBadgeAr: "الجبر",
    marks: 1,
    promptAr: "$3^{x+2} = 27$",
    modelAnswerAr: "$x = 1$",
  },
  {
    id: "booklet-s1-drill-2",
    questionNumber: 3,
    kind: "essay_algebra",
    branchBadgeAr: "الجبر",
    marks: 1,
    promptAr: "$2^{3x-1} = 32$",
    modelAnswerAr: "$x = 2$",
  },
  {
    id: "booklet-s2-hw-1",
    questionNumber: 4,
    kind: "essay_algebra",
    branchBadgeAr: "الجبر",
    marks: 1,
    ideaBannerTitleAr: "تمارين الواجب المنزلي والتطبيقات الممتدة",
    promptAr: "$5^{x-1} = 25$",
    modelAnswerAr: "$x = 3$",
  },
];

describe("Official School Exam Redesign & Step-by-Step Solution Layout", () => {
  it("builds full booklet flow (idea_capsule, worked example, official_practice_header, 2-col drills, idea_divider, homework, accreditation) in official_school_exam", () => {
    const { items, totalIdeasCount } = buildFlowItems({
      questions: BOOKLET_WITH_IDEAS_AND_HW,
      columnsCount: 2,
      includeAnswerKey: false,
      includeAccreditation: true,
      paperTemplateId: "official_school_exam",
      answerVisibilityMode: "questions_only",
    });

    expect(totalIdeasCount).toBe(1);
    expect(items.some((i) => i.kind === "idea_capsule")).toBe(true);

    const ex = items.find((i) => i.kind === "question" && i.isWorkedExample);
    expect(ex).toBeDefined();
    expect(ex?.span).toBe("full");

    const practiceHeader = items.find(
      (i) => i.kind === "official_practice_header" && !i.isHomework
    );
    expect(practiceHeader).toBeDefined();

    const drills = items.filter((i) => i.kind === "question" && i.isPracticeDrill && !i.question.id.includes("-hw-"));
    expect(drills.length).toBe(2);
    expect(drills.every((d) => d.span === "column")).toBe(true);
    if (drills[0].kind === "question" && drills[1].kind === "question") {
      expect(drills[0].sectionLocalNumber).toBe(1);
      expect(drills[1].sectionLocalNumber).toBe(2);
    }

    expect(items.some((i) => i.kind === "idea_divider")).toBe(true);

    const hwHeader = items.find(
      (i) => i.kind === "official_practice_header" && i.isHomework === true
    );
    expect(hwHeader).toBeDefined();

    const hwDrills = items.filter((i) => i.kind === "question" && i.question.id.includes("-hw-"));
    expect(hwDrills.length).toBe(1);
    expect(hwDrills[0].span).toBe("column");

    expect(items[items.length - 1]?.kind).toBe("accreditation_footer");
  });

  it("pairs two consecutive short non-final steps side-by-side while keeping long, fraction-heavy, table, and final steps on their own row", () => {
    const shortA = "$x + 2 = 5$";
    const shortB = "$x = 3$";
    expect(isShortSingleLineStep(shortA, false)).toBe(true);
    expect(isShortSingleLineStep(shortB, false)).toBe(true);
    expect(isShortSingleLineStep(shortA, true)).toBe(false);
    expect(isShortSingleLineStep("| س | ص |\n| 1 | 2 |", false)).toBe(false);
    expect(
      isShortSingleLineStep(
        "نستخدم قاعدة مقلوب الكسر لتوحيد الأساس في الطرف الأيمن مع الطرف الأيسر للمعادلة",
        false
      )
    ).toBe(false);

    const rows = groupOfficialSolutionStepsIntoRows({
      steps: [
        "خطوة 1: $x + 2 = 5$",
        "خطوة 2: $x = 5 - 2$",
        "خطوة 3: نتحقق من صحة الحل بالتعويض المباشر في طرفي المعادلة الأصلية لضمان عدم وجود جذور دخيلة",
        "الناتج النهائي: مجموعة الحل $= \\{3\\}$",
      ],
      allowTwoColShortPair: true,
    });

    expect(rows.length).toBe(3);
    expect(rows[0].kind).toBe("pair");
    if (rows[0].kind === "pair") {
      expect(rows[0].right.cleanStep).toBe("$x + 2 = 5$");
      expect(rows[0].left.cleanStep).toBe("$x = 5 - 2$");
    }
    expect(rows[1].kind).toBe("single");
    expect(rows[2].kind).toBe("single");
    if (rows[2].kind === "single") {
      expect(rows[2].item.isFinal).toBe(true);
    }

    const singleOnlyRows = groupOfficialSolutionStepsIntoRows({
      steps: ["$x + 2 = 5$", "$x = 3$", "مجموعة الحل $= \\{3\\}$"],
      allowTwoColShortPair: false,
    });
    expect(singleOnlyRows.every((r) => r.kind === "single")).toBe(true);
    expect(cleanOfficialStepPrefix("• خطوة 2: $x = 3$")).toBe("$x = 3$");
  });

  it("adapts official template palette tokens cleanly across all 7 print color themes including photocopy_black", () => {
    const themes: readonly PrintColorThemeId[] = [
      "sky_editorial",
      "royal_indigo",
      "emerald_moasser",
      "math_teal",
      "amber_gold",
      "navy_gold",
      "photocopy_black",
    ];
    for (const id of themes) {
      const palette = resolvePrintThemePalette(id);
      expect(palette.primaryHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(palette.borderHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(palette.softSurfaceHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
    expect(resolvePrintThemePalette("photocopy_black").primaryHex).toBe("#000000");
  });
});
