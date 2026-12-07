/**
 * @file platform-palette-preset-ssot.ts
 * @description المصدر الوحيد للحقيقة (SSOT) لاختيار وتطبيق لوحة ألوان المنصة (الكحلي والذهبي / الزمردي والنحاسي).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

export const MODULE_ID_PLATFORM_PALETTE_PRESET_SSOT =
  "platform_palette_preset_ssot" as const;

export type PlatformPalettePresetId = "velvet_navy" | "emerald_copper";

export interface PlatformPaletteDefinition {
  readonly id: PlatformPalettePresetId;
  readonly nameAr: string;
  readonly subtitleAr: string;
  readonly swatches: readonly [string, string, string, string];
}

export const PLATFORM_PALETTE_PRESETS_SSOT: readonly PlatformPaletteDefinition[] = [
  {
    id: "velvet_navy",
    nameAr: "الكحلي المخملي والذهبي العتيق",
    subtitleAr: "وقار أكاديمي كلاسيكي على أساس كريمي دافئ",
    swatches: ["#F8F4EC", "#182644", "#C68B2C", "#101218"],
  },
  {
    id: "emerald_copper",
    nameAr: "الزمردي الملكي والنحاسي",
    subtitleAr: "طابع تعليمي دافئ وعصري على أساس كريمي ناعم",
    swatches: ["#F7F2E8", "#133C36", "#C46534", "#12110E"],
  },
];

const PALETTE_STORAGE_KEY_SSOT = "math_platform_palette_preset_v1";
export const PALETTE_UPDATED_EVENT_NAME = "math_platform_palette_updated";

export function resolveActivePalettePresetSSOT(): PlatformPalettePresetId {
  if (typeof window === "undefined") return "velvet_navy";
  try {
    const saved = window.localStorage.getItem(PALETTE_STORAGE_KEY_SSOT);
    return saved === "emerald_copper" ? "emerald_copper" : "velvet_navy";
  } catch {
    return "velvet_navy";
  }
}

export function applyPalettePresetSSOT(preset: PlatformPalettePresetId): void {
  if (typeof window === "undefined") return;
  const root = document.documentElement;
  if (preset === "emerald_copper") {
    root.setAttribute("data-palette", "emerald_copper");
  } else {
    root.removeAttribute("data-palette");
  }
  try {
    window.localStorage.setItem(PALETTE_STORAGE_KEY_SSOT, preset);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(PALETTE_UPDATED_EVENT_NAME, { detail: preset }));
}
