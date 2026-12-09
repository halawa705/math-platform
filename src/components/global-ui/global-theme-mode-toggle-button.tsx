"use client";

/**
 * @file global-theme-mode-toggle-button.tsx
 * @description زر التبديل الموحد بين الوضع الكريمي النهاري والليلي والتلقائي (حسب نظام الجهاز)
 * مع مزامنة لوحة الألوان السحابية تلقائياً.
 */

import { useEffect, useState } from "react";
import {
  applyThemeModeSSOT,
  resolveActiveThemeModeSSOT,
  type PlatformThemeMode,
} from "@/core/ssot/theme-mode-ssot";
import {
  IDENTITY_UPDATED_EVENT_NAME,
  loadTeacherIdentitySSOT,
} from "@/core/ssot/teacher-identity-ssot";
import {
  applyPalettePresetSSOT,
  resolveActivePalettePresetSSOT,
} from "@/core/design-system/platform-palette-preset-ssot";
import PlatformVectorIcon, {
  type PlatformVectorIconName,
} from "@/core/design-system/platform-vector-icon-registry";

const MODE_META: Record<
  PlatformThemeMode,
  { readonly labelAr: string; readonly icon: PlatformVectorIconName; readonly nextTitleAr: string }
> = {
  light: { labelAr: "نهاري", icon: "sun", nextTitleAr: "الوضع الحالي: نهاري — اضغط للتبديل إلى الليلي" },
  dark: { labelAr: "ليلي", icon: "moon", nextTitleAr: "الوضع الحالي: ليلي — اضغط للتبديل إلى التلقائي" },
  system: { labelAr: "تلقائي", icon: "monitor", nextTitleAr: "الوضع الحالي: تلقائي حسب الجهاز — اضغط للتبديل إلى النهاري" },
};

const NEXT_MODE: Record<PlatformThemeMode, PlatformThemeMode> = {
  light: "dark",
  dark: "system",
  system: "light",
};

export default function GlobalThemeModeToggleButton() {
  const [mode, setMode] = useState<PlatformThemeMode>("light");

  useEffect(() => {
    const initial = resolveActiveThemeModeSSOT();
    setMode(initial);
    applyThemeModeSSOT(initial);
    applyPalettePresetSSOT(resolveActivePalettePresetSSOT());

    const syncCloudPalette = () => {
      const cloudPreset = loadTeacherIdentitySSOT().platformPalettePreset;
      if (cloudPreset) applyPalettePresetSSOT(cloudPreset);
    };
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, syncCloudPalette);

    const mq = typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;
    const handleSystemChange = () => {
      if (resolveActiveThemeModeSSOT() === "system") {
        applyThemeModeSSOT("system");
      }
    };
    mq?.addEventListener("change", handleSystemChange);

    return () => {
      window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, syncCloudPalette);
      mq?.removeEventListener("change", handleSystemChange);
    };
  }, []);

  const handleToggle = () => {
    const next = NEXT_MODE[mode];
    setMode(next);
    applyThemeModeSSOT(next);
  };

  const meta = MODE_META[mode];

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={meta.nextTitleAr}
      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] text-xs font-extrabold text-[var(--text-primary)] transition-all cursor-pointer shadow-2xs"
    >
      <PlatformVectorIcon name={meta.icon} className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
      <span>{meta.labelAr}</span>
    </button>
  );
}
