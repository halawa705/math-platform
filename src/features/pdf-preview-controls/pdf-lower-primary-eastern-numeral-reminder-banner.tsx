"use client";

/**
 * @file pdf-lower-primary-eastern-numeral-reminder-banner.tsx
 * @description تنبيه لطيف في أعلى معاينة الطباعة يظهر فقط عند اختيار الصفوف (١ب–٣ب) مع ضبط الأرقام يدوياً على الإنجليزية،
 * ليتيح للمعلم التفعيل السريع للأرقام المشرقية (٠-٩) بنقرة واحدة أو تجاهل التنبيه.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 65 سطراً).
 */

import { useState } from "react";
import {
  getDefaultNumeralAndNotationForGradeSSOT,
  type NumeralDisplayMode,
} from "@math-pdf-core/ssot/numeral-and-unit-ssot";

export const MODULE_ID_PDF_LOWER_PRIMARY_EASTERN_NUMERAL_REMINDER_BANNER =
  "pdf_lower_primary_eastern_numeral_reminder_banner" as const;

export interface PdfLowerPrimaryEasternNumeralReminderBannerProps {
  readonly gradeId?: string;
  readonly gradeNameAr?: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly onSwitchToEastern: () => void;
}

export default function PdfLowerPrimaryEasternNumeralReminderBanner({
  gradeId,
  gradeNameAr,
  numeralMode,
  onSwitchToEastern,
}: PdfLowerPrimaryEasternNumeralReminderBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const expected = getDefaultNumeralAndNotationForGradeSSOT(gradeId || gradeNameAr || "");

  if (dismissed || expected.numeralMode !== "eastern" || numeralMode === "eastern") {
    return null;
  }

  return (
    <div
      dir="rtl"
      className="no-print flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 shadow-2xs"
    >
      <p className="text-xs font-bold leading-relaxed flex-1 min-w-[200px]">
        💡 <span className="font-black">تذكير لطيف:</span> الصف المختار (١ب–٣ب) يعتمد الأرقام العربية المشرقية (٠-٩)، بينما الأرقام الحالية مضبوطة على الإنجليزية (0-9).
      </p>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onSwitchToEastern}
          className="min-h-[44px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer shadow-xs transition"
        >
          تفعيل الأرقام المشرقية (٠-٩)
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="تجاهل التنبيه"
          className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-amber-100/80 dark:bg-amber-900/50 hover:bg-amber-200 text-amber-900 dark:text-amber-100 text-xs font-black cursor-pointer transition"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
