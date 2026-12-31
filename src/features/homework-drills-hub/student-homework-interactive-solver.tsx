"use client";

/**
 * @file student-homework-interactive-solver.tsx
 * @description حلال الواجب التفاعلي للطالب أونلاين (Mobile-First):
 * يعرض الواجب المنشور من المعلم مع بيانات (الصف -> الوحدة -> الدرس)، الشكل الهندسي المتجهي SVG،
 * لوحة الرموز الرياضية الافتراضية للهاتف، والتصحيح التلقائي الفوري لكل سؤال.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 180 سطراً).
 */

import { useState, useEffect } from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import StudentNumberedSolutionStepsList from "@/components/global-ui/student-numbered-solution-steps-list";
import StudentVirtualMathKeypad from "@/features/electronic-exams-hub/student-virtual-math-keypad";
import ExamCoordinateAnswerDrawer from "@/features/student-learning-portal/exam-session/exam-coordinate-answer-drawer";
import ExamNumberLineAnswerDrawer from "@/features/student-learning-portal/exam-session/exam-number-line-answer-drawer";
import { shouldOpenInteractiveNumberLinePad } from "@/features/electronic-exams-hub/number-line-prompt-range-inferrer";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import { computeFigureAspectFromVertices } from "@math-pdf-core/pdf-layout-engine/question-figure-box-size";
import { SolutionCartesianGraphBox } from "@math-pdf-core/pdf-layout-engine/solution-cartesian-graph-box";
import {
  loadActiveOnlineHomeworkAssignment,
  gradeStudentHomeworkAnswer,
  type PublishedOnlineHomeworkAssignment,
} from "./homework-auto-grading-engine";
import { IDENTITY_UPDATED_EVENT_NAME } from "@/core/ssot/teacher-identity-ssot";

export const MODULE_ID_STUDENT_HOMEWORK_INTERACTIVE_SOLVER = "student_homework_interactive_solver" as const;

export interface StudentHomeworkInteractiveSolverProps {
  readonly gradeId?: string;
  readonly initialHomeworkId?: string;
}

export default function StudentHomeworkInteractiveSolver({
  gradeId,
  initialHomeworkId,
}: StudentHomeworkInteractiveSolverProps = {}) {
  const [assignment, setAssignment] = useState<PublishedOnlineHomeworkAssignment | null>(null);
  const [mcqSelections, setMcqSelections] = useState<Record<string, number>>({});
  const [writtenAnswers, setWrittenAnswers] = useState<Record<string, string>>({});
  const [activeKeypadQId, setActiveKeypadQId] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);

  useEffect(() => {
    const syncHomework = () => {
      setAssignment(loadActiveOnlineHomeworkAssignment(gradeId, undefined, initialHomeworkId));
    };
    syncHomework();
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, syncHomework);
    window.addEventListener("storage", syncHomework);
    return () => {
      window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, syncHomework);
      window.removeEventListener("storage", syncHomework);
    };
  }, [gradeId, initialHomeworkId]);

  if (!assignment) {
    return (
      <div className="p-8 rounded-3xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-strong)] text-center space-y-1.5">
        <div className="text-2xl">📝</div>
        <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">لا يوجد واجب منشور حالياً</h3>
        <p className="text-xs font-bold text-slate-500">سيظهر الواجب هنا فور نشره من المعلم.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-gradient-to-l from-[var(--hero-bg)] to-[var(--brand-gold)] text-white shadow-md space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-black text-[var(--hero-muted)]">
          <span>{assignment.gradeNameArabic}</span>
          <span>{assignment.unitTitleArabic}</span>
        </div>
        <h3 className="text-sm sm:text-base font-black">📝 واجب درس: {assignment.lessonTitleArabic}</h3>
      </div>

      {assignment.questions.map((q) => {
        const pickedChoice = mcqSelections[q.questionId];
        const writtenText = writtenAnswers[q.questionId] || "";
        const gradeReport = isSubmitted
          ? gradeStudentHomeworkAnswer({ question: q, selectedChoiceIdx: pickedChoice, writtenStepsText: writtenText })
          : null;
        const aspect = q.attachedGeometryFigure
          ? computeFigureAspectFromVertices(q.attachedGeometryFigure.vertices)
          : 1.45;
        const svgW = 330;
        const svgH = Math.max(170, Math.min(245, Math.round(svgW / aspect)));
        const promptSvg = renderQuestionFigureSvg(q, {
          widthPx: svgW,
          heightPx: svgH,
          numeralMode: q.numeralMode ?? "western",
          notationLanguage: q.notationLanguage ?? "arabic",
          backgroundColorHex: "#FFFFFF",
          strokeColorHex: "#0F172A",
          accentColorHex: "#0D9488",
        });

        return (
          <div key={q.questionId} className="p-4 rounded-2xl platform-card space-y-3">
            <div className="flex items-center justify-between text-xs font-black">
              <span className="px-2.5 py-0.5 rounded-lg bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] text-[var(--brand-primary)]">
                السؤال {q.displayOrderNumber}
              </span>
              <span className="text-slate-400">{q.allocatedMarks} درجات</span>
            </div>

            <div className="space-y-3">
              <div className="text-sm font-bold leading-relaxed">
                <SafeKaTeXBiDiMathRenderer text={q.promptArabic} numeralMode={q.numeralMode} notationLanguage={q.notationLanguage} />
              </div>
              {promptSvg && (
                <div
                  className="w-full max-w-[380px] mx-auto p-2.5 rounded-2xl bg-white border border-slate-200 flex justify-center overflow-hidden [&>svg]:max-w-full [&>svg]:h-auto"
                  dangerouslySetInnerHTML={{ __html: promptSvg }}
                />
              )}
            </div>

            {q.patternKind === "mcq" && q.mcqChoicesArabic ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {q.mcqChoicesArabic.map((choice, cIdx) => {
                  const isSelected = pickedChoice === cIdx;
                  return (
                    <button
                      key={cIdx}
                      type="button"
                      data-no-math-wrap="true"
                      onClick={() => setMcqSelections((prev) => ({ ...prev, [q.questionId]: cIdx }))}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-black transition cursor-pointer ${
                        isSelected ? "border-[var(--brand-gold)]/45 bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] shadow" : "border-[var(--border-hairline)] bg-[var(--bg-surface-muted)]"
                      }`}
                    >
                      <SafeKaTeXBiDiMathRenderer text={choice} numeralMode={q.numeralMode} notationLanguage={q.notationLanguage} />
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <textarea
                  rows={2}
                  value={writtenText}
                  onFocus={() => setActiveKeypadQId(q.questionId)}
                  onChange={(e) => setWrittenAnswers((prev) => ({ ...prev, [q.questionId]: e.target.value }))}
                  placeholder="اكتب خطوات الحل والناتج النهائي هنا..."
                  className="w-full p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs sm:text-sm font-bold"
                />
                {activeKeypadQId === q.questionId && (
                  <StudentVirtualMathKeypad
                    onInsertSymbol={(sym) => setWrittenAnswers((prev) => ({ ...prev, [q.questionId]: (prev[q.questionId] || "") + sym }))}
                    onClear={() => setWrittenAnswers((prev) => ({ ...prev, [q.questionId]: "" }))}
                  />
                )}
                {(q.attachedGeometryFigure?.coordinateGrid?.enabled || /مستوى\s*(?:ال)?إحداثي|شبكة\s*(?:ال)?إحداثيات|عي[ّ]?ن\s*النقط/i.test(q.promptArabic)) && (
                  <ExamCoordinateAnswerDrawer
                    quadrantMode={q.attachedGeometryFigure?.coordinateGrid?.quadrantMode}
                    notationLanguage={q.attachedGeometryFigure?.notationLanguage}
                    numeralMode="western"
                    onInsertAnswerText={(coords) => setWrittenAnswers((prev) => ({ ...prev, [q.questionId]: ((prev[q.questionId] || "").trim() ? `${prev[q.questionId]} ` : "") + coords }))}
                  />
                )}
                {!isSubmitted && shouldOpenInteractiveNumberLinePad(q.promptArabic) && (
                  <ExamNumberLineAnswerDrawer
                    promptArabic={q.promptArabic}
                    numeralMode={q.numeralMode ?? "western"}
                    defaultOpen={true}
                    onInsertAnswerText={(val) =>
                      setWrittenAnswers((prev) => ({
                        ...prev,
                        [q.questionId]: ((prev[q.questionId] || "").trim() ? `${prev[q.questionId]} ` : "") + val,
                      }))
                    }
                  />
                )}
              </div>
            )}

            {gradeReport && (
              <div
                className={`p-3 rounded-xl border text-xs font-bold space-y-2 ${
                  gradeReport.isCorrect
                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 text-emerald-900 dark:text-emerald-200"
                    : "bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-900 dark:text-amber-200"
                }`}
              >
                <div>{gradeReport.feedbackArabic}</div>
                {q.modelSolutionStepsArabic.length > 0 && (
                  <StudentNumberedSolutionStepsList
                    steps={q.modelSolutionStepsArabic}
                    numeralMode={q.numeralMode}
                    notationLanguage={q.notationLanguage}
                  />
                )}
                {(q.solutionGraphSpec || q.solutionRawSvgMarkup) && (
                  <div className="pt-1 flex justify-center">
                    <SolutionCartesianGraphBox
                      solutionGraphSpec={q.solutionGraphSpec}
                      solutionRawSvgMarkup={q.solutionRawSvgMarkup}
                      numeralMode={q.numeralMode}
                      notationLanguage={q.notationLanguage}
                      widthPx={235}
                      heightPx={175}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => setIsSubmitted(true)}
        className="w-full min-h-[48px] py-3 rounded-2xl bg-gradient-to-l from-[var(--hero-bg)] to-[var(--brand-gold)] text-white text-sm font-black shadow-lg cursor-pointer"
      >
        تسليم الواجب التفاعلي وتصحيح الإجابات فوراً ✓
      </button>
    </div>
  );
}
