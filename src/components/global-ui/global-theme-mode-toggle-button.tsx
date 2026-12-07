"use client";

/**
 * @file global-theme-mode-toggle-button.tsx
 * @description زر التبديل الموحد بين الوضع الكريمي الفاتح والوضع الليلي مع مزامنة لوحة الألوان السحابية تلقائياً.
 * يعتمد حصرياً على مصادر الحقيقة `theme-mode-ssot.ts` و`platform-palette-preset-ssot.ts` وأيقونات `PlatformVectorIcon`.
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
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";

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
    return () => window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, syncCloudPalette);
  }, []);

  const handleToggle = () => {
    const next: PlatformThemeMode = mode === "light" ? "dark" : "light";
    setMode(next);
    applyThemeModeSSOT(next);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={mode === "light" ? "التبديل إلى الوضع الداكن" : "التبديل إلى الوضع الكريمي"}
      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] text-xs font-extrabold text-[var(--text-primary)] transition-all cursor-pointer shadow-2xs"
    >
      <PlatformVectorIcon
        name={mode === "light" ? "moon" : "sun"}
        className="w-3.5 h-3.5 text-[var(--brand-gold)]"
      />
      <span>{mode === "light" ? "ليلي" : "نهاري"}</span>
    </button>
  );
}
