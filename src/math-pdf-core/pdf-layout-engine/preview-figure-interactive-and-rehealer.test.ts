import { describe, expect, it } from "vitest";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { applyOrientationTransformToQuestions } from "../geometry-engine/geometry-figure-orientation-transformer";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { applyVisualConstructionToFigureIR } from "../structured-figures/geometry-ir-visual-construction-mutator";
import {
  applyFigureScaleDeltaToQuestions,
  applyQuestionFigurePatchToQuestions,
  resolveLiveQuestionById,
} from "./preview-figure-live-mutation-helpers";
import { rehealSavedDraftWithLatestEngine } from "@/core/ssot/studio-saved-draft-engine-rehealer";
import { CURRENT_ENGINE_HEAL_VERSION } from "@/core/ssot/studio-edited-sheet-draft-storage";
import { saveStudioReviewSettingsSSOT, DEFAULT_STUDIO_REVIEW_SETTINGS } from "@/core/ssot/studio-state-persistence-ssot";
import { PREP2_UNIT3_STAGE1_RAW } from "../ingestion/prep2-unit3-real-notebooklm-fixtures";
import { PREP2_UNIT3_STAGE2_RAW } from "../ingestion/prep2-unit3-real-stage2-fixtures";
import { PREP2_UNIT3_STAGE3_RAW } from "../ingestion/prep2-unit3-real-stage3-fixtures";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "../ingestion/notebooklm-booklet-stages-merger";
import { stripNotebookLMSelfTalkMonologue } from "../ingestion/notebooklm-stage-envelope-cleaner";

describe("Preview Live Figure Transform, Scale, Quick Edit, Booklet Sync & Draft Rehealer", () => {
  const sampleFig = resolveStructuredFigureFromInput({
    rawText: `[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"3 سم","BC":"4 سم"}}]`,
    figureId: "fig_q1",
  }).figure!;

  const sampleQuestions: readonly PrintableMathQuestionItem[] = [
    {
      id: "rev-mcq-1",
      questionNumber: 1,
      kind: "mcq",
      branchBadgeAr: "الهندسة",
      marks: 1,
      promptAr: "في الشكل المقابل أوجد AC",
      mcqChoicesAr: ["3", "4", "5", "6"],
      correctMcqIndex: 2,
      modelAnswerAr: "5",
      geometryFigure: sampleFig,
    },
    {
      id: "rev-essay-1",
      questionNumber: 2,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 3,
      promptAr: "ارسم الدالة الخطية",
      modelAnswerAr: "خط مستقيم",
      graphSpec: {
        xMin: -3,
        xMax: 3,
        yMin: -3,
        yMax: 5,
        functions: [{ kind: "linear", a: 2, b: 1, c: 0 }],
        points: [{ x: 0, y: 1, label: "A", style: "solid" }],
      },
    },
  ];

  it("rotates and flips by either figureId or questionId and resolves live snapshot immediately", () => {
    const rotated = applyOrientationTransformToQuestions(sampleQuestions, "rev-mcq-1", "rotate_cw");
    expect(rotated[0].isFigureLocked).toBe(true);
    expect(rotated[0].geometryFigure?.vertices).not.toEqual(sampleFig.vertices);

    const flipped = applyOrientationTransformToQuestions(rotated, "fig_q1", "flip_h");
    expect(flipped[0].geometryFigure?.vertices).not.toEqual(rotated[0].geometryFigure?.vertices);

    // التأكد أن resolveLiveQuestionById يعيد النسخة المحدثة فوق النسخة المجمدة
    const resolved = resolveLiveQuestionById(sampleQuestions[0], flipped);
    expect(resolved.geometryFigure?.vertices).toEqual(flipped[0].geometryFigure?.vertices);
  });

  it("scales both geometry figures and cartesian graphSpec with bounds and reset", () => {
    const zoomedGeo = applyFigureScaleDeltaToQuestions(sampleQuestions, "rev-mcq-1", "zoom_in");
    expect(zoomedGeo[0].figureScaleOverride).toBe(1.12);

    const zoomedGraph = applyFigureScaleDeltaToQuestions(zoomedGeo, "rev-essay-1", "zoom_out");
    expect(zoomedGraph[1].figureScaleOverride).toBe(0.88);

    let maxGraph = zoomedGraph;
    for (let i = 0; i < 15; i++) {
      maxGraph = applyFigureScaleDeltaToQuestions(maxGraph, "rev-essay-1", "zoom_in");
    }
    expect(maxGraph[1].figureScaleOverride).toBe(1.85);

    const resetGraph = applyFigureScaleDeltaToQuestions(maxGraph, "rev-essay-1", "reset");
    expect(resetGraph[1].figureScaleOverride).toBeUndefined();
  });

  it("adds inline segments/angles with unit deduplication and patches questions cleanly", () => {
    const addedSeg = applyVisualConstructionToFigureIR(sampleFig, {
      kind: "add_segment",
      fromId: "A",
      toId: "C",
      label: "5 سم",
      ticks: 1,
    });
    expect(addedSeg.figure).toBeDefined();
    const acSeg = addedSeg.figure!.segments[addedSeg.figure!.segments.length - 1];
    expect(acSeg?.lengthLabel?.value).toBe("5");
    expect(acSeg?.lengthLabel?.unit).toBe("سم");

    const svg = projectGeometryFigureToSVGMarkup(addedSeg.figure!);
    expect(svg).toContain("5 سم");
    expect(svg).not.toMatch(/سم\s+سم/);

    const patched = applyQuestionFigurePatchToQuestions(sampleQuestions, "rev-mcq-1", {
      geometryFigure: addedSeg.figure,
    });
    expect(patched[0].isFigureLocked).toBe(true);
    expect(patched[0].geometryFigure?.segments.length).toBeGreaterThan(sampleFig.segments.length);
  });

  it("picks the LAST reset pivot in stripNotebookLMSelfTalkMonologue and upgrades cached v2 drafts cleanly", () => {
    const nestedMonologue =
      "في المعاصر: AB = AD (لا، لنلتزم بالمعطى الرياضي الدقيق: أما مسألة امتحان المنوفية فهي: RN = MN). لنستخدم مسألة امتحان المنوفية الدقيقة!\nفي الشكل المقابل: R ∈ PN بحيث RN = MN.";
    const cleaned = stripNotebookLMSelfTalkMonologue(nestedMonologue);
    expect(cleaned).toBe("في الشكل المقابل: R ∈ PN بحيث RN = MN.");

    saveStudioReviewSettingsSSOT({
      ...DEFAULT_STUDIO_REVIEW_SETTINGS,
      savedReplies: {
        1: PREP2_UNIT3_STAGE1_RAW,
        2: PREP2_UNIT3_STAGE2_RAW,
        3: PREP2_UNIT3_STAGE3_RAW,
      },
    });

    const lockedCustomFig = sampleFig;
    const staleV2Draft = {
      tabId: "review",
      sheetTitle: "مراجعة الوحدة الثالثة الهندسة",
      engineHealVersion: 2,
      savedAtIso: new Date().toISOString(),
      questions: [
        // سؤال نظري كان مرسوماً خطأً في المسودة القديمة (يجب حذف رسمه)
        {
          id: "rev-mcq-3",
          questionNumber: 3,
          kind: "mcq" as const,
          branchBadgeAr: "الهندسة",
          marks: 1,
          promptAr: "إذا كان مثلثان متطابقان",
          mcqChoicesAr: ["70", "55", "35", "110"] as const,
          modelAnswerAr: "70",
          geometryFigure: sampleFig,
        },
        // سؤال #67 كان ناقص الرسم في المسودة القديمة
        {
          id: "rev-essay-67",
          questionNumber: 107,
          kind: "essay_geometry" as const,
          branchBadgeAr: "الهندسة",
          marks: 3,
          promptAr: "مضلع خماسي محدب ABCDE",
          modelAnswerAr: "100",
          geometryFigure: undefined,
          solutionStepsAr: ["خطوة ١", "الناتج النهائي: ثالثاً: الدرس الثالث — تطبيقات التوازي"],
        },
        // سؤال مقفول يدوياً من المعلم (يجب عدم لمسه)
        {
          id: "rev-mcq-5",
          questionNumber: 5,
          kind: "mcq" as const,
          branchBadgeAr: "الهندسة",
          marks: 1,
          promptAr: "سؤال مقفول",
          modelAnswerAr: "7",
          geometryFigure: lockedCustomFig,
          isFigureLocked: true,
        },
      ],
    };

    const { draft: healed, healedCount } = rehealSavedDraftWithLatestEngine(staleV2Draft, {
      branchId: "plane_geometry",
      gradeId: "prep-2",
    });

    expect(healedCount).toBeGreaterThan(0);
    expect(healed.engineHealVersion).toBe(CURRENT_ENGINE_HEAL_VERSION);
    expect(healed.questions![0].geometryFigure).toBeUndefined();
    expect(healed.questions![1].geometryFigure).toBeDefined();
    expect(healed.questions![1].solutionStepsAr).toEqual(["خطوة ١"]);
    expect(healed.questions![2].geometryFigure).toEqual(lockedCustomFig);
  });

  it("strips self-talk and bare lesson headers in Booklet Stage 1 & Stage 3 pipelines", () => {
    const stage1 = [
      "الفكرة الأولى: التطابق | المستوى: تأسيسي | نوع المسألة: برهان | معرف الفكرة: idea-01",
      "مفهوم الفكرة: التطابق يعني تساوي الأضلاع. لا، لنلتزم بالمعطى الرياضي الدقيق: يتطابق المثلثان بضلعين وزاوية محصورة.",
      "القاعدة الرياضية: إذا تطابق ضلعان والزاوية المحصورة تطابق المثلثان.",
      "المثال 1 | معرف المثال: example-01-01",
      "نص المسألة: أوجد طول AB.",
      "خطوات الحل:",
      "1. بما أن المثلثين متطابقان",
      "ثالثاً: الدرس الثالث — تطبيقات التوازي",
      "الناتج النهائي: AB = 5 سم",
      "نهاية الفكرة الأولى",
    ].join("\n");

    const stage2 = [
      "الفكرة الأولى: التطابق | معرف الفكرة: idea-01",
      "أولاً: حاول بنفسك:",
      "#1 أثبت تطابق المثلثين. | معرف السؤال: practice-01-01",
      "نهاية الفكرة",
    ].join("\n");

    const stage3 = [
      "حل السؤال #1 | معرف السؤال: practice-01-01",
      "1. المعطيات متساوية",
      "رابعاً: الدرس الرابع — متوسطات المثلث",
      "الناتج النهائي: المثلثان متطابقان",
    ].join("\n");

    const bookletItems = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: stage1,
      stage2Raw: stage2,
      stage3Raw: stage3,
      branchId: "plane_geometry",
      branchNameAr: "الهندسة",
      unitId: "u3",
      lessonId: "l1",
      lessonTitleArabic: "التطابق",
    });

    const ex = bookletItems.find((i) => i.id.includes("example"));
    const drill = bookletItems.find((i) => i.id.includes("drill"));
    expect(ex?.conceptExplanationAr).not.toContain("لنلتزم بالمعطى");
    expect(ex?.conceptExplanationAr).toContain("يتطابق المثلثان");
    expect(ex?.solutionStepsAr?.some((s) => s.includes("الدرس الثالث"))).toBe(false);
    expect(drill?.solutionStepsAr?.some((s) => s.includes("الدرس الرابع"))).toBe(false);
  });
});
