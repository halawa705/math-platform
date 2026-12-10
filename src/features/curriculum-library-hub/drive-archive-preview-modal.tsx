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
  loadPersistedPDFPrintSettingsSSOT,
  type DocumentAnswerVisibilityMode,
} from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import TwoColumnNewspaperPacker from "@math-pdf-core/pdf-layout-engine/two-column-newspaper-packer";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import { auditPrintableSheetQualityGate } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import { triggerIsolatedA4Print } from "@/features/pdf-preview-controls/pdf-isolated-print-trigger";
import {
  updateDocumentQuestionsInOvermathDriveVault,
  type OvermathDriveArchivedRecord,
} from "./overmath-google-drive-vault";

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
  const [showMismatchDetails, setShowMismatchDetails] = useState(false);
  const [savedFixFeedback, setSavedFixFeedback] = useState<string | null>(null);
  const [localQuestions, setLocalQuestions] = useState<readonly PrintableMathQuestionItem[] | undefined>(
    record?.questions
  );
  const [answerMode, setAnswerMode] = useState<DocumentAnswerVisibilityMode>(
    defaultAnswerMode ?? record?.settings?.answerVisibilityMode ?? "questions_only"
  );

  useEffect(() => {
    setAnswerMode(defaultAnswerMode ?? record?.settings?.answerVisibilityMode ?? "questions_only");
    setLocalQuestions(record?.questions);
    setShowMismatchDetails(false);
    setSavedFixFeedback(null);
  }, [record?.id, record?.questions, defaultAnswerMode, record?.settings?.answerVisibilityMode]);

  const archiveAnswerMismatches = useMemo(() => {
    if (isStudentView || !localQuestions || localQuestions.length === 0) return [];
    return auditPrintableSheetQualityGate({ questions: localQuestions }).flaggedItems.filter(
      (item) => Boolean(item.answerFixSuggestion)
    );
  }, [isStudentView, localQuestions]);

  if (!record) return null;

  const hasLiveQuestions = Boolean(localQuestions && localQuestions.length > 0);
  const applyVaultAnswerFixes = (
    fixes: ReadonlyArray<{ readonly questionId: string; readonly suggestedAnswerAr: string }>
  ) => {
    if (!localQuestions) return;
    const fixMap = new Map(fixes.map((f) => [f.questionId, f.suggestedAnswerAr]));
    const nextQuestions = localQuestions.map((q) => {
      const nextAns = fixMap.get(q.id);
      return nextAns
        ? { ...q, finalCanonicalAnswerAr: nextAns, ...(q.solutionStepsAr?.length ? {} : { modelAnswerAr: nextAns }) }
        : q;
    });
    setLocalQuestions(nextQuestions);
    const updated = updateDocumentQuestionsInOvermathDriveVault(record.id, nextQuestions);
    if (updated) onRecordUpdated?.(updated);
    setSavedFixFeedback("✓ تم تصحيح وحفظ المستند في الخزينة");
    setTimeout(() => setSavedFixFeedback(null), 3500);
  };
  const hasHtmlSnapshot = Boolean(record.htmlContent && record.htmlContent.trim().length > 0);
  const baseSettings = record.settings ?? loadPersistedPDFPrintSettingsSSOT();
  const effectiveSettings = {
    ...baseSettings,
    customDocumentTitle: record.titleAr,
    answerVisibilityMode: answerMode,
  };

  const handlePrintSavedDoc = () => {
    const htmlToPrint = sheetRef.current?.innerHTML || record.htmlContent || "";
    if (!htmlToPrint) return;
    triggerIsolatedA4Print(htmlToPrint, effectiveSettings);
  };

  const handleCopyInSiteLink = () => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/library?tab=archive&doc=${encodeURIComponent(record.id)}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[94vh] flex flex-col rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* شريط علوي للتحكم والطباعة ونسخ رابط المذكرة داخل الموقع */}
        <div className="p-3 sm:p-4 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
              {record.titleAr}
            </h3>
            <p className="text-[11px] font-bold text-slate-500 truncate">
              {record.gradeAr} • {record.branchAr} • {record.pagesCount} صفحة • {record.fontUsed}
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
                className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface-muted)] text-slate-800 dark:text-slate-200 text-xs font-black cursor-pointer"
              >
                {answerMode === "questions_with_answers"
                  ? isStudentView
                    ? "📖 المذاكرة بالحلول"
                    : "👁️ بالحلول"
                  : isStudentView
                  ? "📝 إظهار الحلول للمذاكرة"
                  : "📝 أسئلة فقط"}
              </button>
            )}

            {(hasLiveQuestions || hasHtmlSnapshot) && (
              <button
                type="button"
                onClick={handlePrintSavedDoc}
                className="min-h-[40px] px-3.5 rounded-xl bg-[var(--hero-bg)] hover:bg-[var(--hero-bg)] text-white text-xs font-black cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <span>🖨️</span>
                <span>{isStudentView ? "تحميل / طباعة PDF" : "طباعة / PDF"}</span>
              </button>
            )}

            {!isStudentView && (
              <button
                type="button"
                onClick={handleCopyInSiteLink}
                className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/45 text-[var(--brand-gold)] text-xs font-black cursor-pointer flex items-center gap-1"
              >
                <span>🔗</span>
                <span>{copiedLink ? "✓ تم نسخ الرابط" : "نسخ رابط المذكرة"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] text-xs font-black text-slate-600 dark:text-slate-300 hover:bg-[var(--bg-surface-muted)] cursor-pointer"
            >
              ✕ إغلاق
            </button>
          </div>
        </div>

        {/* تنبيه مراجعة وتصحيح تعارض الإجابات المحفوظة للمعلم قبل إعادة الطباعة */}
        {!isStudentView && (archiveAnswerMismatches.length > 0 || savedFixFeedback) && (
          <div className="mx-3 sm:mx-5 mt-3 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {archiveAnswerMismatches.length > 0 ? (
                <span className="font-black text-amber-950 dark:text-amber-100">
                  ⚠️ تنبيه مراجعة: يوجد تعارض في الإجابة النهائية لـ ({archiveAnswerMismatches.length}) سؤال — راجع قبل إعادة الطباعة
                </span>
              ) : (
                <span className="font-black text-emerald-700 dark:text-emerald-300">{savedFixFeedback}</span>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                {savedFixFeedback && archiveAnswerMismatches.length > 0 && (
                  <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-black">{savedFixFeedback}</span>
                )}
                {archiveAnswerMismatches.length >= 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      applyVaultAnswerFixes(
                        archiveAnswerMismatches.map((i) => ({
                          questionId: i.questionId,
                          suggestedAnswerAr: i.answerFixSuggestion!.suggestedAnswerAr,
                        }))
                      )
                    }
                    className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] cursor-pointer"
                  >
                    ✨ تصحيح الكل وحفظ ({archiveAnswerMismatches.length})
                  </button>
                )}
                {archiveAnswerMismatches.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowMismatchDetails((v) => !v)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-white/80 dark:bg-slate-900/70 font-black text-[11px] cursor-pointer"
                  >
                    {showMismatchDetails ? "إخفاء الفروق" : "عرض الفروق"}
                  </button>
                )}
              </div>
            </div>
            {showMismatchDetails && archiveAnswerMismatches.length > 0 && (
              <div className="space-y-1">
                {archiveAnswerMismatches.map((item) => (
                  <div key={item.questionId} className="p-1.5 rounded-lg bg-white/85 dark:bg-slate-900/75 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-black">سؤال {item.questionNumber}:</span>
                      <span className="text-rose-700 dark:text-rose-300">الحالي:</span>
                      <SafeKaTeXBiDiMathRenderer text={item.answerFixSuggestion!.currentExprAr} numeralMode={effectiveSettings.numeralMode} notationLanguage={effectiveSettings.notationLanguage} />
                      <span>←</span>
                      <span className="text-emerald-700 dark:text-emerald-300">المقترح:</span>
                      <SafeKaTeXBiDiMathRenderer text={item.answerFixSuggestion!.suggestedExprAr} numeralMode={effectiveSettings.numeralMode} notationLanguage={effectiveSettings.notationLanguage} />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        applyVaultAnswerFixes([
                          { questionId: item.questionId, suggestedAnswerAr: item.answerFixSuggestion!.suggestedAnswerAr },
                        ])
                      }
                      className="min-h-[32px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black shrink-0 cursor-pointer"
                    >
                      ✨ تصحيح وحفظ
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* عارض ورق الـ A4 الفعلي داخل الموقع */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 flex flex-col items-center">
          {hasLiveQuestions ? (
            <TwoColumnNewspaperPacker
              settings={effectiveSettings}
              questions={localQuestions!}
              subtitleAr={record.gradeAr}
              sheetContainerRef={sheetRef}
            />
          ) : hasHtmlSnapshot ? (
            <div
              ref={sheetRef}
              className="w-full overflow-x-auto flex flex-col items-center gap-4"
              dangerouslySetInnerHTML={{ __html: record.htmlContent! }}
            />
          ) : (
            <div className="my-10 p-6 rounded-2xl platform-card text-center max-w-md space-y-3">
              <div className="text-3xl">📄</div>
              <h4 className="text-sm font-black">هذا السجل قديم وتم حفظه كعنوان فقط قبل تفعيل حفظ الصفحات</h4>
              <p className="text-xs font-bold text-slate-500 leading-relaxed">
                عند حفظ أي مذكرة أو اختبار جديد من الاستوديو الآن، يتم حفظ صفحات الـ A4 كاملة داخل الموقع لتفتح هنا مباشرة مع رابطها الداخلي.
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <Link
                  href="/studio"
                  className="min-h-[42px] px-4 rounded-xl bg-[var(--hero-bg)] text-white text-xs font-black flex items-center"
                >
                  ⚡ الذهاب إلى الاستوديو
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
