"use client";

/**
 * @file use-drive-archive-teacher-preview-controller.ts
 * @description خطّاف إدارة حالة وتعديلات وحفظ وطباعة معاينة المعلم داخل خزينة المحفوظات:
 * يعزل تماماً تعديلات الأرشيف عن إعدادات ومسودة الاستوديو النشطة، ويدير الحفظ المزدوج للموقع و Google Drive.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PRINT_FONT_FAMILIES_SSOT,
  type DocumentAnswerVisibilityMode,
  type PDFPrintSettingsStateSSOT,
} from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import type { MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";
import { auditPrintableSheetQualityGate } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import { advisePageOrientationForQuestions } from "@math-pdf-core/pdf-layout-engine/page-orientation-advisor";
import {
  applyOrientationTransformToForms,
  applyOrientationTransformToQuestions,
  type GeometryFigureOrientationAction,
} from "@math-pdf-core/geometry-engine/geometry-figure-orientation-transformer";
import {
  applyFigureScaleDeltaToForms,
  applyFigureScaleDeltaToQuestions,
  applyQuestionFigurePatchToForms,
  applyQuestionFigurePatchToQuestions,
  clampFigureScaleOverride,
  findEditableFigureTargetInPreview,
  type PreviewFigureScaleMode,
} from "@math-pdf-core/pdf-layout-engine/preview-figure-live-mutation-helpers";
import { triggerIsolatedA4Print } from "@/features/pdf-preview-controls/pdf-isolated-print-trigger";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import { uploadSheetToGoogleDriveBridge } from "./google-drive-bridge-uploader";
import {
  appendDifficultyToDocumentTitle,
  updateVaultRecordFullMetadata,
  updateVaultRecordPatchOrDriveUrl,
  type OvermathDriveArchivedRecord,
  type VaultDocumentKind,
} from "./overmath-google-drive-vault";
import { rehydrateVaultRecordToPrintableContent } from "./vault-raw-reply-rehydrator";
import {
  buildInitialVaultPreviewSettings,
  buildVaultQuestionPersistencePatch,
  resolveVaultRecordBranchId,
} from "./drive-archive-settings-initializer";

export function useDriveArchiveTeacherPreviewController(params: {
  readonly record: OvermathDriveArchivedRecord;
  readonly defaultAnswerMode?: DocumentAnswerVisibilityMode;
  readonly onRecordUpdated?: (updated: OvermathDriveArchivedRecord) => void;
}) {
  const { record, defaultAnswerMode, onRecordUpdated } = params;
  const sheetRef = useRef<HTMLDivElement>(null);
  const rehydrated = useMemo(() => rehydrateVaultRecordToPrintableContent(record), [record]);
  const branchId = useMemo(() => resolveVaultRecordBranchId(record), [record]);

  const [pane, setPane] = useState<"preview" | "editor">("preview");
  const [localQuestions, setLocalQuestions] = useState<readonly PrintableMathQuestionItem[]>(rehydrated.questions);
  const [localForms, setLocalForms] = useState<readonly PrintableExamFormGroup[] | undefined>(rehydrated.forms);
  const [questionsDirty, setQuestionsDirty] = useState(false);
  const [settings, setSettings] = useState<PDFPrintSettingsStateSSOT>(() =>
    buildInitialVaultPreviewSettings(record, defaultAnswerMode)
  );
  const [editTitle, setEditTitle] = useState(record.titleAr);
  const [editUnit, setEditUnit] = useState(record.unitAr ?? "");
  const [editTerm, setEditTerm] = useState<1 | 2>(record.termNumber === 2 ? 2 : 1);
  const [editKind, setEditKind] = useState<VaultDocumentKind>(record.docKind);
  const [editDifficulty, setEditDifficulty] = useState<MathDifficultyLevel | undefined>(record.difficultyLevel);
  const [pagesCount, setPagesCount] = useState<number>(Math.max(1, record.pagesCount || 1));
  const [autoFitResolvedFontPt, setAutoFitResolvedFontPt] = useState<number | null>(null);
  const [selectedFormId, setSelectedFormId] = useState("all");
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const [isMetadataOpen, setIsMetadataOpen] = useState(false);
  const [isLayoutSweeping, setIsLayoutSweeping] = useState(false);
  const [showPrintRedWarning, setShowPrintRedWarning] = useState(false);
  const [editingFigureQuestionId, setEditingFigureQuestionId] = useState<string | null>(null);
  const [editorFocusTarget, setEditorFocusTarget] = useState<{
    readonly questionId: string;
    readonly formIdx?: number;
    readonly nonce: number;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setPane("preview");
    setLocalQuestions(rehydrated.questions);
    setLocalForms(rehydrated.forms);
    setQuestionsDirty(false);
    setSettings(buildInitialVaultPreviewSettings(record, defaultAnswerMode));
    setEditTitle(record.titleAr);
    setEditUnit(record.unitAr ?? "");
    setEditTerm(record.termNumber === 2 ? 2 : 1);
    setEditKind(record.docKind);
    setEditDifficulty(record.difficultyLevel);
    setPagesCount(Math.max(1, record.pagesCount || 1));
    setAutoFitResolvedFontPt(null);
    setSelectedFormId("all");
    setShowPrintRedWarning(false);
    setEditingFigureQuestionId(null);
    setSaveFeedback(null);
  }, [record.id]);

  const hasLiveQuestions = localQuestions.length > 0;
  const hasHtmlSnapshot = Boolean(record.htmlContent && record.htmlContent.trim().length > 0);
  const totalQuestionsCount = localForms
    ? localForms.reduce((s, f) => s + f.questions.length, 0)
    : localQuestions.length;
  const activeFont = PRINT_FONT_FAMILIES_SSOT[settings.fontFamilyId];
  const effectiveFontSizePt =
    settings.autoFitMode !== "off" && autoFitResolvedFontPt !== null
      ? (autoFitResolvedFontPt as PDFPrintSettingsStateSSOT["exactFontSizePt"])
      : settings.exactFontSizePt;

  const qualityReport = useMemo(
    () => auditPrintableSheetQualityGate({ questions: localForms ? undefined : localQuestions, forms: localForms }),
    [localQuestions, localForms]
  );
  const orientationAdvice = useMemo(() => advisePageOrientationForQuestions(localQuestions), [localQuestions]);
  const editingTarget = useMemo(
    () => findEditableFigureTargetInPreview(editingFigureQuestionId, localQuestions, localForms),
    [editingFigureQuestionId, localQuestions, localForms]
  );

  const handleUpdateSettings = (next: PDFPrintSettingsStateSSOT) => {
    if (
      next.autoFitMode !== settings.autoFitMode ||
      next.targetMaxPages !== settings.targetMaxPages ||
      next.exactFontSizePt !== settings.exactFontSizePt
    ) {
      setAutoFitResolvedFontPt(null);
    }
    if (next.customDocumentTitle !== settings.customDocumentTitle && next.customDocumentTitle.trim()) {
      setEditTitle(next.customDocumentTitle);
    }
    setSettings(next);
  };

  const applyMutation = useCallback(
    (nextQs: readonly PrintableMathQuestionItem[], nextFs?: readonly PrintableExamFormGroup[]) => {
      setLocalQuestions(nextQs);
      setLocalForms(nextFs);
      setQuestionsDirty(true);
    },
    []
  );

  const handlePatchQuestion = useCallback(
    (qId: string, patch: Partial<PrintableMathQuestionItem>) => {
      if (localForms && localForms.length > 0) {
        const nextFs = applyQuestionFigurePatchToForms(localForms, qId, patch);
        applyMutation(nextFs.flatMap((f) => f.questions), nextFs);
      } else {
        applyMutation(applyQuestionFigurePatchToQuestions(localQuestions, qId, patch));
      }
    },
    [localForms, localQuestions, applyMutation]
  );

  const handleScaleFigure = useCallback(
    (targetId: string, mode: PreviewFigureScaleMode) => {
      if (localForms && localForms.length > 0) {
        const nextFs = applyFigureScaleDeltaToForms(localForms, targetId, mode);
        applyMutation(nextFs.flatMap((f) => f.questions), nextFs);
      } else {
        applyMutation(applyFigureScaleDeltaToQuestions(localQuestions, targetId, mode));
      }
    },
    [localForms, localQuestions, applyMutation]
  );

  const handleTransformFigure = useCallback(
    (figureId: string, action: GeometryFigureOrientationAction) => {
      if (localForms && localForms.length > 0) {
        const nextFs = applyOrientationTransformToForms(localForms, figureId, action);
        applyMutation(nextFs.flatMap((f) => f.questions), nextFs);
      } else {
        applyMutation(applyOrientationTransformToQuestions(localQuestions, figureId, action));
      }
    },
    [localForms, localQuestions, applyMutation]
  );

  const handleApplyTargetedRepair = useCallback(
    (next: { readonly questions?: readonly PrintableMathQuestionItem[]; readonly forms?: readonly PrintableExamFormGroup[] }) => {
      const nextFs = next.forms ?? localForms;
      applyMutation(next.questions ?? nextFs?.flatMap((f) => f.questions) ?? localQuestions, nextFs);
    },
    [localForms, localQuestions, applyMutation]
  );

  const handleApplyAllAnswerFixes = useCallback(
    (fixes: ReadonlyArray<{ readonly questionId: string; readonly suggestedAnswerAr: string }>) => {
      const fixById = new Map(fixes.map((f) => [f.questionId, f.suggestedAnswerAr]));
      const patchQ = (q: PrintableMathQuestionItem): PrintableMathQuestionItem => {
        const suggested = fixById.get(q.id);
        return suggested ? { ...q, finalCanonicalAnswerAr: suggested, ...(q.solutionStepsAr?.length ? {} : { modelAnswerAr: suggested }) } : q;
      };
      const nextFs = localForms?.map((f) => ({ ...f, questions: f.questions.map(patchQ) }));
      applyMutation(nextFs ? nextFs.flatMap((f) => f.questions) : localQuestions.map(patchQ), nextFs);
    },
    [localForms, localQuestions, applyMutation]
  );

  const handleBoostFigureScale = (qId: string) => {
    const t = findEditableFigureTargetInPreview(qId, localQuestions, localForms);
    handlePatchQuestion(qId, { figureScaleOverride: clampFigureScaleOverride((t?.question.figureScaleOverride ?? 1) + 0.15) ?? 1.15 });
  };

  const executePrintNow = () => {
    setShowPrintRedWarning(false);
    const htmlToPrint = sheetRef.current?.innerHTML || record.htmlContent || "";
    if (!htmlToPrint) return;
    const editionSuffix =
      settings.answerVisibilityMode === "questions_only"
        ? " (نسخة الطالب)"
        : settings.answerVisibilityMode === "questions_with_answers"
          ? " (نسخة ولي الأمر - بالإجابات)"
          : " (نموذج الإجابة)";
    const baseTitle = appendDifficultyToDocumentTitle(editTitle.trim() || record.titleAr, editDifficulty);
    triggerIsolatedA4Print(htmlToPrint, { ...settings, customDocumentTitle: `${baseTitle}${editionSuffix}` });
  };

  const handlePrintNow = () => {
    if (isLayoutSweeping) return;
    if (hasLiveQuestions && qualityReport.redCount > 0 && !showPrintRedWarning) {
      setShowPrintRedWarning(true);
      return;
    }
    executePrintNow();
  };

  const handleSaveAllChanges = async () => {
    setIsSaving(true);
    setSaveFeedback(null);
    const cleanTitle = editTitle.trim() || record.titleAr;
    const effectiveSettings: PDFPrintSettingsStateSSOT = { ...settings, customDocumentTitle: cleanTitle };
    const fontUsed = `${activeFont.nameArabic.split("—")[0].trim()} ${effectiveFontSizePt}pt`;
    const questionPersistence =
      questionsDirty && hasLiveQuestions
        ? buildVaultQuestionPersistencePatch({ record, rehydratedBaseQuestions: rehydrated.questions, currentQuestions: localQuestions })
        : {};
    const updatedLocal = updateVaultRecordFullMetadata(record.id, {
      titleAr: cleanTitle, unitAr: editUnit, termNumber: editTerm, docKind: editKind, difficultyLevel: editDifficulty,
      pagesCount: Math.max(1, pagesCount), fontUsed, settings: effectiveSettings, ...questionPersistence,
    });
    const webhookUrl = (loadTeacherIdentitySSOT().googleDriveWebhookUrl || process.env.NEXT_PUBLIC_OVERMATH_DRIVE_WEBHOOK_URL || "").trim();
    const driveRes =
      webhookUrl && sheetRef.current?.innerHTML
        ? await uploadSheetToGoogleDriveBridge({
            webhookUrl, innerHtml: sheetRef.current.innerHTML, titleAr: cleanTitle, settings: effectiveSettings,
            termNumber: editTerm, docKind: editKind, gradeDisplay: record.gradeAr, unitAr: editUnit.trim() || undefined,
            difficultyLevel: editDifficulty, existingFileId: record.externalDriveFileId,
          })
        : { uploaded: false };
    const finalRec =
      driveRes.uploaded && (driveRes.fileUrl || driveRes.fileId)
        ? updateVaultRecordPatchOrDriveUrl(record.id, { externalDriveUrl: driveRes.fileUrl, externalDriveFileId: driveRes.fileId })
        : updatedLocal;
    if (finalRec) {
      onRecordUpdated?.(finalRec);
      setQuestionsDirty(false);
    }
    setIsSaving(false);
    setSaveFeedback(driveRes.uploaded ? "✓ حُفظ في الموقع + Drive" : "✓ حُفظ في الموقع");
    setTimeout(() => setSaveFeedback(null), 4000);
  };

  const handleCopyInSiteLink = () => {
    if (typeof window === "undefined") return;
    navigator.clipboard?.writeText(`${window.location.origin}/library?tab=archive&doc=${encodeURIComponent(record.id)}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return {
    sheetRef, branchId, pane, setPane, localQuestions, localForms, settings, setSettings,
    editTitle, setEditTitle, editUnit, setEditUnit, editTerm, setEditTerm, editKind, setEditKind,
    editDifficulty, setEditDifficulty, pagesCount, setPagesCount, setAutoFitResolvedFontPt,
    selectedFormId, setSelectedFormId, isToolsOpen, setIsToolsOpen, isMetadataOpen, setIsMetadataOpen,
    isLayoutSweeping, setIsLayoutSweeping, showPrintRedWarning, editingFigureQuestionId, setEditingFigureQuestionId,
    editorFocusTarget, setEditorFocusTarget, isSaving, saveFeedback, copiedLink,
    hasLiveQuestions, hasHtmlSnapshot, totalQuestionsCount, activeFont, effectiveFontSizePt,
    qualityReport, orientationAdvice, editingTarget, handleUpdateSettings, applyMutation,
    handlePatchQuestion, handleScaleFigure, handleTransformFigure, handleApplyTargetedRepair,
    handleApplyAllAnswerFixes, handleBoostFigureScale, executePrintNow, handlePrintNow,
    handleSaveAllChanges, handleCopyInSiteLink,
  };
}
