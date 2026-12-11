"use client";

/**
 * @file drive-archive-difficulty-filter-pills.tsx
 * @description شريط أزرار تمرير أفقي لفلترة ملفات خزينة المنصة حسب درجة الصعوبة (سهل ← فائقين).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 60 سطراً).
 */

import {
  MATH_DIFFICULTY_LEVELS_LIST,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";

export const MODULE_ID_DRIVE_ARCHIVE_DIFFICULTY_FILTER_PILLS =
  "drive_archive_difficulty_filter_pills" as const;

export interface DriveArchiveDifficultyFilterPillsProps {
  readonly value: "all" | MathDifficultyLevel;
  readonly onChange: (next: "all" | MathDifficultyLevel) => void;
}

export default function DriveArchiveDifficultyFilterPills({
  value,
  onChange,
}: DriveArchiveDifficultyFilterPillsProps) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap py-0.5">
      <span className="text-[11px] font-black text-slate-500 shrink-0">الصعوبة:</span>
      <button
        type="button"
        onClick={() => onChange("all")}
        className={`min-h-[34px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${
          value === "all"
            ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]"
            : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
        }`}
      >
        كل المستويات
      </button>
      {MATH_DIFFICULTY_LEVELS_LIST.map((lvl) => (
        <button
          key={lvl.id}
          type="button"
          onClick={() => onChange(lvl.id)}
          className={`min-h-[34px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${
            value === lvl.id
              ? "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)]"
              : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
          }`}
        >
          {lvl.labelAr}
        </button>
      ))}
    </div>
  );
}
