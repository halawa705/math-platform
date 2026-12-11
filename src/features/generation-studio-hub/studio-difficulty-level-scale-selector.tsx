"use client";

/**
 * @file studio-difficulty-level-scale-selector.tsx
 * @description مكون ذري لمقياس الصعوبة الخماسي الموحّد (سهل ← متوسط ← فوق المتوسط ← صعب ← فائقين)
 * بتصميم متجاوب 100% للهواتف (360px+) وأهداف لمس >= 44px.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 95 سطراً).
 */

import {
  MATH_DIFFICULTY_LEVELS_LIST,
  MATH_DIFFICULTY_LEVELS_MAP,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";

export const MODULE_ID_STUDIO_DIFFICULTY_LEVEL_SCALE_SELECTOR =
  "studio_difficulty_level_scale_selector" as const;

export interface StudioDifficultyLevelScaleSelectorProps {
  readonly value: MathDifficultyLevel;
  readonly onChange: (level: MathDifficultyLevel) => void;
  readonly labelAr?: string;
}

const ACTIVE_PILL_STYLES: Readonly<Record<MathDifficultyLevel, string>> = {
  easy: "bg-emerald-50 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700 shadow-sm",
  medium:
    "bg-sky-50 text-sky-700 border border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700 shadow-sm",
  above_medium:
    "bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700 shadow-sm",
  hard: "bg-orange-50 text-orange-800 border border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-700 shadow-sm",
  gifted:
    "bg-rose-50 text-rose-800 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700 shadow-sm",
};

export default function StudioDifficultyLevelScaleSelector({
  value,
  onChange,
  labelAr = "🎯 مستوى الصعوبة المطلوب:",
}: StudioDifficultyLevelScaleSelectorProps) {
  const activeSpec =
    MATH_DIFFICULTY_LEVELS_MAP[value] ?? MATH_DIFFICULTY_LEVELS_MAP.medium;

  return (
    <div className="space-y-1.5" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-black text-slate-700 dark:text-slate-200">
          {labelAr}
        </span>
        <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400">
          {activeSpec.labelAr}
        </span>
      </div>

      <div className="flex items-stretch gap-1 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-900 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5">
        {MATH_DIFFICULTY_LEVELS_LIST.map((opt) => {
          const isSelected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(opt.id)}
              className={`min-h-[44px] shrink-0 min-w-[74px] sm:min-w-0 px-2 py-1 rounded-xl text-[11px] font-black whitespace-nowrap cursor-pointer transition-all ${
                isSelected
                  ? ACTIVE_PILL_STYLES[opt.id]
                  : "text-slate-600 dark:text-slate-400 hover:bg-white/50 dark:hover:bg-slate-800/60"
              }`}
            >
              {opt.labelAr}
            </button>
          );
        })}
      </div>

      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 px-1">
        {activeSpec.shortHintAr}
      </div>
    </div>
  );
}
