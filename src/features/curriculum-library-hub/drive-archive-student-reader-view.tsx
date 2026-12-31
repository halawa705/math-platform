"use client";

/**
 * @file drive-archive-student-reader-view.tsx
 * @description عارض المذكرات والمراجعات وأوراق العمل النظيف للطالب:
 * يعرض جميع صفحات الـ A4 كاملة بالتمرير السلس دون قصّ أو إخفاء أي صفحة، مع التبديل
 * البسيط بين المذاكرة بالحلول ونسخة الأسئلة فقط، وتحميل/طباعة PDF، وإخفاء جميع أدوات المعلم الفنية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 170 سطراً).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { DocumentAnswerVisibilityMode } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { getMathDifficultyLabelArSSOT } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import PDFTemplateIsolatedRouter from "@/features/pdf-preview-controls/pdf-template-isolated-router";
import PDFPreviewFormsPillTabs from "@/features/pdf-preview-controls/pdf-preview-forms-pill-tabs";
import { triggerIsolatedA4Print } from "@/features/pdf-preview-controls/pdf-isolated-print-trigger";
import {
  appendDifficultyToDocumentTitle,
  type OvermathDriveArchivedRecord,
} from "./overmath-google-drive-vault";
import { sanitizeLegacyHtmlSnapshot } from "@/core/security/safe-legacy-html-snapshot-sanitizer";
import { rehydrateVaultRecordToPrintableContent } from "./vault-raw-reply-rehydrator";
import { buildInitialVaultPreviewSettings } from "./drive-archive-settings-initializer";

export const MODULE_ID_DRIVE_ARCHIVE_STUDENT_READER_VIEW =
  "drive_archive_student_reader_view" as const;

export interface DriveArchiveStudentReaderViewProps {
  readonly record: OvermathDriveArchivedRecord;
  readonly defaultAnswerMode?: DocumentAnswerVisibilityMode;
  readonly onClose: () => void;
}

export default function DriveArchiveStudentReaderView({
  record,
  defaultAnswerMode,
  onClose,
}: DriveArchiveStudentReaderViewProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const rehydrated = useMemo(() => rehydrateVaultRecordToPrintableContent(record), [record]);
  const [answerMode, setAnswerMode] = useState<DocumentAnswerVisibilityMode>(
    defaultAnswerMode ?? record.settings?.answerVisibilityMode ?? "questions_only"
  );
  const [selectedFormId, setSelectedFormId] = useState<string>("all");
  const [pagesCount, setPagesCount] = useState<number>(record.pagesCount || 1);
  const [isLayoutSweeping, setIsLayoutSweeping] = useState<boolean>(false);

  useEffect(() => {
    setAnswerMode(defaultAnswerMode ?? record.settings?.answerVisibilityMode ?? "questions_only");
    setSelectedFormId("all");
    setPagesCount(record.pagesCount || 1);
  }, [record.id, record.pagesCount, record.settings?.answerVisibilityMode, defaultAnswerMode]);

  const hasLiveQuestions = rehydrated.questions.length > 0;
  const hasHtmlSnapshot = Boolean(record.htmlContent && record.htmlContent.trim().length > 0);
  const effectiveSettings = useMemo(
    () => ({
      ...buildInitialVaultPreviewSettings(record, defaultAnswerMode),
      answerVisibilityMode: answerMode,
      customDocumentTitle: record.titleAr,
    }),
    [record, defaultAnswerMode, answerMode]
  );

  const handlePrintSavedDoc = () => {
    if (isLayoutSweeping) return;
    const htmlToPrint = sheetRef.current?.innerHTML || record.htmlContent || "";
    if (!htmlToPrint) return;
    const fileTitle = appendDifficultyToDocumentTitle(record.titleAr, record.difficultyLevel);
    triggerIsolatedA4Print(htmlToPrint, { ...effectiveSettings, customDocumentTitle: fileTitle });
  };

  return (
    <>
      <div className="shrink-0 p-3 sm:p-4 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
            {record.titleAr}
          </h3>
          <p className="text-[11px] font-bold text-slate-500 truncate">
            {record.gradeAr} • {record.branchAr}
            {record.difficultyLevel ? ` • مستوى: ${getMathDifficultyLabelArSSOT(record.difficultyLevel)}` : ""}
            {` • ${pagesCount} صفحة`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {hasLiveQuestions && (
            <button
              type="button"
              onClick={() =>
                setAnswerMode((m) =>
                  m === "questions_with_answers" ? "questions_only" : "questions_with_answers"
                )
              }
              className="min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface-muted)] text-slate-800 dark:text-slate-200 text-xs font-black cursor-pointer"
            >
              {answerMode === "questions_with_answers" ? "📖 المذاكرة بالحلول" : "📝 إظهار الحلول للمذاكرة"}
            </button>
          )}
          {(hasLiveQuestions || hasHtmlSnapshot) && (
            <button
              type="button"
              disabled={isLayoutSweeping}
              onClick={handlePrintSavedDoc}
              className="min-h-[42px] px-3.5 rounded-xl bg-[var(--hero-bg)] text-white text-xs font-black cursor-pointer disabled:opacity-65 disabled:cursor-wait flex items-center gap-1.5 shadow-xs"
            >
              <span>{isLayoutSweeping ? "⏳" : "🖨️"}</span>
              <span>{isLayoutSweeping ? "جارٍ التجهيز…" : "تحميل / طباعة PDF"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] text-xs font-black text-slate-600 dark:text-slate-300 hover:bg-[var(--bg-surface-muted)] cursor-pointer"
          >
            ✕ إغلاق
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 sm:p-5">
        <div className="w-full max-w-[860px] mx-auto space-y-3 pb-8">
          {hasLiveQuestions && rehydrated.forms && rehydrated.forms.length > 1 && (
            <PDFPreviewFormsPillTabs
              forms={rehydrated.forms}
              selectedFormId={selectedFormId}
              onSelectFormId={setSelectedFormId}
            />
          )}

          {hasLiveQuestions ? (
            <PDFTemplateIsolatedRouter
              settings={effectiveSettings}
              questions={rehydrated.questions}
              customForms={rehydrated.forms}
              selectedFormId={selectedFormId}
              gradeNameAr={record.gradeAr}
              sheetContainerRef={sheetRef}
              onPagesCountChange={setPagesCount}
              onAutoFitResolvedLines={() => undefined}
              onAutoFitResolvedFontPt={() => undefined}
              onSweepingChange={setIsLayoutSweeping}
              hideTeacherDiagnostics
            />
          ) : hasHtmlSnapshot ? (
            <div
              ref={sheetRef}
              className="w-full overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: sanitizeLegacyHtmlSnapshot(record.htmlContent!) }}
            />
          ) : (
            <div className="my-10 p-6 rounded-2xl platform-card text-center max-w-md mx-auto space-y-3">
              <div className="text-3xl">📄</div>
              <h4 className="text-sm font-black">هذا الملف قيد التحديث حالياً</h4>
              <p className="text-xs font-bold text-slate-500 leading-relaxed">
                سيتم توفير نسخة المعاينة والطباعة لهذا الملف قريباً من معلمك.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
