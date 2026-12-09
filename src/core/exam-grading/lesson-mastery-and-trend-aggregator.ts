/**
 * @file lesson-mastery-and-trend-aggregator.ts
 * @description تجميع نتائج الاختبارات الإلكترونية حسب الدرس:
 * - تحديد الدروس التي يخطئ فيها الممتحنون بكثرة مقابل الدروس المتقنة جيداً.
 * - حساب نسبة الممتحنين المخطئين (عدد الممتحنين الذين أخطأوا في الدرس ÷ إجمالي الممتحنين في الدرس).
 * - تتبّع مؤشر التحسّن التلقائي بين الاختبار السابق والأحدث على نفس الدرس.
 * @invariant ملف نقي مستقل بدون أي استيراد للمتصفح (<= 220 سطراً).
 */

import { MATH_BRANCHES_SSOT, type MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { PublishedOnlineExam } from "@/features/electronic-exams-hub/published-online-exams-store";
import type { OnlineExamSubmissionRecord } from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";
import { inferMathBranchIdForQuestion } from "./exam-diagnostic-metrics-calculator";

export const MODULE_ID_LESSON_MASTERY_AND_TREND_AGGREGATOR =
  "lesson_mastery_and_trend_aggregator" as const;

const CHOICE_LETTERS = ["أ", "ب", "جـ", "د"] as const;

export interface LessonMasteryDiagnosticItem {
  readonly lessonKey: string;
  readonly lessonTitleAr: string;
  readonly branchId: MathBranchId;
  readonly branchNameAr: string;
  readonly questionsCount: number;
  readonly totalAttempts: number;
  readonly wrongAttempts: number;
  readonly uniqueExamineesCount: number;
  readonly uniqueWrongExamineesCount: number;
  readonly examineeErrorPct: number;
  readonly masteryPct: number;
  readonly attemptErrorPct: number;
  readonly topCommonMistakeAr?: string;
  readonly examCount: number;
  readonly previousMasteryPct: number | null;
  readonly latestMasteryPct: number | null;
  readonly improvementDeltaPct: number | null;
}

export interface AggregatedLessonsMasteryResult {
  readonly allLessons: readonly LessonMasteryDiagnosticItem[];
  readonly weakLessons: readonly LessonMasteryDiagnosticItem[];
  readonly masteredLessons: readonly LessonMasteryDiagnosticItem[];
}

export function normalizeLessonKeyForRemediation(rawTitle: string): string {
  return rawTitle
    .replace(/^اختبار\s*(?:إلكتروني\s*)?[—\-:]\s*/i, "")
    .trim()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u065F]/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function cleanDisplayLessonTitle(rawTitle: string): string {
  const cleaned = rawTitle.replace(/^اختبار\s*(?:إلكتروني\s*)?[—\-:]\s*/i, "").trim();
  return cleaned || "مفاهيم عامة";
}

interface LessonBucket {
  readonly lessonKey: string;
  displayTitleAr: string;
  branchCounts: Map<MathBranchId, number>;
  questionKeys: Set<string>;
  totalAttempts: number;
  wrongAttempts: number;
  examineesAll: Set<string>;
  examineesWrong: Set<string>;
  wrongChoices: Map<number, number>;
  examMasterySnapshots: Map<string, { publishedAtIso: string; correct: number; total: number }>;
}

export function aggregateLessonMasteryAcrossExams(params: {
  readonly exams: readonly PublishedOnlineExam[];
  readonly submissions: readonly OnlineExamSubmissionRecord[];
  readonly errorThresholdPct?: number;
  readonly masteryThresholdPct?: number;
}): AggregatedLessonsMasteryResult {
  const { exams, submissions, errorThresholdPct = 50, masteryThresholdPct = 80 } = params;
  const buckets = new Map<string, LessonBucket>();
  const subsByExam = new Map<string, OnlineExamSubmissionRecord[]>();

  for (const sub of submissions) {
    if (!sub.resultJson?.items) continue;
    const arr = subsByExam.get(sub.examId) ?? [];
    arr.push(sub);
    subsByExam.set(sub.examId, arr);
  }

  for (const exam of exams) {
    const eSubs = subsByExam.get(exam.examId);
    if (!eSubs || eSubs.length === 0) continue;

    for (const q of exam.questions) {
      const rawLessonTitle = cleanDisplayLessonTitle(q.lessonTitleArabic || exam.titleAr);
      const lessonKey = normalizeLessonKeyForRemediation(rawLessonTitle) || "general";
      const branchId = inferMathBranchIdForQuestion(q, exam.titleAr);

      let bucket = buckets.get(lessonKey);
      if (!bucket) {
        bucket = {
          lessonKey,
          displayTitleAr: rawLessonTitle,
          branchCounts: new Map(),
          questionKeys: new Set(),
          totalAttempts: 0,
          wrongAttempts: 0,
          examineesAll: new Set(),
          examineesWrong: new Set(),
          wrongChoices: new Map(),
          examMasterySnapshots: new Map(),
        };
        buckets.set(lessonKey, bucket);
      }

      if (rawLessonTitle.length > bucket.displayTitleAr.length) {
        bucket.displayTitleAr = rawLessonTitle;
      }

      let qHasAttempt = false;
      for (const sub of eSubs) {
        const item = sub.resultJson?.items.find((r) => r.questionId === q.questionId);
        if (!item) continue;

        qHasAttempt = true;
        const studentKey = sub.studentCode.trim().toUpperCase();
        bucket.examineesAll.add(studentKey);
        bucket.totalAttempts += 1;

        const snap = bucket.examMasterySnapshots.get(exam.examId) ?? {
          publishedAtIso: exam.publishedAtIso || "",
          correct: 0,
          total: 0,
        };
        snap.total += 1;
        if (item.isCorrect) {
          snap.correct += 1;
        } else {
          bucket.wrongAttempts += 1;
          bucket.examineesWrong.add(studentKey);
          const picked = sub.answersJson?.[q.questionId]?.choiceIndex;
          if (typeof picked === "number") {
            bucket.wrongChoices.set(picked, (bucket.wrongChoices.get(picked) || 0) + 1);
          }
        }
        bucket.examMasterySnapshots.set(exam.examId, snap);
      }

      if (qHasAttempt) {
        bucket.questionKeys.add(`${exam.examId}:${q.questionId}`);
        bucket.branchCounts.set(branchId, (bucket.branchCounts.get(branchId) || 0) + 1);
      }
    }
  }

  const allLessons: LessonMasteryDiagnosticItem[] = [];

  for (const b of buckets.values()) {
    if (b.totalAttempts === 0 || b.examineesAll.size === 0) continue;

    let dominantBranch: MathBranchId = "algebra";
    let topBranchHits = -1;
    b.branchCounts.forEach((cnt, bId) => {
      if (cnt > topBranchHits) {
        topBranchHits = cnt;
        dominantBranch = bId;
      }
    });

    const uniqueExamineesCount = b.examineesAll.size;
    const uniqueWrongExamineesCount = b.examineesWrong.size;
    const examineeErrorPct = Math.round((uniqueWrongExamineesCount / uniqueExamineesCount) * 100);
    const masteryPct = Math.round(((b.totalAttempts - b.wrongAttempts) / b.totalAttempts) * 100);
    const attemptErrorPct = 100 - masteryPct;

    let topCommonMistakeAr: string | undefined;
    if (b.wrongAttempts > 0 && b.wrongChoices.size > 0) {
      let bestChoice = -1;
      let bestCnt = 0;
      b.wrongChoices.forEach((cnt, choiceIdx) => {
        if (cnt > bestCnt) {
          bestCnt = cnt;
          bestChoice = choiceIdx;
        }
      });
      if (bestChoice >= 0) {
        const sharePct = Math.round((bestCnt / b.wrongAttempts) * 100);
        topCommonMistakeAr = `أكثر خطأ شائع: البديل (${CHOICE_LETTERS[bestChoice] ?? bestChoice + 1}) بنسبة ${sharePct}٪ من الأخطاء`;
      }
    }

    const chronological = Array.from(b.examMasterySnapshots.values())
      .filter((s) => s.total > 0)
      .sort((a, c) => a.publishedAtIso.localeCompare(c.publishedAtIso));

    let previousMasteryPct: number | null = null;
    let latestMasteryPct: number | null = null;
    let improvementDeltaPct: number | null = null;
    if (chronological.length >= 2) {
      const prevSnap = chronological[chronological.length - 2];
      const currSnap = chronological[chronological.length - 1];
      previousMasteryPct = Math.round((prevSnap.correct / prevSnap.total) * 100);
      latestMasteryPct = Math.round((currSnap.correct / currSnap.total) * 100);
      improvementDeltaPct = latestMasteryPct - previousMasteryPct;
    }

    allLessons.push({
      lessonKey: b.lessonKey,
      lessonTitleAr: b.displayTitleAr,
      branchId: dominantBranch,
      branchNameAr: MATH_BRANCHES_SSOT[dominantBranch].nameArabic,
      questionsCount: b.questionKeys.size,
      totalAttempts: b.totalAttempts,
      wrongAttempts: b.wrongAttempts,
      uniqueExamineesCount,
      uniqueWrongExamineesCount,
      examineeErrorPct,
      masteryPct,
      attemptErrorPct,
      topCommonMistakeAr,
      examCount: chronological.length,
      previousMasteryPct,
      latestMasteryPct,
      improvementDeltaPct,
    });
  }

  const weakLessons = allLessons
    .filter((l) => l.examineeErrorPct >= errorThresholdPct || l.attemptErrorPct >= errorThresholdPct)
    .sort((a, b) => b.examineeErrorPct - a.examineeErrorPct || b.attemptErrorPct - a.attemptErrorPct);

  const weakSet = new Set(weakLessons.map((l) => l.lessonKey));
  const masteredLessons = allLessons
    .filter((l) => !weakSet.has(l.lessonKey) && l.masteryPct >= masteryThresholdPct)
    .sort((a, b) => b.masteryPct - a.masteryPct);

  return { allLessons, weakLessons, masteredLessons };
}
