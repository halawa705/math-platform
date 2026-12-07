"use client";

/**
 * @file studio-exam-questions-inspector-card.tsx
 * @description بطاقة معاينة وتدقيق وتعديل أسئلة الاختبار المستخرجة في استوديو التوليد قبل الطباعة أو النشر الإلكتروني.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 290 سطراً).
 */

import { useEffect, useState } from "react";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";
import StudioExamQuestionsShuffleBar from "./studio-exam-questions-shuffle-bar";
import StudioQuestionSolutionLinesController from "./studio-question-solution-lines-controller";
import StudioQuestionGeometryLiveEditor from "./studio-question-geometry-live-editor";
import {
  shuffleAllMcqChoicesInQuestions,
  shuffleBothQuestionsAndChoices,
  shuffleExamQuestionsByKind,
  shuffleSingleQuestionMcqChoices,
} from "@math-pdf-core/utils/exam-questions-shuffler";

export const MODULE_ID_STUDIO_EXAM_QUESTIONS_INSPECTOR_CARD =
  "studio_exam_questions_inspector_card" as const;

const CHOICE_LABELS = ["أ", "ب", "جـ", "د"] as const;

export interface StudioExamQuestionsInspectorCardProps {
  readonly questions: readonly QuestionAssessmentIR[];
  readonly gradeId?: string;
  readonly focusedQuestionId?: string | null;
  readonly focusNonce?: number;
  readonly onChangeQuestions: (next: readonly QuestionAssessmentIR[]) => void;
}

export default function StudioExamQuestionsInspectorCard({
  questions,
  gradeId,
  focusedQuestionId,
  focusNonce,
  onChangeQuestions,
}: StudioExamQuestionsInspectorCardProps) {
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (!focusedQuestionId) return;
    setEditingId(focusedQuestionId);
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`exam-inspector-q-${focusedQuestionId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [focusedQuestionId, focusNonce]);

  if (questions.length === 0) return null;

  const mcqCount = questions.filter((q) => q.patternKind === "mcq").length;
  const otherCount = questions.length - mcqCount;
  const totalMarks = questions.reduce((sum, q) => sum + (q.allocatedMarks || 1), 0);
  const summaryAr = `${questions.length} سؤال (${mcqCount} اختر${otherCount > 0 ? ` • ${otherCount} مقالي/قصير` : ""}) • ${totalMarks} درجة`;

  const updateQuestion = (questionId: string, patch: Partial<QuestionAssessmentIR>) => {
    onChangeQuestions(questions.map((q) => (q.questionId === questionId ? { ...q, ...patch } : q)));
  };

  const deleteQuestion = (questionId: string) => {
    onChangeQuestions(
      questions.filter((q) => q.questionId !== questionId).map((q, idx) => ({ ...q, displayOrderNumber: idx + 1 }))
    );
  };

  return (
    <StudioCollapsibleSectionCard icon="eye" titleAr="معاينة وتعديل الأسئلة المستخرجة" summaryAr={summaryAr} defaultOpen>
      <div className="space-y-2.5 pt-2 max-h-[560px] overflow-y-auto pr-1">
        <StudioExamQuestionsShuffleBar
          mcqCount={mcqCount}
          onShuffleQuestionsOrder={() => onChangeQuestions(shuffleExamQuestionsByKind(questions))}
          onShuffleMcqChoices={() => onChangeQuestions(shuffleAllMcqChoicesInQuestions(questions))}
          onShuffleBoth={() => onChangeQuestions(shuffleBothQuestionsAndChoices(questions))}
        />

        {questions.map((q, idx) => {
          const isEditing = editingId === q.questionId;
          const choices = q.mcqChoicesArabic ?? ["", "", "", ""];

          return (
            <div
              key={q.questionId}
              id={`exam-inspector-q-${q.questionId}`}
              className={`p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-2 ${isEditing ? "ring-2 ring-[var(--brand-gold)]/55 border-[var(--brand-gold)]/45" : ""}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-black">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[var(--hero-bg)] text-[var(--hero-fg)]">س{idx + 1}</span>
                  <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px]">
                    {q.patternKind === "mcq" ? "اختر من متعدد" : "إجابة قصيرة / مقالي"}
                  </span>
                  <span className="text-[11px] text-[var(--brand-gold)]">({q.allocatedMarks} درجة)</span>
                  {q.lessonTitleArabic && (
                    <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] text-[var(--brand-primary)] text-[10px]">
                      {q.lessonTitleArabic}
                    </span>
                  )}
                  {q.authenticCitation?.governorateNameArabic && (
                    <span className="px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300 text-[10px]">
                      📍 {q.authenticCitation.governorateNameArabic}
                    </span>
                  )}
                  {q.isFigureLocked && (
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[10px]">
                      🔒 رسم مقفول
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {q.patternKind === "mcq" && q.mcqChoicesArabic && (
                    <button
                      type="button"
                      onClick={() => updateQuestion(q.questionId, shuffleSingleQuestionMcqChoices(q))}
                      className="px-2 py-1 rounded-lg bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] border border-[var(--brand-gold)]/45 text-[11px] font-black text-[var(--brand-primary)] cursor-pointer"
                    >
                      🎲 خلط الخيارات
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingId(isEditing ? null : q.questionId)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-black text-[var(--brand-primary)] cursor-pointer"
                  >
                    {isEditing ? "✓ تم" : "✏️ تعديل"}
                  </button>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteQuestion(q.questionId)}
                      className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[11px] font-black cursor-pointer"
                    >
                      🗑️
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <label className="block space-y-1">
                    <span className="font-bold text-slate-500">نص السؤال:</span>
                    <textarea
                      rows={2}
                      value={q.promptArabic}
                      onChange={(e) => updateQuestion(q.questionId, { promptArabic: e.target.value })}
                      className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                    />
                  </label>

                  <StudioQuestionGeometryLiveEditor
                    question={q}
                    gradeId={gradeId}
                    onApplyDiagramPatch={(patch) => updateQuestion(q.questionId, patch)}
                  />

                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-500">الدرجة:</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={q.allocatedMarks}
                      onChange={(e) => updateQuestion(q.questionId, { allocatedMarks: Math.max(1, Number(e.target.value) || 1) })}
                      className="w-20 p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-black text-center"
                    />
                  </div>

                  {q.patternKind === "mcq" && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-500 block">البدائل (اضغط على الحرف لتحديده كإجابة صحيحة ✓):</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {([0, 1, 2, 3] as const).map((cIdx) => {
                          const isCorrect = q.correctMcqChoiceIndex === cIdx;
                          return (
                            <div key={cIdx} className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateQuestion(q.questionId, { correctMcqChoiceIndex: cIdx })}
                                className={`min-w-[34px] h-8 rounded-lg font-black text-xs cursor-pointer ${isCorrect ? "bg-emerald-600 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"}`}
                              >
                                {CHOICE_LABELS[cIdx]} {isCorrect ? "✓" : ""}
                              </button>
                              <input
                                type="text"
                                value={choices[cIdx] || ""}
                                onChange={(e) => {
                                  const next: [string, string, string, string] = [choices[0] || "", choices[1] || "", choices[2] || "", choices[3] || ""];
                                  next[cIdx] = e.target.value;
                                  updateQuestion(q.questionId, { mcqChoicesArabic: next });
                                }}
                                className="flex-1 p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <label className="block space-y-1">
                    <span className="font-bold text-slate-500">خطوات الحل / الشرح:</span>
                    <input
                      type="text"
                      value={q.modelSolutionStepsArabic.join(" | ")}
                      onChange={(e) =>
                        updateQuestion(q.questionId, {
                          modelSolutionStepsArabic: e.target.value.split("|").map((s) => s.trim()).filter(Boolean),
                          finalCanonicalAnswerArabic: e.target.value.trim(),
                        })
                      }
                      className="w-full p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                    />
                  </label>

                  {q.patternKind !== "mcq" && (
                    <StudioQuestionSolutionLinesController
                      answerLinesCount={q.answerLinesCount ?? 0}
                      hasDottedDivider={q.hasDottedDivider !== false}
                      onChangeLinesCount={(cnt) => updateQuestion(q.questionId, { answerLinesCount: cnt, hasCustomAnswerLines: true })}
                      onChangeHasDottedDivider={(hasDiv) => updateQuestion(q.questionId, { hasDottedDivider: hasDiv })}
                    />
                  )}
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="font-extrabold text-slate-900 dark:text-slate-100 leading-relaxed">
                    <SafeKaTeXBiDiMathRenderer text={q.promptArabic} numeralMode={q.numeralMode ?? "western"} notationLanguage={q.notationLanguage ?? "english"} />
                  </div>

                  {(q.attachedGeometryFigure || q.graphSpec || q.rawSvgMarkup) && (
                    <div className="my-1.5 p-2 rounded-xl bg-white text-slate-900 border-2 border-slate-200 dark:border-[var(--brand-gold)]/45 shadow-xs flex flex-col items-center justify-center">
                      <div
                        className="max-w-full overflow-x-auto flex justify-center bg-white rounded-lg"
                        dangerouslySetInnerHTML={{
                          __html: renderQuestionFigureSvg(q, { widthPx: 260, heightPx: 170, backgroundColorHex: "#FFFFFF", strokeColorHex: "#0F172A", accentColorHex: "#0D9488", numeralMode: q.numeralMode, notationLanguage: q.notationLanguage }) || "",
                        }}
                      />
                      <span className="text-[10px] text-slate-600 font-bold mt-1">📐 رسم السؤال المعتمد</span>
                    </div>
                  )}

                  {q.patternKind !== "mcq" && (
                    <StudioQuestionSolutionLinesController
                      answerLinesCount={q.answerLinesCount ?? 0}
                      hasDottedDivider={q.hasDottedDivider !== false}
                      onChangeLinesCount={(cnt) => updateQuestion(q.questionId, { answerLinesCount: cnt, hasCustomAnswerLines: true })}
                      onChangeHasDottedDivider={(hasDiv) => updateQuestion(q.questionId, { hasDottedDivider: hasDiv })}
                    />
                  )}

                  {q.mcqChoicesArabic && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {q.mcqChoicesArabic.map((ch, cIdx) => {
                        const isCorrect = q.correctMcqChoiceIndex === cIdx;
                        return (
                          <div
                            key={cIdx}
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 ${
                              isCorrect
                                ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-900 dark:text-emerald-200 font-black"
                                : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            <span className="font-black">({CHOICE_LABELS[cIdx]})</span>
                            <span className="truncate">
                              <SafeKaTeXBiDiMathRenderer text={ch} numeralMode={q.numeralMode ?? "western"} notationLanguage={q.notationLanguage ?? "english"} />
                            </span>
                            {isCorrect && <span className="mr-auto text-emerald-600 font-black">✓</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {q.modelSolutionStepsArabic.length > 0 && (
                    <div className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-slate-800/60 border border-[var(--brand-gold)]/45 dark:border-slate-700 text-[11px] font-bold text-[var(--brand-gold)]">
                      <span className="font-black ml-1">💡 الحل:</span>
                      <SafeKaTeXBiDiMathRenderer text={q.modelSolutionStepsArabic.join(" ⇐ ")} numeralMode={q.numeralMode ?? "western"} notationLanguage={q.notationLanguage ?? "english"} />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </StudioCollapsibleSectionCard>
  );
}
