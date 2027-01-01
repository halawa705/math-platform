import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  resolveGradeNotebookLmUrlSSOT,
  sanitizeTeacherIdentity,
} from "@math-pdf-core/ssot/pdf-teacher-branding-contract";
import {
  deleteAllCurriculumUnitsSSOT,
  deleteCurriculumUnitsForGradeSSOT,
  loadActiveCurriculumUnitsSSOT,
  parseCurriculumSplitterResponse,
  saveImportedCurriculumUnitsSSOT,
} from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  deleteAllDocumentsFromOvermathDriveVault,
  deleteDocumentFromOvermathDriveVault,
  filterVaultDocumentsForStudentGrade,
  loadOvermathDriveArchive,
  saveDocumentToOvermathDriveVault,
} from "@/features/curriculum-library-hub/overmath-google-drive-vault";
import { buildCloudStorageHealthReport } from "@/core/supabase/cloud-storage-health-calculator";
import {
  isStaleExamAttemptStateRow,
  stripProofPhotosFromAnswersJson,
} from "@/core/supabase/submissions-storage-cleanup-helper";
import { recordStudentOnlineExamSubmissionSSOT } from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";
import { getGradeAnalyticsAndHonorRollSSOT } from "@/features/teacher-home-dashboard/grade-honor-roll-calculator";
import { buildGradeTermGradesArchiveRows } from "@/features/teacher-home-dashboard/grade-term-grades-archive-pdf-exporter";
import {
  loadActiveExamsForGradeSSOT,
  publishOnlineExamSSOT,
  resolveExamTermNumber,
} from "@/features/electronic-exams-hub/published-online-exams-store";
import {
  loadActiveOnlineHomeworkAssignment,
  publishOnlineHomeworkAssignment,
} from "@/features/homework-drills-hub/homework-auto-grading-engine";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";

function createMockLocalStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

const SAMPLE_QUESTION: PrintableMathQuestionItem = {
  id: "q-1",
  questionNumber: 1,
  kind: "essay_algebra",
  branchBadgeAr: "الجبر",
  marks: 2,
  promptAr: "أوجد قيمة س إذا كان س + ٢ = ٥",
  modelAnswerAr: "٣",
  solutionStepsAr: ["س = ٥ - ٢", "س = ٣"],
};

const SAMPLE_IR_QUESTION: QuestionAssessmentIR = {
  questionId: "ir-1",
  displayOrderNumber: 1,
  branchId: "algebra",
  unitId: "u1",
  lessonId: "l1",
  lessonTitleArabic: "التحليل",
  patternKind: "mcq",
  cognitiveDepth: "direct_application",
  allocatedMarks: 1,
  estimatedSolveMinutes: 1,
  promptArabic: "ناتج ٢ + ٣ يساوي ...",
  mcqChoicesArabic: ["٤", "٥", "٦", "٧"],
  correctMcqChoiceIndex: 1,
  modelSolutionStepsArabic: ["٢ + ٣ = ٥"],
  finalCanonicalAnswerArabic: "٥",
};

describe("Term 1 / Term 2 Isolation & Lightweight In-Site Vault", () => {
  beforeEach(() => {
    const mockStorage = createMockLocalStorage();
    const mockWin = {
      localStorage: mockStorage,
      dispatchEvent: vi.fn(),
    };
    vi.stubGlobal("window", mockWin);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 })));
    deleteAllCurriculumUnitsSSOT();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("1. Resolves Term 1 and Term 2 NotebookLM URLs independently without overwriting Term 1", () => {
    const identity = sanitizeTeacherIdentity({
      ...DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
      activeTermNumber: 1,
      notebookLmUrlsByGrade: {
        "prep-2": "https://notebooklm.google.com/notebook/term1-prep2",
      },
      notebookLmUrlsByGradeTerm2: {
        "prep-2": "https://notebooklm.google.com/notebook/term2-prep2",
      },
    });

    expect(resolveGradeNotebookLmUrlSSOT(identity, "prep-2", 1)).toBe(
      "https://notebooklm.google.com/notebook/term1-prep2"
    );
    expect(resolveGradeNotebookLmUrlSSOT(identity, "prep-2", 2)).toBe(
      "https://notebooklm.google.com/notebook/term2-prep2"
    );
    expect(resolveGradeNotebookLmUrlSSOT({ ...identity, activeTermNumber: 2 }, "prep-2")).toBe(
      "https://notebooklm.google.com/notebook/term2-prep2"
    );
    expect(resolveGradeNotebookLmUrlSSOT(identity, "prim-5", 2)).toBe(
      "https://notebooklm.google.com/"
    );
  });

  it("2. Isolates curriculum units by (gradeId, termNumber) when saving, loading, and deleting", () => {
    const term1Raw = [
      "=== [GRADE: prep-2] | [UNIT: 1] | الفرع: الجبر | العنوان: الوحدة الأولى: التحليل في الترم الأول ===",
      "- [LESSON: 1] الجذر التكعيبي للعدد النسبي | المفاهيم: الجذر التكعيبي",
    ].join("\n");
    const term2Raw = [
      "=== [GRADE: prep-2] | [UNIT: 1] | الفرع: الجبر | العنوان: الوحدة الأولى: التحليل والأسس بالترم الثاني ===",
      "- [LESSON: 1] تحليل المقدار الثلاثي | المفاهيم: تحليل المقدار الثلاثي البسيط",
    ].join("\n");

    const term1Units = parseCurriculumSplitterResponse(term1Raw, "prep-2", 1);
    const term2Units = parseCurriculumSplitterResponse(term2Raw, "prep-2", 2);

    saveImportedCurriculumUnitsSSOT(term1Units);
    saveImportedCurriculumUnitsSSOT(term2Units);

    const loadedT1 = loadActiveCurriculumUnitsSSOT("prep-2", 1);
    const loadedT2 = loadActiveCurriculumUnitsSSOT("prep-2", 2);
    expect(loadedT1).toHaveLength(1);
    expect(loadedT2).toHaveLength(1);
    expect(loadedT1[0].titleArabic).toContain("الترم الأول");
    expect(loadedT2[0].titleArabic).toContain("الترم الثاني");

    deleteCurriculumUnitsForGradeSSOT("prep-2", 2);
    expect(loadActiveCurriculumUnitsSSOT("prep-2", 2)).toHaveLength(0);
    expect(loadActiveCurriculumUnitsSSOT("prep-2", 1)).toHaveLength(1);
  });

  it("3. Saves vault documents lightly (no heavy HTML when questions exist) and enforces 100% student grade isolation", () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(1001).mockReturnValueOnce(1002).mockReturnValueOnce(1003);

    const bookletPrep2 = saveDocumentToOvermathDriveVault({
      titleAr: "مذكرة جبر 2ع",
      docKind: "booklet",
      branchAr: "الجبر",
      gradeAr: "الصف الثاني الإعدادي",
      gradeId: "prep-2",
      termNumber: 2,
      pagesCount: 4,
      fontUsed: "Cairo 13pt",
      questions: [SAMPLE_QUESTION],
      htmlContent: "<div>HEAVY_HTML_SHOULD_BE_OMITTED</div>",
    });

    saveDocumentToOvermathDriveVault({
      titleAr: "مراجعة شهر مارس 5ب",
      docKind: "monthly_review",
      branchAr: "الأعداد",
      gradeAr: "الصف الخامس الابتدائي",
      gradeId: "prim-5",
      termNumber: 2,
      pagesCount: 2,
      fontUsed: "Almarai 14pt",
      questions: [SAMPLE_QUESTION],
    });

    saveDocumentToOvermathDriveVault({
      titleAr: "ورقة عمل هندسة 2ع",
      docKind: "worksheet",
      branchAr: "الهندسة",
      gradeAr: "الصف الثاني الإعدادي",
      gradeId: "prep-2",
      termNumber: 2,
      pagesCount: 2,
      fontUsed: "Cairo 13pt",
      questions: [SAMPLE_QUESTION],
    });

    expect(bookletPrep2.htmlContent).toBeUndefined();
    expect(bookletPrep2.questions).toHaveLength(1);

    const allSaved = loadOvermathDriveArchive();
    expect(allSaved).toHaveLength(3);

    const forPrep2 = filterVaultDocumentsForStudentGrade({
      records: allSaved,
      gradeId: "prep-2",
      gradeNameAr: "الصف الثاني الإعدادي",
      category: "all",
    });
    expect(forPrep2.map((r) => r.titleAr)).toEqual(["ورقة عمل هندسة 2ع", "مذكرة جبر 2ع"]);

    const emptyWhenNoGrade = filterVaultDocumentsForStudentGrade({
      records: allSaved,
      gradeId: "",
      gradeNameAr: "",
      category: "all",
    });
    expect(emptyWhenNoGrade).toHaveLength(0);
  });

  it("4. Supports single-document delete and scoped or full Delete All from the vault", () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(2001).mockReturnValueOnce(2002).mockReturnValueOnce(2003);

    const doc1 = saveDocumentToOvermathDriveVault({
      titleAr: "مذكرة ١",
      docKind: "booklet",
      branchAr: "الجبر",
      gradeAr: "الصف الثاني الإعدادي",
      gradeId: "prep-2",
      termNumber: 1,
      pagesCount: 2,
      fontUsed: "Cairo 13pt",
      questions: [SAMPLE_QUESTION],
    });
    saveDocumentToOvermathDriveVault({
      titleAr: "مراجعة شهرية",
      docKind: "monthly_review",
      branchAr: "الجبر",
      gradeAr: "الصف الثاني الإعدادي",
      gradeId: "prep-2",
      termNumber: 2,
      pagesCount: 2,
      fontUsed: "Cairo 13pt",
      questions: [SAMPLE_QUESTION],
    });
    saveDocumentToOvermathDriveVault({
      titleAr: "مراجعة نهائية",
      docKind: "final_review",
      branchAr: "الهندسة",
      gradeAr: "الصف الخامس الابتدائي",
      gradeId: "prim-5",
      termNumber: 2,
      pagesCount: 4,
      fontUsed: "Cairo 13pt",
      questions: [SAMPLE_QUESTION],
    });

    deleteDocumentFromOvermathDriveVault(doc1.id);
    expect(loadOvermathDriveArchive()).toHaveLength(2);

    deleteAllDocumentsFromOvermathDriveVault({
      kindGroup: "reviews",
      gradeAr: "الصف الثاني الإعدادي",
      termNumber: 2,
    });
    const remaining = loadOvermathDriveArchive();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].titleAr).toBe("مراجعة نهائية");

    deleteAllDocumentsFromOvermathDriveVault();
    expect(loadOvermathDriveArchive()).toHaveLength(0);
  });

  it("5. Filters student vault documents strictly by active termNumber (treating legacy records as Term 1)", () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(3001).mockReturnValueOnce(3002).mockReturnValueOnce(3003);

    saveDocumentToOvermathDriveVault({
      titleAr: "مذكرة ترم أول",
      docKind: "booklet",
      branchAr: "الجبر",
      gradeAr: "الصف الثاني الإعدادي",
      gradeId: "prep-2",
      termNumber: 1,
      pagesCount: 3,
      fontUsed: "Cairo 13pt",
      questions: [SAMPLE_QUESTION],
    });
    saveDocumentToOvermathDriveVault({
      titleAr: "مذكرة قديمة بلا ترم",
      docKind: "booklet",
      branchAr: "الجبر",
      gradeAr: "الصف الثاني الإعدادي",
      gradeId: "prep-2",
      pagesCount: 2,
      fontUsed: "Cairo 13pt",
      questions: [SAMPLE_QUESTION],
    });
    saveDocumentToOvermathDriveVault({
      titleAr: "مراجعة ترم ثاني",
      docKind: "monthly_review",
      branchAr: "الجبر",
      gradeAr: "الصف الثاني الإعدادي",
      gradeId: "prep-2",
      termNumber: 2,
      pagesCount: 4,
      fontUsed: "Cairo 13pt",
      questions: [SAMPLE_QUESTION],
    });

    const allSaved = loadOvermathDriveArchive();
    const term1Docs = filterVaultDocumentsForStudentGrade({
      records: allSaved,
      gradeId: "prep-2",
      gradeNameAr: "الصف الثاني الإعدادي",
      termNumber: 1,
    });
    const term2Docs = filterVaultDocumentsForStudentGrade({
      records: allSaved,
      gradeId: "prep-2",
      gradeNameAr: "الصف الثاني الإعدادي",
      termNumber: 2,
    });

    expect(term1Docs.map((d) => d.titleAr)).toEqual(["مذكرة قديمة بلا ترم", "مذكرة ترم أول"]);
    expect(term2Docs.map((d) => d.titleAr)).toEqual(["مراجعة ترم ثاني"]);
  });

  it("6. Computes cloud storage health thresholds (safe / warning / critical) with 1.35x overhead and top consumer", () => {
    const mb = 1024 * 1024;
    const safeReport = buildCloudStorageHealthReport({
      vaultBytes: 10 * mb,
      examsBytes: 5 * mb,
      submissionsBytes: 20 * mb,
      curriculumAndUsersBytes: 5 * mb,
    });
    expect(safeReport.status).toBe("safe");
    expect(safeReport.estimatedDbMb).toBe(54); // 40 * 1.35
    expect(safeReport.topConsumerAr).toBe("تسليمات الطلاب وصور الحل");

    const warningReport = buildCloudStorageHealthReport({
      vaultBytes: 200 * mb,
      examsBytes: 20 * mb,
      submissionsBytes: 30 * mb,
      curriculumAndUsersBytes: 10 * mb,
    });
    // 260 * 1.35 = 351 MB -> 70.2%
    expect(warningReport.status).toBe("warning");
    expect(warningReport.usagePct).toBe(70.2);
    expect(warningReport.topConsumerAr).toBe("المذكرات والمراجعات");

    const criticalReport = buildCloudStorageHealthReport({
      vaultBytes: 50 * mb,
      examsBytes: 50 * mb,
      submissionsBytes: 210 * mb,
      curriculumAndUsersBytes: 10 * mb,
    });
    // 320 * 1.35 = 432 MB -> 86.4%
    expect(criticalReport.status).toBe("critical");
    expect(criticalReport.usagePct).toBe(86.4);
    expect(criticalReport.topConsumerAr).toBe("تسليمات الطلاب وصور الحل");
  });

  it("7. Tags and isolates published online exams by termNumber (_t2_ suffix vs Term 1 default)", () => {
    const realNow = Date.now();
    vi.spyOn(Date, "now").mockReturnValueOnce(realNow + 1).mockReturnValueOnce(realNow + 2);

    const t1Exam = publishOnlineExamSSOT({
      gradeId: "prep-2",
      gradeNameArabic: "الصف الثاني الإعدادي",
      titleAr: "اختبار ترم أول",
      termNumber: 1,
      durationMinutes: 30,
      questions: [SAMPLE_IR_QUESTION],
    });
    const t2Exam = publishOnlineExamSSOT({
      gradeId: "prep-2",
      gradeNameArabic: "الصف الثاني الإعدادي",
      titleAr: "اختبار ترم ثاني",
      termNumber: 2,
      durationMinutes: 30,
      questions: [SAMPLE_IR_QUESTION],
    });

    expect(resolveExamTermNumber(t1Exam)).toBe(1);
    expect(resolveExamTermNumber(t2Exam)).toBe(2);
    expect(t2Exam.examId).toContain("_t2_");

    expect(loadActiveExamsForGradeSSOT("prep-2", 1).map((e) => e.titleAr)).toEqual(["اختبار ترم أول"]);
    expect(loadActiveExamsForGradeSSOT("prep-2", 2).map((e) => e.titleAr)).toEqual(["اختبار ترم ثاني"]);
  });

  it("8. Tags and isolates online homework assignments by termNumber", () => {
    publishOnlineHomeworkAssignment({
      assignmentId: "hw-t1",
      gradeId: "prep-2",
      gradeNameArabic: "الصف الثاني الإعدادي",
      unitId: "u1",
      unitTitleArabic: "الجبر",
      lessonId: "l1",
      lessonTitleArabic: "واجب الترم الأول",
      branchId: "algebra",
      termNumber: 1,
      createdAtIso: "2026-10-01",
      questions: [SAMPLE_IR_QUESTION],
    });
    publishOnlineHomeworkAssignment({
      assignmentId: "hw-t2",
      gradeId: "prep-2",
      gradeNameArabic: "الصف الثاني الإعدادي",
      unitId: "u2",
      unitTitleArabic: "الجبر",
      lessonId: "l2",
      lessonTitleArabic: "واجب الترم الثاني",
      branchId: "algebra",
      termNumber: 2,
      createdAtIso: "2026-12-10",
      questions: [SAMPLE_IR_QUESTION],
    });

    expect(loadActiveOnlineHomeworkAssignment("prep-2", 1)?.lessonTitleArabic).toBe("واجب الترم الأول");
    expect(loadActiveOnlineHomeworkAssignment("prep-2", 2)?.lessonTitleArabic).toBe("واجب الترم الثاني");
  });

  it("9. Strips heavy proof photos while preserving student text/MCQ answers and marks deleted flag", () => {
    const fakePhoto = "data:image/jpeg;base64," + "A".repeat(500);
    const result = stripProofPhotosFromAnswersJson({
      q1: { choiceIndex: 2 },
      q2: { text: "س = ٥", proofImageDataUrl: fakePhoto },
      q3: { text: "بما أن أ ب = ج د" },
    });

    expect(result.changed).toBe(true);
    expect(result.wipedPhotosCount).toBe(1);
    expect(result.freedBytes).toBe(fakePhoto.length);
    expect(result.cleanedAnswers.q1).toEqual({ choiceIndex: 2 });
    expect(result.cleanedAnswers.q2).toEqual({
      text: "س = ٥",
      proofImageDeletedAfterGrading: true,
    });
    expect((result.cleanedAnswers.q2 as Record<string, unknown>).proofImageDataUrl).toBeUndefined();
    expect(result.cleanedAnswers.q3).toEqual({ text: "بما أن أ ب = ج د" });
  });

  it("10. Identifies stale exam attempt drafts (Term 1 or >7 days old) while protecting fresh Term 2 drafts", () => {
    const nowMs = Date.UTC(2026, 11, 10, 12, 0, 0);
    const twoHoursAgoIso = new Date(nowMs - 2 * 3600_000).toISOString();
    const tenDaysAgoIso = new Date(nowMs - 10 * 86_400_000).toISOString();

    expect(
      isStaleExamAttemptStateRow({ id: "exam_attempt_meta__exam_prep-2_100__MATH-1", updated_at: twoHoursAgoIso }, nowMs, true)
    ).toBe(true);
    expect(
      isStaleExamAttemptStateRow({ id: "exam_attempt_meta__exam_prep-2_t2_200__MATH-1", updated_at: twoHoursAgoIso }, nowMs, true)
    ).toBe(false);
    expect(
      isStaleExamAttemptStateRow({ id: "exam_attempt_meta__exam_prep-2_t2_200__MATH-1", updated_at: tenDaysAgoIso }, nowMs, true)
    ).toBe(true);
    expect(
      isStaleExamAttemptStateRow({ id: "owner_ssot", updated_at: tenDaysAgoIso }, nowMs, true)
    ).toBe(false);
  });

  it("11. Builds per-grade term grades archive rows separated by Term 1 / Term 2 / All and ranks students", async () => {
    const realNow = Date.now();
    vi.spyOn(Date, "now").mockReturnValueOnce(realNow + 10).mockReturnValueOnce(realNow + 20);

    const t1Exam = publishOnlineExamSSOT({
      gradeId: "prep-2",
      gradeNameArabic: "الصف الثاني الإعدادي",
      titleAr: "اختبار ترم ١",
      termNumber: 1,
      durationMinutes: 30,
      questions: [SAMPLE_IR_QUESTION],
    });
    const t2Exam = publishOnlineExamSSOT({
      gradeId: "prep-2",
      gradeNameArabic: "الصف الثاني الإعدادي",
      titleAr: "اختبار ترم ٢",
      termNumber: 2,
      durationMinutes: 30,
      questions: [SAMPLE_IR_QUESTION],
    });

    recordStudentOnlineExamSubmissionSSOT({
      exam: t1Exam,
      studentCode: "MATH-1001",
      studentNameAr: "أحمد علي",
      percentageScore: 95,
    });
    recordStudentOnlineExamSubmissionSSOT({
      exam: t2Exam,
      studentCode: "MATH-1001",
      studentNameAr: "أحمد علي",
      percentageScore: 70,
    });
    recordStudentOnlineExamSubmissionSSOT({
      exam: t2Exam,
      studentCode: "MATH-1002",
      studentNameAr: "سارة محمود",
      percentageScore: 90,
    });

    const t1Archive = buildGradeTermGradesArchiveRows({ gradeId: "prep-2", termFilter: 1 });
    expect(t1Archive.totalSubmissions).toBe(1);
    expect(t1Archive.classAveragePct).toBe(95);
    expect(t1Archive.rows.map((r) => r.studentNameAr)).toEqual(["أحمد علي"]);

    const t2Archive = buildGradeTermGradesArchiveRows({ gradeId: "prep-2", termFilter: 2 });
    expect(t2Archive.totalSubmissions).toBe(2);
    expect(t2Archive.classAveragePct).toBe(80);
    expect(t2Archive.rows.map((r) => `${r.rank}:${r.studentNameAr}:${r.averagePct}`)).toEqual([
      "1:سارة محمود:90",
      "2:أحمد علي:70",
    ]);

    const t1Honor = getGradeAnalyticsAndHonorRollSSOT("prep-2", "الصف الثاني الإعدادي", 1);
    expect(t1Honor.completedExamsCount).toBe(1);
    expect(t1Honor.averageScorePercentage).toBe(95);

    const t2ActiveHonor = getGradeAnalyticsAndHonorRollSSOT("prep-2", "الصف الثاني الإعدادي", 2);
    expect(t2ActiveHonor.completedExamsCount).toBe(2);
    expect(t2ActiveHonor.averageScorePercentage).toBe(80);
    // Honor roll crowns top 3 only once an exam is archived/ended
    expect(t2ActiveHonor.topThreeHonorRoll).toHaveLength(0);

    const { archiveOnlineExamSSOT } = await import("@/features/electronic-exams-hub/published-online-exams-store");
    archiveOnlineExamSSOT(t2Exam.examId);
    const t2EndedHonor = getGradeAnalyticsAndHonorRollSSOT("prep-2", "الصف الثاني الإعدادي", 2);
    expect(t2EndedHonor.topThreeHonorRoll[0]?.studentNameAr).toBe("سارة محمود");
  });
});
