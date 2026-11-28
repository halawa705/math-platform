"use client";

/**
 * @file studio-worksheet-page-target-control.tsx
 * @description عنصر تحكم ذري مستقل لاختيار الطول المستهدف لورقة العمل (بالصفحات A4 وما يقابلها وجه وظهر).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 80 سطراً).
 */

import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";

export const MODULE_ID_STUDIO_WORKSHEET_PAGE_TARGET_CONTROL =
  "studio_worksheet_page_target_control" as const;

export interface StudioWorksheetPageTargetControlProps {
  readonly targetPagesCount: number;
  readonly onChangeTargetPagesCount: (pages: number) => void;
}

export default function StudioWorksheetPageTargetControl({
  targetPagesCount,
  onChangeTargetPagesCount,
}: StudioWorksheetPageTargetControlProps) {
  const safePages = Math.max(2, Math.min(12, targetPagesCount || 6));
  const sheetsText =
    safePages % 2 === 0 ? String(safePages / 2) : (safePages / 2).toFixed(1);
  const summaryAr = `${safePages} صفحات A4 (≈ ${sheetsText} ورقات وجه وظهر)`;

  const clampPages = (raw: number) => Math.max(2, Math.min(12, raw));

  return (
    <StudioCollapsibleSectionCard
      icon="📄"
      titleAr="الطول المستهدف لورقة العمل"
      summaryAr={summaryAr}
    >
      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
          <span>عدد صفحات الورقة المطبوعة (2 إلى 12 صفحة)</span>
          <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
            {`≈ ${sheetsText} ورقات وجه وظهر`}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeTargetPagesCount(clampPages(safePages - 2))}
            className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-black text-slate-800 dark:text-slate-200"
          >
            -2
          </button>
          <input
            type="number"
            min={2}
            max={12}
            step={2}
            value={safePages}
            onChange={(e) =>
              onChangeTargetPagesCount(clampPages(parseInt(e.target.value || "6", 10)))
            }
            className="w-20 min-h-[44px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-black text-center"
          />
          <button
            type="button"
            onClick={() => onChangeTargetPagesCount(clampPages(safePages + 2))}
            className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-black text-slate-800 dark:text-slate-200"
          >
            +2
          </button>
        </div>
      </div>
    </StudioCollapsibleSectionCard>
  );
}
