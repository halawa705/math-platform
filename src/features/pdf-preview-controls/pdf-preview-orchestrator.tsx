"use client";

/**
 * @file pdf-preview-orchestrator.tsx
 * @description المنسق المركزي لمعاينة وطباعة الـ A4 PDF بتصميم هادئ:
 * يربط الاختبارات الفردية وحزم النماذج تلقائياً بقالب الامتحان الرسمي وهدف الصفحتين مع احترام قفل سطور المعلم اليدوي فقط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 275 سطراً).
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { loadDocHeaderOverrideSSOT, loadPersistedPDFPrintSettingsSSOT, PRINT_FONT_FAMILIES_SSOT, saveDocHeaderOverrideSSOT, savePersistedPDFPrintSettingsSSOT, type PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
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
import {
  appendDifficultyToDocumentTitle,
  saveDocumentToOvermathDriveVaultAsync,
  updateVaultRecordPatchOrDriveUrl,
  type VaultDocumentKind,
} from "@/features/curriculum-library-hub/overmath-google-drive-vault";
import { uploadSheetToGoogleDriveBridge } from "@/features/curriculum-library-hub/google-drive-bridge-uploader";
import { collectActiveStudioRawSourcePayload, computeMinimalQuestionOverridePatches, rehydrateFromRawSourcePayload } from "@/features/curriculum-library-hub/vault-raw-reply-rehydrator";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import type { FinalReviewScopeKind } from "@math-pdf-core/prompts/final-review-prompt-builder";
import type { MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import type { GeometryFigureOrientationAction } from "@math-pdf-core/geometry-engine/geometry-figure-orientation-transformer";
import { GeometryFigureInteractiveTransformProvider } from "@math-pdf-core/pdf-layout-engine/geometry-figure-interactive-transform-context";
import { clampFigureScaleOverride, findEditableFigureTargetInPreview, type PreviewFigureScaleMode } from "@math-pdf-core/pdf-layout-engine/preview-figure-live-mutation-helpers";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import PDFPreviewFigureQuickEditModal from "./pdf-preview-figure-quick-edit-modal";
import PDFPreviewRedWarningBanner from "./pdf-preview-red-warning-banner";
import PDFPreviewFormsPillTabs from "./pdf-preview-forms-pill-tabs";
import PdfLowerPrimaryEasternNumeralReminderBanner from "./pdf-lower-primary-eastern-numeral-reminder-banner";
import { usePreviewDocumentVaultSavedState } from "./use-preview-document-vault-saved-state";

export interface PDFPreviewOrchestratorProps {
  readonly customTitle?: string; readonly customQuestions?: readonly PrintableMathQuestionItem[]; readonly customForms?: readonly PrintableExamFormGroup[];
  readonly gradeNameAr?: string; readonly branchNameAr?: string; readonly unitNameAr?: string; readonly branchId?: MathBranchId; readonly gradeId?: string;
  readonly sourceTabId?: string; readonly reviewScope?: FinalReviewScopeKind; readonly difficultyLevel?: MathDifficultyLevel; readonly essayAnswerLinesCount?: number; readonly hasManualEssayLinesLock?: boolean;
  readonly onAutoFitResolvedLines?: (lines: number) => void; readonly onClosePreview?: () => void; readonly questionsCount?: number;
  readonly onOpenQuestionsEditor?: () => void; readonly onJumpToQuestionInEditor?: (questionId: string, formIdx?: number) => void;
  readonly onTransformGeometryFigure?: (figureId: string, action: GeometryFigureOrientationAction) => void;
  readonly onScaleQuestionFigure?: (targetId: string, mode: PreviewFigureScaleMode) => void;
  readonly onPatchQuestionFigure?: (questionId: string, patch: Partial<PrintableMathQuestionItem>) => void;
  readonly onApplyTargetedRepair?: (next: { readonly questions?: readonly PrintableMathQuestionItem[]; readonly forms?: readonly PrintableExamFormGroup[] }) => void;
  readonly children?: React.ReactNode;
}

export default function PDFPreviewOrchestrator({
  customTitle, customQuestions, customForms, gradeNameAr = "", branchNameAr = "", unitNameAr = "",
  branchId = "plane_geometry", gradeId, sourceTabId, reviewScope, difficultyLevel,
  essayAnswerLinesCount, hasManualEssayLinesLock = false, onAutoFitResolvedLines,
  onClosePreview, questionsCount, onOpenQuestionsEditor, onJumpToQuestionInEditor,
  onTransformGeometryFigure, onScaleQuestionFigure, onPatchQuestionFigure, onApplyTargetedRepair,
  children,
}: PDFPreviewOrchestratorProps) {
  const userChangedAutoFitRef = useRef<boolean>(false);
  const userChangedTemplateRef = useRef<boolean>(false);
  const userChangedOrientationRef = useRef<boolean>(false);
  const userEditedHeaderTextRef = useRef<boolean>(false);
  const userChangedAnswerVisibilityRef = useRef<boolean>(false);
  const [pagesCount, setPagesCount] = useState<number>(1);
  const [autoFitResolvedFontPt, setAutoFitResolvedFontPt] = useState<number | null>(null);
  const [selectedFormId, setSelectedFormId] = useState<string>("all");
  const [settings, setSettings] = useState<PDFPrintSettingsStateSSOT>(() =>
    resolveExamAwarePDFSettings({
      persisted: loadPersistedPDFPrintSettingsSSOT(), customTitle, customQuestions, customForms,
      docHeaderOverride: loadDocHeaderOverrideSSOT(customTitle),
    })
  );
  const [isToolsOpen, setIsToolsOpen] = useState<boolean>(false);
  const [driveFeedback, setDriveFeedback] = useState<string | null>(null);
  const [showPrintRedWarning, setShowPrintRedWarning] = useState<boolean>(false);
  const [editingFigureQuestionId, setEditingFigureQuestionId] = useState<string | null>(null);
  const [isLayoutSweeping, setIsLayoutSweeping] = useState<boolean>(false);
  const sheetContainerRef = useRef<HTMLDivElement>(null);

  const editingTarget = useMemo(() => findEditableFigureTargetInPreview(editingFigureQuestionId, customQuestions, customForms), [editingFigureQuestionId, customQuestions, customForms]);
  useEffect(() => {
    userChangedOrientationRef.current = false; setShowPrintRedWarning(false);
    setSelectedFormId((prev) => customForms && prev !== "all" && !customForms.some((f) => f.formId === prev) ? "all" : prev);
  }, [customQuestions, customForms]);
  useEffect(() => {
    setSettings((prev) => resolveExamAwarePDFSettings({
      persisted: loadPersistedPDFPrintSettingsSSOT(), customTitle, customQuestions, customForms,
      preserveAutoFit: userChangedAutoFitRef.current, preserveTemplate: userChangedTemplateRef.current,
      preserveOrientation: userChangedOrientationRef.current, preserveCustomTitle: userEditedHeaderTextRef.current,
      preserveAnswerVisibility: userChangedAnswerVisibilityRef.current,
      docHeaderOverride: loadDocHeaderOverrideSSOT(customTitle), prevSettings: prev,
    }));
  }, [customTitle, customQuestions, customForms]);

  useEffect(() => {
    if (typeof essayAnswerLinesCount !== "number") return;
    setSettings((prev) => {
      const nextLock = hasManualEssayLinesLock ? true : prev.hasManualEssayLinesLock;
      if (prev.essayAnswerLinesCount === essayAnswerLinesCount && prev.hasManualEssayLinesLock === nextLock) return prev;
      return { ...prev, essayAnswerLinesCount, hasManualEssayLinesLock: nextLock };
    });
  }, [essayAnswerLinesCount, hasManualEssayLinesLock]);

  const handleAutoFitResolvedLines = useCallback((resolvedLines: number) => onAutoFitResolvedLines?.(resolvedLines), [onAutoFitResolvedLines]);

  const handleUpdateSettings = (next: PDFPrintSettingsStateSSOT) => {
    if (next.autoFitMode !== settings.autoFitMode || next.targetMaxPages !== settings.targetMaxPages || next.exactFontSizePt !== settings.exactFontSizePt) {
      userChangedAutoFitRef.current = true;
      setAutoFitResolvedFontPt(null);
    }
    if (next.paperTemplateId !== settings.paperTemplateId) userChangedTemplateRef.current = true;
    if (next.pageOrientation !== settings.pageOrientation) userChangedOrientationRef.current = true;
    if (next.answerVisibilityMode !== settings.answerVisibilityMode) userChangedAnswerVisibilityRef.current = true;
    if (next.customDocumentTitle !== settings.customDocumentTitle || next.headerCustomSubtitle !== settings.headerCustomSubtitle || next.customDurationText !== settings.customDurationText) {
      userEditedHeaderTextRef.current = true;
      saveDocHeaderOverrideSSOT(customTitle, {
        customDocumentTitle: next.customDocumentTitle, headerCustomSubtitle: next.headerCustomSubtitle, customDurationText: next.customDurationText,
      });
    }
    const withLock = next.essayAnswerLinesCount !== settings.essayAnswerLinesCount ? { ...next, hasManualEssayLinesLock: true } : next;
    setSettings(withLock);
    savePersistedPDFPrintSettingsSSOT(withLock);
    if (next.essayAnswerLinesCount !== undefined) {
      saveStudioGlobalContextSSOT({ essayAnswerLinesCount: next.essayAnswerLinesCount, hasManualEssayLinesLock: withLock.hasManualEssayLinesLock });
    }
  };

  const handleApplyHeaderChanges = () => {
    userEditedHeaderTextRef.current = true;
    savePersistedPDFPrintSettingsSSOT(settings);
    saveDocHeaderOverrideSSOT(customTitle, {
      customDocumentTitle: settings.customDocumentTitle, headerCustomSubtitle: settings.headerCustomSubtitle, customDurationText: settings.customDurationText,
    });
    setSettings((prev) => ({ ...prev }));
  };

  const activeFont = PRINT_FONT_FAMILIES_SSOT[settings.fontFamilyId];
  const questions = customQuestions ?? [];
  const orientationAdvice = useMemo(() => advisePageOrientationForQuestions(questions), [questions]);
  const qualityReport = useMemo(
    () => auditPrintableSheetQualityGate({ questions: customQuestions, forms: customForms }),
    [customQuestions, customForms]
  );

  const handleBoostFigureScale = useCallback((questionId: string) => {
    if (onPatchQuestionFigure) {
      const target = findEditableFigureTargetInPreview(questionId, customQuestions, customForms);
      const nextScale = clampFigureScaleOverride((target?.question.figureScaleOverride ?? 1) + 0.15) ?? 1.15;
      onPatchQuestionFigure(questionId, { figureScaleOverride: nextScale });
    } else if (onScaleQuestionFigure) {
      onScaleQuestionFigure(questionId, "zoom_in");
    }
  }, [customQuestions, customForms, onPatchQuestionFigure, onScaleQuestionFigure]);

  const handleApplyAllAnswerFixes = useCallback(
    (fixes: ReadonlyArray<{ readonly questionId: string; readonly suggestedAnswerAr: string; readonly formIdx?: number }>) => {
      if (onApplyTargetedRepair) {
        const fixById = new Map(fixes.map((f) => [f.questionId, f.suggestedAnswerAr]));
        const patchQ = (q: PrintableMathQuestionItem): PrintableMathQuestionItem => {
          const next = fixById.get(q.id);
          return next ? { ...q, finalCanonicalAnswerAr: next, ...(q.solutionStepsAr?.length ? {} : { modelAnswerAr: next }) } : q;
        };
        onApplyTargetedRepair({
          questions: customQuestions ? customQuestions.map(patchQ) : undefined,
          forms: customForms ? customForms.map((f) => ({ ...f, questions: f.questions.map(patchQ) })) : undefined,
        });
      } else if (onPatchQuestionFigure) {
        fixes.forEach((f) => onPatchQuestionFigure(f.questionId, { finalCanonicalAnswerAr: f.suggestedAnswerAr }));
      }
    },
    [customQuestions, customForms, onApplyTargetedRepair, onPatchQuestionFigure]
  );

  const executePrintNow = () => {
    setShowPrintRedWarning(false);
    const editionSuffix = settings.answerVisibilityMode === "questions_only" ? " (نسخة الطالب)" : settings.answerVisibilityMode === "questions_with_answers" ? " (نسخة ولي الأمر - بالإجابات)" : " (نموذج الإجابة)";
    const baseTitle = settings.customDocumentTitle || customTitle || "مستند رياضيات";
    const withDifficulty = appendDifficultyToDocumentTitle(baseTitle, difficultyLevel);
    const effectiveTitle = `${withDifficulty}${editionSuffix}`;
    triggerIsolatedA4Print(sheetContainerRef.current?.innerHTML || "", { ...settings, customDocumentTitle: effectiveTitle });
  };

  const handlePrintNow = () => {
    if (isLayoutSweeping) return;
    if (qualityReport.redCount > 0 && !showPrintRedWarning) {
      setShowPrintRedWarning(true);
      return;
    }
    executePrintNow();
  };

  const resolveVaultDocKind = (title: string): VaultDocumentKind => {
    if (sourceTabId === "forms" || (customForms && customForms.length > 0)) return "exam_forms";
    if (sourceTabId === "worksheet") return "worksheet";
    if (sourceTabId === "review") return reviewScope === "monthly_revision" || title.includes("شهر") ? "monthly_review" : "final_review";
    if (sourceTabId === "booklet") return "booklet";
    if (sourceTabId === "exam") return "exam";
    if (title.includes("ورقة عمل")) return "worksheet";
    if (title.includes("مراجعة") && title.includes("شهر")) return "monthly_review";
    if (title.includes("مراجعة")) return "final_review";
    return title.includes("اختبار") ? "exam" : "booklet";
  };
  const currentDocTitle = settings.customDocumentTitle || customTitle || "مذكرة رياضيات رسمية";
  const currentDocKind = resolveVaultDocKind(currentDocTitle);
  const isAlreadySaved = usePreviewDocumentVaultSavedState({ titleAr: currentDocTitle, docKind: currentDocKind, gradeAr: gradeNameAr || "غير محدد", difficultyLevel });

  const handleSaveToDrive = async () => {
    const title = settings.customDocumentTitle || customTitle || "مذكرة رياضيات رسمية";
    const structuredQuestions = customQuestions && customQuestions.length > 0 ? customQuestions : customForms?.flatMap((f) => f.questions);
    const identity = loadTeacherIdentitySSOT();
    const activeTerm = identity.activeTermNumber === 2 ? 2 : 1;
    const docKind = resolveVaultDocKind(title);
    const branchDisplay = branchNameAr || "الرياضيات";
    const gradeDisplay = gradeNameAr || "غير محدد";
    const unitDisplay = unitNameAr.trim() || undefined;
    setDriveFeedback("⏳ جارٍ الحفظ السحابي...");

    const rawSourcePayload = collectActiveStudioRawSourcePayload({
      sourceTabId, branchId, branchNameAr: branchDisplay, gradeId, baseTitleAr: title,
      notationLanguage: settings.notationLanguage, numeralMode: settings.numeralMode, essayAnswerLinesCount,
    });
    const questionPatchesById =
      rawSourcePayload && structuredQuestions
        ? computeMinimalQuestionOverridePatches(rehydrateFromRawSourcePayload(rawSourcePayload).questions, structuredQuestions)
        : undefined;

    const { record, cloudSynced } = await saveDocumentToOvermathDriveVaultAsync({
      titleAr: title, docKind, worksheetSubMode: rawSourcePayload?.worksheetSubMode, branchAr: branchDisplay, gradeAr: gradeDisplay, gradeId, unitAr: unitDisplay,
      termNumber: activeTerm, difficultyLevel, pagesCount: Math.max(1, pagesCount),
      fontUsed: `${activeFont.nameArabic.split("—")[0].trim()} ${settings.exactFontSizePt}pt`,
      rawSourcePayload, questionPatchesById, questions: structuredQuestions, settings,
    });

    const webhookUrl = (identity.googleDriveWebhookUrl || process.env.NEXT_PUBLIC_OVERMATH_DRIVE_WEBHOOK_URL || "").trim();
    const driveRes = await uploadSheetToGoogleDriveBridge({
      webhookUrl, innerHtml: sheetContainerRef.current?.innerHTML || "", titleAr: title, settings,
      termNumber: activeTerm, docKind, gradeDisplay, unitAr: unitDisplay, difficultyLevel, existingFileId: record.externalDriveFileId,
    });
    if (driveRes.uploaded && (driveRes.fileUrl || driveRes.fileId)) {
      updateVaultRecordPatchOrDriveUrl(record.id, { externalDriveUrl: driveRes.fileUrl, externalDriveFileId: driveRes.fileId });
    }

    setDriveFeedback(
      driveRes.uploaded && cloudSynced ? "✓ تم الحفظ سحابياً + في Google Drive"
        : cloudSynced ? "✓ تم الحفظ سحابياً في الموقع (خفيف)"
        : "⚠️ حُفظ محلياً فقط — تعذر الاتصال بالسحابة"
    );
    setTimeout(() => setDriveFeedback(null), 5000);
  };

  const effectivePreviewFontPt =
    settings.autoFitMode !== "off" && autoFitResolvedFontPt !== null
      ? (autoFitResolvedFontPt as PDFPrintSettingsStateSSOT["exactFontSizePt"])
      : settings.exactFontSizePt;

  return (
    <div className="flex flex-col gap-3 w-full">
      <PDFPreviewTopActionBar
        settings={settings} effectiveFontSizePt={effectivePreviewFontPt} isToolsOpen={isToolsOpen} driveFeedback={driveFeedback} isAlreadySaved={isAlreadySaved} isLayoutSweeping={isLayoutSweeping}
        onClosePreview={onClosePreview} questionsCount={questionsCount ?? (customForms ? customForms.reduce((s, f) => s + f.questions.length, 0) : questions.length)}
        onOpenQuestionsEditor={onOpenQuestionsEditor} onUpdateSettings={handleUpdateSettings} onPrintNow={handlePrintNow}
        onSaveToDrive={handleSaveToDrive} onToggleTools={() => setIsToolsOpen((v) => !v)}
      />
      <PdfLowerPrimaryEasternNumeralReminderBanner gradeId={gradeId} gradeNameAr={gradeNameAr} numeralMode={settings.numeralMode} onSwitchToEastern={() => handleUpdateSettings({ ...settings, numeralMode: "eastern", notationLanguage: "arabic" })} />
      {showPrintRedWarning && <PDFPreviewRedWarningBanner redCount={qualityReport.redCount} onOpenQuestionsEditor={onOpenQuestionsEditor} onContinuePrintAnyway={executePrintNow} />}

      {qualityReport.totalQuestions > 0 && (
        <StudioQualityGateSummaryCard
          report={qualityReport} onJumpToQuestion={onJumpToQuestionInEditor} onOpenEditorFromPreview={onOpenQuestionsEditor}
          onBoostFigureScale={onPatchQuestionFigure || onScaleQuestionFigure ? handleBoostFigureScale : undefined}
          onApplyAnswerFix={onPatchQuestionFigure ? (qId, suggestedAnswerAr) => onPatchQuestionFigure(qId, { finalCanonicalAnswerAr: suggestedAnswerAr }) : undefined}
          onApplyAllAnswerFixes={onApplyTargetedRepair || onPatchQuestionFigure ? handleApplyAllAnswerFixes : undefined}
          repairContext={onApplyTargetedRepair ? { questions: customQuestions, forms: customForms, branchId, gradeId, notationLanguage: settings.notationLanguage, numeralMode: settings.numeralMode, onApplyRepairedSheet: onApplyTargetedRepair } : undefined}
        />
      )}

      {isToolsOpen && <PDFControlsGroupedToolPanel settings={settings} orientationRecommendationAr={orientationAdvice.adviceMessageAr} onChangeSettings={handleUpdateSettings} onApplyHeaderChanges={handleApplyHeaderChanges} />}

      <PDFOrientationRecommendationBanner advice={orientationAdvice} currentOrientation={settings.pageOrientation ?? "portrait"} onSwitchOrientation={(pageOrientation) => handleUpdateSettings({ ...settings, pageOrientation })} />

      {customForms && <PDFPreviewFormsPillTabs forms={customForms} selectedFormId={selectedFormId} onSelectFormId={setSelectedFormId} />}

      <GeometryFigureInteractiveTransformProvider onTransformFigure={onTransformGeometryFigure} onScaleFigure={onScaleQuestionFigure} onEditFigure={onPatchQuestionFigure ? setEditingFigureQuestionId : undefined}>
        <PDFTemplateIsolatedRouter
          settings={settings} questions={questions} customForms={customForms} selectedFormId={selectedFormId}
          gradeNameAr={gradeNameAr} sheetContainerRef={sheetContainerRef} onPagesCountChange={setPagesCount}
          onAutoFitResolvedLines={handleAutoFitResolvedLines} onAutoFitResolvedFontPt={setAutoFitResolvedFontPt} onSweepingChange={setIsLayoutSweeping}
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
