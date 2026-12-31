"use client";

/**
 * @file exam-question-card.tsx
 * @description بطاقة سؤال واحد في الاختبار الإلكتروني للطالب (نص + شكل متجهي + بدائل أو إجابة قصيرة + حالة المراجعة بعد التسليم).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 190 سطراً).
 */

import { useRef } from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import StudentVirtualMathKeypad from "@/features/electronic-exams-hub/student-virtual-math-keypad";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import { computeFigureAspectFromVertices } from "@math-pdf-core/pdf-layout-engine/question-figure-box-size";
import { QuestionGivenRequiredBadges } from "@math-pdf-core/pdf-layout-engine/question-given-required-badges";
import type { PublishedExamQuestionItem } from "@/features/electronic-exams-hub/published-online-exams-store";
import type { OnlineQuestionResult, StudentAnswerInput } from "@/core/exam-grading/online-exam-grader";
import type { LockedTrainingQuestionFeedback } from "@/core/auth/exam-attempt-state-server-store";
import { ARABIC_CHOICE_LETTERS } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { resolveMobileExamMcqGridClass } from "@math-pdf-core/pdf-layout-engine/mcq-arabic-word-safe-grid-helper";
import type { ExamQuestionReviewInfo } from "./use-exam-session";
import ExamQuestionFigurePanel from "./exam-question-figure-panel";
import StudentProofPhotoCaptureBox from "./student-proof-photo-capture-box";
import ExamCoordinateAnswerDrawer from "./exam-coordinate-answer-drawer";
import ExamNumberLineAnswerDrawer from "./exam-number-line-answer-drawer";
import { shouldOpenInteractiveNumberLinePad } from "@/features/electronic-exams-hub/number-line-prompt-range-inferrer";
import ExamQuestionTrainingFeedbackBox from "./exam-question-training-feedback-box";
import {
  resolveExamPromptFontClass,
  useStudentExamFontScale,
} from "./student-exam-font-scale-control";

export const MODULE_ID_EXAM_QUESTION_CARD = "exam_question_card" as const;

export interface ExamQuestionCardProps {
  readonly question: PublishedExamQuestionItem;
  readonly answer?: StudentAnswerInput;
  readonly isFlagged: boolean;
  readonly isSubmitted: boolean;
  readonly isTrainingMode?: boolean;
  readonly isQuestionLocked?: boolean;
  readonly isCheckingTrainingAnswer?: boolean;
  readonly trainingFeedback?: LockedTrainingQuestionFeedback;
  readonly resultState?: OnlineQuestionResult;
  readonly reviewState?: ExamQuestionReviewInfo;
  readonly onChangeAnswer: (patch: StudentAnswerInput) => void;
  readonly onToggleFlag: () => void;
  readonly onConfirmTrainingAnswer?: () => void;
}

export default function ExamQuestionCard({
  question,
  answer,
  isFlagged,
  isSubmitted,
  isTrainingMode = false,
  isQuestionLocked = false,
  isCheckingTrainingAnswer = false,
  trainingFeedback,
  resultState,
  reviewState,
  onChangeAnswer,
  onToggleFlag,
  onConfirmTrainingAnswer,
}: ExamQuestionCardProps) {
  const fontScale = useStudentExamFontScale();
  const promptFontClass = resolveExamPromptFontClass(fontScale);
  const shortAnswerInputRef = useRef<HTMLInputElement>(null);
  const notationLanguage = question.notationLanguage ?? "english";
  const numeralMode =
    question.numeralMode ?? (notationLanguage === "arabic" ? "eastern" : "western");

  const hasSvgSource = Boolean(
    question.attachedGeometryFigure || question.graphSpec || question.rawSvgMarkup
  );
  const hasFigure = hasSvgSource || Boolean(question.imageUrl);

  const isMcq =
    (question.answerMode === "mcq" || question.patternKind === "mcq") &&
    Array.isArray(question.mcqChoicesArabic) &&
    question.mcqChoicesArabic.length > 0;
  const isEssayPhoto =
    question.answerMode === "essay_photo" ||
    question.allowPhotoUpload === true;

  const pickedChoice = answer?.choiceIndex;
  const textVal = answer?.text ?? "";
  const isReadOnly = isSubmitted || (isTrainingMode && isQuestionLocked);
  const hasAnswer =
    pickedChoice !== undefined || Boolean(textVal.trim()) || Boolean(answer?.proofImageDataUrl);
  const effectiveIsCorrect = isSubmitted ? resultState?.isCorrect : trainingFeedback?.isCorrect;
  const effectiveCorrectIdx = isSubmitted
    ? reviewState?.correctMcqChoiceIndex
    : trainingFeedback?.correctMcqChoiceIndex;
  const showInstantResult = isSubmitted || (isTrainingMode && isQuestionLocked && Boolean(trainingFeedback));

  const borderClass = !showInstantResult
    ? "border-[var(--border-hairline)]"
    : resultState?.pendingTeacherReview
      ? "border-2 border-amber-400 bg-amber-50/20 dark:bg-amber-950/15"
      : effectiveIsCorrect
        ? "border-2 border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/15"
        : "border-2 border-rose-500 bg-rose-50/20 dark:bg-rose-950/15";

  const figureAspect = question.attachedGeometryFigure
    ? computeFigureAspectFromVertices(question.attachedGeometryFigure.vertices)
    : 1.45;
  const cardWidthPx = 340;
  const cardHeightPx = Math.max(175, Math.min(255, Math.round(cardWidthPx / figureAspect)));
  const modalWidthPx = 360;
  const modalHeightPx = Math.max(195, Math.min(285, Math.round(modalWidthPx / figureAspect)));

  const renderSvgBox = (widthPx: number, heightPx: number) =>
    hasSvgSource
      ? renderQuestionFigureSvg(question, { widthPx, heightPx, numeralMode, notationLanguage, backgroundColorHex: "#FFFFFF", strokeColorHex: "#182644", accentColorHex: "#C68B2C" })
      : null;
  const cardSvg = renderSvgBox(cardWidthPx, cardHeightPx);
  const modalSvg = renderSvgBox(modalWidthPx, modalHeightPx);

  return (
    <div key={question.questionId} className={`exam-pop p-5 rounded-3xl bg-[var(--bg-surface)] border ${borderClass} shadow-[var(--shadow-card)] space-y-4`}>
      <div className="flex items-center justify-between gap-2 text-xs font-black">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] text-[var(--brand-primary)]">
            السؤال {question.displayOrderNumber}
          </span>
          {showInstantResult && (
            <span
              className={`px-2.5 py-1 rounded-xl ${
                resultState?.pendingTeacherReview
                  ? "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200"
                  : effectiveIsCorrect
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"
                    : "bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200"
              }`}
            >
              {resultState?.pendingTeacherReview
                ? "⏳ بانتظار تصحيح المعلم"
                : effectiveIsCorrect
                  ? "✓ إجابة صحيحة"
                  : "✗ إجابة خاطئة"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-400">{question.allocatedMarks} درجات</span>
          {!isReadOnly && (
            <button
              type="button"
              onClick={onToggleFlag}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-black border cursor-pointer transition ${
                isFlagged
                  ? "bg-amber-100 border-amber-400 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
                  : "bg-slate-50 border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300"
              }`}
            >
              🚩 {isFlagged ? "معلّم للمراجعة" : "علّم للمراجعة"}
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <div className={`space-y-2 ${promptFontClass} font-bold text-slate-900 dark:text-slate-100`}>
          <SafeKaTeXBiDiMathRenderer text={question.promptArabic} numeralMode={numeralMode} notationLanguage={notationLanguage} />
          {(question.givenDataArabic?.length || question.requiredToProveOrFindArabic) && (
            <QuestionGivenRequiredBadges
              givenDataAr={question.givenDataArabic?.join(" ، ")}
              requiredToFindAr={question.requiredToProveOrFindArabic}
              primaryHex="#182644"
              secondaryHex="#C68B2C"
              softSurfaceHex="#FFFFFF"
              solvedBorderHex="#E2D9C8"
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
            />
          )}
        </div>
        {hasFigure && (
          <ExamQuestionFigurePanel
            questionNumber={question.displayOrderNumber}
            cardSvg={cardSvg}
            modalSvg={modalSvg}
            imageUrl={question.imageUrl}
          />
        )}
      </div>

      {isMcq && question.mcqChoicesArabic ? (
        <div className={`grid ${resolveMobileExamMcqGridClass(question.mcqChoicesArabic)}`}>
          {question.mcqChoicesArabic.map((choice, cIdx) => {
            const isPicked = pickedChoice === cIdx;
            const isCorrectChoice = showInstantResult && effectiveCorrectIdx === cIdx;
            const isWrongPicked = showInstantResult && isPicked && !effectiveIsCorrect;

            let btnStyle = "border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-slate-800 dark:text-slate-200";
            if (!showInstantResult && isPicked) {
              btnStyle = "border-[var(--brand-gold)]/45 bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] ring-2 ring-[var(--brand-gold)]/55 scale-[1.02] shadow-md";
            } else if (isCorrectChoice) {
              btnStyle = "border-emerald-600 bg-emerald-600 text-white shadow-md";
            } else if (isWrongPicked) {
              btnStyle = "border-rose-600 bg-rose-600 text-white exam-shake shadow-md";
            }

            return (
              <button
                key={cIdx}
                type="button"
                disabled={isReadOnly}
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(15);
                  onChangeAnswer({ choiceIndex: cIdx });
                }}
                className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-black transition-all flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${btnStyle}`}
              >
                <span data-no-math-wrap="true" className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="w-6 h-6 rounded-lg bg-black/10 flex items-center justify-center text-[11px] shrink-0">
                    {ARABIC_CHOICE_LETTERS[cIdx] ?? cIdx + 1}
                  </span>
                  <div className="min-w-0 flex-1 text-right break-words leading-snug">
                    <SafeKaTeXBiDiMathRenderer text={choice} numeralMode={numeralMode} notationLanguage={notationLanguage} />
                  </div>
                </span>
                {isCorrectChoice && <span>✓</span>}
                {isWrongPicked && <span>✗</span>}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {question.blankStudentAxisSvgMarkup && (
            <div className="mx-auto max-w-[300px] p-2 rounded-2xl bg-white border border-slate-200 flex justify-center" dangerouslySetInnerHTML={{ __html: question.blankStudentAxisSvgMarkup }} />
          )}
          {isEssayPhoto && (
            <StudentProofPhotoCaptureBox
              imageDataUrl={answer?.proofImageDataUrl}
              rotationDeg={answer?.proofImageRotationDeg}
              deletedAfterGrading={answer?.proofImageDeletedAfterGrading}
              isSubmitted={isReadOnly}
              onUpdatePhoto={(photoPatch) => onChangeAnswer(photoPatch)}
            />
          )}
          <input
            ref={shortAnswerInputRef}
            type="text"
            disabled={isReadOnly}
            value={textVal}
            onChange={(e) => onChangeAnswer({ text: e.target.value })}
            placeholder={
              isEssayPhoto
                ? "اكتب ملاحظة أو الناتج النهائي (اختياري مع صورة الحل)..."
                : "اكتب الناتج النهائي أو الإجابة القصيرة هنا..."
            }
            className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-[var(--brand-gold)]/45 disabled:opacity-80"
          />
          {!isReadOnly && (question.attachedGeometryFigure?.coordinateGrid?.enabled || question.graphSpec || question.blankStudentAxisSvgMarkup) && (
            <ExamCoordinateAnswerDrawer
              quadrantMode={question.attachedGeometryFigure?.coordinateGrid?.quadrantMode}
              notationLanguage={notationLanguage}
              numeralMode={numeralMode}
              onInsertAnswerText={(coords) => onChangeAnswer({ text: (textVal ? `${textVal} ` : "") + coords })}
            />
          )}
          {!isReadOnly && shouldOpenInteractiveNumberLinePad(question.promptArabic) && (
            <ExamNumberLineAnswerDrawer
              promptArabic={question.promptArabic}
              numeralMode={numeralMode}
              defaultOpen={true}
              onInsertAnswerText={(val) => onChangeAnswer({ text: (textVal ? `${textVal} ` : "") + val })}
            />
          )}
          {!isReadOnly && (
            <StudentVirtualMathKeypad
              currentValue={textVal}
              notationLanguage={notationLanguage}
              numeralMode={numeralMode}
              onInsertSymbol={(sym) => {
                const inputEl = shortAnswerInputRef.current;
                const isPair = sym === "{}" || sym === "[]" || sym === "()" || sym === "][";
                if (inputEl && typeof inputEl.selectionStart === "number" && typeof inputEl.selectionEnd === "number") {
                  const start = inputEl.selectionStart;
                  const end = inputEl.selectionEnd;
                  const next = textVal.slice(0, start) + sym + textVal.slice(end);
                  onChangeAnswer({ text: next });
                  const nextCaret = isPair ? start + 1 : start + sym.length;
                  window.requestAnimationFrame(() => {
                    inputEl.focus();
                    inputEl.setSelectionRange(nextCaret, nextCaret);
                  });
                } else {
                  const next = textVal + sym;
                  onChangeAnswer({ text: next });
                  if (isPair && inputEl) {
                    const nextCaret = textVal.length + 1;
                    window.requestAnimationFrame(() => {
                      inputEl.focus();
                      inputEl.setSelectionRange(nextCaret, nextCaret);
                    });
                  }
                }
              }}
              onBackspace={() => onChangeAnswer({ text: textVal.slice(0, -1) })}
              onClear={() => onChangeAnswer({ text: "" })}
            />
          )}
        </div>
      )}

      <ExamQuestionTrainingFeedbackBox
        isTrainingMode={isTrainingMode}
        isQuestionLocked={isQuestionLocked}
        isSubmitted={isSubmitted}
        hasAnswer={hasAnswer}
        isCheckingTrainingAnswer={isCheckingTrainingAnswer}
        trainingFeedback={trainingFeedback}
        resultState={resultState}
        reviewState={reviewState}
        numeralMode={numeralMode}
        notationLanguage={notationLanguage}
        onConfirmTrainingAnswer={onConfirmTrainingAnswer}
      />
    </div>
  );
}
