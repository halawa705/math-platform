"use client";

/**
 * @file pdf-color-theme-selector.tsx
 * @description خاصية ذرية مستقلة (Micro-Feature): اختيار السمة اللونية للورقة المطبوعة
 * (`royal_indigo` نيلي ملكي، `emerald_moasser` زمردي المعاصر، `math_teal` فيروزي أكاديمي،
 * `amber_gold` ذهبي المراجعات، `photocopy_black` أسود حاد لماكينات التصوير الليزرية).
 */

import type { PrintColorThemeId } from "@math-pdf-core/ssot/pdf-print-settings-ssot";

export interface PDFColorThemeSelectorProps {
  readonly currentThemeId: PrintColorThemeId;
  readonly onChangeThemeId: (themeId: PrintColorThemeId) => void;
}

const PRINT_THEMES: readonly {
  readonly id: PrintColorThemeId;
  readonly label: string;
  readonly swatchHex: string;
}[] = [
  { id: "sky_editorial", label: "سماوي (الدحيح)", swatchHex: "#0284C7" },
  { id: "navy_gold", label: "كحلي وذهبي", swatchHex: "#0F1E36" },
  { id: "amber_gold", label: "برتقالي", swatchHex: "#D97757" },
  { id: "emerald_moasser", label: "أخضر زمردي", swatchHex: "#047857" },
  { id: "royal_indigo", label: "بنفسجي ملكي", swatchHex: "#6D28D9" },
  { id: "math_teal", label: "عنابي ياقوتي", swatchHex: "#B81D53" },
  { id: "photocopy_black", label: "أسود نقي (تصوير)", swatchHex: "#000000" },
];

export default function PDFColorThemeSelector({
  currentThemeId,
  onChangeThemeId,
}: PDFColorThemeSelectorProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 p-1 text-xs font-bold">
      {PRINT_THEMES.map((theme) => (
        <button
          key={theme.id}
          type="button"
          onClick={() => onChangeThemeId(theme.id)}
          className={`flex items-center justify-start gap-1.5 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer text-right min-h-[36px] ${
            currentThemeId === theme.id
              ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          }`}
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
            style={{ backgroundColor: theme.swatchHex }}
          />
          <span className="truncate">{theme.label}</span>
        </button>
      ))}
    </div>
  );
}
