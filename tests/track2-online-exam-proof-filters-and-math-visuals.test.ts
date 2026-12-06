import { describe, it, expect } from "vitest";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";
import { splitExamIntoPublicAndKey } from "@/core/exam-grading/online-exam-public-key-splitter";
import { gradeOnlineExam } from "@/core/exam-grading/online-exam-grader";
import { applyManualGradesAndWipePhotos } from "@/core/exam-grading/manual-essay-grading-and-wipe";
import {
  computeScaledPhotoDimensions,
  rotateAngleQuarterTurn,
} from "@/features/student-learning-portal/exam-session/student-proof-photo-compressor";
import {
  computePostExamReviewCounts,
  doesQuestionMatchReviewFilter,
} from "@/features/student-learning-portal/exam-session/post-exam-review-filter-bar";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";

describe("Track 2: Math Platform — Proof Photo, Review Filters & Math-Only Elementary Visuals", () => {
  it("1. يرسم النماذج البصرية المهيكلة (الساعة، فن، النموذج الشريطي، الكسور، الشبكة) عبر البطاقة ويحمي من غير المعتمد", () => {
    const cards: readonly string[] = [
      `[شكل: {"template":"analog_clock","hour":3,"minute":45}]`,
      `[شكل: {"template":"number_sets_venn","leftLabel":"أ","rightLabel":"ب","leftOnly":[2],"both":[3],"rightOnly":[5]}]`,
      `[شكل: {"template":"bar_model","whole":100,"parts":[35,"؟"]}]`,
      `[شكل: {"template":"fraction_model","numerator":3,"denominator":4}]`,
      `[شكل: {"template":"area_grid","rows":3,"cols":4}]`,
    ];

    for (const card of cards) {
      const res = resolveStructuredFigureFromInput({ rawText: card, figureId: "prim_vis", notationLanguage: "arabic", numeralMode: "eastern" });
      expect(res.figure).toBeDefined();
      expect(res.rawSvgMarkup).toContain("<svg");
      expect(res.figure?.familyId).toBe("primary_visual_models_family");
    }

    const blocked = resolveStructuredFigureFromInput({ rawText: "خريطة قارة أفريقيا والأنهار", figureId: "map_blocked" });
    expect(blocked.handled).toBe(false);
  });

  it("2. يضغط ويدور صور الحل بدون تشويه الأبعاد وبحد أقصى 1400px", () => {
    expect(computeScaledPhotoDimensions(4000, 2000)).toEqual({ width: 1400, height: 700 });
    expect(computeScaledPhotoDimensions(800, 600)).toEqual({ width: 800, height: 600 });
    expect(rotateAngleQuarterTurn(0)).toBe(90);
    expect(rotateAngleQuarterTurn(270)).toBe(0);
  });

  it("3. يدعم أسئلة البرهان بالصورة + التصحيح اليدوي مع الحذف الفوري للصورة بعد حفظ المعلم + حفظ imageUrl البديل", () => {
    const essayQ: QuestionAssessmentIR = {
      questionId: "q_proof_1",
      displayOrderNumber: 1,
      branchId: "plane_geometry",
      unitId: "u1",
      lessonId: "l1",
      lessonTitleArabic: "التشابه",
      patternKind: "proof_reasoning",
      cognitiveDepth: "deductive_proof",
      allocatedMarks: 5,
      estimatedSolveMinutes: 5,
      promptArabic: "أثبت أن المثلثين متشابهان.",
      modelSolutionStepsArabic: ["الخطوة 1"],
      finalCanonicalAnswerArabic: "بما أن الزاويتين متساويتان إذن المثلثان متشابهان",
      allowPhotoUpload: true,
      imageUrl: "https://example.com/fallback-diagram.png",
    };

    const mcqQ: QuestionAssessmentIR = {
      questionId: "q_mcq_1",
      displayOrderNumber: 2,
      branchId: "algebra",
      unitId: "u2",
      lessonId: "l2",
      lessonTitleArabic: "المعادلات",
      patternKind: "mcq",
      cognitiveDepth: "direct_application",
      allocatedMarks: 5,
      estimatedSolveMinutes: 1,
      promptArabic: "إذا كان س + 2 = 5 فإن س =",
      mcqChoicesArabic: ["1", "2", "3", "4"],
      correctMcqChoiceIndex: 2,
      modelSolutionStepsArabic: ["س = 5 - 2 = 3"],
      finalCanonicalAnswerArabic: "3",
    };

    const split = splitExamIntoPublicAndKey([essayQ, mcqQ]);
    expect(split.publicQuestions).toHaveLength(2);
    expect(split.publicQuestions[0].answerMode).toBe("essay_photo");
    expect(split.publicQuestions[0].imageUrl).toBe("https://example.com/fallback-diagram.png");

    const studentAnswers = {
      q_proof_1: { proofImageDataUrl: "data:image/jpeg;base64,FAKE_LARGE_PAYLOAD_HERE", proofImageRotationDeg: 90, text: "الإثبات مرفق" },
      q_mcq_1: { choiceIndex: 2 },
    };

    const autoResult = gradeOnlineExam(split.answerKey, studentAnswers);
    expect(autoResult.percentage).toBe(50);
    expect(autoResult.items[0].pendingTeacherReview).toBe(true);
    expect(autoResult.items[1].isCorrect).toBe(true);

    // تحقق فلاتر المراجعة بعد التسليم
    const counts = computePostExamReviewCounts(split.publicQuestions, autoResult.items);
    expect(counts).toEqual({ all: 2, correct: 1, wrong: 0, pending: 1 });
    expect(doesQuestionMatchReviewFilter(autoResult.items[0], "pending")).toBe(true);
    expect(doesQuestionMatchReviewFilter(autoResult.items[1], "correct")).toBe(true);

    // التصحيح اليدوي من المعلم -> تحديث الدرجة إلى 90% + مسح صورة الحل فوراً
    const manualWiped = applyManualGradesAndWipePhotos({
      answersJson: studentAnswers,
      resultJson: autoResult,
      gradesByQuestionId: {
        q_proof_1: { earnedMarks: 4, teacherFeedback: "برهان ممتاز ينقصه ذكر سبب التطابق فقط" },
      },
    });

    expect(manualWiped.wipedImagesCount).toBe(1);
    expect(manualWiped.updatedAnswersJson.q_proof_1?.proofImageDataUrl).toBeUndefined();
    expect(manualWiped.updatedAnswersJson.q_proof_1?.proofImageDeletedAfterGrading).toBe(true);
    expect(manualWiped.updatedResultJson.totalEarnedMarks).toBe(9);
    expect(manualWiped.updatedResultJson.percentage).toBe(90);
    expect(manualWiped.updatedResultJson.items[0].pendingTeacherReview).toBe(false);
    expect(manualWiped.updatedResultJson.items[0].isCorrect).toBe(true);
  });
});
