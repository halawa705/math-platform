import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildDefaultClonedExamTitleAr,
  cloneArchivedExamAsNewSSOT,
} from "./clone-archived-exam-client-helper";
import {
  loadAllPublishedExamsSSOT,
  loadLocalExamAnswerKeySSOT,
  saveLocalExamAnswerKeySSOT,
  type PublishedOnlineExam,
} from "@/features/electronic-exams-hub/published-online-exams-store";

function createMockStorage(initial?: Record<string, string>) {
  const store = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
}

const ARCHIVED_SOURCE_EXAM: PublishedOnlineExam = {
  examId: "exam_prep-3_t2_1700000000000",
  gradeId: "prep-3",
  gradeNameArabic: "الصف الثالث الإعدادي",
  titleAr: "اختبار الجبر الشهري",
  termNumber: 2,
  durationMinutes: 45,
  availabilityDays: 7,
  publishedAtIso: "2026-10-01T10:00:00.000Z",
  expiresAtIso: "2026-10-08T10:00:00.000Z",
  status: "archived",
  questions: [
    {
      questionId: "q-1",
      displayOrderNumber: 1,
      branchId: "algebra",
      lessonTitleArabic: "الدوال",
      patternKind: "mcq",
      answerMode: "mcq",
      allocatedMarks: 2,
      promptArabic: "إذا كانت س = ٢ فإن س + ٣ =",
      mcqChoicesArabic: ["٣", "٤", "٥", "٦"],
    },
  ],
};

describe("Clone Archived Exam as New Independent Exam", () => {
  beforeEach(() => {
    const storage = createMockStorage({
      math_platform_published_exams_v2: JSON.stringify([ARCHIVED_SOURCE_EXAM]),
    });
    vi.stubGlobal("window", {
      localStorage: storage,
      location: { origin: "https://overmath.vercel.app" },
      dispatchEvent: vi.fn(),
    });
    saveLocalExamAnswerKeySSOT(ARCHIVED_SOURCE_EXAM.examId, [
      {
        questionId: "q-1",
        answerMode: "mcq",
        allocatedMarks: 2,
        correctMcqChoiceIndex: 2,
        acceptedAnswers: ["٥", "5"],
        finalAnswerArabic: "٥",
        modelSolutionStepsArabic: ["٢ + ٣ = ٥"],
      },
    ]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("formats default cloned exam title cleanly without repeating suffix", () => {
    expect(buildDefaultClonedExamTitleAr("اختبار الجبر الشهري")).toBe("اختبار الجبر الشهري — دفعة جديدة");
    expect(buildDefaultClonedExamTitleAr("اختبار الجبر الشهري — دفعة جديدة")).toBe("اختبار الجبر الشهري — دفعة جديدة");
  });

  it("creates an active cloned exam with new ID, preserves Term 2 & answer key, and leaves old archived exam untouched", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          examCode: "exam_prep-3_t2_1799999999999",
          titleAr: "اختبار الجبر الشهري — دفعة المساء",
          gradeId: "prep-3",
          gradeNameArabic: "الصف الثالث الإعدادي",
          termNumber: 2,
          durationMinutes: 60,
          availabilityDays: 5,
          publishedAtIso: new Date(Date.now() - 86_400_000).toISOString(),
          expiresAtIso: new Date(Date.now() + 5 * 86_400_000).toISOString(),
          questions: ARCHIVED_SOURCE_EXAM.questions,
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await cloneArchivedExamAsNewSSOT({
      exam: ARCHIVED_SOURCE_EXAM,
      newTitleAr: "اختبار الجبر الشهري — دفعة المساء",
      durationMinutes: 60,
      availabilityDays: 5,
    });

    expect(res.ok).toBe(true);
    expect(res.clonedExam?.examId).toBe("exam_prep-3_t2_1799999999999");
    expect(res.clonedExam?.status).toBe("active");
    expect(res.clonedExam?.termNumber).toBe(2);
    expect(res.shareUrl).toContain("examId=exam_prep-3_t2_1799999999999");

    const all = loadAllPublishedExamsSSOT();
    expect(all.length).toBe(2);
    expect(all.find((e) => e.examId === ARCHIVED_SOURCE_EXAM.examId)?.status).toBe("archived");
    expect(all.find((e) => e.examId === "exam_prep-3_t2_1799999999999")?.status).toBe("active");
    expect(loadLocalExamAnswerKeySSOT("exam_prep-3_t2_1799999999999")?.length).toBe(1);
  });

  it("returns clean error message when backend clone fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ success: false, error: "غير مصرح" }), { status: 401 }))
    );
    const res = await cloneArchivedExamAsNewSSOT({
      exam: ARCHIVED_SOURCE_EXAM,
      newTitleAr: "اختبار جديد",
      durationMinutes: 45,
      availabilityDays: 7,
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe("غير مصرح");
  });
});
