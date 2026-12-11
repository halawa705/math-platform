"use client";

/**
 * @file drive-archive-quick-edit-bar.tsx
 * @description شريط تعديلات سريعة للمعلم داخل معاينة الخزينة:
 * يعدّل العنوان، الوحدة، الترم (١ / ٢)، النوع، والسمة اللونية مع معاينة فورية للون وتحديث مزدوج في الموقع و Google Drive.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import { useState } from "react";
import type { PrintColorThemeId } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import {
  MATH_DIFFICULTY_LEVELS_LIST,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import PDFColorThemeSelector from "@/features/pdf-preview-controls/pdf-color-theme-selector";
import type { VaultDocumentKind } from "./overmath-google-drive-vault";

export const MODULE_ID_DRIVE_ARCHIVE_QUICK_EDIT_BAR = "drive_archive_quick_edit_bar" as const;

const KIND_OPTIONS: readonly { readonly id: VaultDocumentKind; readonly label: string }[] = [
  { id: "booklet", label: "مذكرة درس" },
  { id: "monthly_review", label: "مراجعة شهرية" },
  { id: "final_review", label: "مراجعة نهائية" },
  { id: "worksheet", label: "ورقة عمل" },
  { id: "exam", label: "اختبار" },
  { id: "exam_forms", label: "نماذج امتحانية" },
];

export interface DriveArchiveQuickEditBarProps {
  readonly titleAr: string;
  readonly unitAr: string;
  readonly termNumber: 1 | 2;
  readonly docKind: VaultDocumentKind;
  readonly difficultyLevel?: MathDifficultyLevel;
  readonly colorThemeId: PrintColorThemeId;
  readonly saving: boolean;
  readonly feedback: string | null;
  readonly onChangeTitle: (v: string) => void;
  readonly onChangeUnit: (v: string) => void;
  readonly onChangeTerm: (v: 1 | 2) => void;
  readonly onChangeDocKind: (v: VaultDocumentKind) => void;
  readonly onChangeDifficultyLevel: (v: MathDifficultyLevel | undefined) => void;
  readonly onChangeColorTheme: (v: PrintColorThemeId) => void;
  readonly onSaveDualSync: () => void;
}

export default function DriveArchiveQuickEditBar({
  titleAr,
  unitAr,
  termNumber,
  docKind,
  difficultyLevel,
  colorThemeId,
  saving,
  feedback,
  onChangeTitle,
  onChangeUnit,
  onChangeTerm,
  onChangeDocKind,
  onChangeDifficultyLevel,
  onChangeColorTheme,
  onSaveDualSync,
}: DriveArchiveQuickEditBarProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mx-3 sm:mx-5 mt-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="min-h-[36px] text-xs font-black text-[var(--brand-primary)] flex items-center gap-1.5 cursor-pointer"
        >
          <span>🎨</span>
          <span>تعديلات سريعة (السمة اللونية • الترم • الوحدة • العنوان)</span>
          <span className="text-[10px] opacity-75">{open ? "▲ إخفاء" : "▼ فتح التعديل"}</span>
        </button>
        {feedback && <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-300">{feedback}</span>}
      </div>

      {open && (
        <div className="p-3 pt-2 border-t border-[var(--border-hairline)] space-y-2.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-1 block">
              <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">اسم المستند</span>
              <input
                type="text"
                value={titleAr}
                onChange={(e) => onChangeTitle(e.target.value)}
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-bold text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">اسم الوحدة (للتصنيف في المجلد والاسم)</span>
              <input
                type="text"
                value={unitAr}
                onChange={(e) => onChangeUnit(e.target.value)}
                placeholder="مثال: الوحدة الأولى — الدوال"
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-bold text-slate-900 dark:text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 block">الفصل الدراسي</span>
              <div className="flex gap-1.5">
                {([1, 2] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onChangeTerm(t)}
                    className={`flex-1 min-h-[36px] rounded-lg font-black cursor-pointer ${
                      termNumber === t ? "bg-[var(--hero-bg)] text-white" : "bg-[var(--bg-surface-muted)] text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    {t === 1 ? "الترم الأول" : "الترم الثاني"}
                  </button>
                ))}
              </div>
            </div>

            <label className="space-y-1 block">
              <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">تصنيف الخزينة</span>
              <select
                value={docKind}
                onChange={(e) => onChangeDocKind(e.target.value as VaultDocumentKind)}
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-black text-slate-900 dark:text-white"
              >
                {KIND_OPTIONS.map((k) => (
                  <option key={k.id} value={k.id}>{k.label}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">درجة الصعوبة (تظهر في الخزينة واسم الملف)</span>
            <select
              value={difficultyLevel ?? ""}
              onChange={(e) =>
                onChangeDifficultyLevel(e.target.value ? (e.target.value as MathDifficultyLevel) : undefined)
              }
              className="w-full min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-black text-slate-900 dark:text-white"
            >
              <option value="">غير محدد (شامل كل المستويات)</option>
              {MATH_DIFFICULTY_LEVELS_LIST.map((lvl) => (
                <option key={lvl.id} value={lvl.id}>
                  {lvl.labelAr} — {lvl.shortHintAr}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 block">السمة اللونية للورقة (تظهر فوراً على الورقة)</span>
            <PDFColorThemeSelector currentThemeId={colorThemeId} onChangeThemeId={onChangeColorTheme} />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={onSaveDualSync}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black cursor-pointer shadow-xs"
            >
              {saving ? "⏳ جارٍ التحديث والمزامنة..." : "✓ حفظ وتحديث (الموقع + Google Drive)"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
