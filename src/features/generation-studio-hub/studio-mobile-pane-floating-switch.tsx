"use client";

/**
 * @file studio-mobile-pane-floating-switch.tsx
 * @description زر عائم لتبديل العرض في الهاتف بين «⚙️ إعداد وتوليد» و«📄 معاينة الورقة A4» (بند 6.5 من الدستور).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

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
    <div className="fixed z-40 bottom-24 left-3 md:bottom-6 flex items-center gap-1.5 p-1 rounded-full bg-indigo-950/95 text-white shadow-xl backdrop-blur-sm">
      <button
        type="button"
        onClick={() => onChangePane("builder")}
        className={`min-h-[44px] px-3.5 rounded-full text-[11px] font-black flex items-center gap-1 cursor-pointer transition ${
          activePane === "builder" ? "bg-white text-indigo-950" : "text-white/90 hover:bg-white/10"
        }`}
      >
        <span>⚙️</span>
        <span>إعداد</span>
      </button>
      {questionsCount > 0 && (
        <button
          type="button"
          onClick={() => onChangePane("inspect")}
          className={`min-h-[44px] px-3.5 rounded-full text-[11px] font-black flex items-center gap-1 cursor-pointer transition ${
            activePane === "inspect" ? "bg-emerald-500 text-white" : "text-white/90 hover:bg-white/10"
          }`}
        >
          <span>✏️</span>
          <span>الأسئلة ({questionsCount})</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => onChangePane("preview")}
        className={`min-h-[44px] px-3.5 rounded-full text-[11px] font-black flex items-center gap-1 cursor-pointer transition ${
          activePane === "preview" ? "bg-sky-500 text-white" : "text-white/90 hover:bg-white/10"
        }`}
      >
        <span>🖨️</span>
        <span>طباعة / PDF</span>
      </button>
    </div>
  );
}
