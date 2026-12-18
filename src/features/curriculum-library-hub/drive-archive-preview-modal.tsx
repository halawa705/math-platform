"use client";

/**
 * @file drive-archive-preview-modal.tsx
 * @description عارض المذكرة / الاختبار المدمج داخل المنصة (In-Site A4 Document Viewer):
 * يعرض صفحات الـ A4 المحفوظة مباشرة داخل الموقع عبر `TwoColumnNewspaperPacker` مع التبديل الفوري
 * بين نسخة الطالب (أسئلة فقط) ونسخة المعلم (بالحلول)، والطباعة الفورية بصيغة Vector PDF، ونسخ رابط المذكرة الداخلي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 175 سطراً).
 */

import { useEffect, useMemo, useState, useRef } from "react";
import Link from "next/link";
import {
  loadPersistedPDFPrintSettingsSSOT, type DocumentAnswerVisibilityMode, type PrintColorThemeId,
} from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import TwoColumnNewspaperPacker from "@math-pdf-core/pdf-layout-engine/two-column-newspaper-packer";
import ModernEditorialTemplatePacker from "@math-pdf-core/pdf-layout-engine/modern-editorial-template-packer";
import MultiFormNewspaperPacker from "@math-pdf-core/pdf-layout-engine/multi-form-newspaper-packer";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import { auditPrintableSheetQualityGate } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import { triggerIsolatedA4Print } from "@/features/pdf-preview-controls/pdf-isolated-print-trigger";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import DriveArchiveMismatchBanner from "./drive-archive-mismatch-banner";
import DriveArchiveQuickEditBar from "./drive-archive-quick-edit-bar";
import { uploadSheetToGoogleDriveBridge } from "./google-drive-bridge-uploader";
import { appendDifficultyToDocumentTitle, updateVaultRecordFullMetadata, updateVaultRecordPatchOrDriveUrl, type OvermathDriveArchivedRecord, type VaultDocumentKind } from "./overmath-google-drive-vault";
import { getMathDifficultyLabelArSSOT, type MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import { rehydrateVaultRecordToPrintableContent, type VaultQuestionOverridePatch } from "./vault-raw-reply-rehydrator";

export const MODULE_ID_DRIVE_ARCHIVE_PREVIEW_MODAL =
  "drive_archive_preview_modal" as const;

export interface DriveArchivePreviewModalProps {
  readonly record: OvermathDriveArchivedRecord | null;
  readonly isStudentView?: boolean;
  readonly defaultAnswerMode?: DocumentAnswerVisibilityMode;
  readonly onRecordUpdated?: (updated: OvermathDriveArchivedRecord) => void;
  readonly onClose: () => void;
}

export default function DriveArchivePreviewModal({
  record,
  isStudentView = false,
  defaultAnswerMode,
  onRecordUpdated,
  onClose,
}: DriveArchivePreviewModalProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [savedFixFeedback, setSavedFixFeedback] = useState<string | null>(null);
  const rehydratedInitial = useMemo(
    () => (record ? rehydrateVaultRecordToPrintableContent(record) : { questions: [] }),
    [record]
  );
  const [localQuestions, setLocalQuestions] = useState<readonly PrintableMathQuestionItem[]>(
    rehydratedInitial.questions
  );
  const [answerMode, setAnswerMode] = useState<DocumentAnswerVisibilityMode>(
    defaultAnswerMode ?? record?.settings?.answerVisibilityMode ?? "questions_only"
  );
  const [editTitle, setEditTitle] = useState(record?.titleAr ?? "");
  const [editUnit, setEditUnit] = useState(record?.unitAr ?? "");
  const [editTerm, setEditTerm] = useState<1 | 2>(record?.termNumber === 2 ? 2 : 1);
  const [editKind, setEditKind] = useState<VaultDocumentKind>(record?.docKind ?? "booklet");
  const [editDifficulty, setEditDifficulty] = useState<MathDifficultyLevel | undefined>(record?.difficultyLevel);
  const [editColorThemeId, setEditColorThemeId] = useState<PrintColorThemeId>(record?.settings?.colorThemeId ?? "sky_editorial");
  const [savingQuickEdit, setSavingQuickEdit] = useState(false);
  const [quickEditFeedback, setQuickEditFeedback] = useState<string | null>(null);

  useEffect(() => {
    setAnswerMode(defaultAnswerMode ?? record?.settings?.answerVisibilityMode ?? "questions_only");
    setLocalQuestions(rehydratedInitial.questions);
    setEditTitle(record?.titleAr ?? "");
    setEditUnit(record?.unitAr ?? "");
    setEditTerm(record?.termNumber === 2 ? 2 : 1);
    setEditKind(record?.docKind ?? "booklet");
    setEditDifficulty(record?.difficultyLevel);
    setEditColorThemeId(record?.settings?.colorThemeId ?? loadPersistedPDFPrintSettingsSSOT().colorThemeId);
    setSavedFixFeedback(null);
    setQuickEditFeedback(null);
  }, [record?.id, record?.titleAr, record?.unitAr, record?.termNumber, record?.docKind, record?.difficultyLevel, record?.settings?.colorThemeId, rehydratedInitial.questions, defaultAnswerMode, record?.settings?.answerVisibilityMode]);

  const archiveAnswerMismatches = useMemo(() => {
    if (isStudentView || localQuestions.length === 0) return [];
    return auditPrintableSheetQualityGate({ questions: localQuestions }).flaggedItems.filter(
      (item) => Boolean(item.answerFixSuggestion)
    );
  }, [isStudentView, localQuestions]);

  if (!record) return null;

  const hasLiveQuestions = localQuestions.length > 0;
  const patchedForms = rehydratedInitial.forms?.map((f) => {
    const byId = new Map(localQuestions.map((q) => [q.id, q]));
    return { ...f, questions: f.questions.map((q) => byId.get(q.id) ?? q) };
  });
  const applyVaultAnswerFixes = (
    fixes: ReadonlyArray<{ readonly questionId: string; readonly suggestedAnswerAr: string }>
  ) => {
    if (localQuestions.length === 0) return;
    const fixMap = new Map(fixes.map((f) => [f.questionId, f.suggestedAnswerAr]));
    const nextQuestions = localQuestions.map((q) => {
      const nextAns = fixMap.get(q.id);
      return nextAns
        ? { ...q, finalCanonicalAnswerAr: nextAns, ...(q.solutionStepsAr?.length ? {} : { modelAnswerAr: nextAns }) }
        : q;
    });
    setLocalQuestions(nextQuestions);
    let updated: OvermathDriveArchivedRecord | null = null;
    if (record.rawSourcePayload) {
      const mergedPatches: Record<string, VaultQuestionOverridePatch> = { ...(record.questionPatchesById ?? {}) };
      for (const f of fixes) {
        mergedPatches[f.questionId] = { ...mergedPatches[f.questionId], finalCanonicalAnswerAr: f.suggestedAnswerAr };
      }
      updated = updateVaultRecordPatchOrDriveUrl(record.id, { questionPatchesById: mergedPatches });
    } else {
      updated = updateVaultRecordPatchOrDriveUrl(record.id, { questions: nextQuestions });
    }
    if (updated) onRecordUpdated?.(updated);
    setSavedFixFeedback("✓ تم تصحيح وحفظ المستند في الخزينة");
    setTimeout(() => setSavedFixFeedback(null), 3500);
  };
  const hasHtmlSnapshot = Boolean(record.htmlContent && record.htmlContent.trim().length > 0);
  const baseSettings = record.settings ?? loadPersistedPDFPrintSettingsSSOT();
  const effectiveSettings = {
    ...baseSettings,
    colorThemeId: isStudentView ? baseSettings.colorThemeId : editColorThemeId,
    customDocumentTitle: isStudentView ? record.titleAr : (editTitle.trim() || record.titleAr),
    answerVisibilityMode: answerMode,
  };

  const handleSaveDualQuickEdit = async () => {
    setSavingQuickEdit(true);
    setQuickEditFeedback(null);
    const updatedLocal = updateVaultRecordFullMetadata(record.id, {
      titleAr: editTitle,
      unitAr: editUnit,
      termNumber: editTerm,
      docKind: editKind,
      difficultyLevel: editDifficulty,
      settings: effectiveSettings,
    });
    const identity = loadTeacherIdentitySSOT();
    const webhookUrl = (identity.googleDriveWebhookUrl || process.env.NEXT_PUBLIC_OVERMATH_DRIVE_WEBHOOK_URL || "").trim();
    const driveRes = webhookUrl && sheetRef.current?.innerHTML
      ? await uploadSheetToGoogleDriveBridge({
          webhookUrl,
          innerHtml: sheetRef.current.innerHTML,
          titleAr: editTitle.trim() || record.titleAr,
          settings: effectiveSettings,
          termNumber: editTerm,
          docKind: editKind,
          gradeDisplay: record.gradeAr,
          unitAr: editUnit.trim() || undefined,
          difficultyLevel: editDifficulty,
          existingFileId: record.externalDriveFileId,
        })
      : { uploaded: false };
    const finalRec = driveRes.uploaded && (driveRes.fileUrl || driveRes.fileId)
      ? updateVaultRecordPatchOrDriveUrl(record.id, { externalDriveUrl: driveRes.fileUrl, externalDriveFileId: driveRes.fileId })
      : updatedLocal;
    if (finalRec) onRecordUpdated?.(finalRec);
    setSavingQuickEdit(false);
    setQuickEditFeedback(driveRes.uploaded ? "✓ تم التحديث في الموقع + Google Drive" : "✓ تم التحديث وحُفظ في الموقع");
    setTimeout(() => setQuickEditFeedback(null), 4000);
  };

  const handlePrintSavedDoc = () => {
    const htmlToPrint = sheetRef.current?.innerHTML || record.htmlContent || "";
    if (!htmlToPrint) return;
    const fileTitle = appendDifficultyToDocumentTitle(
      effectiveSettings.customDocumentTitle,
      isStudentView ? record.difficultyLevel : editDifficulty
    );
    triggerIsolatedA4Print(htmlToPrint, { ...effectiveSettings, customDocumentTitle: fileTitle });
  };

  const handleCopyInSiteLink = () => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/library?tab=archive&doc=${encodeURIComponent(record.id)}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div dir="rtl" className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto" onClick={onClose}>
      <div className="w-full max-w-4xl max-h-[94vh] flex flex-col rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="p-3 sm:p-4 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">{record.titleAr}</h3>
            <p className="text-[11px] font-bold text-slate-500 truncate">
              {record.gradeAr} • {record.branchAr}
              {record.difficultyLevel ? ` • مستوى: ${getMathDifficultyLabelArSSOT(record.difficultyLevel)}` : ""} • {record.pagesCount} صفحة • {record.fontUsed}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {hasLiveQuestions && (
              <button type="button" onClick={() => setAnswerMode((m) => (m === "questions_with_answers" ? "questions_only" : "questions_with_answers"))} className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface-muted)] text-slate-800 dark:text-slate-200 text-xs font-black cursor-pointer">
                {answerMode === "questions_with_answers" ? (isStudentView ? "📖 المذاكرة بالحلول" : "👁️ بالحلول") : isStudentView ? "📝 إظهار الحلول للمذاكرة" : "📝 أسئلة فقط"}
              </button>
            )}
            {(hasLiveQuestions || hasHtmlSnapshot) && (
              <button type="button" onClick={handlePrintSavedDoc} className="min-h-[40px] px-3.5 rounded-xl bg-[var(--hero-bg)] text-white text-xs font-black cursor-pointer flex items-center gap-1.5 shadow-xs">
                <span>🖨️</span><span>{isStudentView ? "تحميل / طباعة PDF" : "طباعة / PDF"}</span>
              </button>
            )}
            {!isStudentView && record.externalDriveUrl && (
              <a href={record.externalDriveUrl} target="_blank" rel="noopener noreferrer" className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1">
                <span>📂</span><span>Google Drive</span>
              </a>
            )}
            {!isStudentView && (
              <button type="button" onClick={handleCopyInSiteLink} className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/45 text-[var(--brand-gold)] text-xs font-black cursor-pointer flex items-center gap-1">
                <span>🔗</span><span>{copiedLink ? "✓ تم نسخ الرابط" : "نسخ رابط المذكرة"}</span>
              </button>
            )}
            <button type="button" onClick={onClose} className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] text-xs font-black text-slate-600 dark:text-slate-300 hover:bg-[var(--bg-surface-muted)] cursor-pointer">✕ إغلاق</button>
          </div>
        </div>

        {!isStudentView && (
          <DriveArchiveQuickEditBar
            titleAr={editTitle} unitAr={editUnit} termNumber={editTerm} docKind={editKind} difficultyLevel={editDifficulty} colorThemeId={editColorThemeId}
            saving={savingQuickEdit} feedback={quickEditFeedback} onChangeTitle={setEditTitle} onChangeUnit={setEditUnit}
            onChangeTerm={setEditTerm} onChangeDocKind={setEditKind} onChangeDifficultyLevel={setEditDifficulty} onChangeColorTheme={setEditColorThemeId} onSaveDualSync={() => void handleSaveDualQuickEdit()}
          />
        )}

        {!isStudentView && (
          <DriveArchiveMismatchBanner
            mismatches={archiveAnswerMismatches} savedFixFeedback={savedFixFeedback}
            numeralMode={effectiveSettings.numeralMode} notationLanguage={effectiveSettings.notationLanguage} onApplyFixes={applyVaultAnswerFixes}
          />
        )}

        <div className="flex-1 overflow-y-auto p-3 sm:p-5 flex flex-col items-center">
          {hasLiveQuestions && patchedForms && patchedForms.length > 0 ? (
            <MultiFormNewspaperPacker forms={patchedForms} settings={effectiveSettings} subtitleAr={record.gradeAr} sheetContainerRef={sheetRef} />
          ) : hasLiveQuestions && effectiveSettings.paperTemplateId === "modern_editorial_handout" ? (
            <ModernEditorialTemplatePacker settings={effectiveSettings} questions={localQuestions} subtitleAr={record.gradeAr} sheetContainerRef={sheetRef} />
          ) : hasLiveQuestions ? (
            <TwoColumnNewspaperPacker settings={effectiveSettings} questions={localQuestions} subtitleAr={record.gradeAr} sheetContainerRef={sheetRef} />
          ) : hasHtmlSnapshot ? (
            <div ref={sheetRef} className="w-full overflow-x-auto flex flex-col items-center gap-4" dangerouslySetInnerHTML={{ __html: record.htmlContent! }} />
          ) : (
            <div className="my-10 p-6 rounded-2xl platform-card text-center max-w-md space-y-3">
              <div className="text-3xl">📄</div>
              <h4 className="text-sm font-black">
                {isStudentView
                  ? "هذا الملف قيد التحديث حالياً"
                  : "هذا السجل قديم وتم حفظه كعنوان فقط قبل تفعيل حفظ الصفحات"}
              </h4>
              <p className="text-xs font-bold text-slate-500 leading-relaxed">
                {isStudentView
                  ? "سيتم توفير نسخة المعاينة والطباعة لهذا الملف قريباً من معلمك."
                  : "عند حفظ أي مذكرة أو اختبار جديد من الاستوديو الآن، يتم حفظ صفحات الـ A4 كاملة داخل الموقع لتفتح هنا مباشرة."}
              </p>
              {!isStudentView && (
                <div className="flex items-center justify-center gap-2 pt-2">
                  <Link href="/studio" className="min-h-[42px] px-4 rounded-xl bg-[var(--hero-bg)] text-white text-xs font-black flex items-center">⚡ الذهاب إلى الاستوديو</Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
