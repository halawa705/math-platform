"use client";

/**
 * @file drive-archive-metadata-editor-panel.tsx
 * @description لوحة تعديل بيانات الأرشفة فقط للمعلم داخل معاينة الخزينة (العنوان، الوحدة، الترم، التصنيف، الصعوبة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطراً).
 */

import {
  MATH_DIFFICULTY_LEVELS_LIST,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import type { VaultDocumentKind } from "./overmath-google-drive-vault";

export const MODULE_ID_DRIVE_ARCHIVE_METADATA_EDITOR_PANEL =
  "drive_archive_metadata_editor_panel" as const;

const KIND_OPTIONS: readonly { readonly id: VaultDocumentKind; readonly label: string }[] = [
  { id: "booklet", label: "مذكرة درس" },
  { id: "monthly_review", label: "مراجعة شهرية" },
  { id: "final_review", label: "مراجعة نهائية" },
  { id: "worksheet", label: "ورقة عمل" },
  { id: "exam", label: "اختبار" },
  { id: "exam_forms", label: "نماذج امتحانية" },
];

export interface DriveArchiveMetadataEditorPanelProps {
  readonly titleAr: string;
  readonly unitAr: string;
  readonly termNumber: 1 | 2;
  readonly docKind: VaultDocumentKind;
  readonly difficultyLevel?: MathDifficultyLevel;
  readonly onChangeTitle: (v: string) => void;
  readonly onChangeUnit: (v: string) => void;
  readonly onChangeTerm: (v: 1 | 2) => void;
  readonly onChangeDocKind: (v: VaultDocumentKind) => void;
  readonly onChangeDifficultyLevel: (v: MathDifficultyLevel | undefined) => void;
}

export default function DriveArchiveMetadataEditorPanel({
  titleAr,
  unitAr,
  termNumber,
  docKind,
  difficultyLevel,
  onChangeTitle,
  onChangeUnit,
  onChangeTerm,
  onChangeDocKind,
  onChangeDifficultyLevel,
}: DriveArchiveMetadataEditorPanelProps) {
  return (
    <div className="p-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2.5 text-xs">
      <div className="text-[11px] font-black text-[var(--brand-primary)]">
        🏷️ بيانات الأرشفة والتصنيف في الخزينة و Google Drive
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="space-y-1 block">
          <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">اسم المستند</span>
          <input
            type="text"
            value={titleAr}
            onChange={(e) => onChangeTitle(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-bold text-slate-900 dark:text-white"
          />
        </label>
        <label className="space-y-1 block">
          <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">اسم الوحدة</span>
          <input
            type="text"
            value={unitAr}
            onChange={(e) => onChangeUnit(e.target.value)}
            placeholder="مثال: الوحدة الأولى — الدوال"
            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-bold text-slate-900 dark:text-white"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="space-y-1">
          <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 block">الفصل الدراسي</span>
          <div className="flex gap-1.5">
            {([1, 2] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onChangeTerm(t)}
                className={`flex-1 min-h-[42px] rounded-xl font-black cursor-pointer transition-colors ${
                  termNumber === t
                    ? "bg-[var(--hero-bg)] text-white"
                    : "bg-[var(--bg-surface-muted)] text-slate-700 dark:text-slate-200"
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
            className="w-full min-h-[42px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-black text-slate-900 dark:text-white"
          >
            {KIND_OPTIONS.map((k) => (
              <option key={k.id} value={k.id}>{k.label}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">درجة الصعوبة</span>
          <select
            value={difficultyLevel ?? ""}
            onChange={(e) =>
              onChangeDifficultyLevel(
                e.target.value ? (e.target.value as MathDifficultyLevel) : undefined
              )
            }
            className="w-full min-h-[42px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-black text-slate-900 dark:text-white"
          >
            <option value="">غير محدد (شامل)</option>
            {MATH_DIFFICULTY_LEVELS_LIST.map((lvl) => (
              <option key={lvl.id} value={lvl.id}>
                {lvl.labelAr}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
