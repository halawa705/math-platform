/**
 * @file grade-honor-roll-ssot.ts
 * @description المصدر الموحد لتسليمات الاختبارات وقاعة المتميزين، مبني بالكامل على بيانات حقيقية ومزامنة Supabase.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 200 سطر).
 */

import {
  applyManualGradesAndWipePhotos,
  type ManualQuestionGradeInput,
} from "@/core/exam-grading/manual-essay-grading-and-wipe";
import type {
  OnlineExamGradeResult,
  StudentAnswerInput,
} from "@/core/exam-grading/online-exam-grader";
import { pullExamSubmissionsFromSupabaseCloud } from "@/core/supabase/supabase-cloud-sync-ssot";
import { notifyRealtimeTableUpdated } from "@/core/supabase/supabase-realtime-submissions-channel";
import type { PublishedOnlineExam } from "@/features/electronic-exams-hub/published-online-exams-store";

export const MIN_HONOR_ROLL_PERCENTAGE_SSOT = 70 as const;

export const EXAM_SUBMISSIONS_UPDATED_EVENT = "math-platform-submissions-updated" as const;

export interface OnlineExamSubmissionRecord {
  readonly submissionId: string;
  readonly examId: string;
  readonly examTitleAr: string;
  readonly gradeId: string;
  readonly studentCode: string;
  readonly studentNameAr: string;
  readonly percentageScore: number;
  readonly submittedAtIso: string;
  readonly startedAtIso?: string;
  readonly isReviewedByTeacher: boolean;
  readonly answersJson?: Readonly<Record<string, StudentAnswerInput | undefined>>;
  readonly resultJson?: OnlineExamGradeResult;
}

const SUBMISSIONS_STORAGE_KEY = "math_platform_exam_submissions_v3" as const;

export function loadAllExamSubmissionsSSOT(): readonly OnlineExamSubmissionRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SUBMISSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OnlineExamSubmissionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistSubmissions(list: readonly OnlineExamSubmissionRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SUBMISSIONS_STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent(EXAM_SUBMISSIONS_UPDATED_EVENT));
  } catch {
    // ignore storage write error
  }
}

export async function refreshExamSubmissionsFromSupabaseSSOT(options?: {
  readonly gradeId?: string;
  readonly studentCode?: string;
  readonly includeDetails?: boolean;
}): Promise<readonly OnlineExamSubmissionRecord[]> {
  const local = loadAllExamSubmissionsSSOT();
  const cloud = await pullExamSubmissionsFromSupabaseCloud(options);
  if (!cloud) return local;

  const scopeGrade = options?.gradeId?.trim();
  const nowMs = Date.now();
  const byKey = new Map<string, OnlineExamSubmissionRecord>();

  for (const s of local) {
    const key = `${s.examId}__${s.studentCode.toUpperCase()}`;
    const inFetchedScope = !scopeGrade || s.gradeId === scopeGrade;
    const isVeryRecentLocal = nowMs - Date.parse(s.submittedAtIso || "") < 10_000;
    if (!inFetchedScope || isVeryRecentLocal) {
      byKey.set(key, s);
    }
  }
  const localByKey = new Map(
    local.map((s) => [`${s.examId}__${s.studentCode.toUpperCase()}`, s])
  );
  for (const c of cloud) {
    const key = `${c.examId}__${c.studentCode.toUpperCase()}`;
    const existing = localByKey.get(key);
    byKey.set(key, {
      ...c,
      isReviewedByTeacher: Boolean(c.isReviewedByTeacher || existing?.isReviewedByTeacher),
      answersJson: c.answersJson ?? existing?.answersJson,
      resultJson: c.resultJson ?? existing?.resultJson,
    });
  }

  const merged = Array.from(byKey.values()).sort((a, b) =>
    b.submittedAtIso.localeCompare(a.submittedAtIso)
  );
  if (JSON.stringify(merged) !== JSON.stringify(local)) {
    persistSubmissions(merged);
  }
  return merged;
}

export function recordStudentOnlineExamSubmissionSSOT(input: {
  readonly exam: PublishedOnlineExam;
  readonly studentCode: string;
  readonly studentNameAr: string;
  readonly percentageScore: number;
  readonly startedAtIso?: string;
  readonly answersJson?: Readonly<Record<string, StudentAnswerInput | undefined>>;
  readonly resultJson?: OnlineExamGradeResult;
}): OnlineExamSubmissionRecord {
  const record: OnlineExamSubmissionRecord = {
    submissionId: `${input.exam.examId}__${input.studentCode}`,
    examId: input.exam.examId,
    examTitleAr: input.exam.titleAr,
    gradeId: input.exam.gradeId,
    studentCode: input.studentCode,
    studentNameAr: input.studentNameAr,
    percentageScore: Math.round(input.percentageScore),
    submittedAtIso: new Date().toISOString(),
    startedAtIso: input.startedAtIso,
    isReviewedByTeacher: false,
    answersJson: input.answersJson,
    resultJson: input.resultJson,
  };
  const others = loadAllExamSubmissionsSSOT().filter(
    (s) =>
      !(
        s.examId === input.exam.examId &&
        s.studentCode.toUpperCase() === input.studentCode.toUpperCase()
      )
  );
  persistSubmissions([record, ...others]);
  notifyRealtimeTableUpdated("exam_submissions");
  return record;
}

export function findStudentSubmissionForExamSSOT(
  examId: string,
  studentCode: string
): OnlineExamSubmissionRecord | null {
  const cleanCode = studentCode.trim().toUpperCase();
  return (
    loadAllExamSubmissionsSSOT().find(
      (s) => s.examId === examId && s.studentCode.toUpperCase() === cleanCode
    ) || null
  );
}

export function removeStudentSubmissionLocalSSOT(
  examId: string,
  studentCode: string
): void {
  const cleanCode = studentCode.trim().toUpperCase();
  const remaining = loadAllExamSubmissionsSSOT().filter(
    (s) => !(s.examId === examId && s.studentCode.toUpperCase() === cleanCode)
  );
  persistSubmissions(remaining);
  notifyRealtimeTableUpdated("exam_submissions");
}

export function markExamSubmissionsReviewedSSOT(examId: string): void {
  const updated = loadAllExamSubmissionsSSOT().map((s) =>
    s.examId === examId ? { ...s, isReviewedByTeacher: true } : s
  );
  persistSubmissions(updated);
  if (typeof window !== "undefined") {
    void fetch("/api/exams/archive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ examCode: examId, action: "mark_submissions_reviewed" }),
    }).catch(() => {});
  }
}

export function updateSubmissionManualGradesSSOT(params: {
  readonly submissionId: string;
  readonly gradesByQuestionId: Readonly<Record<string, ManualQuestionGradeInput>>;
}): OnlineExamSubmissionRecord | null {
  let updatedRecord: OnlineExamSubmissionRecord | null = null;
  const updatedList = loadAllExamSubmissionsSSOT().map((sub) => {
    if (sub.submissionId !== params.submissionId) return sub;
    const applied = applyManualGradesAndWipePhotos({
      answersJson: sub.answersJson,
      resultJson: sub.resultJson,
      gradesByQuestionId: params.gradesByQuestionId,
    });
    updatedRecord = {
      ...sub,
      percentageScore: applied.updatedResultJson.percentage,
      isReviewedByTeacher: true,
      answersJson: applied.updatedAnswersJson,
      resultJson: applied.updatedResultJson,
    };
    return updatedRecord;
  });
  if (updatedRecord) {
    persistSubmissions(updatedList);
    notifyRealtimeTableUpdated("exam_submissions");
  }
  return updatedRecord;
}

export {
  type HonorStudentEntry,
  type GradeAnalyticsMetric,
  type StudentExamHistoryItem,
  getGradeAnalyticsAndHonorRollSSOT,
  loadStudentExamHistorySSOT,
} from "./grade-honor-roll-calculator";
