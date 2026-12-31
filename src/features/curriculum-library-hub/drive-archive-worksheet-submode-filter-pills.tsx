"use client";

/**
 * @file drive-archive-worksheet-submode-filter-pills.tsx
 * @description شريط تصفية أفقي ذري لأنماط أوراق العمل داخل الأرشيف المحفوظ (الكل / شرح وتدريب / موسوعة قوانين / علاجية).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 55 سطراً).
 */

import type { WorksheetSubModeId } from "@/core/ssot/studio-state-persistence-ssot";

export const MODULE_ID_DRIVE_ARCHIVE_WORKSHEET_SUBMODE_FILTER_PILLS =
  "drive_archive_worksheet_submode_filter_pills" as const;

export type ArchiveWorksheetSubModeFilter = "all" | WorksheetSubModeId;

const FILTER_OPTIONS: ReadonlyArray<{
  readonly id: ArchiveWorksheetSubModeFilter;
  readonly label: string;
}> = [
  { id: "all", label: "كل أوراق العمل" },
  { id: "concept_and_drills", label: "📘 شرح وتدريب" },
  { id: "laws_encyclopedia", label: "📐 موسوعة قوانين" },
  { id: "weakness_remediation", label: "🎯 علاجية" },
];

export interface DriveArchiveWorksheetSubmodeFilterPillsProps {
  readonly value: ArchiveWorksheetSubModeFilter;
  readonly onChange: (next: ArchiveWorksheetSubModeFilter) => void;
}

export default function DriveArchiveWorksheetSubmodeFilterPills({
  value,
  onChange,
}: DriveArchiveWorksheetSubmodeFilterPillsProps) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap py-0.5">
      <span className="text-[11px] font-black text-slate-500 shrink-0">نوع الورقة:</span>
      {FILTER_OPTIONS.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`min-h-[34px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 transition-colors ${
            value === opt.id
              ? "bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]"
              : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
