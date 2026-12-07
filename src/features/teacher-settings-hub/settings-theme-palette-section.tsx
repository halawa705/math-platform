"use client";

/**
 * @file settings-theme-palette-section.tsx
 * @description منتقي ألوان المنصة الموحد (الكحلي المخملي والذهبي / الزمردي الملكي والنحاسي) مع مزامنة سحابية تلقائية للطلاب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import { useEffect, useState } from "react";
import {
  PALETTE_UPDATED_EVENT_NAME,
  PLATFORM_PALETTE_PRESETS_SSOT,
  applyPalettePresetSSOT,
  resolveActivePalettePresetSSOT,
  type PlatformPalettePresetId,
} from "@/core/design-system/platform-palette-preset-ssot";
import {
  loadTeacherIdentitySSOT,
  saveTeacherIdentitySSOT,
  type OwnerTeacherIdentity,
} from "@/core/ssot/teacher-identity-ssot";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";

export const MODULE_ID_SETTINGS_THEME_PALETTE_SECTION =
  "settings_theme_palette_section" as const;

export interface SettingsThemePaletteSectionProps {
  readonly identity?: OwnerTeacherIdentity;
  readonly onChange?: (next: OwnerTeacherIdentity) => void;
}

export default function SettingsThemePaletteSection({
  identity,
  onChange,
}: SettingsThemePaletteSectionProps) {
  const [activePalette, setActivePalette] = useState<PlatformPalettePresetId>("velvet_navy");

  useEffect(() => {
    setActivePalette(resolveActivePalettePresetSSOT());
    const sync = () => setActivePalette(resolveActivePalettePresetSSOT());
    window.addEventListener(PALETTE_UPDATED_EVENT_NAME, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PALETTE_UPDATED_EVENT_NAME, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const handleSelect = (presetId: PlatformPalettePresetId) => {
    setActivePalette(presetId);
    applyPalettePresetSSOT(presetId);
    const baseIdentity = identity ?? loadTeacherIdentitySSOT();
    const updated: OwnerTeacherIdentity = {
      ...baseIdentity,
      platformPalettePreset: presetId,
    };
    if (onChange) {
      onChange(updated);
    } else {
      saveTeacherIdentitySSOT(updated);
    }
  };

  return (
    <div className="space-y-3 pt-1">
      <p className="text-xs font-bold text-[var(--text-secondary)]">
        اختر لوحة الألوان المفضلة؛ تتحدث المنصة فوراً وتُحفظ سحابياً لتظهر للطلاب أيضاً مع بقاء ورقة طباعة الـ A4 بيضاء ناصعة.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {PLATFORM_PALETTE_PRESETS_SSOT.map((preset) => {
          const isSelected = preset.id === activePalette;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelect(preset.id)}
              className={`p-4 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                isSelected
                  ? "bg-[var(--bg-surface-muted)] border-[var(--brand-gold)] ring-2 ring-[var(--brand-gold)]/20 shadow-xs"
                  : "bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--brand-gold)]/55"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-xs sm:text-sm font-black text-[var(--text-primary)]">
                    {preset.nameAr}
                  </div>
                  <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                    {preset.subtitleAr}
                  </div>
                </div>
                {isSelected && (
                  <span className="w-6 h-6 rounded-full bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] flex items-center justify-center shrink-0">
                    <PlatformVectorIcon name="check" className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                {preset.swatches.map((hex, i) => (
                  <span
                    key={i}
                    style={{ backgroundColor: hex }}
                    className="w-6 h-6 rounded-full border border-[var(--border-strong)]/60 shadow-2xs"
                    title={hex}
                  />
                ))}
                <span className="mr-auto text-[10px] font-black text-[var(--brand-primary)]">
                  {isSelected ? "مُفعّل حالياً" : "تفعيل الثيم"}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
