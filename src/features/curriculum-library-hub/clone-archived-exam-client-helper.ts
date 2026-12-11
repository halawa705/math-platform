/**
 * @file clone-archived-exam-client-helper.ts
 * @description مساعد ذري لنسخ اختبار إلكتروني مؤرشف كاختبار جديد مستقل عبر `/api/exams/clone`
 * بحيث يحصل على معرف جديد وتسليمات منفصلة تماماً عن الدفعة القديمة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 80 سطراً).
 */

import {
  buildStudentExamShareUrlSSOT,
  loadLocalExamAnswerKeySSOT,
  registerClonedPublishedExamSSOT,
  resolveExamTermNumber,
  type PublishedExamQuestionItem,
  type PublishedOnlineExam,
} from "@/features/electronic-exams-hub/published-online-exams-store";

export const MODULE_ID_CLONE_ARCHIVED_EXAM_CLIENT_HELPER =
  "clone_archived_exam_client_helper" as const;

export function buildDefaultClonedExamTitleAr(originalTitleAr: string): string {
  const clean = (originalTitleAr || "اختبار إلكتروني")
    .replace(/\s*[—–\-]\s*دفعة جديدة\s*$/u, "")
    .trim();
  return `${clean} — دفعة جديدة`;
}

export async function cloneArchivedExamAsNewSSOT(params: {
  readonly exam: PublishedOnlineExam;
  readonly newTitleAr: string;
  readonly durationMinutes: number;
  readonly availabilityDays: number;
}): Promise<{
  readonly ok: boolean;
  readonly clonedExam?: PublishedOnlineExam;
  readonly shareUrl?: string;
  readonly error?: string;
}> {
  const { exam, newTitleAr, durationMinutes, availabilityDays } = params;
  const termNumber = resolveExamTermNumber(exam);
  const localKey = loadLocalExamAnswerKeySSOT(exam.examId);

  try {
    const res = await fetch("/api/exams/clone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceExamCode: exam.examId,
        newTitleAr: newTitleAr.trim() || buildDefaultClonedExamTitleAr(exam.titleAr),
        durationMinutes,
        availabilityDays,
        termNumber,
        fallbackAnswerKey: localKey ?? undefined,
        fallbackExam: {
          gradeId: exam.gradeId,
          gradeNameArabic: exam.gradeNameArabic,
          titleAr: exam.titleAr,
          durationMinutes: exam.durationMinutes,
          questions: exam.questions,
        },
      }),
    });

    const data = (await res.json()) as {
      success?: boolean;
      error?: string;
      examCode?: string;
      titleAr?: string;
      gradeId?: string;
      gradeNameArabic?: string;
      termNumber?: 1 | 2;
      durationMinutes?: number;
      availabilityDays?: number;
      publishedAtIso?: string;
      expiresAtIso?: string;
      questions?: readonly PublishedExamQuestionItem[];
    };

    if (!res.ok || !data.success || !data.examCode) {
      return { ok: false, error: data.error || "تعذر نسخ الاختبار حالياً." };
    }

    const clonedExam: PublishedOnlineExam = {
      examId: data.examCode,
      gradeId: data.gradeId || exam.gradeId,
      gradeNameArabic: data.gradeNameArabic || exam.gradeNameArabic,
      titleAr: data.titleAr || newTitleAr.trim() || buildDefaultClonedExamTitleAr(exam.titleAr),
      termNumber: data.termNumber ?? termNumber,
      durationMinutes: data.durationMinutes ?? durationMinutes,
      availabilityDays: data.availabilityDays ?? availabilityDays,
      publishedAtIso: data.publishedAtIso || new Date().toISOString(),
      expiresAtIso: data.expiresAtIso || new Date(Date.now() + availabilityDays * 86_400_000).toISOString(),
      questions: Array.isArray(data.questions) && data.questions.length > 0 ? data.questions : exam.questions,
      status: "active",
    };

    registerClonedPublishedExamSSOT(clonedExam, exam.examId);
    return {
      ok: true,
      clonedExam,
      shareUrl: buildStudentExamShareUrlSSOT(clonedExam),
    };
  } catch {
    return { ok: false, error: "تعذر الاتصال بالخادم لنسخ الاختبار." };
  }
}
