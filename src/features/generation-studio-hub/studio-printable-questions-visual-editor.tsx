"use client";

/**
 * @file studio-printable-questions-visual-editor.tsx
 * @description شاشة معاينة وتعديل شاملة لجميع أسئلة التبويب الحالي (اختبار، نماذج، مذكرة، مراجعة، ورقة عمل)
 * بأسلوب الاختبار الإلكتروني الواضح مع بحث فوري وزر حذف وتعديل مبسط لكل سؤال.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import ExamQuestionFigureZoomModal from "@/features/student-learning-portal/exam-session/exam-question-figure-zoom-modal";
import {
  createBlankPrintableQuestionItem,
  movePrintableQuestionInList,
  renumberPrintableQuestionsList,
} from "./studio-printable-questions-list-actions";
import { auditPrintableSheetQualityGate } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import { usePrintableSheetUndoStack } from "./use-printable-sheet-undo-stack";
import StudioQualityGateSummaryCard from "./studio-quality-gate-summary-card";
import StudioQuestionsEditorToolbar from "./studio-questions-editor-toolbar";
import StudioEditorQuestionCardRow from "./studio-editor-question-card-row";

export const MODULE_ID_STUDIO_PRINTABLE_QUESTIONS_VISUAL_EDITOR =
  "studio_printable_questions_visual_editor" as const;

export interface StudioPrintableQuestionsVisualEditorProps {
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
  readonly branchId?: MathBranchId;
  readonly gradeId?: string;
  readonly notationLanguage: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
  readonly hasSavedDraft?: boolean;
  readonly initialFocusQuestionId?: string | null;
  readonly initialFocusFormIdx?: number;
  readonly focusNonce?: number;
  readonly onClearDraft?: () => void;
  readonly onUpdateQuestions: (next: readonly PrintableMathQuestionItem[]) => void;
  readonly onUpdateForms: (next: readonly PrintableExamFormGroup[]) => void;
  readonly onReplaceQuestionsAndForms?: (next: {
    readonly questions?: readonly PrintableMathQuestionItem[];
    readonly forms?: readonly PrintableExamFormGroup[];
  }) => void;
  readonly onGoToPreview: () => void;
  readonly onBackToBuilder: () => void;
}

export default function StudioPrintableQuestionsVisualEditor({
  questions,
  forms,
  branchId = "plane_geometry",
  gradeId,
  notationLanguage,
  numeralMode = "western",
  hasSavedDraft = false,
  initialFocusQuestionId,
  initialFocusFormIdx,
  focusNonce,
  onClearDraft,
  onUpdateQuestions,
  onUpdateForms,
  onReplaceQuestionsAndForms,
  onGoToPreview,
  onBackToBuilder,
}: StudioPrintableQuestionsVisualEditorProps) {
  const [selectedFormIdx, setSelectedFormIdx] = useState<number>(0);
  const [searchText, setSearchText] = useState<string>("");
  const [kindFilter, setKindFilter] = useState<"all" | "mcq" | "essay">("all");
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [zoomModal, setZoomModal] = useState<{ readonly questionNumber: number; readonly svg: string } | null>(null);
  const { canUndo, undoCount, pushSnapshot, popSnapshot } = usePrintableSheetUndoStack();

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
    pushSnapshot({ questions, forms });
    const renumbered = renumberPrintableQuestionsList(nextRaw);
    if (hasForms) onUpdateForms(forms!.map((f, idx) => (idx === safeFormIdx ? { ...f, questions: renumbered } : f)));
    else onUpdateQuestions(renumbered);
  };

  const handleUndo = () => {
    const prev = popSnapshot();
    if (!prev) return;
    if (prev.forms) onUpdateForms(prev.forms);
    else if (prev.questions) onUpdateQuestions(prev.questions);
    setEditingQuestionId(null);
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
      <div className="p-6 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center space-y-3">
        <p className="text-sm font-black text-slate-700 dark:text-slate-200">لا توجد أسئلة جاهزة للمعاينة في هذا التبويب بعد.</p>
        <p className="text-xs font-bold text-slate-500">الصق رد الأسئلة في خطوة الإعداد أولاً، ثم افتح المعاينة والتعديل.</p>
        <button type="button" onClick={onBackToBuilder} className="min-h-[44px] px-5 rounded-2xl bg-[var(--hero-bg)] text-white text-xs font-black cursor-pointer">
          ⚙️ العودة إلى الإعداد وتوليد الأسئلة
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <StudioQuestionsEditorToolbar
        activeCount={activeList.length}
        hasSavedDraft={hasSavedDraft}
        canUndo={canUndo}
        undoCount={undoCount}
        hasForms={hasForms}
        forms={forms}
        safeFormIdx={safeFormIdx}
        searchText={searchText}
        kindFilter={kindFilter}
        onUndo={handleUndo}
        onClearDraft={onClearDraft}
        onBackToBuilder={onBackToBuilder}
        onGoToPreview={onGoToPreview}
        onSelectFormIdx={(idx) => { setSelectedFormIdx(idx); setEditingQuestionId(null); }}
        onChangeSearchText={setSearchText}
        onChangeKindFilter={setKindFilter}
        onAddQuestion={handleAddQuestion}
      />

      <StudioQualityGateSummaryCard
        report={qualityReport}
        onJumpToQuestion={jumpAndOpenQuestion}
        onApplyAnswerFix={(questionId, suggestedAnswerAr, formIdx) => {
          pushSnapshot({ questions, forms });
          const applyPatch = (q: PrintableMathQuestionItem): PrintableMathQuestionItem =>
            q.id === questionId
              ? { ...q, finalCanonicalAnswerAr: suggestedAnswerAr, ...(q.solutionStepsAr?.length ? {} : { modelAnswerAr: suggestedAnswerAr }) }
              : q;
          if (hasForms) {
            const targetIdx = typeof formIdx === "number" ? formIdx : safeFormIdx;
            onUpdateForms(forms!.map((f, idx) => (idx === targetIdx ? { ...f, questions: f.questions.map(applyPatch) } : f)));
          } else {
            onUpdateQuestions((questions ?? []).map(applyPatch));
          }
        }}
        onApplyAllAnswerFixes={(fixes) => {
          pushSnapshot({ questions, forms });
          const patchQ = (q: PrintableMathQuestionItem, nextAns?: string) =>
            nextAns ? { ...q, finalCanonicalAnswerAr: nextAns, ...(q.solutionStepsAr?.length ? {} : { modelAnswerAr: nextAns }) } : q;
          if (hasForms) {
            const byForm = new Map<number, Map<string, string>>();
            fixes.forEach((f) => {
              const fIdx = typeof f.formIdx === "number" ? f.formIdx : safeFormIdx;
              if (!byForm.has(fIdx)) byForm.set(fIdx, new Map());
              byForm.get(fIdx)!.set(f.questionId, f.suggestedAnswerAr);
            });
            onUpdateForms(forms!.map((form, idx) => (byForm.has(idx) ? { ...form, questions: form.questions.map((q) => patchQ(q, byForm.get(idx)!.get(q.id))) } : form)));
          } else {
            const fixMap = new Map(fixes.map((f) => [f.questionId, f.suggestedAnswerAr]));
            onUpdateQuestions((questions ?? []).map((q) => patchQ(q, fixMap.get(q.id))));
          }
        }}
        repairContext={{
          questions, forms, branchId, gradeId, notationLanguage, numeralMode,
          onApplyRepairedSheet: (next) => {
            pushSnapshot({ questions, forms });
            if (onReplaceQuestionsAndForms) onReplaceQuestionsAndForms(next);
            else if (next.forms) onUpdateForms(next.forms);
            else if (next.questions) onUpdateQuestions(next.questions);
          },
        }}
      />

      <div className="space-y-2.5">
        {filteredWithDisplayNum.map(({ q, displayNum }) => (
          <StudioEditorQuestionCardRow
            key={q.id} question={q} displayNum={displayNum} totalCount={activeList.length} isEditing={editingQuestionId === q.id}
            flag={flaggedByQuestionKey.get(`${hasForms ? safeFormIdx : 0}_${q.id}`)} notationLanguage={notationLanguage} numeralMode={numeralMode}
            onToggleEdit={() => setEditingQuestionId(editingQuestionId === q.id ? null : q.id)} onSave={handleSaveQuestion}
            onDelete={() => handleDeleteQuestion(q.id)} onMove={(dir) => handleMoveQuestion(q.id, dir)} onZoomFigure={openZoomModal}
          />
        ))}
      </div>

      {/* شريط ختامي واضح بعد انتهاء المعلم من التعديل والحذف للانتقال الفوري للطباعة */}
      <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-sm flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBackToBuilder} className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface-muted)] text-xs font-black text-slate-700 dark:text-slate-200 cursor-pointer">
          ⚙️ العودة إلى الإعداد
        </button>
        <button type="button" onClick={onGoToPreview} className="flex-1 sm:flex-none min-h-[46px] px-6 rounded-xl bg-gradient-to-l from-[var(--hero-bg)] to-emerald-700 text-white text-xs sm:text-sm font-black cursor-pointer shadow-md">
          🖨️ انتهيت من التعديل ← طباعة / تصدير PDF
        </button>
      </div>
      {zoomModal && (
        <ExamQuestionFigureZoomModal questionNumber={zoomModal.questionNumber} modalSvg={zoomModal.svg} closeLabelAr="✓ إغلاق التكبير" onClose={() => setZoomModal(null)} />
      )}
    </div>
  );
}
