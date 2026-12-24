"use client";

/**
 * @file drive-archive-teacher-action-bar.tsx
 * @description شريط الإجراءات الكامل للمعلم داخل معاينة الخزينة والمحفوظات (مطابق لاستوديو التوليد):
 * إصدار المستند الثلاثي، حجم وسُمك الخط، الضبط التلقائي الذكي، زر الطباعة، فتح كل تبويبات التخصيص،
 * فتح بيانات الأرشفة، وحفظ التعديلات في الموقع و Google Drive.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import PDFDocumentEditionSegmentedSwitch from "@/features/pdf-preview-controls/pdf-document-edition-segmented-switch";
import PDFExactFontSizeControl from "@/features/pdf-preview-controls/pdf-exact-fontsize-control";
import PDFBoldWeightToggles from "@/features/pdf-preview-controls/pdf-bold-weight-toggles";

export const MODULE_ID_DRIVE_ARCHIVE_TEACHER_ACTION_BAR =
  "drive_archive_teacher_action_bar" as const;

export interface DriveArchiveTeacherActionBarProps {
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly effectiveFontSizePt: PDFPrintSettingsStateSSOT["exactFontSizePt"];
  readonly hasLiveQuestions: boolean;
  readonly questionsCount: number;
  readonly isToolsOpen: boolean;
  readonly isMetadataOpen: boolean;
  readonly isLayoutSweeping: boolean;
  readonly isSaving: boolean;
  readonly saveFeedback: string | null;
  readonly onUpdateSettings: (next: PDFPrintSettingsStateSSOT) => void;
  readonly onOpenEditor: () => void;
  readonly onPrintNow: () => void;
  readonly onToggleTools: () => void;
  readonly onToggleMetadata: () => void;
  readonly onSaveAllChanges: () => void;
}

export default function DriveArchiveTeacherActionBar({
  settings,
  effectiveFontSizePt,
  hasLiveQuestions,
  questionsCount,
  isToolsOpen,
  isMetadataOpen,
  isLayoutSweeping,
  isSaving,
  saveFeedback,
  onUpdateSettings,
  onOpenEditor,
  onPrintNow,
  onToggleTools,
  onToggleMetadata,
  onSaveAllChanges,
}: DriveArchiveTeacherActionBarProps) {
  return (
    <div className="p-2.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-sm space-y-2">
      {hasLiveQuestions && questionsCount > 0 && (
        <button
          type="button"
          onClick={onOpenEditor}
          className="w-full min-h-[44px] rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 border-2 border-emerald-400 dark:border-emerald-700 text-emerald-950 dark:text-emerald-200 text-xs font-black cursor-pointer flex items-center justify-between px-3 shadow-2xs transition-all"
        >
          <span className="flex items-center gap-1.5">
            <span>✏️</span>
            <span>معاينة وحذف وتعديل الأسئلة بصرياً (بدون رموز معقدة)</span>
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-black shrink-0">
            {questionsCount} سؤال
          </span>
        </button>
      )}

      {hasLiveQuestions && (
        <>
          <PDFDocumentEditionSegmentedSwitch
            currentMode={settings.answerVisibilityMode}
            onChangeMode={(answerVisibilityMode) =>
              onUpdateSettings({ ...settings, answerVisibilityMode })
            }
          />

          <div className="p-2 rounded-xl bg-[var(--bg-surface-muted)]/70 border border-[var(--border-hairline)]/80 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <PDFExactFontSizeControl
                currentSizePt={effectiveFontSizePt}
                onChangeSizePt={(exactFontSizePt) =>
                  onUpdateSettings({ ...settings, exactFontSizePt, autoFitMode: "off" })
                }
              />
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    autoFitMode: settings.autoFitMode === "off" ? "booklet_fill" : "off",
                  })
                }
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-all ${
                  settings.autoFitMode !== "off"
                    ? "bg-emerald-700 text-white shadow-2xs"
                    : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300"
                }`}
              >
                {settings.autoFitMode !== "off"
                  ? `✨ حجم الخط: تلقائي ذكي (${effectiveFontSizePt}pt)`
                  : "✋ يدوي — اضغط لإعادة الضبط التلقائي"}
              </button>
            </div>
            <PDFBoldWeightToggles
              boldProseText={settings.boldProseText ?? false}
              boldMathExpressions={settings.boldMathExpressions ?? true}
              onChangeBoldProse={(boldProseText) =>
                onUpdateSettings({ ...settings, boldProseText })
              }
              onChangeBoldMath={(boldMathExpressions) =>
                onUpdateSettings({ ...settings, boldMathExpressions })
              }
            />
          </div>
        </>
      )}

      <button
        type="button"
        disabled={isLayoutSweeping}
        onClick={onPrintNow}
        className="w-full min-h-[48px] rounded-xl bg-gradient-to-l from-purple-800 via-violet-700 to-[var(--hero-bg)] hover:from-purple-700 hover:to-[var(--hero-bg)] text-white text-sm font-black cursor-pointer disabled:opacity-70 disabled:cursor-wait flex items-center justify-center gap-2 shadow-sm"
      >
        {isLayoutSweeping ? (
          <>
            <span>⏳</span>
            <span>
              {settings.answerVisibilityMode !== "questions_only"
                ? "جارٍ تجهيز الصفحات والإجابات..."
                : "جارٍ تجهيز الصفحات..."}
            </span>
          </>
        ) : (
          <>
            <span>🖨️</span>
            <span>طباعة / تصدير A4 PDF</span>
          </>
        )}
      </button>

      <div className={`grid grid-cols-1 ${hasLiveQuestions ? "sm:grid-cols-3" : "sm:grid-cols-2"} gap-2`}>
        {hasLiveQuestions && (
          <button
            type="button"
            onClick={onToggleTools}
            aria-expanded={isToolsOpen}
            className={`min-h-[44px] rounded-xl text-xs font-black cursor-pointer px-2 truncate transition-colors ${
              isToolsOpen
                ? "bg-[var(--hero-bg)] text-white"
                : "bg-[var(--bg-surface-muted)] text-slate-800 dark:text-slate-100"
            }`}
          >
            🎛️ {isToolsOpen ? "إخفاء التخصيص" : "تخصيص الورقة"}
          </button>
        )}
        <button
          type="button"
          onClick={onToggleMetadata}
          aria-expanded={isMetadataOpen}
          className={`min-h-[44px] rounded-xl text-xs font-black cursor-pointer px-2 truncate transition-colors ${
            isMetadataOpen
              ? "bg-[var(--hero-bg)] text-white"
              : "bg-[var(--bg-surface-muted)] text-slate-800 dark:text-slate-100"
          }`}
        >
          🏷️ {isMetadataOpen ? "إخفاء البيانات" : "بيانات الأرشفة"}
        </button>
        <button
          type="button"
          disabled={isSaving}
          onClick={onSaveAllChanges}
          className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer px-2 truncate shadow-xs"
        >
          {saveFeedback ? saveFeedback : isSaving ? "⏳ جارٍ الحفظ..." : "💾 حفظ التعديلات (الموقع + Drive)"}
        </button>
      </div>
    </div>
  );
}
