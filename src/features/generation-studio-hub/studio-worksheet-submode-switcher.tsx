"use client";

/**
 * @file studio-worksheet-submode-switcher.tsx
 * @description شريط التبويبات الثلاثية الفرعية داخل تبويب «ورقة العمل» (متوافق مع الجوال 360px):
 * 1) شرح وتدريب (الشكل الحالي)
 * 2) موسوعة القوانين (قوانين فقط)
 * 3) علاج نقاط الضعف (هجين مرتبط بالاختبارات الإلكترونية)
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { WorksheetSubModeId } from "@/core/ssot/studio-state-persistence-ssot";

export const MODULE_ID_STUDIO_WORKSHEET_SUBMODE_SWITCHER =
  "studio_worksheet_submode_switcher" as const;

interface SubModeOption {
  readonly id: WorksheetSubModeId;
  readonly labelAr: string;
  readonly shortDescAr: string;
}

const SUB_MODE_OPTIONS: readonly SubModeOption[] = [
  {
    id: "concept_and_drills",
    labelAr: "📘 شرح وتدريب",
    shortDescAr: "قوانين + مثال + تمارين",
  },
  {
    id: "laws_encyclopedia",
    labelAr: "📐 موسوعة القوانين",
    shortDescAr: "قوانين فقط بدون أسئلة",
  },
  {
    id: "weakness_remediation",
    labelAr: "🎯 علاج نقاط الضعف",
    shortDescAr: "هجين من الاختبارات",
  },
];

export interface StudioWorksheetSubmodeSwitcherProps {
  readonly activeSubMode: WorksheetSubModeId;
  readonly onChangeSubMode: (mode: WorksheetSubModeId) => void;
}

export default function StudioWorksheetSubmodeSwitcher({
  activeSubMode,
  onChangeSubMode,
}: StudioWorksheetSubmodeSwitcherProps) {
  return (
    <div
      role="tablist"
      aria-label="أنماط ورقة العمل"
      className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1"
    >
      {SUB_MODE_OPTIONS.map((opt) => {
        const isActive = opt.id === activeSubMode;
        return (
          <button
            key={opt.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChangeSubMode(opt.id)}
            className={`shrink-0 min-h-[48px] px-3.5 py-2 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-center whitespace-nowrap ${
              isActive
                ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] border-[var(--brand-gold)]/70 shadow-sm"
                : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--brand-primary)]/40"
            }`}
          >
            <span className="text-xs sm:text-[13px] font-black leading-tight">
              {opt.labelAr}
            </span>
            <span
              className={`text-[10px] font-bold leading-tight mt-0.5 ${
                isActive ? "text-[var(--brand-gold)]" : "text-[var(--text-secondary)]"
              }`}
            >
              {opt.shortDescAr}
            </span>
          </button>
        );
      })}
    </div>
  );
}
