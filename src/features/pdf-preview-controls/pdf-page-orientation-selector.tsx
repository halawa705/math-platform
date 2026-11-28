"use client";

/**
 * @file pdf-page-orientation-selector.tsx
 * @description أداة اختيار اتجاه ورقة A4 (طولي افتراضي أو عرضي للجداول العريضة) مع عرض التوصية الذكية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 75 سطراً).
 */

import type { PageOrientationMode } from "@/core/ssot/pdf-print-settings-ssot";

export const MODULE_ID_PDF_PAGE_ORIENTATION_SELECTOR =
  "pdf_page_orientation_selector" as const;

export interface PDFPageOrientationSelectorProps {
  readonly orientation: PageOrientationMode;
  readonly recommendationTextAr?: string;
  readonly onChangeOrientation: (orientation: PageOrientationMode) => void;
}

export default function PDFPageOrientationSelector({
  orientation,
  recommendationTextAr,
  onChangeOrientation,
}: PDFPageOrientationSelectorProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChangeOrientation("portrait")}
          className={`min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
            orientation === "portrait"
              ? "bg-indigo-600 text-white border-indigo-700 shadow-2xs"
              : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
          }`}
        >
          📄 طولي A4 (افتراضي)
        </button>
        <button
          type="button"
          onClick={() => onChangeOrientation("landscape")}
          className={`min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
            orientation === "landscape"
              ? "bg-indigo-600 text-white border-indigo-700 shadow-2xs"
              : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
          }`}
        >
          🖼️ عرضي A4 (للجداول العريضة)
        </button>
      </div>
      {recommendationTextAr && (
        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 leading-snug">
          {recommendationTextAr}
        </div>
      )}
    </div>
  );
}
