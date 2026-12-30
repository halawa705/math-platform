/**
 * @file prep1-gifted-review-fixes-regression.test.ts
 * @description اختبارات الانحدار الشاملة لإصلاحات المراجعة العامة للفائقين (1ع) والتعميم على جميع الصفوف:
 * 1) حل زوايا التوازي المتعرج (`parallel_zigzag`) الجبرية والمنعكسة بدقة حتمية.
 * 2) ضبط أبعاد المستطيل تلقائياً عند وجود زاوية تقاطع القطرين (`∠AMB = 70°` / `∠BMC = 60°`).
 * 3) عدم التصاق كلمة «المنعكسة» داخل القوس في `m(∠X) المنعكسة` و `m(∠BED) المنعكسة`.
 * 4) الحفاظ على ترتيب دروس المنهج في الأسئلة المقالية المتداخلة مع إبقاء فصل الهندسة عند تذييلها.
 * 5) تحويل `\dots` و `\cdots` و `\ldots` إلى `...` في محرر السؤال المبسط.
 */

import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { latexTextToHumanReadableMath } from "../math-text/human-readable-math-latex-bridge";
import { buildModernEditorialFlowItems } from "../pdf-layout-engine/modern-editorial-flow-builder";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";

function angleBetweenDegrees(
  v: { x: number; y: number },
  a1: { x: number; y: number },
  a2: { x: number; y: number }
): number {
  const u1x = a1.x - v.x;
  const u1y = a1.y - v.y;
  const u2x = a2.x - v.x;
  const u2y = a2.y - v.y;
  const l1 = Math.hypot(u1x, u1y) || 1;
  const l2 = Math.hypot(u2x, u2y) || 1;
  return (Math.acos(Math.max(-1, Math.min(1, (u1x * u2x + u1y * u2y) / (l1 * l2)))) * 180) / Math.PI;
}

function getDrawnAngle(fig: CanonicalGeometryFigureIR, vId: string, a1Id: string, a2Id: string): number {
  const pos = new Map(fig.vertices.map((v) => [v.id, v.position]));
  return angleBetweenDegrees(pos.get(vId)!, pos.get(a1Id)!, pos.get(a2Id)!);
}

describe("Prep 1 Gifted Review & Universal Engine Fixes Regression", () => {
  it("solves parallel_zigzag algebraic and reflex angle equations accurately without dropping figures", () => {
    // Q29 MCQ: 3x + 2x = 115° -> x = 23 -> 69°, 46°
    const r29 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"parallel_zigzag","topLabels":["A","B"],"bottomLabels":["C","D"],"middleVertex":"E","topAngle":"3x","bottomAngle":"2x","middleAngle":"115°","drawMiddleParallel":true}]',
      figureId: "zig_q29",
    });
    expect(r29.figure).toBeDefined();
    expect(r29.diagnosticsAr).toBeUndefined();
    expect(Math.abs(getDrawnAngle(r29.figure!, "E", "B", "D") - 115)).toBeLessThan(1.0);
    expect(Math.abs(getDrawnAngle(r29.figure!, "B", "A", "E") - 69)).toBeLessThan(1.0);
    expect(Math.abs(getDrawnAngle(r29.figure!, "D", "C", "E") - 46)).toBeLessThan(1.0);

    // Q38 Essay: reflexMiddle 245° -> interior 115°, 2x+14° and 3x-9° -> x = 22 -> 58°, 57°
    const r38 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"parallel_zigzag","topLabels":["A","B"],"bottomLabels":["C","D"],"middleVertex":"E","topAngle":"2x+14°","bottomAngle":"3x-9°","middleAngle":"245°","reflexMiddle":true,"drawMiddleParallel":true}]',
      figureId: "zig_q38",
    });
    expect(r38.figure).toBeDefined();
    expect(r38.diagnosticsAr).toBeUndefined();
    expect(Math.abs(getDrawnAngle(r38.figure!, "E", "B", "D") - 115)).toBeLessThan(1.0);
    expect(Math.abs(getDrawnAngle(r38.figure!, "B", "A", "E") - 58)).toBeLessThan(1.0);
    expect(Math.abs(getDrawnAngle(r38.figure!, "D", "C", "E") - 57)).toBeLessThan(1.0);

    // Generalized unseen case: symbolic non-linear labels "a" and "b" with middleAngle "120°"
    const rGen = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"parallel_zigzag","topLabels":["A","B"],"bottomLabels":["C","D"],"middleVertex":"E","topAngle":"a","bottomAngle":"b","middleAngle":"120°"}]',
      figureId: "zig_gen",
    });
    expect(rGen.figure).toBeDefined();
    expect(Math.abs(getDrawnAngle(rGen.figure!, "E", "B", "D") - 120)).toBeLessThan(1.0);
  });

  it("solves rectangle dimensions from diagonal intersection angles so angle labels render accurately", () => {
    // Q40 Essay: rectangle ABCD with diagonals intersecting at M, m(∠AMB) = 70°
    const r40 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"quadrilateral","subtype":"rectangle","vertices":["A","B","C","D"],"diagonals":true,"intersection":"M","asked":"∠MAB, ∠MBC"}]',
      figureId: "rect_q40",
      contextPromptArabic:
        "في الشكل المقابل، ABCD مستطيل تقاطع قطراه في M، فإذا كان m(∠AMB) = 70° وطول القطر AC = 16 سم، فأوجد m(∠MAB).",
    });
    expect(r40.figure).toBeDefined();
    expect(Math.abs(getDrawnAngle(r40.figure!, "M", "A", "B") - 70)).toBeLessThan(1.0);
    expect(r40.figure!.angles.some((a) => a.vertexId === "M" && a.degreesLabel === "70°")).toBe(true);

    // Generalized unseen case: vertical side angle m(∠BMC) = 60°
    const rVert = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"quadrilateral","subtype":"rectangle","vertices":["A","B","C","D"],"diagonals":true,"intersection":"M"}]',
      figureId: "rect_vert",
      contextPromptArabic: "ABCD مستطيل تقاطع قطراه في M، وكان m(∠BMC) = 60°.",
    });
    expect(rVert.figure).toBeDefined();
    expect(Math.abs(getDrawnAngle(rVert.figure!, "M", "B", "C") - 60)).toBeLessThan(1.0);
    expect(rVert.figure!.angles.some((a) => a.vertexId === "M" && a.degreesLabel === "60°")).toBe(true);
  });

  it("keeps المنعكسة cleanly outside math parentheses without gluing to angle vertex names", () => {
    const q26 = canonicalizeMathText("فإن $m(\\angle X)$ المنعكسة يساوي $\\dots$");
    expect(q26).toContain("$m(\\angle X)$ المنعكسة");
    expect(q26).not.toContain("\\text{ المنعكسة}");
    expect(canonicalizeMathText(q26)).toBe(q26);

    const q38 = canonicalizeMathText("وكان $m(\\angle BED)$ المنعكسة يساوي $245^\\circ$");
    expect(q38).toContain("$m(\\angle BED)$ المنعكسة");
    expect(q38).not.toContain("\\text{ المنعكسة}");
    expect(canonicalizeMathText(q38)).toBe(q38);

    const plain = canonicalizeMathText("فإن m(∠BED المنعكسة) يساوي 245°");
    expect(plain).toContain("$m(\\angle BED)$ المنعكسة");

    const broken = canonicalizeMathText("وكان $m(\\angle BED$ المنعكسة $) = 245^\\circ$");
    expect(broken).toContain("$m(\\angle BED)$ المنعكسة");
  });

  it("preserves exact curriculum essay order when geometry figures are interleaved, while keeping split when trailing", () => {
    const makeGeo = (id: string, num: number): PrintableMathQuestionItem => ({
      id,
      questionNumber: num,
      kind: "essay_geometry",
      branchBadgeAr: "الهندسة",
      marks: 2,
      promptAr: `في الشكل المقابل مسألة هندسة ${num}`,
      modelAnswerAr: "10",
      solutionStepsAr: ["خطوة حل"],
      geometryFigure: {
        figureId: `fig-${id}`,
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
    });
    const makeAlg = (id: string, num: number): PrintableMathQuestionItem => ({
      id,
      questionNumber: num,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: `مسألة جبر وإحداثيات ${num}`,
      modelAnswerAr: "5",
      solutionStepsAr: ["خطوة حل"],
    });

    // Interleaved: alg(1), geo(2), alg(3) -> MUST preserve exact order [alg(1), geo(2), alg(3)]
    const interleaved = buildModernEditorialFlowItems({
      questions: [makeAlg("e1", 1), makeGeo("e2", 2), makeAlg("e3", 3)],
      answerVisibilityMode: "questions_with_answers",
      includeAnswerKey: true,
    });
    const qOrder: string[] = [];
    for (const it of interleaved.items) {
      if (it.kind === "editorial_question_group") {
        for (const s of it.slots) {
          if (!s.isSolved) qOrder.push(s.question.id);
        }
      }
    }
    expect(qOrder).toEqual(["e1", "e2", "e3"]);
    expect(
      interleaved.items.some(
        (it) => it.kind === "editorial_sub_banner" && it.instructionAr?.includes("أسئلة الهندسة والبرهان")
      )
    ).toBe(false);

    // Trailing: alg(1), geo(2), geo(3) -> MUST keep "أسئلة الهندسة والبرهان" split
    const trailing = buildModernEditorialFlowItems({
      questions: [makeAlg("a1", 1), makeGeo("g2", 2), makeGeo("g3", 3)],
      answerVisibilityMode: "questions_only",
      includeAnswerKey: false,
    });
    expect(
      trailing.items.some(
        (it) => it.kind === "editorial_sub_banner" && it.instructionAr?.includes("أسئلة الهندسة والبرهان")
      )
    ).toBe(true);
  });

  it("converts LaTeX dot commands (\\dots, \\cdots, \\ldots) to clean ellipsis in teacher editor", () => {
    expect(latexTextToHumanReadableMath("فإن قيمة $x = \\dots$")).toBe("فإن قيمة x = ...");
    expect(latexTextToHumanReadableMath("1 + 2 + \\cdots + 10 = \\ldots")).toBe("1 + 2 + ... + 10 = ...");
  });
});
