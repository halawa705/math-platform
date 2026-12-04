"use client";

/**
 * @file studio-printable-questions-visual-editor.tsx
 * @description شاشة معاينة وتعديل شاملة لجميع أسئلة التبويب الحالي (اختبار، نماذج، مذكرة، مراجعة، ورقة عمل)
 * بأسلوب الاختبار الإلكتروني الواضح مع بحث فوري وزر حذف وتعديل مبسط لكل سؤال.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { PrintableMathQuestionItem } from "@/core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@/core/pdf-layout-engine/printable-exam-forms-model";
import type { MathNotationLanguage, NumeralDisplayMode } from "@/core/ssot/numeral-and-unit-ssot";
import SafeKaTeXBiDiMathRenderer from "@/components/global-ui/safe-katex-bidi-math-renderer";
import { EmbeddedGeometrySVGDocker } from "@/core/pdf-layout-engine/embedded-geometry-svg-docker";
import { SolutionCartesianGraphBox } from "@/core/pdf-layout-engine/solution-cartesian-graph-box";
import { renderQuestionFigureSvg } from "@/core/pdf-layout-engine/question-figure-svg-renderer";
import ExamQuestionFigureZoomModal from "@/features/student-learning-portal/exam-session/exam-question-figure-zoom-modal";
import {
  createBlankPrintableQuestionItem,
  movePrintableQuestionInList,
  renumberPrintableQuestionsList,
} from "./studio-printable-questions-list-actions";
import { auditPrintableSheetQualityGate } from "@/core/validation/printable-sheet-quality-gate-auditor";
import StudioQualityGateSummaryCard from "./studio-quality-gate-summary-card";
import StudioSingleQuestionNoLatexEditor from "./studio-single-question-no-latex-editor";

export const MODULE_ID_STUDIO_PRINTABLE_QUESTIONS_VISUAL_EDITOR =
  "studio_printable_questions_visual_editor" as const;

const CHOICE_LETTERS_AR = ["أ", "ب", "جـ", "د"] as const;

export interface StudioPrintableQuestionsVisualEditorProps {
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
  readonly notationLanguage: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
  readonly hasSavedDraft?: boolean;
  readonly initialFocusQuestionId?: string | null;
  readonly initialFocusFormIdx?: number;
  readonly focusNonce?: number;
  readonly onClearDraft?: () => void;
  readonly onUpdateQuestions: (next: readonly PrintableMathQuestionItem[]) => void;
  readonly onUpdateForms: (next: readonly PrintableExamFormGroup[]) => void;
  readonly onGoToPreview: () => void;
  readonly onBackToBuilder: () => void;
}

export default function StudioPrintableQuestionsVisualEditor({
  questions,
  forms,
  notationLanguage,
  numeralMode = "western",
  hasSavedDraft = false,
  initialFocusQuestionId,
  initialFocusFormIdx,
  focusNonce,
  onClearDraft,
  onUpdateQuestions,
  onUpdateForms,
  onGoToPreview,
  onBackToBuilder,
}: StudioPrintableQuestionsVisualEditorProps) {
  const [selectedFormIdx, setSelectedFormIdx] = useState<number>(0);
  const [searchText, setSearchText] = useState<string>("");
  const [kindFilter, setKindFilter] = useState<"all" | "mcq" | "essay">("all");
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [zoomModal, setZoomModal] = useState<{ readonly questionNumber: number; readonly svg: string } | null>(null);

  const jumpAndOpenQuestion = useCallback((questionId: string, formIdx?: number) => {
    if (typeof formIdx === "number") setSelectedFormIdx(formIdx);
    setSearchText("");
    setKindFilter("all");
    setEditingQuestionId(questionId);
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        const el = document.getElementById(`studio-question-card-${questionId}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 90);
    });
  }, []);

  useEffect(() => {
    if (!initialFocusQuestionId) return;
    jumpAndOpenQuestion(initialFocusQuestionId, initialFocusFormIdx);
  }, [initialFocusQuestionId, initialFocusFormIdx, focusNonce, jumpAndOpenQuestion]);

  const qualityReport = useMemo(
    () => auditPrintableSheetQualityGate({ questions, forms }),
    [questions, forms]
  );

  const flaggedByQuestionKey = useMemo(() => {
    const map = new Map<string, (typeof qualityReport.flaggedItems)[number]>();
    for (const item of qualityReport.flaggedItems) {
      map.set(`${item.formIdx ?? 0}_${item.questionId}`, item);
    }
    return map;
  }, [qualityReport]);

  const openZoomModal = (question: PrintableMathQuestionItem, displayNum: number) => {
    const svg = renderQuestionFigureSvg(question, {
      widthPx: 340, heightPx: 230, numeralMode, notationLanguage,
      backgroundColorHex: "#FFFFFF", strokeColorHex: "#0F172A", accentColorHex: "#C81E1E",
    });
    if (svg) setZoomModal({ questionNumber: displayNum, svg });
  };

  const hasForms = Boolean(forms && forms.length > 0);
  const safeFormIdx = hasForms ? Math.min(selectedFormIdx, forms!.length - 1) : 0;
  const activeList: readonly PrintableMathQuestionItem[] = hasForms
    ? forms![safeFormIdx]?.questions ?? []
    : questions ?? [];

  const filteredWithDisplayNum = useMemo(() => {
    const term = searchText.trim().toLowerCase();
    return activeList
      .map((q, idx) => ({ q, displayNum: idx + 1 }))
      .filter(({ q, displayNum }) => {
        if (kindFilter === "mcq" && q.kind !== "mcq") return false;
        if (kindFilter === "essay" && q.kind === "mcq") return false;
        if (!term) return true;
        if (String(displayNum) === term || `س${displayNum}` === term) return true;
        return (
          q.promptAr.toLowerCase().includes(term) ||
          (q.modelAnswerAr || "").toLowerCase().includes(term) ||
          (q.mcqChoicesAr || []).some((c) => c.toLowerCase().includes(term))
        );
      });
  }, [activeList, kindFilter, searchText]);

  const commitListUpdate = (nextRaw: readonly PrintableMathQuestionItem[]) => {
    const renumbered = renumberPrintableQuestionsList(nextRaw);
    if (hasForms) {
      onUpdateForms(forms!.map((f, idx) => (idx === safeFormIdx ? { ...f, questions: renumbered } : f)));
    } else {
      onUpdateQuestions(renumbered);
    }
  };

  const handleSaveQuestion = (updated: PrintableMathQuestionItem) => {
    commitListUpdate(activeList.map((item) => (item.id === updated.id ? updated : item)));
    setEditingQuestionId(null);
  };

  const handleDeleteQuestion = (questionId: string) => {
    commitListUpdate(activeList.filter((item) => item.id !== questionId));
    if (editingQuestionId === questionId) setEditingQuestionId(null);
  };

  const handleAddQuestion = (kind: "mcq" | "essay_algebra") => {
    const branchBadge = activeList[0]?.branchBadgeAr || "الرياضيات";
    const created = createBlankPrintableQuestionItem(kind, activeList.length + 1, branchBadge);
    commitListUpdate([...activeList, created]);
    setSearchText("");
    setKindFilter("all");
    setEditingQuestionId(created.id);
  };

  const handleMoveQuestion = (questionId: string, direction: "up" | "down") => {
    commitListUpdate(movePrintableQuestionInList(activeList, questionId, direction));
  };

  if (activeList.length === 0) {
    return (
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
        <p className="text-sm font-black text-slate-700 dark:text-slate-200">لا توجد أسئلة جاهزة للمعاينة في هذا التبويب بعد.</p>
        <p className="text-xs font-bold text-slate-500">الصق رد الأسئلة في خطوة الإعداد أولاً، ثم افتح المعاينة والتعديل.</p>
        <button type="button" onClick={onBackToBuilder} className="min-h-[44px] px-5 rounded-2xl bg-indigo-900 text-white text-xs font-black cursor-pointer">
          ⚙️ العودة إلى الإعداد وتوليد الأسئلة
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* شريط الإجراءات والبحث العلوي */}
      <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-black text-indigo-950 dark:text-teal-300">👁️ معاينة وتعديل الأسئلة ({activeList.length} سؤال)</span>
            {hasSavedDraft && <span className="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[10px] font-black text-emerald-700 dark:text-emerald-300">💾 محفوظ تلقائياً</span>}
          </div>
          <div className="flex items-center gap-1.5">
            {hasSavedDraft && onClearDraft && <button type="button" onClick={onClearDraft} className="min-h-[40px] px-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-[11px] font-black text-rose-700 dark:text-rose-300 cursor-pointer">مسح المسودة</button>}
            <button type="button" onClick={onBackToBuilder} className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black text-slate-700 dark:text-slate-200 cursor-pointer">⚙️ الإعداد</button>
            <button type="button" onClick={onGoToPreview} className="min-h-[44px] px-4 rounded-xl bg-gradient-to-l from-indigo-900 to-emerald-700 text-white text-xs font-black cursor-pointer shadow-sm">🖨️ طباعة / تصدير PDF</button>
          </div>
        </div>

        {hasForms && forms!.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {forms!.map((f, idx) => (
              <button key={f.formId} type="button" onClick={() => { setSelectedFormIdx(idx); setEditingQuestionId(null); }} className={`min-h-[38px] px-3 rounded-xl text-xs font-black shrink-0 cursor-pointer ${idx === safeFormIdx ? "bg-indigo-900 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`}>
                {f.formTitleAr} ({f.questions.length})
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="ابحث برقم السؤال (مثل 14) أو بأي كلمة من السؤال..."
            className="flex-1 min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-bold"
          />
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {([["all", "الكل"], ["mcq", "اختر"], ["essay", "مقالي"]] as const).map(([val, lbl]) => (
              <button key={val} type="button" onClick={() => setKindFilter(val)} className={`min-h-[42px] px-3 rounded-xl text-xs font-black cursor-pointer shrink-0 ${kindFilter === val ? "bg-teal-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"}`}>
                {lbl}
              </button>
            ))}
            <button type="button" onClick={() => handleAddQuestion("mcq")} className="min-h-[42px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-black cursor-pointer shrink-0">
              ➕ سؤال اختر
            </button>
            <button type="button" onClick={() => handleAddQuestion("essay_algebra")} className="min-h-[42px] px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-300 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 text-xs font-black cursor-pointer shrink-0">
              ➕ سؤال مقالي
            </button>
          </div>
        </div>
      </div>

      <StudioQualityGateSummaryCard
        report={qualityReport}
        onJumpToQuestion={jumpAndOpenQuestion}
      />

      <div className="space-y-2.5">
        {filteredWithDisplayNum.map(({ q, displayNum }) => {
          const isEditing = editingQuestionId === q.id;
          const flag = flaggedByQuestionKey.get(`${hasForms ? safeFormIdx : 0}_${q.id}`);
          return (
            <div
              key={q.id}
              id={`studio-question-card-${q.id}`}
              className={`p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5 ${isEditing ? "ring-2 ring-indigo-500 border-indigo-400" : ""}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-xl bg-indigo-900 dark:bg-teal-700 text-white text-xs font-black">س{displayNum}</span>
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-black">
                    {q.kind === "mcq" ? "اختر" : q.isWorkedExample ? "مثال محلول" : "مقالي"}
                  </span>
                  {flag && (
                    <span
                      title={flag.reasonsAr.join(" • ")}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                        flag.status === "red"
                          ? "bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200"
                          : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200"
                      }`}
                    >
                      {flag.status === "red" ? "🔴" : "🟡"} {flag.reasonsAr[0]}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {activeList.length > 1 && (
                    <>
                      <button type="button" disabled={displayNum === 1} onClick={() => handleMoveQuestion(q.id, "up")} title="نقل السؤال لأعلى" className="min-h-[40px] min-w-[38px] px-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black cursor-pointer disabled:opacity-35">
                        ⬆
                      </button>
                      <button type="button" disabled={displayNum === activeList.length} onClick={() => handleMoveQuestion(q.id, "down")} title="نقل السؤال لأسفل" className="min-h-[40px] min-w-[38px] px-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black cursor-pointer disabled:opacity-35">
                        ⬇
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => setEditingQuestionId(isEditing ? null : q.id)} className="min-h-[40px] px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-teal-300 text-xs font-black cursor-pointer">
                    {isEditing ? "✕ إغلاق" : "✏️ تعديل"}
                  </button>
                  {activeList.length > 1 && (
                    <button type="button" onClick={() => handleDeleteQuestion(q.id)} className="min-h-[40px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-black cursor-pointer">
                      🗑️ حذف
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <StudioSingleQuestionNoLatexEditor question={q} displayNumber={displayNum} notationLanguage={notationLanguage} numeralMode={numeralMode} onSave={handleSaveQuestion} onCancel={() => setEditingQuestionId(null)} />
              ) : (
                <div className="space-y-2">
                  <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-relaxed">
                    <SafeKaTeXBiDiMathRenderer text={q.promptAr} numeralMode={numeralMode} notationLanguage={notationLanguage} />
                  </div>
                  {(q.geometryFigure || q.graphSpec || q.rawSvgMarkup) && (
                    <div className="flex flex-col items-center gap-1 py-1">
                      <button type="button" onClick={() => openZoomModal(q, displayNum)} title="انقر لتكبير الشكل" className="rounded-2xl bg-white p-2 border border-slate-200 dark:border-slate-700 shadow-xs inline-flex items-center justify-center cursor-pointer hover:border-indigo-400 transition">
                        <EmbeddedGeometrySVGDocker geometryFigure={q.geometryFigure} graphSpec={q.graphSpec} rawSvgMarkup={q.rawSvgMarkup} borderHex="#CBD5E1" softSurfaceHex="#F8FAFC" primaryHex="#0F172A" accentHex="#C81E1E" numeralMode={numeralMode} notationLanguage={notationLanguage} columnsCount={1} />
                      </button>
                      <button type="button" onClick={() => openZoomModal(q, displayNum)} className="text-[11px] font-black text-indigo-700 dark:text-teal-300 cursor-pointer hover:underline">
                        🔍 تكبير الشكل
                      </button>
                    </div>
                  )}
                  {q.mcqChoicesAr && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {q.mcqChoicesAr.map((ch, cIdx) => {
                        const isCorrect = q.correctMcqIndex === cIdx;
                        return (
                          <div key={cIdx} className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${isCorrect ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-950 dark:text-emerald-200 font-black" : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"}`}>
                            <span className="font-black">({CHOICE_LETTERS_AR[cIdx]})</span>
                            <span className="min-w-0 flex-1"><SafeKaTeXBiDiMathRenderer text={ch} numeralMode={numeralMode} notationLanguage={notationLanguage} /></span>
                            {isCorrect && <span className="text-emerald-600 font-black">✓</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {(q.solutionStepsAr?.length || q.modelAnswerAr || q.solutionRawSvgMarkup) && (
                    <div className="px-3 py-2 rounded-xl bg-teal-50/70 dark:bg-slate-800/70 border border-teal-200/70 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 space-y-1.5">
                      <span className="text-[11px] font-black text-teal-800 dark:text-teal-300 block">الإجابة / خطوات الحل:</span>
                      {(q.modelAnswerAr || q.solutionStepsAr?.length) && (
                        <SafeKaTeXBiDiMathRenderer text={q.modelAnswerAr || q.solutionStepsAr?.join(" ⇐ ") || ""} numeralMode={numeralMode} notationLanguage={notationLanguage} />
                      )}
                      {q.solutionRawSvgMarkup && (
                        <div className="pt-1 flex justify-center">
                          <SolutionCartesianGraphBox solutionRawSvgMarkup={q.solutionRawSvgMarkup} numeralMode={numeralMode} notationLanguage={notationLanguage} widthPx={235} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* شريط ختامي واضح بعد انتهاء المعلم من التعديل والحذف للانتقال الفوري للطباعة */}
      <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBackToBuilder} className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black text-slate-700 dark:text-slate-200 cursor-pointer">
          ⚙️ العودة إلى الإعداد
        </button>
        <button type="button" onClick={onGoToPreview} className="flex-1 sm:flex-none min-h-[46px] px-6 rounded-xl bg-gradient-to-l from-indigo-900 to-emerald-700 text-white text-xs sm:text-sm font-black cursor-pointer shadow-md">
          🖨️ انتهيت من التعديل ← طباعة / تصدير PDF
        </button>
      </div>
      {zoomModal && (
        <ExamQuestionFigureZoomModal questionNumber={zoomModal.questionNumber} modalSvg={zoomModal.svg} closeLabelAr="✓ إغلاق التكبير" onClose={() => setZoomModal(null)} />
      )}
    </div>
  );
}
