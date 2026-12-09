/**
 * @file theme-mode-ssot.ts
 * @description المصدر الوحيد للحقيقة (SSOT) لنظام الألوان والوضع الفاتح/الداكن/التلقائي (Light / Dark / System).
 * تستخدمه كافة صفحات الموقع والتبويبات والنوافذ المنبثقة عبر زر التبديل الموحد،
 * بينما تظل ورقة طباعة الـ A4 بيضاء ناصعة دائماً (#ffffff !important).
 */

export type PlatformThemeMode = "light" | "dark" | "system";

const THEME_STORAGE_KEY_SSOT = "math_platform_theme_mode_v1";

/**
 * يقرأ الوضع المختار من التخزين المحلي أو يرجع الوضع الافتراضي.
 */
export function resolveActiveThemeModeSSOT(): PlatformThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY_SSOT);
    if (saved === "dark" || saved === "system") return saved;
    return "light";
  } catch {
    return "light";
  }
}

/**
 * يحسب الوضع الفعلي (فاتح أو داكن) بناءً على اختيار المستخدم أو إعدادات نظام جهازه.
 */
export function resolveEffectiveThemeModeSSOT(mode: PlatformThemeMode): "light" | "dark" {
  if (mode === "dark") return "dark";
  if (mode === "light") return "light";
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

/**
 * يبدل الوضع اللوني ويحدث وسم `documentElement` ويحفظ الاختيار كحقيقة واحدة لكامل المنصة.
 */
export function applyThemeModeSSOT(mode: PlatformThemeMode): void {
  if (typeof window === "undefined") return;
  const root = document.documentElement;
  const effective = resolveEffectiveThemeModeSSOT(mode);
  if (effective === "dark") {
    root.classList.add("dark");
    root.setAttribute("data-theme", "dark");
  } else {
    root.classList.remove("dark");
    root.setAttribute("data-theme", "light");
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY_SSOT, mode);
  } catch {
    // ignore storage errors
  }
}
