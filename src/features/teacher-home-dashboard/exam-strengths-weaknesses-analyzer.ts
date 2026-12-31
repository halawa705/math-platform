/**
 * @file exam-strengths-weaknesses-analyzer.ts
 * @description محرك تحليل نقاط القوة والضعف الاحترافي في الاختبارات الإلكترونية للمعلم والطالب.
 * يدمج التجميع الذكي حسب الدروس (`lessonMastery`) والتحليل الذري للأسئلة ومؤشر التحسّن.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 270 سطراً).
 */

import {
  loadAllPublishedExamsSSOT,
  resolveExamTermNumber,
} from "@/features/electronic-exams-hub/published-online-exams-store";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import {
  computeProfessionalExamDiagnostics,
  type ProfessionalDiagnosticMetrics,
} from "@/core/exam-grading/exam-diagnostic-metrics-calculator";
import {
  aggregateLessonMasteryAcrossExams,
  type AggregatedLessonsMasteryResult,
} from "@/core/exam-grading/lesson-mastery-and-trend-aggregator";
import {
  computeStudentPersonalDiagnostics,
  type StudentPersonalDiagnosticSummary,
} from "@/core/exam-grading/student-personal-diagnostics-calculator";
import { loadRegisteredStudentsSSOT } from "@/core/ssot/teacher-identity-ssot";
import { loadAllExamSubmissionsSSOT } from "./grade-honor-roll-ssot";

export const MODULE_ID_EXAM_STRENGTHS_WEAKNESSES_ANALYZER =
  "exam_strengths_weaknesses_analyzer" as const;

const CHOICE_LETTERS = ["أ", "ب", "جـ", "د"] as const;

export interface ExamSelectorOption {
  readonly examId: string;
  readonly titleAr: string;
  readonly publishedAtIso: string;
  readonly submissionsCount: number;
  readonly isArchived: boolean;
}

export interface QuestionDiagnosticStat {
  readonly questionId: string;
  readonly displayOrderNumber: number;
  readonly promptSnippetAr: string;
  readonly lessonTitleAr: string;
  readonly totalAttempts: number;
  readonly correctCount: number;
  readonly masteryPct: number;
  readonly errorPct: number;
  readonly topWrongChoiceLabelAr?: string;
}

export interface SingleExamDiagnosticReport {
  readonly examId: string;
  readonly examTitleAr: string;
  readonly submissionsCount: number;
  readonly averageScorePct: number;
  readonly questionStats: readonly QuestionDiagnosticStat[];
  readonly strengthQuestions: readonly QuestionDiagnosticStat[];
  readonly weaknessQuestions: readonly QuestionDiagnosticStat[];
  readonly lessonMastery: AggregatedLessonsMasteryResult;
  readonly professional: ProfessionalDiagnosticMetrics;
}

export interface CumulativeGradeDiagnosticReport {
  readonly gradeId: string;
  readonly totalExamsCount: number;
  readonly totalSubmissionsCount: number;
  readonly overallAveragePct: number;
  readonly examOptions: readonly ExamSelectorOption[];
  readonly examTrendSeries: readonly {
    readonly examId: string;
    readonly examTitleAr: string;
    readonly averagePct: number;
    readonly submissionsCount: number;
  }[];
  readonly topStrengthsAcrossExams: readonly QuestionDiagnosticStat[];
  readonly topWeaknessesAcrossExams: readonly QuestionDiagnosticStat[];
  readonly lessonMastery: AggregatedLessonsMasteryResult;
  readonly professional: ProfessionalDiagnosticMetrics;
}

function buildQuestionStatsForExam(examId: string): readonly QuestionDiagnosticStat[] {
  const exam = loadAllPublishedExamsSSOT().find((e) => e.examId === examId);
  if (!exam) return [];
  const subs = loadAllExamSubmissionsSSOT().filter(
    (s) => s.examId === examId && s.resultJson?.items
  );
  if (subs.length === 0) return [];

  return exam.questions.map((q) => {
    let correct = 0;
    let total = 0;
    const wrongChoiceCounts = new Map<number, number>();

    for (const sub of subs) {
      const item = sub.resultJson?.items.find((r) => r.questionId === q.questionId);
      if (!item) continue;
      total += 1;
      if (item.isCorrect) correct += 1;
      else {
        const picked = sub.answersJson?.[q.questionId]?.choiceIndex;
        if (typeof picked === "number") {
          wrongChoiceCounts.set(picked, (wrongChoiceCounts.get(picked) || 0) + 1);
        }
      }
    }

    const masteryPct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const errorPct = total > 0 ? 100 - masteryPct : 0;

    let topWrongChoiceLabelAr: string | undefined;
    let maxWrong = 0;
    wrongChoiceCounts.forEach((cnt, choiceIdx) => {
      if (cnt > maxWrong) {
        maxWrong = cnt;
        topWrongChoiceLabelAr = `البديل (${CHOICE_LETTERS[choiceIdx] ?? choiceIdx + 1}) (${Math.round((cnt / Math.max(1, total - correct)) * 100)}٪ من المخطئين)`;
      }
    });

    const cleanPrompt = q.promptArabic.replace(/\$[^$]*\$/g, " [معادلة] ").trim();
    return {
      questionId: q.questionId,
      displayOrderNumber: q.displayOrderNumber,
      promptSnippetAr: cleanPrompt.length > 55 ? `${cleanPrompt.slice(0, 55)}…` : cleanPrompt,
      lessonTitleAr: q.lessonTitleArabic || exam.titleAr.replace(/^اختبار\s*—\s*/, ""),
      totalAttempts: total,
      correctCount: correct,
      masteryPct,
      errorPct,
      topWrongChoiceLabelAr,
    };
  });
}

function getSiblingCodeSet(): Set<string> {
  const set = new Set<string>();
  for (const s of loadRegisteredStudentsSSOT()) {
    if (s.isSibling) set.add(s.studentCode.toUpperCase());
  }
  return set;
}

export function buildSingleExamDiagnosticReport(params: {
  readonly examId: string;
  readonly gradeId: string;
  readonly errorThresholdPct?: number;
}): SingleExamDiagnosticReport | null {
  const { examId, gradeId, errorThresholdPct = 50 } = params;
  const exam = loadAllPublishedExamsSSOT().find((e) => e.examId === examId && e.gradeId === gradeId);
  if (!exam) return null;

  const subs = loadAllExamSubmissionsSSOT().filter(
    (s) => s.gradeId === gradeId && s.examId === exam.examId
  );
  const avg =
    subs.length > 0
      ? Math.round(subs.reduce((a, s) => a + s.percentageScore, 0) / subs.length)
      : 0;
  const qStats = buildQuestionStatsForExam(exam.examId).filter((q) => q.totalAttempts > 0);
  const siblingCodes = getSiblingCodeSet();
  const professional = computeProfessionalExamDiagnostics({
    exams: [exam],
    submissions: subs,
    siblingCodes,
  });
  const lessonMastery = aggregateLessonMasteryAcrossExams({
    exams: [exam],
    submissions: subs,
    errorThresholdPct,
  });

  return {
    examId: exam.examId,
    examTitleAr: exam.titleAr,
    submissionsCount: subs.length,
    averageScorePct: avg,
    questionStats: qStats,
    strengthQuestions: qStats.filter((q) => q.masteryPct >= 80),
    weaknessQuestions: qStats.filter((q) => q.errorPct >= 40).sort((a, b) => b.errorPct - a.errorPct),
    lessonMastery,
    professional,
  };
}

export function analyzeGradeLatestAndCumulativeDiagnostics(
  gradeId: string,
  errorThresholdPct = 50,
  termFilter?: "all" | 1 | 2
): {
  readonly latestExamReport: SingleExamDiagnosticReport | null;
  readonly cumulativeReport: CumulativeGradeDiagnosticReport;
} {
  const effectiveTerm: "all" | 1 | 2 =
    termFilter ?? (loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1);

  const gradeExams = loadAllPublishedExamsSSOT()
    .filter(
      (e) =>
        e.gradeId === gradeId &&
        (effectiveTerm === "all" ? true : resolveExamTermNumber(e) === effectiveTerm)
    )
    .sort((a, b) => b.publishedAtIso.localeCompare(a.publishedAtIso));

  const allSubs = loadAllExamSubmissionsSSOT().filter(
    (s) =>
      s.gradeId === gradeId &&
      (effectiveTerm === "all" ? true : resolveExamTermNumber({ examId: s.examId }) === effectiveTerm)
  );
  const siblingCodes = getSiblingCodeSet();

  const latestExam = gradeExams[0] || null;
  const latestExamReport = latestExam
    ? buildSingleExamDiagnosticReport({
        examId: latestExam.examId,
        gradeId,
        errorThresholdPct,
      })
    : null;

  const allQuestionStats = gradeExams
    .flatMap((e) => buildQuestionStatsForExam(e.examId))
    .filter((q) => q.totalAttempts > 0);

  const examOptions: ExamSelectorOption[] = gradeExams.map((e) => ({
    examId: e.examId,
    titleAr: e.titleAr,
    publishedAtIso: e.publishedAtIso,
    submissionsCount: allSubs.filter((s) => s.examId === e.examId).length,
    isArchived: e.status === "archived",
  }));

  const examTrendSeries = gradeExams
    .slice()
    .reverse()
    .map((e) => {
      const eSubs = allSubs.filter((s) => s.examId === e.examId);
      const avg =
        eSubs.length > 0
          ? Math.round(eSubs.reduce((a, s) => a + s.percentageScore, 0) / eSubs.length)
          : 0;
      return {
        examId: e.examId,
        examTitleAr: e.titleAr,
        averagePct: avg,
        submissionsCount: eSubs.length,
      };
    })
    .filter((item) => item.submissionsCount > 0);

  const overallAveragePct =
    allSubs.length > 0
      ? Math.round(allSubs.reduce((a, s) => a + s.percentageScore, 0) / allSubs.length)
      : 0;

  const cumulativeProfessional = computeProfessionalExamDiagnostics({
    exams: gradeExams,
    submissions: allSubs,
    siblingCodes,
  });

  const cumulativeLessons = aggregateLessonMasteryAcrossExams({
    exams: gradeExams,
    submissions: allSubs,
    errorThresholdPct,
  });

  return {
    latestExamReport,
    cumulativeReport: {
      gradeId,
      totalExamsCount: gradeExams.length,
      totalSubmissionsCount: allSubs.length,
      overallAveragePct,
      examOptions,
      examTrendSeries,
      topStrengthsAcrossExams: allQuestionStats
        .filter((q) => q.masteryPct >= 80)
        .sort((a, b) => b.masteryPct - a.masteryPct)
        .slice(0, 5),
      topWeaknessesAcrossExams: allQuestionStats
        .filter((q) => q.errorPct >= 40)
        .sort((a, b) => b.errorPct - a.errorPct)
        .slice(0, 5),
      lessonMastery: cumulativeLessons,
      professional: cumulativeProfessional,
    },
  };
}

export function analyzeStudentPersonalDiagnosticsSSOT(
  studentCode: string,
  gradeId: string,
  termFilter?: "all" | 1 | 2
): StudentPersonalDiagnosticSummary {
  const exams = loadAllPublishedExamsSSOT().filter((e) => {
    if (gradeId && e.gradeId !== gradeId) return false;
    if (termFilter === 1 || termFilter === 2) {
      return resolveExamTermNumber(e) === termFilter;
    }
    return true;
  });
  const allowedExamIds = new Set(exams.map((e) => e.examId));
  const submissions = loadAllExamSubmissionsSSOT().filter((s) =>
    termFilter === 1 || termFilter === 2 ? allowedExamIds.has(s.examId) : true
  );
  return computeStudentPersonalDiagnostics({ studentCode, exams, submissions });
}
