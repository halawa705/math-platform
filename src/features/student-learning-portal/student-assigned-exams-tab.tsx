"use client";

/**
 * @file student-assigned-exams-tab.tsx
 * @description تبويب الاختبارات الإلكترونية للطالب + تجربة المعلم:
 * - اختيار الوضع قبل البدء («وضع الاختبار» أو «وضع التدريب باتجاه واحد»).
 * - تمييز أرقام الأسئلة المحلولة باللون الأخضر وغير المحلولة بالباهت.
 * - المحاولة الرسمية الأولى فقط + إعادة التدريب المؤقتة بلا تخزين، والعدّاد الوامض للصلاحية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 295 سطراً).
 */

import { useEffect, useState } from "react";
import {
  PUBLISHED_EXAMS_UPDATED_EVENT,
  loadActiveExamsForGradeSSOT,
  loadAllPublishedExamsSSOT,
  refreshPublishedExamsFromSupabaseSSOT,
  type PublishedOnlineExam,
} from "@/features/electronic-exams-hub/published-online-exams-store";
import {
  EXAM_SUBMISSIONS_UPDATED_EVENT,
  findStudentSubmissionForExamSSOT,
  refreshExamSubmissionsFromSupabaseSSOT,
} from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";
import { IDENTITY_UPDATED_EVENT_NAME } from "@/core/ssot/teacher-identity-ssot";
import { useExamSession } from "./exam-session/use-exam-session";
import ExamModeSelectionGate from "./exam-session/exam-mode-selection-gate";
import ExamTopProgressBar from "./exam-session/exam-top-progress-bar";
import ExamQuestionNavigationPills from "./exam-session/exam-question-navigation-pills";
import ExamSessionFooterControls from "./exam-session/exam-session-footer-controls";
import ExamQuestionCard from "./exam-session/exam-question-card";
import ExamResultScreen from "./exam-session/exam-result-screen";
import ExamNetworkStatusBanner from "./exam-session/exam-network-status-banner";
import PostExamReviewFilterBar, {
  computePostExamReviewCounts,
  doesQuestionMatchReviewFilter,
  type ExamPostReviewFilterKind,
} from "./exam-session/post-exam-review-filter-bar";

export const MODULE_ID_STUDENT_ASSIGNED_EXAMS_TAB = "student_assigned_exams_tab" as const;

export interface StudentAssignedExamsTabProps {
  readonly studentCode?: string;
  readonly studentNameAr?: string;
  readonly gradeId?: string;
  readonly initialExamId?: string;
  readonly isTeacherPreview?: boolean;
  readonly onExamSubmitted?: () => void;
}

export default function StudentAssignedExamsTab({
  studentCode,
  studentNameAr = "",
  gradeId = "",
  initialExamId = "",
  isTeacherPreview = false,
  onExamSubmitted,
}: StudentAssignedExamsTabProps) {
  const [activeExams, setActiveExams] = useState<readonly PublishedOnlineExam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>(initialExamId);
  const [archivedLinkNotice, setArchivedLinkNotice] = useState<boolean>(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<ExamPostReviewFilterKind>("all");
  useEffect(() => { if (initialExamId) setSelectedExamId(initialExamId); }, [initialExamId]);
  useEffect(() => {
    const syncLocal = () => {
      const allExams = loadAllPublishedExamsSSOT();
      const baseActive = isTeacherPreview
        ? allExams.filter((e) => !gradeId || e.gradeId === gradeId || e.examId === initialExamId)
        : gradeId ? loadActiveExamsForGradeSSOT(gradeId) : [];
      const submittedArchivedTarget =
        !isTeacherPreview &&
        initialExamId &&
        studentCode &&
        !baseActive.some((e) => e.examId === initialExamId) &&
        findStudentSubmissionForExamSSOT(initialExamId, studentCode)
          ? allExams.find((e) => e.examId === initialExamId)
          : undefined;
      const list = submittedArchivedTarget ? [submittedArchivedTarget, ...baseActive] : baseActive;
      setActiveExams(list);
      setArchivedLinkNotice(Boolean(!isTeacherPreview && initialExamId && !list.some((e) => e.examId === initialExamId) && allExams.some((e) => e.examId === initialExamId)));
      setSelectedExamId((prev) => (initialExamId && list.some((e) => e.examId === initialExamId) ? initialExamId : list.some((e) => e.examId === prev) ? prev : list[0]?.examId || ""));
    };
    syncLocal();
    void refreshPublishedExamsFromSupabaseSSOT(isTeacherPreview ? undefined : gradeId || undefined);
    void refreshExamSubmissionsFromSupabaseSSOT(isTeacherPreview ? undefined : { gradeId: gradeId || undefined, studentCode });
    window.addEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, syncLocal);
    window.addEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, syncLocal);
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, syncLocal);
    window.addEventListener("storage", syncLocal);
    return () => {
      window.removeEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, syncLocal);
      window.removeEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, syncLocal);
      window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, syncLocal);
      window.removeEventListener("storage", syncLocal);
    };
  }, [gradeId, initialExamId, isTeacherPreview, studentCode]);

  const exam = activeExams.find((e) => e.examId === selectedExamId) || activeExams[0] || null;
  useEffect(() => { setCurrentIdx(0); setConfirmOpen(false); setReviewFilter("all"); }, [exam?.examId]);

  const session = useExamSession({
    exam,
    studentCode,
    studentNameAr: studentNameAr || (isTeacherPreview ? "تجربة المعلم" : ""),
    isTeacherPreview,
    onExamSubmitted,
  });

  if (!exam || exam.questions.length === 0) {
    return (
      <div className="space-y-3">
        {archivedLinkNotice && (
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs font-black text-amber-900 dark:text-amber-200">
            🗄️ انتهت مدة صلاحية هذا الاختبار وتمت أرشفته تلقائياً — لا يمكن الدخول إليه الآن.
          </div>
        )}
        <div className="p-10 rounded-3xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-strong)] text-center space-y-1.5">
          <div className="text-3xl">🎯</div>
          <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">لا يوجد اختبار نشط لهذا الصف الآن</h3>
          <p className="text-xs font-bold text-slate-500">سيظهر الاختبار هنا فور نشره من المعلم.</p>
        </div>
      </div>
    );
  }

  const submitted = session.resultPct !== null;
  const totalQ = exam.questions.length;
  const safeIdx = Math.min(currentIdx, totalQ - 1);
  const currentQ = exam.questions[safeIdx];
  const answeredCount = exam.questions.filter((q) => {
    const a = session.answers[q.questionId];
    return a && (a.choiceIndex !== undefined || Boolean(a.text?.trim()) || Boolean(a.proofImageDataUrl));
  }).length;
  const reviewCounts = submitted ? computePostExamReviewCounts(exam.questions, session.resultItems) : null;
  const isTraining = session.lockedMode === "training";
  const isCurrentLocked = Boolean(currentQ && session.lockedQuestionIds.includes(currentQ.questionId));

  const handleSelectReviewFilter = (nextFilter: ExamPostReviewFilterKind) => {
    setReviewFilter(nextFilter);
    const firstMatchIdx = exam.questions.findIndex((q) =>
      doesQuestionMatchReviewFilter(session.resultItems.find((r) => r.questionId === q.questionId), nextFilter)
    );
    if (firstMatchIdx >= 0) setCurrentIdx(firstMatchIdx);
  };

  const handleSelectNavIndex = (targetIdx: number) => {
    if (!submitted && isTraining) {
      const hasUnlockedEarlier = exam.questions
        .slice(0, targetIdx)
        .some((q) => !session.lockedQuestionIds.includes(q.questionId));
      if (hasUnlockedEarlier) return;
    }
    setCurrentIdx(targetIdx);
  };

  return (
    <div className="space-y-4">
      {archivedLinkNotice && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs font-black text-amber-900 dark:text-amber-200">
          🗄️ انتهت مدة صلاحية الاختبار المطلوب وتمت أرشفته تلقائياً — تم تحويلك للاختبارات النشطة المتاحة.
        </div>
      )}
      {activeExams.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {activeExams.map((e) => (
            <button
              key={e.examId}
              type="button"
              onClick={() => setSelectedExamId(e.examId)}
              className={`min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-black whitespace-nowrap cursor-pointer transition ${
                exam.examId === e.examId
                  ? "bg-[var(--hero-bg)] text-white  shadow-xs"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)]"
              }`}
            >
              🎯 {e.titleAr} {e.status === "archived" ? "(مؤرشف)" : ""}
            </button>
          ))}
        </div>
      )}

      {session.errorMsg && (
        <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-black text-rose-800 dark:text-rose-200">⚠️ {session.errorMsg}</div>
      )}
      {!submitted && <ExamNetworkStatusBanner />}

      {!isTeacherPreview && !submitted && session.needsModeSelection ? (
        <ExamModeSelectionGate
          examTitleAr={exam.titleAr}
          questionsCount={totalQ}
          durationMinutes={exam.durationMinutes || 60}
          expiresAtIso={exam.expiresAtIso}
          startingMode={session.startingMode}
          onSelectMode={(mode) => void session.startExamWithMode(mode)}
        />
      ) : (
        <>
          <ExamTopProgressBar
            examTitleAr={exam.titleAr}
            currentIndex={safeIdx}
            totalQuestions={totalQ}
            answeredCount={answeredCount}
            remainingSeconds={session.remainingSeconds}
            isSubmitted={submitted}
            durationMinutes={exam.durationMinutes || 60}
            expiresAtIso={exam.expiresAtIso}
            isEphemeralPractice={session.isEphemeralPracticeMode}
          />

          {session.isEphemeralPracticeMode && (
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs font-black text-amber-950 dark:text-amber-200">
              <span>🔄 وضع التدريب المؤقت: لن تُحفظ هذه المحاولة ولن تتغير درجتك الرسمية ({session.officialResultPct ?? 0}٪).</span>
              <button type="button" onClick={() => void session.exitEphemeralPracticeRetry()} className="px-3 py-1.5 rounded-xl bg-amber-900 text-white cursor-pointer">
                العودة لنتيجتي الرسمية
              </button>
            </div>
          )}

          {session.autoSubmittedFromDraftNotice && (
            <div className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/45 text-xs font-black text-[var(--brand-primary)]">
              🛡️ تم انتهاء الوقت أو انقطاع الاتصال، وحُفظت إجاباتك من آخر مسودة آمنة وتصحيحها تلقائياً دون فقدان مجهودك.
            </div>
          )}

          {isTeacherPreview && (
            <div className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] dark:bg-slate-900 border border-[var(--brand-gold)]/45 flex flex-wrap items-center justify-between gap-2 text-xs font-black text-[var(--brand-primary)]">
              <span>🧑‍🎓 وضع تجربة المعلم: يمكنك حل الأسئلة وتجربة التصحيح التلقائي والحلول كما يراها الطالب تماماً.</span>
              {submitted ? (
                <button type="button" onClick={session.resetSimulation} className="px-3.5 py-1.5 rounded-xl bg-[var(--hero-bg)] text-[var(--hero-fg)] text-xs font-black cursor-pointer">
                  🔄 إعادة تجربة الحل من جديد
                </button>
              ) : (
                <button type="button" onClick={() => setConfirmOpen(true)} className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer">
                  ✓ تسليم وتجربة التصحيح الآن ({answeredCount}/{totalQ})
                </button>
              )}
            </div>
          )}

          {!submitted && !session.isEphemeralPracticeMode && session.lastDraftSavedAtIso && (
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 px-2">
              💾 تم الحفظ التلقائي للمسودة (الساعة {new Date(session.lastDraftSavedAtIso).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })})
            </div>
          )}

          {submitted && session.resultPct !== null && (
            <div className="space-y-3">
              <ExamResultScreen
                studentNameAr={studentNameAr || "تجربة المعلم"}
                examTitleAr={session.isEphemeralPracticeMode ? `${exam.titleAr} (تدريب مؤقت)` : exam.titleAr}
                percentageScore={session.resultPct}
              />
              {!isTeacherPreview && (
                <button
                  type="button"
                  onClick={session.startEphemeralPracticeRetry}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--hero-bg)] hover:bg-[var(--hero-bg)] dark:bg-[var(--brand-gold)] text-[var(--hero-fg)] dark:text-[var(--brand-gold-fg)] text-xs sm:text-sm font-black shadow-sm cursor-pointer"
                >
                  🔄 تدريب إضافي على نفس الاختبار (لا يغيّر درجتك الرسمية {session.officialResultPct ?? session.resultPct}٪ ولا يُحفظ)
                </button>
              )}
            </div>
          )}

          {submitted && reviewCounts && (
            <PostExamReviewFilterBar counts={reviewCounts} activeFilter={reviewFilter} onSelectFilter={handleSelectReviewFilter} />
          )}

          <ExamQuestionNavigationPills
            questions={exam.questions}
            answers={session.answers}
            flaggedIds={session.flaggedIds}
            lockedMode={session.lockedMode}
            lockedQuestionIds={session.lockedQuestionIds}
            lockedFeedbackByQuestion={session.lockedFeedbackByQuestion}
            currentIdx={safeIdx}
            isSubmitted={submitted}
            resultItems={session.resultItems}
            reviewFilter={reviewFilter}
            onSelectIndex={handleSelectNavIndex}
          />

          {currentQ && (
            <ExamQuestionCard
              question={currentQ}
              answer={session.answers[currentQ.questionId]}
              isFlagged={Boolean(session.flaggedIds[currentQ.questionId])}
              isSubmitted={submitted}
              isTrainingMode={isTraining}
              isQuestionLocked={isCurrentLocked}
              isCheckingTrainingAnswer={session.checkingQuestionId === currentQ.questionId}
              trainingFeedback={session.lockedFeedbackByQuestion[currentQ.questionId]}
              resultState={session.resultItems.find((r) => r.questionId === currentQ.questionId)}
              reviewState={session.reviewList?.find((r) => r.questionId === currentQ.questionId)}
              onChangeAnswer={(patch) => session.updateAnswer(currentQ.questionId, patch)}
              onToggleFlag={() => session.toggleFlag(currentQ.questionId)}
              onConfirmTrainingAnswer={() => void session.confirmTrainingQuestion(currentQ.questionId)}
            />
          )}

          <ExamSessionFooterControls
            safeIdx={safeIdx}
            totalQ={totalQ}
            answeredCount={answeredCount}
            isSubmitted={submitted}
            isTraining={isTraining}
            isCurrentLocked={isCurrentLocked}
            isEphemeralPracticeMode={session.isEphemeralPracticeMode}
            isTeacherPreview={isTeacherPreview}
            confirmOpen={confirmOpen}
            submitting={session.submitting}
            onPrev={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            onNext={() => setCurrentIdx((i) => Math.min(totalQ - 1, i + 1))}
            onOpenConfirm={() => setConfirmOpen(true)}
            onCloseConfirm={() => setConfirmOpen(false)}
            onConfirmSubmit={() => void session.submitExam()}
          />
        </>
      )}
    </div>
  );
}
