/**
 * @file homework-auto-grading-engine.ts
 * @description محرك التصحيح الفوري للواجب الإلكتروني وإدارة نشر واسترجاع الواجبات النشطة للطالب أونلاين.
 * يربط الواجب المولد عبر NotebookLM بـ (الصف الدراسي -> الوحدة -> الدرس) من مستكشف المنهج (`curriculum-hierarchy-ssot.ts`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 180 سطراً).
 */

import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import { isStudentShortAnswerCorrect } from "@/core/exam-grading/short-answer-matcher";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";

export const MODULE_ID_HOMEWORK_AUTO_GRADING_ENGINE =
  "homework_auto_grading_engine" as const;

export interface PublishedOnlineHomeworkAssignment {
  readonly assignmentId: string;
  readonly gradeId: string;
  readonly gradeNameArabic: string;
  readonly unitId: string;
  readonly unitTitleArabic: string;
  readonly lessonId: string;
  readonly lessonTitleArabic: string;
  readonly branchId: MathBranchId;
  readonly termNumber?: 1 | 2;
  readonly createdAtIso: string;
  readonly questions: readonly QuestionAssessmentIR[];
}

const HOMEWORK_STORAGE_KEY = "math_platform_online_homework_v2" as const;

function readHomeworkList(): PublishedOnlineHomeworkAssignment[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HOMEWORK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as
      | PublishedOnlineHomeworkAssignment[]
      | PublishedOnlineHomeworkAssignment;
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list.filter((a) => a && Array.isArray(a.questions) && a.questions.length > 0);
  } catch {
    return [];
  }
}

/** أحدث واجب منشور فعلياً للصف المحدد والفصل الدراسي النشط (أو الواجب المطابق للمعرف المحدد أو null). */
export function loadActiveOnlineHomeworkAssignment(
  gradeId?: string,
  termNumber?: 1 | 2,
  preferredAssignmentId?: string
): PublishedOnlineHomeworkAssignment | null {
  const all = readHomeworkList();
  if (preferredAssignmentId) {
    const exact = all.find((a) => a.assignmentId === preferredAssignmentId);
    if (exact) return exact;
  }
  const effectiveTerm: 1 | 2 =
    termNumber ?? (loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1);
  const list = all.filter(
    (a) => (a.termNumber ?? 1) === effectiveTerm
  );
  return (gradeId ? list.find((a) => a.gradeId === gradeId) : list[0]) || null;
}

export interface PublishOnlineHomeworkResult {
  readonly ok: boolean;
  readonly errorAr?: string;
}

export function publishOnlineHomeworkAssignment(
  assignment: PublishedOnlineHomeworkAssignment
): PublishOnlineHomeworkResult {
  if (!assignment.questions || assignment.questions.length === 0) {
    return {
      ok: false,
      errorAr: "لم يتم التعرف على أي سؤال من رد NotebookLM. تأكد من لصق الرد كاملاً قبل النشر.",
    };
  }
  if (typeof window === "undefined") {
    return { ok: false, errorAr: "بيئة المتصفح غير متاحة للنشر." };
  }
  try {
    const stamped: PublishedOnlineHomeworkAssignment = {
      ...assignment,
      termNumber:
        assignment.termNumber ??
        (loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1),
    };
    const others = readHomeworkList().filter((a) => a.assignmentId !== stamped.assignmentId);
    window.localStorage.setItem(
      HOMEWORK_STORAGE_KEY,
      JSON.stringify([stamped, ...others].slice(0, 30))
    );
    void fetch("/api/content/notify-published", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "homework",
        homeworkCode: stamped.assignmentId,
        gradeId: stamped.gradeId,
        termNumber: stamped.termNumber,
        branchId: stamped.branchId,
        unitTitleAr: stamped.unitTitleArabic,
        lessonTitleAr: stamped.lessonTitleArabic,
        titleAr: `واجب: ${stamped.lessonTitleArabic}`,
        questions: stamped.questions,
      }),
    }).catch(() => undefined);
    return { ok: true };
  } catch {
    return { ok: false, errorAr: "تعذر حفظ الواجب محلياً في المتصفح." };
  }
}
export function gradeStudentHomeworkAnswer(params: {
  readonly question: QuestionAssessmentIR;
  readonly selectedChoiceIdx?: number | null;
  readonly writtenStepsText?: string;
}): {
  readonly isCorrect: boolean;
  readonly earnedMarks: number;
  readonly feedbackArabic: string;
} {
  const { question, selectedChoiceIdx, writtenStepsText } = params;

  if (question.patternKind === "mcq") {
    const ok = selectedChoiceIdx === (question.correctMcqChoiceIndex ?? 0);
    return {
      isCorrect: ok,
      earnedMarks: ok ? question.allocatedMarks : 0,
      feedbackArabic: ok
        ? `إجابة صحيحة! ${question.modelSolutionStepsArabic[0] || ""}`
        : `راجع الحل النموذجي: ${question.modelSolutionStepsArabic[0] || ""}`,
    };
  }

  const accepted =
    question.acceptedAnswersArabic && question.acceptedAnswersArabic.length > 0
      ? question.acceptedAnswersArabic
      : [question.finalCanonicalAnswerArabic];

  const ok = isStudentShortAnswerCorrect(writtenStepsText || "", accepted);

  return {
    isCorrect: ok,
    earnedMarks: ok ? question.allocatedMarks : 0,
    feedbackArabic: ok
      ? `أحسنت! خطوات صحيحة والناتج النهائي (${question.finalCanonicalAnswerArabic}) مطابق.`
      : `الحل النموذجي: ${question.modelSolutionStepsArabic.join(" — ")}`,
  };
}
