"use client";

/**
 * @file pdf-orientation-recommendation-banner.tsx
 * @description شريط توصية ذكي يظهر بجانب معاينة A4 عند اكتشاف جدول عريض (≥ 7 أعمدة) أو التبديل اليدوي،
 * يوضح سبب التحويل التلقائي للوضع العرضي ويتيح التبديل الفوري بلمسة واحدة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 65 سطراً).
 */

import type { PageOrientationAdvice } from "@math-pdf-core/pdf-layout-engine/page-orientation-advisor";
import type { PageOrientationMode } from "@math-pdf-core/ssot/pdf-print-settings-ssot";

export const MODULE_ID_PDF_ORIENTATION_RECOMMENDATION_BANNER =
  "pdf_orientation_recommendation_banner" as const;

export interface PDFOrientationRecommendationBannerProps {
  readonly advice: PageOrientationAdvice;
  readonly currentOrientation: PageOrientationMode;
  readonly onSwitchOrientation: (next: PageOrientationMode) => void;
}

export default function PDFOrientationRecommendationBanner({
  advice,
  currentOrientation,
  onSwitchOrientation,
}: PDFOrientationRecommendationBannerProps) {
  if (!advice.hasWideTable && currentOrientation === "portrait") return null;

  const isLandscape = currentOrientation === "landscape";
  const nextOrientation: PageOrientationMode = isLandscape ? "portrait" : "landscape";

  return (
    <div
      dir="rtl"
      className={`print:hidden px-3 py-2 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold ${
        advice.hasWideTable
          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100"
          : "bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-950 dark:text-sky-100"
      }`}
    >
      <span className="flex-1 min-w-[200px] leading-snug">{advice.adviceMessageAr}</span>
      <button
        type="button"
        onClick={() => onSwitchOrientation(nextOrientation)}
        className="min-h-[44px] sm:min-h-0 px-3 py-1 rounded-xl bg-white dark:bg-slate-900 border border-current/25 text-xs font-black shadow-2xs shrink-0 cursor-pointer"
      >
        {isLandscape
          ? advice.hasWideTable
            ? "↩️ العودة للطولي الذكي"
            : "↩️ تحويل إلى طولي"
          : advice.hasWideTable
            ? "↔️ عرض كامل المستند بالعرض"
            : "↔️ تحويل إلى عرضي"}
      </button>
    </div>
  );
}
