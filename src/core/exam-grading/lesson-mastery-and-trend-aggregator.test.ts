import { describe, expect, it } from "vitest";
import {
  aggregateLessonMasteryAcrossExams,
  normalizeLessonKeyForRemediation,
} from "./lesson-mastery-and-trend-aggregator";
import type { PublishedOnlineExam, PublishedExamQuestionItem } from "@/features/electronic-exams-hub/published-online-exams-store";
import type { OnlineExamSubmissionRecord } from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";

function makeQ(id: string, order: number, lesson: string, prompt = "سؤال"): PublishedExamQuestionItem {
  return {
    questionId: id,
    displayOrderNumber: order,
    patternKind: "mcq",
    answerMode: "mcq",
    allocatedMarks: 1,
    promptArabic: prompt,
    lessonTitleArabic: lesson,
    mcqChoicesArabic: ["أ", "ب", "جـ", "د"],
    numeralMode: "eastern",
    notationLanguage: "arabic",
  };
}

function makeSub(
  examId: string,
  studentCode: string,
  items: ReadonlyArray<{ questionId: string; isCorrect: boolean }>,
  answers?: Readonly<Record<string, { choiceIndex?: number }>>
): OnlineExamSubmissionRecord {
  const correctCount = items.filter((i) => i.isCorrect).length;
  const pct = Math.round((correctCount / Math.max(1, items.length)) * 100);
  return {
    submissionId: `${examId}__${studentCode}`,
    examId,
    examTitleAr: "اختبار الرياضيات",
    gradeId: "prep-3",
    studentCode,
    studentNameAr: `طالب ${studentCode}`,
    percentageScore: pct,
    submittedAtIso: "2026-12-01T10:00:00.000Z",
    isReviewedByTeacher: false,
    answersJson: answers,
    resultJson: {
      items: items.map((i) => ({
        questionId: i.questionId,
        isCorrect: i.isCorrect,
        earnedMarks: i.isCorrect ? 1 : 0,
        allocatedMarks: 1,
      })),
      totalEarnedMarks: correctCount,
      totalAllocatedMarks: items.length,
      percentage: pct,
    },
  };
}

describe("lesson-mastery-and-trend-aggregator", () => {
  it("normalizes Arabic variations consistently for lesson grouping", () => {
    expect(normalizeLessonKeyForRemediation("اختبار — تشابه المثلثات")).toBe(
      normalizeLessonKeyForRemediation("تشابة   المثلثات")
    );
    expect(normalizeLessonKeyForRemediation("أشكال هندسية")).toBe(
      normalizeLessonKeyForRemediation("اشكال هندسيه")
    );
  });

  it("separates weak lessons (>= 50% examinee error) from mastered lessons and tracks improvement delta", () => {
    const examOld: PublishedOnlineExam = {
      examId: "ex-old",
      gradeId: "prep-3",
      gradeNameArabic: "الثالث الإعدادي",
      titleAr: "اختبار قديم",
      durationMinutes: 45,
      availabilityDays: 7,
      publishedAtIso: "2026-11-01T08:00:00.000Z",
      expiresAtIso: "2026-11-08T08:00:00.000Z",
      status: "archived",
      questions: [
        makeQ("q1", 1, "تشابه المثلثات", "مثلثان متشابهان"),
        makeQ("q2", 2, "ميل الخط المستقيم", "أوجد ميل المستقيم"),
      ],
    };

    const examNew: PublishedOnlineExam = {
      examId: "ex-new",
      gradeId: "prep-3",
      gradeNameArabic: "الثالث الإعدادي",
      titleAr: "اختبار حديث",
      durationMinutes: 45,
      availabilityDays: 7,
      publishedAtIso: "2026-12-01T08:00:00.000Z",
      expiresAtIso: "2026-12-08T08:00:00.000Z",
      status: "active",
      questions: [
        makeQ("q3", 1, "تشابة المثلثات", "تطبيق على التشابه"),
        makeQ("q4", 2, "ميل الخط المستقيم", "توازي وتعامد"),
      ],
    };

    const subs: OnlineExamSubmissionRecord[] = [
      // Old exam: q1 (تشابه) 1/4 = 25%, q2 (ميل) 4/4 = 100%
      makeSub("ex-old", "S1", [{ questionId: "q1", isCorrect: true }, { questionId: "q2", isCorrect: true }]),
      makeSub("ex-old", "S2", [{ questionId: "q1", isCorrect: false }, { questionId: "q2", isCorrect: true }], { q1: { choiceIndex: 1 } }),
      makeSub("ex-old", "S3", [{ questionId: "q1", isCorrect: false }, { questionId: "q2", isCorrect: true }], { q1: { choiceIndex: 1 } }),
      makeSub("ex-old", "S4", [{ questionId: "q1", isCorrect: false }, { questionId: "q2", isCorrect: true }], { q1: { choiceIndex: 2 } }),
      // New exam: q3 (تشابة) 3/4 = 75% (+50% improvement!), q4 (ميل) 4/4 = 100%
      makeSub("ex-new", "S1", [{ questionId: "q3", isCorrect: true }, { questionId: "q4", isCorrect: true }]),
      makeSub("ex-new", "S2", [{ questionId: "q3", isCorrect: true }, { questionId: "q4", isCorrect: true }]),
      makeSub("ex-new", "S3", [{ questionId: "q3", isCorrect: true }, { questionId: "q4", isCorrect: true }]),
      makeSub("ex-new", "S4", [{ questionId: "q3", isCorrect: false }, { questionId: "q4", isCorrect: true }], { q3: { choiceIndex: 1 } }),
    ];

    const res = aggregateLessonMasteryAcrossExams({
      exams: [examOld, examNew],
      submissions: subs,
      errorThresholdPct: 50,
    });

    const simLesson = res.allLessons.find((l) => l.lessonTitleAr.includes("تشاب"));
    const slopeLesson = res.allLessons.find((l) => l.lessonTitleAr.includes("ميل"));

    expect(simLesson).toBeDefined();
    expect(simLesson!.uniqueExamineesCount).toBe(4);
    expect(simLesson!.uniqueWrongExamineesCount).toBe(3); // S2, S3, S4 missed it in examOld/new
    expect(simLesson!.examineeErrorPct).toBe(75);
    expect(simLesson!.improvementDeltaPct).toBe(50);
    expect(simLesson!.topCommonMistakeAr).toContain("البديل (ب)");
    expect(res.weakLessons.some((l) => l.lessonKey === simLesson!.lessonKey)).toBe(true);

    expect(slopeLesson).toBeDefined();
    expect(slopeLesson!.masteryPct).toBe(100);
    expect(slopeLesson!.improvementDeltaPct).toBe(0);
    expect(res.masteredLessons.some((l) => l.lessonKey === slopeLesson!.lessonKey)).toBe(true);
  });
});
