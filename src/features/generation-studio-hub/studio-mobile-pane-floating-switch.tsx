"use client";

/**
 * @file studio-mobile-pane-floating-switch.tsx
 * @description زر عائم لتبديل العرض في الهاتف بين الإعداد والأسئلة ومعاينة الورقة A4 بالهوية الموحدة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";

export const MODULE_ID_STUDIO_MOBILE_PANE_FLOATING_SWITCH =
  "studio_mobile_pane_floating_switch" as const;

export type StudioActivePane = "builder" | "inspect" | "preview";

export interface StudioMobilePaneFloatingSwitchProps {
  readonly activePane: StudioActivePane;
  readonly questionsCount?: number;
  readonly onChangePane: (pane: StudioActivePane) => void;
}

export default function StudioMobilePaneFloatingSwitch({
  activePane,
  questionsCount = 0,
  onChangePane,
}: StudioMobilePaneFloatingSwitchProps) {
  return (
    <div className="fixed z-40 bottom-24 left-3 md:bottom-6 flex items-center gap-1.5 p-1 rounded-full bg-[var(--hero-bg)]/95 border border-[var(--brand-gold)]/35 text-[var(--hero-fg)] shadow-[var(--shadow-dock)] backdrop-blur-md">
      <button
        type="button"
        onClick={() => onChangePane("builder")}
        className={`min-h-[44px] px-3.5 rounded-full text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition ${
          activePane === "builder"
            ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] shadow-xs"
            : "text-[var(--hero-fg)]/90 hover:bg-white/10"
        }`}
      >
        <PlatformVectorIcon name="settings" className="w-3.5 h-3.5" />
        <span>إعداد</span>
      </button>
      {questionsCount > 0 && (
        <button
          type="button"
          onClick={() => onChangePane("inspect")}
          className={`min-h-[44px] px-3.5 rounded-full text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition ${
            activePane === "inspect"
              ? "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] shadow-xs"
              : "text-[var(--hero-fg)]/90 hover:bg-white/10"
          }`}
        >
          <PlatformVectorIcon name="pen" className="w-3.5 h-3.5" />
          <span>الأسئلة ({questionsCount})</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => onChangePane("preview")}
        className={`min-h-[44px] px-3.5 rounded-full text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition ${
          activePane === "preview"
            ? "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] shadow-xs"
            : "text-[var(--hero-fg)]/90 hover:bg-white/10"
        }`}
      >
        <PlatformVectorIcon name="printer" className="w-3.5 h-3.5" />
        <span>طباعة / PDF</span>
      </button>
    </div>
  );
}
