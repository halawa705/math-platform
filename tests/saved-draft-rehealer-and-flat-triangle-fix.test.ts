import { describe, it, expect } from "vitest";
import { extractExamQuestionDiagrams } from "@math-pdf-core/ingestion/exam-question-diagram-extractor";
import { verifyGeometryFigure } from "@math-pdf-core/geometry-engine/verification/geometry-figure-verification-orchestrator";
import { rehealSavedDraftWithLatestEngine } from "@/core/ssot/studio-saved-draft-engine-rehealer";
import type { StudioEditedSheetDraft } from "@/core/ssot/studio-edited-sheet-draft-storage";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";

describe("Saved-Draft Auto-Rehealer & Q20 Flat Triangle Regression", () => {
  it("draws Q20 (isosceles with 2 sides 3 سم, 8 سم) tall and proportional instead of squashed flat", () => {
    const prompt = "مثلث متساوي الساقين طولا ضلعين فيه $3$ سم، $8$ سم، فإن طول الضلع الثالث يساوي:";
    const res = extractExamQuestionDiagrams({
      block: prompt,
      basePrompt: prompt,
      rawDrawing: '[شكل: {"template":"triangle","vertices":["A","B","C"],"sides":{"AB":"8","AC":"8","BC":"3"}}]',
      branchId: "plane_geometry",
      lessonId: "rev",
      lessonTitleArabic: "المثلث",
      orderNumber: 20,
      gradeId: "prep-1",
    });

    expect(res.attachedGeometryFigure).toBeDefined();
    const fig = res.attachedGeometryFigure!;
    const xs = fig.vertices.map((v) => v.position.x);
    const ys = fig.vertices.map((v) => v.position.y);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    expect(spanY / spanX).toBeGreaterThanOrEqual(0.28);
    expect(verifyGeometryFigure(fig).issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(fig.segments.filter((s) => Boolean(s.tickMarks)).length).toBe(0);
  });

  it("auto-heals stale saved drafts on load (broken tags, old theory diagrams, flat triangles, duplicate title) while respecting locks", () => {
    const flatTriItem: PrintableMathQuestionItem = {
      id: "rev-mcq-20",
      questionNumber: 20,
      kind: "mcq",
      ideaBannerTitleAr: "اختر",
      promptAr: "مثلث متساوي الساقين طولا ضلعين فيه $3$ سم، $8$ سم، فإن طول الضلع الثالث يساوي:",
      mcqChoicesAr: ["3 سم", "8 سم", "5 سم", "11 سم"],
      correctMcqIndex: 1,
      marks: 1,
      geometryFigure: {
        figureId: "old_flat",
        familyId: "triangle_family",
        branchId: "triangle_base_general",
        titleArabic: "مثلث قديم مفلطح",
        notationLanguage: "english",
        vertices: [
          { id: "A", label: "A", position: { x: 3.2, y: 0.4 } },
          { id: "B", label: "B", position: { x: 0, y: 0 } },
          { id: "C", label: "C", position: { x: 9.0, y: 0 } },
        ],
        segments: [
          { id: "s1", fromVertexId: "A", toVertexId: "B" },
          { id: "s2", fromVertexId: "B", toVertexId: "C" },
          { id: "s3", fromVertexId: "C", toVertexId: "A" },
        ],
        angles: [],
      },
    };

    const brokenTagItem: PrintableMathQuestionItem = {
      id: "rev-mcq-7",
      questionNumber: 7,
      kind: "mcq",
      ideaBannerTitleAr: "اختر",
      promptAr: "في الشكل المقابل أوجد قيمة x.",
      mcqChoicesAr: ["35", "45", "55", "115"],
      correctMcqIndex: 1,
      marks: 1,
      rawDrawingTagArabic: `[شكل: {"template":"geometry_scene","points":{"A":[-3,0],"B":,"C":[-2,-2],"D":,"M":},"segments":[["A","B"],["C","D"]],"angles":[{"vertex":"M","rays":["A","C"],"label":"(3x-10)°"},{"vertex":"M","rays":["B","D"],"label":"125°"}]}]`,
      figureDiagnosticsAr: ["تعذر قراءة بيانات الشكل المنظمة (JSON غير مكتمل أو به خطأ تنسيقي)."],
    };

    const staleTheoryItem: PrintableMathQuestionItem = {
      id: "rev-mcq-11",
      questionNumber: 11,
      kind: "mcq",
      ideaBannerTitleAr: "اختر",
      promptAr: "إذا قطع مستقيم مستقيمين متوازيين، فإن كل زاويتين داخليتين وفي جهة واحدة من القاطع تكونان:",
      mcqChoicesAr: ["متساويتين", "متكاملتين", "متتامتين", "قائمتين"],
      correctMcqIndex: 1,
      marks: 1,
      figureDiagnosticsAr: ["لم يُفهم السطر: «إذا قطع مستقيم مستقيمين متوازيين»"],
    };

    const lockedBrokenItem: PrintableMathQuestionItem = {
      ...brokenTagItem,
      id: "rev-locked",
      questionNumber: 99,
      isFigureLocked: true,
    };

    const draft: StudioEditedSheetDraft = {
      tabId: "review",
      sheetTitle: "مراجعة شهر • 1ع - الوحدة 3 (الوحدة الثالثة: الهندسة والقياس) - الوحدة 3 (الوحدة الثالثة الهندسة والقياس) كاملة",
      savedAtIso: "2026-12-05T10:00:00Z",
      questions: [brokenTagItem, staleTheoryItem, flatTriItem, lockedBrokenItem],
    };

    const { draft: healed, healedCount } = rehealSavedDraftWithLatestEngine(draft, {
      branchId: "plane_geometry",
      gradeId: "prep-1",
    });

    expect(healedCount).toBe(4); // title + 3 unlocked questions
    expect(healed.sheetTitle).toBe("مراجعة شهر • 1ع - الوحدة 3 (الوحدة الثالثة الهندسة والقياس) كاملة");
    expect(healed.questions?.[0].geometryFigure).toBeDefined();
    expect(healed.questions?.[0].figureDiagnosticsAr).toBeUndefined();
    expect(healed.questions?.[1].geometryFigure).toBeUndefined();
    expect(healed.questions?.[1].figureDiagnosticsAr).toBeUndefined();

    const healedTriYs = healed.questions![2].geometryFigure!.vertices.map((v) => v.position.y);
    const healedTriXs = healed.questions![2].geometryFigure!.vertices.map((v) => v.position.x);
    expect((Math.max(...healedTriYs) - Math.min(...healedTriYs)) / (Math.max(...healedTriXs) - Math.min(...healedTriXs))).toBeGreaterThan(0.28);

    // المحمي بالقفل لا يتغير
    expect(healed.questions?.[3].figureDiagnosticsAr).toEqual(lockedBrokenItem.figureDiagnosticsAr);
  });
});
