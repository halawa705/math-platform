/**
 * @file velvet-cream-surface-classes-ssot.ts
 * @description ثوابت التنسيق الموحدة (SSOT) المستندة إلى متغيرات الهوية البصرية الكريمي والكحلي المخملي والذهبي.
 * تُستخدم في كل المكونات والصفحات لضمان توحيد الانحناءات والحدود والأزرار ومنع تكرار الألوان.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

export const MODULE_ID_VELVET_CREAM_SURFACE_CLASSES_SSOT =
  "velvet_cream_surface_classes_ssot" as const;

export const PLATFORM_UI_SSOT = {
  pageShell: "platform-page-shell min-h-screen overflow-x-hidden pb-32 md:pb-16",
  card: "platform-card rounded-3xl",
  cardCompact: "platform-card rounded-2xl",
  cardInteractive:
    "platform-card rounded-2xl transition-all duration-200 hover:border-[var(--brand-gold)]/55 hover:-translate-y-0.5",
  cardMuted: "platform-card-muted rounded-2xl",
  input:
    "w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/65 text-xs sm:text-sm font-bold outline-none transition-colors focus:border-[var(--brand-gold)] focus:ring-2 focus:ring-[var(--brand-gold)]/15",
  primaryButton:
    "inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-2xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)] text-xs sm:text-sm font-black shadow-sm transition-all cursor-pointer active:scale-[0.99]",
  goldButton:
    "inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-2xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-fg)] text-xs sm:text-sm font-black shadow-sm transition-all cursor-pointer active:scale-[0.99]",
  ghostButton:
    "inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] text-[var(--text-primary)] text-xs font-bold transition-colors cursor-pointer",
  pillBadge:
    "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[11px] font-bold text-[var(--text-secondary)]",
  sectionTitle: "text-base font-black text-[var(--text-primary)] tracking-tight",
  mutedHint: "text-xs font-bold text-[var(--text-secondary)]",
} as const;
