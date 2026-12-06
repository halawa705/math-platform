import { describe, expect, it } from "vitest";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { findResidualLeaks } from "../math-text/math-leak-final-gate";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import {
  isDiagramJustifiedForQuestion,
  shouldTriggerGeometryDiagramForPrompt,
} from "../ingestion/unsolicited-diagram-guard";
import { extractExamQuestionDiagrams } from "../ingestion/exam-question-diagram-extractor";
import { extractCoordinatePointsFromText } from "../geometry-engine/analytic-function-family/coordinate-quadrant-and-projection-leak-guard";
import { buildCoordinatePlanePolygonFigure } from "../geometry-engine/analytic-function-family/coordinate-plane-polygon-plotter";
import { rehealSavedDraftWithLatestEngine } from "@/core/ssot/studio-saved-draft-engine-rehealer";
import { CURRENT_ENGINE_HEAL_VERSION } from "@/core/ssot/studio-edited-sheet-draft-storage";
import { buildFinalReviewNotebookLMPrompt } from "../prompts/final-review-prompt-builder";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";

function getPos(fig: NonNullable<ReturnType<typeof resolveStructuredFigureFromInput>["figure"]>, id: string) {
  const v = fig.vertices.find((x) => x.id === id);
  expect(v, `Missing vertex ${id}`).toBeDefined();
  return v!.position;
}

function areParallel(a1: { x: number; y: number }, a2: { x: number; y: number }, b1: { x: number; y: number }, b2: { x: number; y: number }): boolean {
  const ux = a2.x - a1.x, uy = a2.y - a1.y;
  const vx = b2.x - b1.x, vy = b2.y - b1.y;
  const norm = (Math.hypot(ux, uy) * Math.hypot(vx, vy)) || 1;
  return Math.abs(ux * vy - uy * vx) / norm < 0.03;
}

describe("System-Wide Geometry Parallel Constraints, Ray-Fans, BiDi & Prompt Coverage", () => {
  it("fixes BiDi dangling //, \\perp and reflex angle modifiers cleanly and idempotently", () => {
    const s11 = canonicalizeMathText("في الشكل المقابل: المستقيم \\(m_1 \\parallel\\) المستقيم \\(m_2\\)، والمستقيم \\(n\\) قاطع لهما");
    expect(s11).toContain("المستقيم $m_1$ ∥ المستقيم $m_2$");
    expect(canonicalizeMathText(s11)).toBe(s11);
    expect(findResidualLeaks(s11)).toEqual([]);

    const perp = canonicalizeMathText("المستقيم \\(l_1 \\perp\\) المستقيم \\(l_2\\)");
    expect(perp).toBe("المستقيم $l_1$ ⊥ المستقيم $l_2$");

    const mcq4 = canonicalizeMathText("إذا كان `$m(\\angle A) = 150^\\circ$`، فإن `$m(\\angle A\\text{ المنعكسة})$` يساوي:");
    expect(mcq4).toContain("$m(\\angle A");
    expect(canonicalizeMathText(mcq4)).toBe(mcq4);
    expect(findResidualLeaks(mcq4)).toEqual([]);
  });

  it("solves parallel/perpendicular/collinear geometry scenes (#14, #15, #16, #25, #27, #35, #41) accurately", () => {
    const e14Prompt = "في الشكل المقابل: \\(\\overrightarrow{BA} \\parallel \\overrightarrow{MD}\\)، و\\(\\overrightarrow{MC} \\perp \\overrightarrow{MD}\\)، و\\(m(\\angle B) = 120^\\circ\\). أوجد \\(m(\\angle BMC)\\).";
    const e14Tag = `[شكل: {"template":"geometry_scene","points":{"B":"-3,2","A":,"M":,"D":,"C":"0,-3"},"segments":[["B","A"],["M","D"],["M","C"],["B","M"]],"angles":[{"vertex":"B","rays":["A","M"],"label":"120°"},{"vertex":"M","rays":["C","D"],"type":"right"},{"vertex":"M","rays":["B","C"],"label":"؟"}]}]`;
    const r14 = resolveStructuredFigureFromInput({ rawText: e14Tag, figureId: "e14", contextPromptArabic: e14Prompt });
    expect(r14.figure).toBeDefined();
    expect(areParallel(getPos(r14.figure!, "B"), getPos(r14.figure!, "A"), getPos(r14.figure!, "M"), getPos(r14.figure!, "D"))).toBe(true);
    expect(r14.figure!.segments.filter((s) => s.parallelArrows === 1).length).toBeGreaterThanOrEqual(2);

    const e25Prompt = "في الشكل المقابل: \\(D, A, E\\) على استقامة واحدة، و\\(\\overline{DE} \\parallel \\overline{BC}\\)، و\\(m(\\angle DAB) = 65^\\circ\\)، و\\(m(\\angle CAE) = 35^\\circ\\). أوجد زوايا المثلث \\(ABC\\).";
    const e25Tag = `[شكل: {"template":"geometry_scene","points":{"D":"-3,3","A":,"E":,"B":"-2,0","C":},"segments":[["D","E"],["B","C"],["A","B"],["A","C"]],"angles":[{"vertex":"A","rays":["D","B"],"label":"65°"},{"vertex":"A","rays":["C","E"],"label":"35°"}]}]`;
    const r25 = resolveStructuredFigureFromInput({ rawText: e25Tag, figureId: "e25", contextPromptArabic: e25Prompt });
    expect(r25.figure).toBeDefined();
    expect(areParallel(getPos(r25.figure!, "D"), getPos(r25.figure!, "E"), getPos(r25.figure!, "B"), getPos(r25.figure!, "C"))).toBe(true);
    expect(getPos(r25.figure!, "C").y).toBeLessThan(getPos(r25.figure!, "E").y);

    const e27Prompt = "في الشكل المقابل: \\(\\overrightarrow{DE} \\parallel \\overrightarrow{FX} \\parallel \\overrightarrow{CB}\\)، و\\(m(\\angle D) = 120^\\circ\\)، و\\(m(\\angle F) = 135^\\circ\\). احسب قياسات زوايا المثلث \\(ABC\\).";
    const e27Tag = `[شكل: {"template":"geometry_scene","points":{"D":,"E":,"C":,"B":,"F":"3,-2","X":"5,-2","A":"2,1.5"},"segments":[["D","E"],["C","B"],["F","X"],["D","C"],["F","B"]],"angles":[{"vertex":"D","rays":["E","C"],"label":"120°"},{"vertex":"F","rays":["X","B"],"label":"135°"}]}]`;
    const r27 = resolveStructuredFigureFromInput({ rawText: e27Tag, figureId: "e27", contextPromptArabic: e27Prompt });
    expect(r27.figure).toBeDefined();
    expect(areParallel(getPos(r27.figure!, "D"), getPos(r27.figure!, "E"), getPos(r27.figure!, "C"), getPos(r27.figure!, "B"))).toBe(true);
    expect(r27.figure!.segments.some((s) => (s.fromVertexId === "C" && s.toVertexId === "A") || (s.fromVertexId === "A" && s.toVertexId === "C"))).toBe(true);

    const e35Prompt = "في الشكل المقابل: \\(ABCD\\) مربع، \\(E \\in \\overrightarrow{BA}\\)، ورُسم \\(\\overline{ED} \\parallel \\overline{AC}\\). أثبت أن \\(AE = AB\\).";
    const e35Tag = `[شكل: {"template":"geometry_scene","points":{"A":,"B":,"C":,"D":,"E":"-3,0"},"segments":[["A","B"],["B","C"],["C","D"],["D","A"],["A","C"],["E","D"],["E","A"]],"angles":[{"vertex":"E","rays":["A","D"],"label":"؟"}]}]`;
    const r35 = resolveStructuredFigureFromInput({ rawText: e35Tag, figureId: "e35", contextPromptArabic: e35Prompt });
    expect(r35.figure).toBeDefined();
    expect(areParallel(getPos(r35.figure!, "E"), getPos(r35.figure!, "D"), getPos(r35.figure!, "A"), getPos(r35.figure!, "C"))).toBe(true);

    const e41Prompt = "في الشكل المقابل: مضلع خماسي \\(ABCDE\\) فيه \\(\\overline{AB} \\parallel \\overline{ED}\\)، و\\(\\overline{CD} \\perp \\overline{ED}\\)، و\\(m(\\angle C) = 120^\\circ\\). أوجد \\(m(\\angle B)\\).";
    const e41Tag = `[شكل: {"template":"geometry_scene","points":{"A":,"B":,"C":,"D":"0,-1","E":},"segments":[["A","B"],["B","C"],["C","D"],["D","E"],["E","A"]],"angles":[{"vertex":"C","rays":["B","D"],"label":"120°"},{"vertex":"D","rays":["C","E"],"type":"right"},{"vertex":"B","rays":["A","C"],"label":"؟"}]}]`;
    const r41 = resolveStructuredFigureFromInput({ rawText: e41Tag, figureId: "e41", contextPromptArabic: e41Prompt });
    expect(r41.figure).toBeDefined();
    expect(areParallel(getPos(r41.figure!, "A"), getPos(r41.figure!, "B"), getPos(r41.figure!, "E"), getPos(r41.figure!, "D"))).toBe(true);
  });

  it("renders spacious horizontal straight-line and 360° ray fans without ray overlap", () => {
    const e5Tag = `[شكل: {"template":"geometry_scene","points":{"B":,"C":,"A":,"D":,"O":},"segments":[["B","C"],["C","A"],["C","D"],["C","O"]],"angles":[{"vertex":"C","rays":["B","D"],"label":"35°"},{"vertex":"C","rays":["D","O"],"label":"90°"},{"vertex":"C","rays":["O","A"],"label":"55°"}]}]`;
    const r5 = resolveStructuredFigureFromInput({ rawText: e5Tag, figureId: "e5" });
    expect(r5.figure).toBeDefined();
    expect(getPos(r5.figure!, "B").y).toBe(0);
    expect(getPos(r5.figure!, "A").y).toBe(0);
    expect(getPos(r5.figure!, "D").y).toBeGreaterThan(1.5);

    const e8Tag = `[شكل: {"template":"geometry_scene","points":{"M":,"A":,"E":,"B":,"C":,"D":},"segments":[["M","A"],["M","E"],["M","B"],["M","C"],["M","D"]],"angles":[{"vertex":"M","rays":["A","E"],"type":"right"},{"vertex":"M","rays":["A","B"],"label":"100°"},{"vertex":"M","rays":["B","C"],"label":"30°"},{"vertex":"M","rays":["C","D"],"label":"140°"},{"vertex":"M","rays":["E","D"],"label":"؟"}]}]`;
    const r8 = resolveStructuredFigureFromInput({ rawText: e8Tag, figureId: "e8" });
    expect(r8.figure).toBeDefined();
    const angs = ["A", "B", "C", "D", "E"].map((k) => {
      const p = getPos(r8.figure!, k);
      return (Math.atan2(p.y, p.x) * 180) / Math.PI;
    }).sort((a, b) => a - b);
    for (let i = 0; i < angs.length; i++) {
      const next = i === angs.length - 1 ? angs[0] + 360 : angs[i + 1];
      expect(next - angs[i]).toBeGreaterThanOrEqual(25);
    }

    const e3Tag = `[شكل: {"template":"geometry_scene","points":{"A":,"O":,"B":,"C":,"M":},"segments":[["A","B"],["O","C"],["O","M"]],"angles":[{"vertex":"O","rays":["C","M"],"label":"50°"},{"vertex":"O","rays":["A","M"],"label":"؟"}]}]`;
    const r3 = resolveStructuredFigureFromInput({ rawText: e3Tag, figureId: "e3" });
    const svg = projectGeometryFigureToSVGMarkup(r3.figure!, { widthPx: 220, heightPx: 150, numeralMode: "western", notationLanguage: "english" });
    expect(svg).toContain("A 25 25");
  });

  it("blocks conceptual triangle-perimeter extrema (#66) and enables verbal quadrilateral cues", () => {
    const q66 = "إذا كان ABC مثلثاً فيه طول BC يساوي 9 سم، وطول AC يساوي 3 سم، فما أصغر قيمة صحيحة ممكنة لمحيط المثلث ABC؟";
    expect(shouldTriggerGeometryDiagramForPrompt({ promptArabic: q66, hasExplicitTag: false, branchId: "plane_geometry", gradeId: "prep-1" })).toBe(false);
    expect(isDiagramJustifiedForQuestion({ promptArabic: q66, rawDiagramTagText: q66, hasExplicitTag: false, branchId: "plane_geometry", gradeId: "prep-1" })).toBe(false);
    const diag66 = extractExamQuestionDiagrams({ block: q66, basePrompt: q66, rawDrawing: "", branchId: "plane_geometry", lessonId: "tri", lessonTitleArabic: "المثلث", orderNumber: 66, gradeId: "prep-1" });
    expect(diag66.attachedGeometryFigure).toBeUndefined();
    expect(diag66.figureDiagnosticsAr).toBeUndefined();

    expect(shouldTriggerGeometryDiagramForPrompt({
      promptArabic: "في متوازي الأضلاع PQRS إذا كان m(∠P) = 70° فأوجد m(∠Q).",
      hasExplicitTag: false,
      branchId: "plane_geometry",
      gradeId: "prep-1",
    })).toBe(true);
  });

  it("preserves all vertex letters (A, B, C, D) after Arabic conjunction و on coordinate planes", () => {
    const p48 = "إذا كان $ABCD$ متوازي أضلاع فيه $A(-4, 2)$ و$B(4, -2)$ و$C(10, 2)$";
    const pts = extractCoordinatePointsFromText(p48);
    expect(pts.map((p) => p.name)).toEqual(["A", "B", "C"]);
    const fig = buildCoordinatePlanePolygonFigure({ figureId: "coord49", notationLanguage: "english", description: "أثبت أن النقط A(3, 2)، و$B(4, -3)$، و$C(-1, -2)$، و$D(-2, 3)$ هي رؤوس متوازي أضلاع." });
    expect(fig?.vertices.map((v) => v.label)).toEqual(["A(3, 2)", "B(4, -3)", "C(-1, -2)", "D(-2, 3)"]);
  });

  it("upgrades legacy saved drafts via versioned rehealer while preserving locked figures", () => {
    const oldItem: PrintableMathQuestionItem = {
      id: "q_old_50",
      questionNumber: 50,
      kind: "essay_geometry",
      branchBadgeAr: "الهندسة",
      marks: 2,
      promptAr: "المستقيم $m_1 \\parallel$ المستقيم $m_2$\n\n📝 إذا أردت الانتقال للمرحلة الثالثة اكتب تم",
      modelAnswerAr: "50",
    };
    const { draft, healedCount } = rehealSavedDraftWithLatestEngine(
      { tabId: "review", sheetTitle: "مراجعة", questions: [oldItem], savedAtIso: new Date().toISOString() },
      { branchId: "plane_geometry", gradeId: "prep-1", notationLanguage: "english", numeralMode: "western" }
    );
    expect(healedCount).toBeGreaterThanOrEqual(1);
    expect(draft.engineHealVersion).toBe(CURRENT_ENGINE_HEAL_VERSION);
    expect(draft.questions![0].promptAr).toBe("المستقيم $m_1$ ∥ المستقيم $m_2$");
    expect(draft.questions![0].promptAr).not.toContain("المرحلة الثالثة");
  });

  it("includes every-lesson coverage and high-frequency exam priority in review prompts", () => {
    const pGeo = buildFinalReviewNotebookLMPrompt({
      reviewScope: "monthly_revision",
      stageNumber: 2,
      gradeId: "prep-1",
      gradeNameArabic: "الأول الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      coveredUnitsTitlesArabic: ["الوحدة الثالثة: الهندسة والقياس"],
      totalReviewQuestionsCount: 90,
    });
    expect(pGeo).toContain("غطِّ كل درس");
    expect(pGeo).toContain("التقييمات والمدرسي والمحافظات");
    expect(pGeo).toContain("للرباعيات والمضلعات");
  });
});
