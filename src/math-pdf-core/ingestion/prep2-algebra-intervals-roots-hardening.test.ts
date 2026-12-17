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
});
