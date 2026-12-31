"use client";

/**
 * @file drive-archive-teacher-studio-preview.tsx
 * @description معاينة المعلم الكاملة للمذكرات والمراجعات والاختبارات والنماذج المحفوظة في الخزينة:
 * تمنح 100% من أدوات استوديو الطباعة مع عزل كامل عن مسودة الاستوديو النشطة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import Link from "next/link";
import type { DocumentAnswerVisibilityMode } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { getMathDifficultyLabelArSSOT } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import { GeometryFigureInteractiveTransformProvider } from "@math-pdf-core/pdf-layout-engine/geometry-figure-interactive-transform-context";
import PDFControlsGroupedToolPanel from "@/features/pdf-preview-controls/pdf-controls-grouped-tool-panel";
import PDFTemplateIsolatedRouter from "@/features/pdf-preview-controls/pdf-template-isolated-router";
import PDFOrientationRecommendationBanner from "@/features/pdf-preview-controls/pdf-orientation-recommendation-banner";
import PDFPreviewFormsPillTabs from "@/features/pdf-preview-controls/pdf-preview-forms-pill-tabs";
import PDFPreviewRedWarningBanner from "@/features/pdf-preview-controls/pdf-preview-red-warning-banner";
import { sanitizeLegacyHtmlSnapshot } from "@/core/security/safe-legacy-html-snapshot-sanitizer";
import PDFPreviewFigureQuickEditModal from "@/features/pdf-preview-controls/pdf-preview-figure-quick-edit-modal";
import PdfLowerPrimaryEasternNumeralReminderBanner from "@/features/pdf-preview-controls/pdf-lower-primary-eastern-numeral-reminder-banner";
import StudioQualityGateSummaryCard from "@/features/generation-studio-hub/studio-quality-gate-summary-card";
import StudioPrintableQuestionsVisualEditor from "@/features/generation-studio-hub/studio-printable-questions-visual-editor";
import DriveArchiveTeacherActionBar from "./drive-archive-teacher-action-bar";
import DriveArchiveMetadataEditorPanel from "./drive-archive-metadata-editor-panel";
import type { OvermathDriveArchivedRecord } from "./overmath-google-drive-vault";
import { useDriveArchiveTeacherPreviewController } from "./use-drive-archive-teacher-preview-controller";

export const MODULE_ID_DRIVE_ARCHIVE_TEACHER_STUDIO_PREVIEW =
  "drive_archive_teacher_studio_preview" as const;

export interface DriveArchiveTeacherStudioPreviewProps {
  readonly record: OvermathDriveArchivedRecord;
  readonly defaultAnswerMode?: DocumentAnswerVisibilityMode;
  readonly onRecordUpdated?: (updated: OvermathDriveArchivedRecord) => void;
  readonly onClose: () => void;
}

export default function DriveArchiveTeacherStudioPreview({
  record,
  defaultAnswerMode,
  onRecordUpdated,
  onClose,
}: DriveArchiveTeacherStudioPreviewProps) {
  const c = useDriveArchiveTeacherPreviewController({ record, defaultAnswerMode, onRecordUpdated });

  return (
    <>
      <div className="shrink-0 p-3 sm:p-4 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">{c.editTitle || record.titleAr}</h3>
          <p className="text-[11px] font-bold text-slate-500 truncate">
            {record.gradeAr} • {record.branchAr}
            {c.editDifficulty ? ` • مستوى: ${getMathDifficultyLabelArSSOT(c.editDifficulty)}` : ""}
            {` • ${c.pagesCount} صفحة • ${c.activeFont.nameArabic.split("—")[0].trim()} ${c.effectiveFontSizePt}pt`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {record.externalDriveUrl && (
            <a href={record.externalDriveUrl} target="_blank" rel="noopener noreferrer" className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1">
              <span>📂</span><span>Google Drive</span>
            </a>
          )}
          <button type="button" onClick={c.handleCopyInSiteLink} className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/45 text-[var(--brand-gold)] text-xs font-black cursor-pointer flex items-center gap-1">
            <span>🔗</span><span>{c.copiedLink ? "✓ تم النسخ" : "نسخ الرابط"}</span>
          </button>
          <button type="button" onClick={onClose} className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] text-xs font-black text-slate-600 dark:text-slate-300 hover:bg-[var(--bg-surface-muted)] cursor-pointer">✕ إغلاق</button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 sm:p-5">
        <div className="w-full max-w-4xl mx-auto space-y-3 pb-8">
          {c.pane === "editor" && c.hasLiveQuestions ? (
            <StudioPrintableQuestionsVisualEditor
              questions={c.localForms ? undefined : c.localQuestions}
              forms={c.localForms}
              branchId={c.branchId}
              gradeId={record.gradeId}
              notationLanguage={c.settings.notationLanguage}
              numeralMode={c.settings.numeralMode}
              initialFocusQuestionId={c.editorFocusTarget?.questionId}
              initialFocusFormIdx={c.editorFocusTarget?.formIdx}
              focusNonce={c.editorFocusTarget?.nonce}
              onUpdateQuestions={(nextQs) => c.applyMutation(nextQs)}
              onUpdateForms={(nextFs) => c.applyMutation(nextFs.flatMap((f) => f.questions), nextFs)}
              onReplaceQuestionsAndForms={c.handleApplyTargetedRepair}
              onGoToPreview={() => c.setPane("preview")}
              onBackToBuilder={() => c.setPane("preview")}
            />
          ) : (
            <>
              {(c.hasLiveQuestions || c.hasHtmlSnapshot) && (
                <DriveArchiveTeacherActionBar
                  settings={c.settings}
                  effectiveFontSizePt={c.effectiveFontSizePt}
                  hasLiveQuestions={c.hasLiveQuestions}
                  questionsCount={c.totalQuestionsCount}
                  isToolsOpen={c.isToolsOpen}
                  isMetadataOpen={c.isMetadataOpen}
                  isLayoutSweeping={c.isLayoutSweeping}
                  isSaving={c.isSaving}
                  saveFeedback={c.saveFeedback}
                  onUpdateSettings={c.handleUpdateSettings}
                  onOpenEditor={() => c.setPane("editor")}
                  onPrintNow={c.handlePrintNow}
                  onToggleTools={() => c.setIsToolsOpen((v) => !v)}
                  onToggleMetadata={() => c.setIsMetadataOpen((v) => !v)}
                  onSaveAllChanges={() => void c.handleSaveAllChanges()}
                />
              )}
              {c.hasLiveQuestions && (
                <PdfLowerPrimaryEasternNumeralReminderBanner
                  gradeId={record.gradeId}
                  gradeNameAr={record.gradeAr}
                  numeralMode={c.settings.numeralMode}
                  onSwitchToEastern={() => c.handleUpdateSettings({ ...c.settings, numeralMode: "eastern", notationLanguage: "arabic" })}
                />
              )}
              {c.showPrintRedWarning && (
                <PDFPreviewRedWarningBanner redCount={c.qualityReport.redCount} onOpenQuestionsEditor={() => c.setPane("editor")} onContinuePrintAnyway={c.executePrintNow} />
              )}
              {c.hasLiveQuestions && c.qualityReport.totalQuestions > 0 && (
                <StudioQualityGateSummaryCard
                  report={c.qualityReport}
                  onJumpToQuestion={(questionId, formIdx) => { c.setEditorFocusTarget({ questionId, formIdx, nonce: Date.now() }); c.setPane("editor"); }}
                  onOpenEditorFromPreview={() => c.setPane("editor")}
                  onBoostFigureScale={c.handleBoostFigureScale}
                  onApplyAnswerFix={(qId, suggestedAnswerAr) => c.handlePatchQuestion(qId, { finalCanonicalAnswerAr: suggestedAnswerAr })}
                  onApplyAllAnswerFixes={c.handleApplyAllAnswerFixes}
                  repairContext={{ questions: c.localForms ? undefined : c.localQuestions, forms: c.localForms, branchId: c.branchId, gradeId: record.gradeId, notationLanguage: c.settings.notationLanguage, numeralMode: c.settings.numeralMode, onApplyRepairedSheet: c.handleApplyTargetedRepair }}
                />
              )}
              {c.isMetadataOpen && (
                <DriveArchiveMetadataEditorPanel
                  titleAr={c.editTitle}
                  unitAr={c.editUnit}
                  termNumber={c.editTerm}
                  docKind={c.editKind}
                  difficultyLevel={c.editDifficulty}
                  onChangeTitle={(v) => { c.setEditTitle(v); c.setSettings((s) => ({ ...s, customDocumentTitle: v })); }}
                  onChangeUnit={c.setEditUnit}
                  onChangeTerm={c.setEditTerm}
                  onChangeDocKind={c.setEditKind}
                  onChangeDifficultyLevel={c.setEditDifficulty}
                />
              )}
              {c.isToolsOpen && c.hasLiveQuestions && (
                <PDFControlsGroupedToolPanel
                  settings={c.settings}
                  orientationRecommendationAr={c.orientationAdvice.adviceMessageAr}
                  onChangeSettings={c.handleUpdateSettings}
                  onApplyHeaderChanges={() => void c.handleSaveAllChanges()}
                />
              )}
              {c.hasLiveQuestions && (
                <PDFOrientationRecommendationBanner
                  advice={c.orientationAdvice}
                  currentOrientation={c.settings.pageOrientation ?? "portrait"}
                  onSwitchOrientation={(pageOrientation) => c.handleUpdateSettings({ ...c.settings, pageOrientation })}
                />
              )}
              {c.hasLiveQuestions && c.localForms && (
                <PDFPreviewFormsPillTabs forms={c.localForms} selectedFormId={c.selectedFormId} onSelectFormId={c.setSelectedFormId} />
              )}
              {c.hasLiveQuestions ? (
                <GeometryFigureInteractiveTransformProvider onTransformFigure={c.handleTransformFigure} onScaleFigure={c.handleScaleFigure} onEditFigure={c.setEditingFigureQuestionId}>
                  <PDFTemplateIsolatedRouter
                    settings={c.settings}
                    questions={c.localQuestions}
                    customForms={c.localForms}
                    selectedFormId={c.selectedFormId}
                    gradeNameAr={record.gradeAr}
                    sheetContainerRef={c.sheetRef}
                    onPagesCountChange={c.setPagesCount}
                    onAutoFitResolvedLines={(lines) => c.setSettings((s) => (s.hasManualEssayLinesLock ? s : { ...s, essayAnswerLinesCount: lines }))}
                    onAutoFitResolvedFontPt={c.setAutoFitResolvedFontPt}
                    onSweepingChange={c.setIsLayoutSweeping}
                  />
                </GeometryFigureInteractiveTransformProvider>
              ) : c.hasHtmlSnapshot ? (
                <div ref={c.sheetRef} className="w-full overflow-x-auto" dangerouslySetInnerHTML={{ __html: sanitizeLegacyHtmlSnapshot(record.htmlContent!) }} />
              ) : (
                <div className="my-10 p-6 rounded-2xl platform-card text-center max-w-md mx-auto space-y-3">
                  <div className="text-3xl">📄</div>
                  <h4 className="text-sm font-black">هذا السجل قديم وتم حفظه كعنوان فقط قبل تفعيل حفظ الصفحات</h4>
                  <p className="text-xs font-bold text-slate-500 leading-relaxed">عند حفظ أي مذكرة أو اختبار جديد من الاستوديو الآن، يتم حفظه بكامل أدوات المعاينة والتخصيص داخل الموقع.</p>
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <Link href="/studio" className="min-h-[42px] px-4 rounded-xl bg-[var(--hero-bg)] text-white text-xs font-black flex items-center">⚡ الذهاب إلى الاستوديو</Link>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {c.editingTarget && (
        <PDFPreviewFigureQuickEditModal
          question={c.editingTarget.question}
          numeralMode={c.settings.numeralMode}
          notationLanguage={c.settings.notationLanguage}
          onScaleFigure={c.handleScaleFigure}
          onPatchQuestion={c.handlePatchQuestion}
          onOpenFullQuestionEditor={(qId) => { c.setEditingFigureQuestionId(null); c.setEditorFocusTarget({ questionId: qId, formIdx: c.editingTarget?.formIdx, nonce: Date.now() }); c.setPane("editor"); }}
          onClose={() => c.setEditingFigureQuestionId(null)}
        />
      )}
    </>
  );
}
