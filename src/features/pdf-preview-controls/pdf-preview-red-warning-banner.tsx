"use client";

/**
 * @file pdf-preview-red-warning-banner.tsx
 * @description تنبيه بوابة الجودة الحمراء قبل تنفيذ الطباعة إذا كانت هناك أخطاء غير مصلحة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 55 سطراً).
 */

export const MODULE_ID_PDF_PREVIEW_RED_WARNING_BANNER =
  "pdf_preview_red_warning_banner" as const;

export default function PDFPreviewRedWarningBanner({
  redCount,
  onOpenQuestionsEditor,
  onContinuePrintAnyway,
}: {
  readonly redCount: number;
  readonly onOpenQuestionsEditor?: () => void;
  readonly onContinuePrintAnyway: () => void;
}) {
  if (redCount <= 0) return null;
  return (
    <div className="print:hidden p-3 rounded-2xl bg-rose-100 dark:bg-rose-950/60 border-2 border-rose-400 dark:border-rose-700 text-rose-950 dark:text-rose-100 space-y-2">
      <div className="text-xs font-black">
        ⚠️ تنبيه: يوجد {redCount} سؤالاً به أخطاء رياضية أو اختيارات ناقصة/مكررة. هل تريد تعديلها أو استخدام الإصلاح الذكي قبل الطباعة؟
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {onOpenQuestionsEditor && (
          <button
            type="button"
            onClick={onOpenQuestionsEditor}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--hero-bg)] text-white text-xs font-black cursor-pointer"
          >
            ✏️ تعديل الأسئلة المعيبة
          </button>
        )}
        <button
          type="button"
          onClick={onContinuePrintAnyway}
          className="min-h-[42px] px-4 rounded-xl bg-rose-700 text-white text-xs font-black cursor-pointer"
        >
          🖨️ متابعة الطباعة على مسؤوليتي
        </button>
      </div>
    </div>
  );
}
