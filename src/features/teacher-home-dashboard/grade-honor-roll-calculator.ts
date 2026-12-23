/**
 * @file grade-honor-roll-calculator.ts
 * @description حاسب مؤشرات الصف الدراسي وقاعة المتميزين وسجل اختبارات الطالب من التسليمات الفعلية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 140 سطراً).
 */

import { loadRegisteredStudentsSSOT } from "@/core/ssot/teacher-identity-ssot";
import {
  loadActiveExamsForGradeSSOT,
  loadAllPublishedExamsSSOT,
  resolveExamTermNumber,
} from "@/features/electronic-exams-hub/published-online-exams-store";
import {
  loadAllExamSubmissionsSSOT,
  MIN_HONOR_ROLL_PERCENTAGE_SSOT,
  type OnlineExamSubmissionRecord,
} from "./grade-honor-roll-ssot";

export const MODULE_ID_GRADE_HONOR_ROLL_CALCULATOR =
  "grade_honor_roll_calculator" as const;

export interface HonorStudentEntry {
  readonly rank: 1 | 2 | 3;
  readonly studentNameAr: string;
  readonly studentCode: string;
  readonly gradeId: string;
  readonly averagePercentage: number;
  readonly avatarUrl?: string;
  readonly isSibling?: boolean;
}

export interface GradeAnalyticsMetric {
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly registeredCount: number;
  readonly completedExamsCount: number;
  readonly unreviewedSubmissionsCount: number;
  readonly averageScorePercentage: number;
  readonly hasActiveExam: boolean;
  readonly activeExamTitleAr: string;
  readonly finalizedHonorExamTitleAr?: string;
  /** توزيع الدرجات: أقل من 50 / 50–69 / 70–84 / 85 فأكثر */
  readonly scoreBuckets: readonly [number, number, number, number];
  readonly topThreeHonorRoll: readonly HonorStudentEntry[];
}

export interface StudentExamHistoryItem {
  readonly examId: string;
  readonly examTitleAr: string;
  readonly studentPercentage: number;
  readonly classAveragePercentage: number;
  readonly earnedMarks: number;
  readonly allocatedMarks: number;
  readonly submittedAtIso: string;
  readonly isReviewedByTeacher: boolean;
  readonly hasPendingEssay: boolean;
  readonly isArchived: boolean;
}

export interface StudentCumulativeGradesSummary {
  readonly examsCount: number;
  readonly totalEarnedMarks: number;
  readonly totalAllocatedMarks: number;
  readonly cumulativePercentage: number;
}

export function getGradeAnalyticsAndHonorRollSSOT(
  gradeId: string,
  gradeNameAr: string,
  termFilter?: "all" | 1 | 2
): GradeAnalyticsMetric {
  const registeredStudents = loadRegisteredStudentsSSOT();
  const registeredCount = registeredStudents.filter(
    (s) => s.gradeId === gradeId
  ).length;
  const siblingCodeSet = new Set(
    registeredStudents.filter((s) => s.isSibling).map((s) => s.studentCode.toUpperCase())
  );
  const avatarByCode = new Map<string, string>();
  for (const s of registeredStudents) {
    if (s.avatarUrl) avatarByCode.set(s.studentCode.toUpperCase(), s.avatarUrl);
  }

  const activeExams =
    termFilter === "all"
      ? loadAllPublishedExamsSSOT().filter(
          (e) => e.gradeId === gradeId && e.status === "active"
        )
      : loadActiveExamsForGradeSSOT(gradeId, termFilter);
  const activeExamIds = new Set(activeExams.map((e) => e.examId));
  const submissions =
    activeExamIds.size > 0
      ? loadAllExamSubmissionsSSOT().filter((s) => activeExamIds.has(s.examId))
      : [];

  const completedExamsCount = submissions.length;
  const averageScorePercentage =
    completedExamsCount > 0
      ? Math.round(
          submissions.reduce((acc, s) => acc + s.percentageScore, 0) /
            completedExamsCount
        )
      : 0;

  const buckets: [number, number, number, number] = [0, 0, 0, 0];
  submissions.forEach((s) => {
    if (s.percentageScore < 50) buckets[0] += 1;
    else if (s.percentageScore < MIN_HONOR_ROLL_PERCENTAGE_SSOT) buckets[1] += 1;
    else if (s.percentageScore < 85) buckets[2] += 1;
    else buckets[3] += 1;
  });

  const allExamsForGrade = loadAllPublishedExamsSSOT().filter(
    (e) =>
      e.gradeId === gradeId &&
      (termFilter === "all" || termFilter === undefined || resolveExamTermNumber(e) === termFilter)
  );
  const nowMs = Date.now();
  const latestEndedExam = [...allExamsForGrade]
    .filter((e) => e.status === "archived" || (e.expiresAtIso && Date.parse(e.expiresAtIso) <= nowMs))
    .sort((a, b) =>
      (b.expiresAtIso || b.publishedAtIso || "").localeCompare(
        a.expiresAtIso || a.publishedAtIso || ""
      )
    )[0];

  const endedSubmissions = latestEndedExam
    ? loadAllExamSubmissionsSSOT().filter((s) => s.examId === latestEndedExam.examId)
    : [];

  const bestByStudent = new Map<string, OnlineExamSubmissionRecord>();
  for (const s of endedSubmissions) {
    if (s.percentageScore < MIN_HONOR_ROLL_PERCENTAGE_SSOT) continue;
    const key = s.studentCode.toUpperCase();
    const prev = bestByStudent.get(key);
    if (!prev || s.percentageScore > prev.percentageScore) {
      bestByStudent.set(key, s);
    }
  }

  const topThreeHonorRoll: HonorStudentEntry[] = Array.from(bestByStudent.values())
    .sort(
      (a, b) =>
        b.percentageScore - a.percentageScore ||
        a.submittedAtIso.localeCompare(b.submittedAtIso)
    )
    .slice(0, 3)
    .map((s, idx) => ({
      rank: (idx + 1) as 1 | 2 | 3,
      studentNameAr: s.studentNameAr,
      studentCode: s.studentCode,
      gradeId: s.gradeId,
      averagePercentage: s.percentageScore,
      avatarUrl: avatarByCode.get(s.studentCode.toUpperCase()),
      isSibling: siblingCodeSet.has(s.studentCode.toUpperCase()),
    }));

  return {
    gradeId,
    gradeNameAr,
    registeredCount,
    completedExamsCount,
    unreviewedSubmissionsCount: submissions.filter((s) => !s.isReviewedByTeacher).length,
    averageScorePercentage,
    hasActiveExam: activeExams.length > 0,
    activeExamTitleAr: activeExams.map((e) => e.titleAr).join(" • "),
    finalizedHonorExamTitleAr: latestEndedExam?.titleAr,
    scoreBuckets: buckets,
    topThreeHonorRoll,
  };
}

export function loadStudentExamHistorySSOT(
  studentCode: string
): readonly StudentExamHistoryItem[] {
  const cleanCode = studentCode.trim().toUpperCase();
  const all = loadAllExamSubmissionsSSOT();
  const examMap = new Map(loadAllPublishedExamsSSOT().map((e) => [e.examId, e]));
  return all
    .filter((s) => s.studentCode.toUpperCase() === cleanCode)
    .sort((a, b) => a.submittedAtIso.localeCompare(b.submittedAtIso))
    .map((mine) => {
      const peers = all.filter((s) => s.examId === mine.examId);
      const avg = Math.round(
        peers.reduce((acc, s) => acc + s.percentageScore, 0) / Math.max(1, peers.length)
      );
      const examMeta = examMap.get(mine.examId);
      const totalFromMeta = examMeta
        ? examMeta.questions.reduce((sum, q) => sum + (q.allocatedMarks || 0), 0)
        : 0;
      const allocatedMarks =
        mine.resultJson?.totalAllocatedMarks && mine.resultJson.totalAllocatedMarks > 0
          ? mine.resultJson.totalAllocatedMarks
          : totalFromMeta > 0
            ? totalFromMeta
            : 100;
      const earnedMarks =
        typeof mine.resultJson?.totalEarnedMarks === "number"
          ? mine.resultJson.totalEarnedMarks
          : Math.round((mine.percentageScore * allocatedMarks) / 100);
      const hasPendingEssay = Boolean(
        !mine.isReviewedByTeacher &&
          mine.resultJson?.items?.some((item) => item.pendingTeacherReview)
      );
      return {
        examId: mine.examId,
        examTitleAr: examMeta?.titleAr || mine.examTitleAr,
        studentPercentage: mine.percentageScore,
        classAveragePercentage: avg,
        earnedMarks,
        allocatedMarks,
        submittedAtIso: mine.submittedAtIso,
        isReviewedByTeacher: mine.isReviewedByTeacher,
        hasPendingEssay,
        isArchived: examMeta ? examMeta.status === "archived" : false,
      };
    });
}

export function computeStudentCumulativeGradesSSOT(
  history: readonly StudentExamHistoryItem[]
): StudentCumulativeGradesSummary {
  const totalEarnedMarks = history.reduce((sum, h) => sum + h.earnedMarks, 0);
  const totalAllocatedMarks = history.reduce((sum, h) => sum + h.allocatedMarks, 0);
  const cumulativePercentage =
    totalAllocatedMarks > 0
      ? Math.round((totalEarnedMarks / totalAllocatedMarks) * 100)
      : 0;
  return {
    examsCount: history.length,
    totalEarnedMarks,
    totalAllocatedMarks,
    cumulativePercentage,
  };
}
