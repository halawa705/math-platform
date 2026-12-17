import { describe, expect, it } from "vitest";
import { sanitizeNotebookLMCitationsAndLatex } from "./notebooklm-citation-latex-sanitizer";
import { splitRawSolutionStepsMathSafe } from "./math-safe-solution-steps-splitter";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { repairMathLatex } from "../math-text/math-latex-balanced-repair";
import { localizeCanonicalLatex } from "../math-text/math-latex-notation-and-numeral-localizer";
import { buildSharedMathInvariantsPromptBlock } from "../prompts/shared-math-prompt-invariants";
import { buildNotebookLMFigureSchemaReferenceMarkdown } from "../prompts/notebooklm-figure-schema-reference-generator";
import { resolvePrintThemePalette } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { resolveMcqChoiceVisualTokens } from "../pdf-layout-engine/pdf-mcq-choice-palette-resolver";
import { solveSegmentPillOrBracketPlacement } from "../geometry-engine/svg-label-collision-layout-solver";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { projectGeometrySurfaceShadingSVGMarkup } from "../geometry-engine/vector-svg-surface-shading-projector";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { healStrippedRootsAndIntervalsInQuestion } from "./notebooklm-stripped-roots-and-intervals-healer";
import { auditPrintableSheetQualityGate } from "../validation/printable-sheet-quality-gate-auditor";
import { buildQualityGateTargetedRepairPrompt } from "../prompts/quality-gate-repair-prompt-builder";
import { rehealSavedDraftWithLatestEngine } from "@/core/ssot/studio-saved-draft-engine-rehealer";
import { CURRENT_ENGINE_HEAL_VERSION } from "@/core/ssot/studio-edited-sheet-draft-storage";

describe("Prep 2 Algebra, Intervals, Roots & Factoring Hardening", () => {
  it("repairs \\lbrack/\\rbrack closed intervals and \\cbrt/\\nroot cube roots idempotently", () => {
    const repairedInterval = repairMathLatex("\\lbrack 1, 5 \\rbrack");
    expect(repairedInterval).toBe("[1, 5]");
    expect(repairMathLatex(repairedInterval)).toBe(repairedInterval);

    const repairedLeftRight = repairMathLatex("\\left\\lbrack -2, 4 \\right\\lbrack");
    expect(repairedLeftRight).toBe("\\left[-2, 4\\right[");

    const repairedCbrt = repairMathLatex("\\cbrt{-30}");
    expect(repairedCbrt).toBe("\\sqrt[3]{-30}");
    expect(repairMathLatex(repairedCbrt)).toBe(repairedCbrt);

    const repairedNroot = repairMathLatex("\\nroot{4}{16}");
    expect(repairedNroot).toBe("\\sqrt[4]{16}");
    expect(repairMathLatex(repairedNroot)).toBe(repairedNroot);

    const canonical = canonicalizeMathText("الفترة $\\lbrack 1, 5 \\rbrack$ والجذر $\\cbrt{-125} = -5$");
    expect(canonical).toContain("[1, 5]");
    expect(canonical).toContain("\\sqrt[3]{-125}");
    expect(canonicalizeMathText(canonical)).toBe(canonical);
  });

  it("prevents empty $$ pairs from swallowing | - solution step separators (Solution #12)", () => {
    const rawSolution12 =
      "خطوات الحل: - في (1): المنطقة المشتركة بين $]1, 5]$ و $]-\\infty, 3]$ هي $]1, 3]$ | - في (2): بإضافة العنصرين $2, 3$ إلى الفترة المفتوحة $]2, 3[$ تُغلق من الطرفين فتصبح $$ | - في (3): بحذف العنصرين $1, 3$ من الفترة $$ تُفتح من الطرفين فتصبح $]1, 3[$";
    const { cleanedText } = sanitizeNotebookLMCitationsAndLatex(rawSolution12);
    const afterColon = cleanedText.replace(/^خطوات\s+الحل\s*:\s*/, "");
    const steps = splitRawSolutionStepsMathSafe(afterColon);

    expect(steps).toHaveLength(3);
    expect(steps[1]).not.toContain("|");
    expect(steps[1]).not.toContain("$$");
    expect(steps[2]).toContain("في (3)");
  });

  it("wraps Egyptian inverted interval brackets with \\mathopen{]} and \\mathclose{[} without touching \\sqrt[3]{x}", () => {
    const yInterval = localizeCanonicalLatex("Y = ]1, \\infty[", "western", "english");
    expect(yInterval).toBe("Y = \\mathopen{]}1, \\infty\\mathclose{[}");

    const minusInterval = localizeCanonicalLatex("]-1, 3]", "western", "english");
    expect(minusInterval).toBe("\\mathopen{]}-1, 3]");

    const intersection = localizeCanonicalLatex(
      "]1, 5] \\cap ]-\\infty, 3]",
      "western",
      "english"
    );
    expect(intersection).toBe("\\mathopen{]}1, 5] \\cap \\mathopen{]}-\\infty, 3]");

    const equality = localizeCanonicalLatex(
      "[10, \\infty[ \\cap [5, 15[ = [10, 15[",
      "western",
      "english"
    );
    expect(equality).toBe(
      "[10, \\infty\\mathclose{[} \\cap [5, 15\\mathclose{[} = [10, 15\\mathclose{[}"
    );

    const cubeRoot = localizeCanonicalLatex("\\sqrt[3]{x} + \\sqrt[3]{-30}", "western", "english");
    expect(cubeRoot).toContain("\\sqrt[3]{x}");
    expect(cubeRoot).toContain("\\sqrt[3]{-30}");
    expect(cubeRoot).not.toContain("\\mathopen");
    expect(cubeRoot).not.toContain("\\mathclose");
  });

  it("includes NotebookLM \\lbrack/\\rbrack, \\cbrt, and unbounded number_line rules in prompts", () => {
    const enPrompt = buildSharedMathInvariantsPromptBlock({
      branchId: "algebra",
      notationLanguage: "english",
    });
    expect(enPrompt).toContain("\\lbrack");
    expect(enPrompt).toContain("\\rbrack");
    expect(enPrompt).toContain("\\cbrt");
    expect(enPrompt).toContain("\\nroot");

    const arPrompt = buildSharedMathInvariantsPromptBlock({
      branchId: "algebra",
      notationLanguage: "arabic",
    });
    expect(arPrompt).toContain("\\lbrack");
    expect(arPrompt).toContain("\\cbrt");

    const schemaRef = buildNotebookLMFigureSchemaReferenceMarkdown();
    expect(schemaRef).toContain('"to"');
    expect(schemaRef).toContain('"fromClosed":false');
  });

  it("keeps wide vertical edge labels clear of their own segment", () => {
    const seg = {
      fromId: "B",
      toId: "C",
      x1: 200,
      y1: 180,
      x2: 200,
      y2: 40,
      hasMidDecor: false,
    };
    const placement = solveSegmentPillOrBracketPlacement({
      seg,
      textStr: "(3√3+2) سم",
      centerSx: 120,
      centerSy: 110,
      occupiedBoxes: [],
      allSegments: [seg],
      bounds: { width: 320, height: 220 },
    });

    const halfW = placement.pillW / 2;
    const labelMinX = placement.lx - halfW;
    const labelMaxX = placement.lx + halfW;
    // Vertical edge at x = 200 must lie strictly outside [labelMinX, labelMaxX]
    expect(labelMinX > 200 || labelMaxX < 200).toBe(true);
  });

  it("shades only the outer-minus-inner annulus for nested squares in geometry_scene", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","points":{"A":"0,0","B":"8,0","C":"8,8","D":"0,8","E":"2,2","F":"6,2","G":"6,6","H":"2,6"},"polygons":[["A","B","C","D"],["E","F","G","H"]],"labels":{"AB":"3x سم","EF":"5 سم"}}]',
      figureId: "fig-q70",
      contextPromptArabic:
        "عبر عن مساحة الجزء المظلل (الفرق بين مساحتي مربعين طول ضلع الكبير 3x سم وطول ضلع الصغير 5 سم) كحاصل ضرب عاملين.",
    });

    expect(res.handled).toBe(true);
    expect(res.figure?.shadeNestedDifference).toBe(true);
    const vertexMap = new Map(
      (res.figure?.vertices ?? []).map((v) => [
        v.id,
        { screen: { sx: v.position.x * 20, sy: 200 - v.position.y * 20 } },
      ])
    );
    const svg = projectGeometrySurfaceShadingSVGMarkup({
      figure: res.figure!,
      vertexMap,
    });
    expect(svg).toContain('fill-rule="evenodd"');
    expect(svg).toContain("<path ");
    expect(svg).not.toContain("<polygon ");
  });

  it("renders a right-pointing infinity arrow instead of a closed dot when number_line matches Y = ]1, \\infty[", () => {
    const res = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"number_line","min":-4,"max":6,"step":1,"intervals":[{"from":-2,"to":4,"fromClosed":true,"toClosed":false},{"from":1,"to":6,"fromClosed":false,"toClosed":true}]}]',
      figureId: "fig-q8",
      contextPromptArabic: "مستعيناً بخط الأعداد، مثّل الفترتين X = [-2, 4[ و Y = ]1, \\infty[، ثم أوجد:",
    });

    expect(res.handled).toBe(true);
    const svg = res.rawSvgMarkup ?? "";
    // Green interval (#059669) should have an arrow polygon at right edge and NO solid green circle at x corresponding to 6
    expect(svg).toContain('fill="#059669"');
    expect(svg).toMatch(/<polygon[^>]*fill="#059669"/);
    expect(svg).not.toMatch(/<circle[^>]*fill="#059669"/);
  });

  it("uses the softened purple palette tokens for royal_indigo", () => {
    const palette = resolvePrintThemePalette("royal_indigo");
    expect(palette.primaryHex).toBe("#7654B8");
    expect(palette.badgeBgHex).toBe("#F5F2FD");
    expect(palette.borderHex).toBe("#A890DF");

    const mcqTokens = resolveMcqChoiceVisualTokens("royal_indigo", palette);
    expect(mcqTokens.letterBadgeBgHex).toBe("#7654B8");
    expect(mcqTokens.capsuleBorderHex).toBe("#E2D9F9");
  });

  it("auto-heals stripped cube roots and dangling intervals in MCQ #1, #5, #14, #15, #16", () => {
    const makeMcq = (
      id: string,
      promptAr: string,
      mcqChoicesAr: readonly [string, string, string, string],
      correctMcqIndex: 0 | 1 | 2 | 3
    ): PrintableMathQuestionItem => ({
      id,
      questionNumber: Number(id.replace(/\D/g, "")) || 1,
      kind: "mcq",
      branchBadgeAr: "الجبر",
      marks: 1,
      promptAr,
      mcqChoicesAr,
      correctMcqIndex,
      modelAnswerAr: mcqChoicesAr[correctMcqIndex],
    });

    const q1 = healStrippedRootsAndIntervalsInQuestion(
      makeMcq(
        "mcq-1",
        "إذا كان $x < \\sqrt{51} < x + 1$ حيث $x \\in \\mathbb{Z}$، وكان $y < \\sqrt{-30} < y + 1$ حيث $y \\in \\mathbb{Z}$، فما قيمة $x + y$؟",
        ["$4$", "$3$", "$11$", "$-3$"],
        1
      )
    );
    expect(q1.promptAr).toContain("\\sqrt[3]{-30}");
    expect(q1.promptAr).toContain("\\sqrt{51}");

    const q5 = healStrippedRootsAndIntervalsInQuestion(
      makeMcq(
        "mcq-5",
        "ما الفترة الناتجة عن $(-\\{1, 5\\}) \\cup \\{1\\}$؟",
        ["$]1, 5[$", "$]1, 5]$", "$[1, 5]$", "$[1, 5[$"],
        3
      )
    );
    expect(q5.promptAr).toContain("([1, 5] - \\{1, 5\\})");

    const q14 = healStrippedRootsAndIntervalsInQuestion(
      makeMcq(
        "mcq-14",
        "إذا كان $x\\sqrt{10} = \\sqrt{80} - \\sqrt{270}$، فما قيمة $x$؟",
        ["$1$", "$-5$", "$5$", "$-1$"],
        3
      )
    );
    expect(q14.promptAr).toContain("\\sqrt[3]{10}");
    expect(q14.promptAr).toContain("\\sqrt[3]{80}");
    expect(q14.promptAr).toContain("\\sqrt[3]{270}");

    const q15 = healStrippedRootsAndIntervalsInQuestion(
      makeMcq(
        "mcq-15",
        "ما ناتج $\\frac{\\sqrt{32} - 3\\sqrt{4}}{\\sqrt{4}}$ في أبسط صورة؟",
        ["$1$", "$-1$", "$\\sqrt{4}$", "$-2$"],
        1
      )
    );
    expect(q15.promptAr).toContain("\\sqrt[3]{32}");
    expect(q15.mcqChoicesAr?.[2]).toBe("$\\sqrt[3]{4}$");

    const q16 = healStrippedRootsAndIntervalsInQuestion(
      makeMcq(
        "mcq-16",
        "إذا كان $a = \\sqrt{5} + \\sqrt{2}$، و $b = \\sqrt{5} - \\sqrt{2}$، فما قيمة $(a + b)^3 - (a - b)^3$؟",
        ["$24$", "$56$", "$12$", "$6$"],
        0
      )
    );
    expect(q16.promptAr).toContain("\\sqrt[3]{5}");
    expect(q16.promptAr).toContain("\\sqrt[3]{2}");
  });

  it("auto-heals essay #4, #7, #9, #12(3), #24, #25, #49 without touching complex numbers", () => {
    const e4 = healStrippedRootsAndIntervalsInQuestion({
      id: "e-4",
      questionNumber: 4,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: "رتب الأعداد الحقيقية الآتية تصاعدياً: $\\sqrt{75}$، $8$، $-\\sqrt{45}$، $\\sqrt{-125}$، $0$.",
      modelAnswerAr: "$-\\sqrt{45}, \\sqrt{-125}, 0, 8, \\sqrt{75}$",
    });
    expect(e4.promptAr).toContain("\\sqrt[3]{-125}");
    expect(e4.modelAnswerAr).toContain("\\sqrt[3]{-125}");

    const e7 = healStrippedRootsAndIntervalsInQuestion({
      id: "e-7",
      questionNumber: 7,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: "مكعب حجمه $40$ سم$^3$، أوجد طول حرفه في أبسط صورة باستخدام الجذر التكعيبي.",
      modelAnswerAr: "$2\\sqrt{5}$ سم",
      solutionStepsAr: ["طول حرف المكعب $= \\sqrt{40} = 2\\sqrt{5}$ سم"],
    });
    expect(e7.modelAnswerAr).toContain("\\sqrt[3]{5}");
    expect(e7.solutionStepsAr?.[0]).toContain("\\sqrt[3]{40}");

    const e9 = healStrippedRootsAndIntervalsInQuestion({
      id: "e-9",
      questionNumber: 9,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: "إذا كانت $A = ]-\\infty, 2]$ و $B =$، فأوجد $A \\cap B$.",
      modelAnswerAr: "$[-3, 2]$",
      solutionStepsAr: ["باستخدام الفترتين $A = ]-\\infty, 2]$ و $B = [-3, 5[$"],
    });
    expect(e9.promptAr).toContain("B = [-3, 5[");

    const e12 = healStrippedRootsAndIntervalsInQuestion({
      id: "e-12",
      questionNumber: 12,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: "(1) $]1, 5] \\cap ]-\\infty, 3]$ | (2) $\\{2, 3\\} \\cup ]2, 3[$ | (3) $-\\{1, 3\\}$",
      modelAnswerAr: "$]1, 3[$",
    });
    expect(e12.promptAr).toContain("[1, 3] - \\{1, 3\\}");

    const e24 = healStrippedRootsAndIntervalsInQuestion({
      id: "e-24",
      questionNumber: 24,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: "$\\sqrt{-16} - \\sqrt{28} + \\sqrt{54}$",
      modelAnswerAr: "$\\sqrt{2} - 4\\sqrt{7}$",
      solutionStepsAr: ["في (1) باعتبار الجذور التكعيبية للعددين $-16, 54$:"],
    });
    expect(e24.promptAr).toContain("\\sqrt[3]{-16}");
    expect(e24.promptAr).toContain("\\sqrt[3]{54}");
    expect(e24.promptAr).toContain("\\sqrt{28}");

    const e25 = healStrippedRootsAndIntervalsInQuestion({
      id: "e-25",
      questionNumber: 25,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: "$\\frac{\\sqrt{128} \\times 3\\sqrt{-3}}{4\\sqrt{6}}$",
      modelAnswerAr: "$-2\\sqrt{3}$",
    });
    expect(e25.promptAr).toContain("\\sqrt[3]{-3}");

    const e49 = healStrippedRootsAndIntervalsInQuestion({
      id: "e-49",
      questionNumber: 49,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: "(2) $2x^2 + 13x = 15$ (أو $-2x^2 + 13x - 15 = 0$)",
      modelAnswerAr: "$\\{-\\frac{15}{2}, 1\\}$",
    });
    expect(e49.promptAr).not.toContain("أو $-2x^2");

    const complexQ = healStrippedRootsAndIntervalsInQuestion({
      id: "complex-1",
      questionNumber: 99,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: "في مجموعة الأعداد المركبة أوجد قيمة $\\sqrt{-16}$ حيث $i^2 = -1$.",
      modelAnswerAr: "$4i$",
    });
    expect(complexQ.promptAr).toContain("\\sqrt{-16}");
    expect(complexQ.promptAr).not.toContain("\\sqrt[3]");
  });

  it("flags unrecoverable Q#10 as yellow warning (never blocking) and adds \\lbrack/\\cbrt rule to repair prompt", () => {
    const q10: PrintableMathQuestionItem = {
      id: "essay-10",
      questionNumber: 10,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 3,
      promptAr: "إذا كانت $X =$ و $Y =$ و $X \\subset Z$ بحيث $X \\cup Z =$ و $X \\cap Z =$، فأوجد $Z$.",
      modelAnswerAr: "$Z =$",
      solutionStepsAr: ["$\\therefore Z - X = - = [3, 4[$"],
    };

    const report = auditPrintableSheetQualityGate({ questions: [q10] });
    expect(report.redCount).toBe(0);
    expect(report.yellowCount).toBe(1);
    expect(report.flaggedItems[0].status).toBe("yellow");
    expect(report.flaggedItems[0].reasonsAr.some((r) => r.includes("فترة محذوفة"))).toBe(true);

    const repairPrompt = buildQualityGateTargetedRepairPrompt({ report, questions: [q10] });
    expect(repairPrompt.promptText).toContain("\\lbrack");
    expect(repairPrompt.promptText).toContain("\\cbrt");
  });

  it("upgrades v7 saved drafts on browser refresh to v8 and heals stripped roots and intervals", () => {
    const staleDraft = {
      tabId: "review",
      sheetTitle: "مراجعة ليلة الامتحان",
      engineHealVersion: 7,
      savedAtIso: "2026-12-17T10:00:00.000Z",
      questions: [
        {
          id: "rev-1",
          questionNumber: 1,
          kind: "mcq" as const,
          branchBadgeAr: "الجبر",
          marks: 1,
          promptAr: "إذا كان $y < \\sqrt{-30} < y + 1$ فما قيمة $y$؟",
          mcqChoicesAr: ["$-4$", "$-3$", "$-5$", "$0$"] as const,
          correctMcqIndex: 0 as const,
          modelAnswerAr: "$-4$",
        },
        {
          id: "rev-9",
          questionNumber: 9,
          kind: "essay_algebra" as const,
          branchBadgeAr: "الجبر",
          marks: 2,
          promptAr: "إذا كانت $A = ]-\\infty, 2]$ و $B =$، فأوجد $A \\cap B$.",
          modelAnswerAr: "$[-3, 2]$",
          solutionStepsAr: ["باستخدام الفترتين $A = ]-\\infty, 2]$ و $B = [-3, 5[$"],
        },
      ],
    };

    const { draft, healedCount } = rehealSavedDraftWithLatestEngine(staleDraft, {
      branchId: "algebra",
      gradeId: "prep2",
    });

    expect(draft.engineHealVersion).toBe(CURRENT_ENGINE_HEAL_VERSION);
    expect(CURRENT_ENGINE_HEAL_VERSION).toBe(8);
    expect(healedCount).toBeGreaterThanOrEqual(2);
    expect(draft.questions?.[0].promptAr).toContain("\\sqrt[3]{-30}");
    expect(draft.questions?.[1].promptAr).toContain("B = [-3, 5[");
  });

  it("separates short math token before \\therefore with an Arabic comma", () => {
    const canonical = canonicalizeMathText("جذر الثالث $5$ $\\therefore (3x - 5)^2$");
    expect(canonical).toContain("$5$، $\\therefore");
  });
});
