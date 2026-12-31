"use client";

/**
 * @file studio-sticky-primary-action-bar.tsx
 * @description شريط الإجراء الرئيسي اللاصق أسفل الشاشة (فوق شريط التنقل السفلي في الهاتف):
 * زر أساسي واحد واضح + زر ثانوي اختياري، مع رسالة تنبيه هادئة عند نقص البيانات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

export const MODULE_ID_STUDIO_STICKY_PRIMARY_ACTION_BAR =
  "studio_sticky_primary_action_bar" as const;

export interface StudioStickyPrimaryActionBarProps {
  readonly primaryLabelAr: string;
  readonly onPrimary: () => void;
  readonly secondaryLabelAr?: string;
  readonly onSecondary?: () => void;
  readonly noticeAr?: string | null;
}

export default function StudioStickyPrimaryActionBar({
  primaryLabelAr,
  onPrimary,
  secondaryLabelAr,
  onSecondary,
  noticeAr,
}: StudioStickyPrimaryActionBarProps) {
  return (
    <div className="sticky bottom-[148px] lg:bottom-4 z-30 space-y-2">
      {noticeAr && (
        <div className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-xs font-black shadow-sm">
          {noticeAr}
        </div>
      )}
      <div className="p-2 rounded-2xl bg-[var(--bg-surface)]/95 backdrop-blur border border-[var(--border-hairline)] shadow-lg flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={onPrimary}
          className="flex-1 min-h-[48px] rounded-xl bg-[var(--hero-bg)] border border-[var(--brand-gold)]/45 text-[var(--hero-fg)] text-sm font-black cursor-pointer hover:opacity-95 transition"
        >
          {primaryLabelAr}
        </button>
        {secondaryLabelAr && onSecondary && (
          <button
            type="button"
            onClick={onSecondary}
            className="flex-1 min-h-[48px] rounded-xl bg-[var(--bg-surface-muted)] text-slate-800 dark:text-slate-100 text-xs font-black cursor-pointer"
          >
            {secondaryLabelAr}
          </button>
        )}
      </div>
    </div>
  );
}
