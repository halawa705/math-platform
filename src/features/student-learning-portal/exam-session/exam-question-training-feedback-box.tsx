"use client";

/**
 * @file exam-question-training-feedback-box.tsx
 * @description صندوق التغذية الراجعة الفورية لوضع التدريب ذي الاتجاه الواحد + مراجعة الإجابة النموذجية بعد التسليم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 105 سطراً).
 */

import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import StudentNumberedSolutionStepsList from "@/components/global-ui/student-numbered-solution-steps-list";
import type { LockedTrainingQuestionFeedback } from "@/core/auth/exam-attempt-state-server-store";
import type { OnlineQuestionResult } from "@/core/exam-grading/online-exam-grader";
import { SolutionCartesianGraphBox } from "@math-pdf-core/pdf-layout-engine/solution-cartesian-graph-box";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { ExamQuestionReviewInfo } from "./use-exam-session";

export const MODULE_ID_EXAM_QUESTION_TRAINING_FEEDBACK_BOX =
  "exam_question_training_feedback_box" as const;

export interface ExamQuestionTrainingFeedbackBoxProps {
  readonly isTrainingMode?: boolean;
  readonly isQuestionLocked?: boolean;
  readonly isSubmitted: boolean;
  readonly hasAnswer: boolean;
  readonly isCheckingTrainingAnswer?: boolean;
  readonly trainingFeedback?: LockedTrainingQuestionFeedback;
  readonly resultState?: OnlineQuestionResult;
  readonly reviewState?: ExamQuestionReviewInfo;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly onConfirmTrainingAnswer?: () => void;
}

export default function ExamQuestionTrainingFeedbackBox({
  isTrainingMode = false,
  isQuestionLocked = false,
  isSubmitted,
  hasAnswer,
  isCheckingTrainingAnswer = false,
  trainingFeedback,
  resultState,
  reviewState,
  numeralMode,
  notationLanguage,
  onConfirmTrainingAnswer,
}: ExamQuestionTrainingFeedbackBoxProps) {
  const showTrainingConfirm =
    isTrainingMode && !isQuestionLocked && !isSubmitted && onConfirmTrainingAnswer;

  const activeReview =
    isSubmitted && reviewState
      ? reviewState
      : isQuestionLocked && trainingFeedback
        ? {
            finalAnswerArabic: trainingFeedback.finalAnswerArabic,
            modelSolutionStepsArabic: trainingFeedback.modelSolutionStepsArabic,
            solutionGraphSpec: trainingFeedback.solutionGraphSpec,
            solutionRawSvgMarkup: trainingFeedback.solutionRawSvgMarkup,
          }
        : null;

  return (
    <div className="space-y-2.5">
      {showTrainingConfirm && (
        <button
          type="button"
          disabled={!hasAnswer || isCheckingTrainingAnswer}
          onClick={onConfirmTrainingAnswer}
          className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold)] disabled:opacity-45 text-[var(--brand-gold-fg)] text-xs sm:text-sm font-black shadow-sm transition cursor-pointer"
        >
          {isCheckingTrainingAnswer
            ? "⏳ جارٍ التحقق من الإجابة..."
            : "✓ تأكيد الإجابة وعرض الحل الآن (اتجاه واحد — لا يمكن التراجع)"}
        </button>
      )}

      {isSubmitted && resultState?.teacherFeedback && (
        <div className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] border border-[var(--brand-gold)]/45 text-xs font-bold text-[var(--brand-primary)]">
          📝 تعليق المعلم ({resultState.earnedMarks}/{resultState.allocatedMarks}):{" "}
          {resultState.teacherFeedback}
        </div>
      )}

      {activeReview && (
        <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] space-y-2 text-xs">
          <div data-no-math-wrap="true" className="font-black text-[var(--brand-gold)]">
            💡 الإجابة النموذجية:{" "}
            <SafeKaTeXBiDiMathRenderer
              text={activeReview.finalAnswerArabic}
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
            />
          </div>
          {activeReview.modelSolutionStepsArabic.length > 0 && (
            <StudentNumberedSolutionStepsList
              steps={activeReview.modelSolutionStepsArabic}
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
            />
          )}
          {(activeReview.solutionGraphSpec || activeReview.solutionRawSvgMarkup) && (
            <div className="pt-1 flex justify-center">
              <SolutionCartesianGraphBox
                solutionGraphSpec={activeReview.solutionGraphSpec}
                solutionRawSvgMarkup={activeReview.solutionRawSvgMarkup}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
                widthPx={245}
                heightPx={185}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
