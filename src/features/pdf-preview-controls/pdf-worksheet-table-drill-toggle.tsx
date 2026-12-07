"use client";

/**
 * @file pdf-worksheet-table-drill-toggle.tsx
 * @description زر تبديل ذري لتفريغ بعض خلايا قيم جدول القوانين في ورقة الطالب لتدريب الاستنتاج.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 55 سطراً).
 */

export const MODULE_ID_PDF_WORKSHEET_TABLE_DRILL_TOGGLE =
  "pdf_worksheet_table_drill_toggle" as const;

export interface PDFWorksheetTableDrillToggleProps {
  readonly enabled: boolean;
  readonly onToggle: (enabled: boolean) => void;
}

export default function PDFWorksheetTableDrillToggle({
  enabled,
  onToggle,
}: PDFWorksheetTableDrillToggleProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onToggle(!enabled)}
        className={`min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
          enabled
            ? "bg-[var(--hero-bg)] text-white border-[var(--brand-gold)]/45 shadow-2xs"
            : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
        }`}
      >
        {enabled
          ? "✍️ جدول القوانين: نسخة تدريب للطالب (خلايا مفرغة)"
          : "📋 جدول القوانين: عرض كامل للقيم"}
      </button>
    </div>
  );
}
