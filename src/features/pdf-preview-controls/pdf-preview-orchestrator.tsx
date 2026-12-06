"use client";

/**
 * @file pdf-preview-orchestrator.tsx
 * @description المنسق المركزي لمعاينة وطباعة الـ A4 PDF بتصميم هادئ:
 * يربط الاختبارات الفردية وحزم النماذج تلقائياً بقالب الامتحان الرسمي وهدف الصفحتين مع احترام قفل سطور المعلم اليدوي فقط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 275 سطراً).
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { loadPersistedPDFPrintSettingsSSOT, PRINT_FONT_FAMILIES_SSOT, savePersistedPDFPrintSettingsSSOT, type PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { auditPrintableSheetQualityGate } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import StudioQualityGateSummaryCard from "@/features/generation-studio-hub/studio-quality-gate-summary-card";
import { saveStudioGlobalContextSSOT } from "@/core/ssot/studio-state-persistence-ssot";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";
import { resolveExamAwarePDFSettings } from "@math-pdf-core/pdf-layout-engine/pdf-doc-autofit-defaults-resolver";
import { advisePageOrientationForQuestions } from "@math-pdf-core/pdf-layout-engine/page-orientation-advisor";
import PDFPreviewTopActionBar from "./pdf-preview-top-action-bar";
import PDFControlsGroupedToolPanel from "./pdf-controls-grouped-tool-panel";
import PDFOrientationRecommendationBanner from "./pdf-orientation-recommendation-banner";
import PDFTemplateIsolatedRouter from "./pdf-template-isolated-router";
import { triggerIsolatedA4Print } from "./pdf-isolated-print-trigger";
import { saveDocumentToOvermathDriveVault } from "@/features/curriculum-library-hub/overmath-google-drive-vault";
import type { GeometryFigureOrientationAction } from "@math-pdf-core/geometry-engine/geometry-figure-orientation-transformer";
import { GeometryFigureInteractiveTransformProvider } from "@math-pdf-core/pdf-layout-engine/geometry-figure-interactive-transform-context";
import { findEditableFigureTargetInPreview, type PreviewFigureScaleMode } from "@math-pdf-core/pdf-layout-engine/preview-figure-live-mutation-helpers";
import PDFPreviewFigureQuickEditModal from "./pdf-preview-figure-quick-edit-modal";

export interface PDFPreviewOrchestratorProps {
  readonly customTitle?: string;
  readonly customQuestions?: readonly PrintableMathQuestionItem[];
  readonly customForms?: readonly PrintableExamFormGroup[];
  readonly gradeNameAr?: string;
  readonly branchNameAr?: string;
  readonly essayAnswerLinesCount?: number;
  readonly hasManualEssayLinesLock?: boolean;
  readonly onAutoFitResolvedLines?: (lines: number) => void;
  readonly onClosePreview?: () => void;
  readonly questionsCount?: number;
  readonly onOpenQuestionsEditor?: () => void;
  readonly onJumpToQuestionInEditor?: (questionId: string, formIdx?: number) => void;
  readonly onTransformGeometryFigure?: (figureId: string, action: GeometryFigureOrientationAction) => void;
  readonly onScaleQuestionFigure?: (targetId: string, mode: PreviewFigureScaleMode) => void;
  readonly onPatchQuestionFigure?: (questionId: string, patch: Partial<PrintableMathQuestionItem>) => void;
  readonly children?: React.ReactNode;
}

export default function PDFPreviewOrchestrator({
  customTitle,
  customQuestions,
  customForms,
  gradeNameAr = "",
  branchNameAr = "",
  essayAnswerLinesCount,
  hasManualEssayLinesLock = false,
  onAutoFitResolvedLines,
  onClosePreview,
  questionsCount,
  onOpenQuestionsEditor,
  onJumpToQuestionInEditor,
  onTransformGeometryFigure,
  onScaleQuestionFigure,
  onPatchQuestionFigure,
  children,
}: PDFPreviewOrchestratorProps) {
  const userChangedAutoFitRef = useRef<boolean>(false);
  const userChangedTemplateRef = useRef<boolean>(false);
  const userChangedOrientationRef = useRef<boolean>(false);
  const [pagesCount, setPagesCount] = useState<number>(1);
  const [autoFitResolvedFontPt, setAutoFitResolvedFontPt] = useState<number | null>(null);
  const [selectedFormId, setSelectedFormId] = useState<string>("all");
  const [settings, setSettings] = useState<PDFPrintSettingsStateSSOT>(() =>
    resolveExamAwarePDFSettings({
      persisted: loadPersistedPDFPrintSettingsSSOT(),
      customTitle,
      customQuestions,
      customForms,
    })
  );
  const [isToolsOpen, setIsToolsOpen] = useState<boolean>(false);
  const [driveFeedback, setDriveFeedback] = useState<string | null>(null);
  const [showPrintRedWarning, setShowPrintRedWarning] = useState<boolean>(false);
  const [editingFigureQuestionId, setEditingFigureQuestionId] = useState<string | null>(null);
  const sheetContainerRef = useRef<HTMLDivElement>(null);

  const editingTarget = useMemo(
    () => findEditableFigureTargetInPreview(editingFigureQuestionId, customQuestions, customForms),
    [editingFigureQuestionId, customQuestions, customForms]
  );

  useEffect(() => {
    userChangedOrientationRef.current = false;
    setShowPrintRedWarning(false);
  }, [customQuestions, customForms]);

  useEffect(() => {
    setSettings((prev) =>
      resolveExamAwarePDFSettings({
        persisted: loadPersistedPDFPrintSettingsSSOT(),
        customTitle,
        customQuestions,
        customForms,
        preserveAutoFit: userChangedAutoFitRef.current,
        preserveTemplate: userChangedTemplateRef.current,
        preserveOrientation: userChangedOrientationRef.current,
        prevSettings: prev,
      })
    );
  }, [customTitle, customQuestions, customForms]);

  useEffect(() => {
    if (typeof essayAnswerLinesCount === "number") {
      setSettings((prev) => {
        const nextLock = hasManualEssayLinesLock ? true : prev.hasManualEssayLinesLock;
        if (
          prev.essayAnswerLinesCount === essayAnswerLinesCount &&
          prev.hasManualEssayLinesLock === nextLock
        ) {
          return prev;
        }
        return {
          ...prev,
          essayAnswerLinesCount,
          hasManualEssayLinesLock: nextLock,
        };
      });
    }
  }, [essayAnswerLinesCount, hasManualEssayLinesLock]);

  const handleAutoFitResolvedLines = useCallback(
    (resolvedLines: number) => {
      onAutoFitResolvedLines?.(resolvedLines);
    },
    [onAutoFitResolvedLines]
  );

  const handleUpdateSettings = (next: PDFPrintSettingsStateSSOT) => {
    if (
      next.autoFitMode !== settings.autoFitMode ||
      next.targetMaxPages !== settings.targetMaxPages ||
      next.exactFontSizePt !== settings.exactFontSizePt
    ) {
      userChangedAutoFitRef.current = true;
      setAutoFitResolvedFontPt(null);
    }
    if (next.paperTemplateId !== settings.paperTemplateId) {
      userChangedTemplateRef.current = true;
    }
    if (next.pageOrientation !== settings.pageOrientation) {
      userChangedOrientationRef.current = true;
    }
    const withLock =
      next.essayAnswerLinesCount !== settings.essayAnswerLinesCount
        ? { ...next, hasManualEssayLinesLock: true }
        : next;
    setSettings(withLock);
    savePersistedPDFPrintSettingsSSOT(withLock);
    if (next.essayAnswerLinesCount !== undefined) {
      saveStudioGlobalContextSSOT({
        essayAnswerLinesCount: next.essayAnswerLinesCount,
        hasManualEssayLinesLock: withLock.hasManualEssayLinesLock,
      });
    }
  };

  const activeFont = PRINT_FONT_FAMILIES_SSOT[settings.fontFamilyId];
  const questions = customQuestions ?? [];
  const orientationAdvice = advisePageOrientationForQuestions(questions);
  const qualityReport = useMemo(
    () => auditPrintableSheetQualityGate({ questions: customQuestions, forms: customForms }),
    [customQuestions, customForms]
  );

  const executePrintNow = () => {
    setShowPrintRedWarning(false);
    const editionSuffix =
      settings.answerVisibilityMode === "questions_only"
        ? " (نسخة الطالب)"
        : settings.answerVisibilityMode === "questions_with_answers"
          ? " (نسخة ولي الأمر - بالإجابات)"
          : " (نموذج الإجابة)";
    const effectiveTitle = `${settings.customDocumentTitle || customTitle || "مستند رياضيات"}${editionSuffix}`;
    triggerIsolatedA4Print(sheetContainerRef.current?.innerHTML || "", {
      ...settings,
      customDocumentTitle: effectiveTitle,
    });
  };

  const handlePrintNow = () => {
    if (qualityReport.redCount > 0 && !showPrintRedWarning) {
      setShowPrintRedWarning(true);
      return;
    }
    executePrintNow();
  };

  const handleSaveToDrive = () => {
    const title = settings.customDocumentTitle || customTitle || "مذكرة رياضيات رسمية";
    saveDocumentToOvermathDriveVault({
      titleAr: title,
      docKind: title.includes("مراجعة") ? "final_review" : title.includes("اختبار") || (customForms && customForms.length > 0) ? "exam" : "booklet",
      branchAr: branchNameAr || "الرياضيات",
      gradeAr: gradeNameAr || "غير محدد",
      pagesCount: Math.max(1, pagesCount),
      fontUsed: `${activeFont.nameArabic.split("—")[0].trim()} ${settings.exactFontSizePt}pt`,
      questions: customQuestions,
      settings,
      htmlContent: sheetContainerRef.current?.innerHTML || "",
    });
    setDriveFeedback("✓ تم الحفظ في خزينة الموقع");
    setTimeout(() => setDriveFeedback(null), 4000);
  };

  const effectivePreviewFontPt =
    settings.autoFitMode !== "off" && autoFitResolvedFontPt !== null
      ? (autoFitResolvedFontPt as PDFPrintSettingsStateSSOT["exactFontSizePt"])
      : settings.exactFontSizePt;

  return (
    <div className="flex flex-col gap-3 w-full">
      <PDFPreviewTopActionBar
        settings={settings}
        effectiveFontSizePt={effectivePreviewFontPt}
        isToolsOpen={isToolsOpen}
        driveFeedback={driveFeedback}
        onClosePreview={onClosePreview}
        questionsCount={questionsCount ?? (customForms ? customForms.reduce((s, f) => s + f.questions.length, 0) : questions.length)}
        onOpenQuestionsEditor={onOpenQuestionsEditor}
        onUpdateSettings={handleUpdateSettings}
        onPrintNow={handlePrintNow}
        onSaveToDrive={handleSaveToDrive}
        onToggleTools={() => setIsToolsOpen((v) => !v)}
      />

      {showPrintRedWarning && qualityReport.redCount > 0 && (
        <div className="print:hidden p-3 rounded-2xl bg-rose-100 dark:bg-rose-950/60 border-2 border-rose-400 dark:border-rose-700 text-rose-950 dark:text-rose-100 space-y-2">
          <div className="text-xs font-black">
            ⚠️ تنبيه: يوجد {qualityReport.redCount} سؤالاً به أخطاء رياضية أو اختيارات ناقصة/مكررة. هل تريد تعديلها قبل الطباعة؟
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenQuestionsEditor && (
              <button
                type="button"
                onClick={onOpenQuestionsEditor}
                className="min-h-[42px] px-4 rounded-xl bg-indigo-800 text-white text-xs font-black cursor-pointer"
              >
                ✏️ تعديل الأسئلة المعيبة
              </button>
            )}
            <button
              type="button"
              onClick={executePrintNow}
              className="min-h-[42px] px-4 rounded-xl bg-rose-700 text-white text-xs font-black cursor-pointer"
            >
              🖨️ متابعة الطباعة على مسؤوليتي
            </button>
          </div>
        </div>
      )}

      {qualityReport.totalQuestions > 0 && (
        <StudioQualityGateSummaryCard
          report={qualityReport}
          onJumpToQuestion={onJumpToQuestionInEditor}
          onOpenEditorFromPreview={onOpenQuestionsEditor}
        />
      )}

      {isToolsOpen && (
        <PDFControlsGroupedToolPanel
          settings={settings}
          orientationRecommendationAr={orientationAdvice.adviceMessageAr}
          onChangeSettings={handleUpdateSettings}
        />
      )}

      <PDFOrientationRecommendationBanner
        advice={orientationAdvice}
        currentOrientation={settings.pageOrientation ?? "portrait"}
        onSwitchOrientation={(pageOrientation) =>
          handleUpdateSettings({ ...settings, pageOrientation })
        }
      />

      {customForms && customForms.length > 1 && (
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-900 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedFormId("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-black shrink-0 cursor-pointer transition-all ${
              selectedFormId === "all"
                ? "bg-white dark:bg-slate-800 text-indigo-900 dark:text-teal-300 shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            📑 جميع النماذج ({customForms.length})
          </button>
          {customForms.map((f) => (
            <button
              key={f.formId}
              type="button"
              onClick={() => setSelectedFormId(f.formId)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black shrink-0 cursor-pointer transition-all ${
                selectedFormId === f.formId
                  ? "bg-white dark:bg-slate-800 text-indigo-900 dark:text-teal-300 shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {f.formTitleAr} ({f.questions.length})
            </button>
          ))}
        </div>
      )}

      <GeometryFigureInteractiveTransformProvider
        onTransformFigure={onTransformGeometryFigure}
        onScaleFigure={onScaleQuestionFigure}
        onEditFigure={onPatchQuestionFigure ? setEditingFigureQuestionId : undefined}
      >
        <PDFTemplateIsolatedRouter
          settings={settings}
          questions={questions}
          customForms={customForms}
          selectedFormId={selectedFormId}
          gradeNameAr={gradeNameAr}
          sheetContainerRef={sheetContainerRef}
          onPagesCountChange={setPagesCount}
          onAutoFitResolvedLines={handleAutoFitResolvedLines}
          onAutoFitResolvedFontPt={setAutoFitResolvedFontPt}
        >
          {children}
        </PDFTemplateIsolatedRouter>
      </GeometryFigureInteractiveTransformProvider>

      {editingTarget && onPatchQuestionFigure && (
        <PDFPreviewFigureQuickEditModal
          question={editingTarget.question} numeralMode={settings.numeralMode} notationLanguage={settings.notationLanguage}
          onScaleFigure={onScaleQuestionFigure} onPatchQuestion={onPatchQuestionFigure}
          onOpenFullQuestionEditor={onJumpToQuestionInEditor ? (qId) => onJumpToQuestionInEditor(qId, editingTarget.formIdx) : undefined}
          onClose={() => setEditingFigureQuestionId(null)}
        />
      )}
    </div>
  );
}
