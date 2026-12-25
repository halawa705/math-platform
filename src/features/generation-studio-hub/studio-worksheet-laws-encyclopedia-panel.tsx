"use client";

/**
 * @file studio-worksheet-laws-encyclopedia-panel.tsx
 * @description لوحة إعدادات التبويب الثاني «موسوعة القوانين»:
 * تجمع القوانين الأساسية والصغيرة لدرس واحد أو عدة دروس، مع فاصل واضح وعنوان لكل درس،
 * وتفرض قاعدة «كل قانون في سطر مستقل + (يُستخدم في: ...)» بدون أسئلة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";

export const MODULE_ID_STUDIO_WORKSHEET_LAWS_ENCYCLOPEDIA_PANEL =
  "studio_worksheet_laws_encyclopedia_panel" as const;

export interface StudioWorksheetLawsEncyclopediaPanelProps {
  readonly scopeDisplayAr: string;
  readonly customLessonsListAr: string;
  readonly onChangeCustomLessonsListAr: (value: string) => void;
  readonly targetPagesCount: number;
  readonly onChangeTargetPagesCount: (pages: number) => void;
}

export default function StudioWorksheetLawsEncyclopediaPanel({
  scopeDisplayAr,
  customLessonsListAr,
  onChangeCustomLessonsListAr,
  targetPagesCount,
  onChangeTargetPagesCount,
}: StudioWorksheetLawsEncyclopediaPanelProps) {
  return (
    <StudioCollapsibleSectionCard
      icon="book"
      titleAr="إعدادات موسوعة القوانين (قوانين فقط)"
      summaryAr={`${targetPagesCount} ص • كل قانون في سطر مستقل`}
      defaultOpen
    >
      <div className="space-y-3 pt-2">
        <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-800/60 text-xs leading-relaxed text-indigo-950 dark:text-indigo-100 space-y-1">
          <div className="font-black">✓ القواعد المطبقة تلقائياً في البرومبت:</div>
          <p className="font-bold opacity-90">
            • يشمل القوانين <strong>الأساسية + الفرعية والصغيرة</strong> للدرس (بلا أسئلة أو تمارين).
          </p>
          <p className="font-bold opacity-90">
            • <strong>كل قانون في سطر مستقل تماماً لوحده</strong> وبجواره بين قوسين <strong>(يُستخدم في: ...)</strong>.
          </p>
          <p className="font-bold opacity-90">
            • فاصل واضح وعنوان مستقل بين كل درس والدرس الذي يليه.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-black text-[var(--text-primary)]">
            النطاق المحدد حالياً من المستكشف:
          </label>
          <div className="px-3 py-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-secondary)]">
            {scopeDisplayAr || "اختر درساً أو أكثر من مستكشف المنهج بالأعلى"}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="laws-custom-lessons-input"
            className="block text-xs font-black text-[var(--text-primary)]"
          >
            أو اكتب قائمة الدروس يدوياً (اختياري — يتجاوز المستكشف):
          </label>
          <textarea
            id="laws-custom-lessons-input"
            rows={2}
            value={customLessonsListAr}
            onChange={(e) => onChangeCustomLessonsListAr(e.target.value)}
            placeholder="مثال: معادلة الخط المستقيم، الميل والتوازي والتعامد، البعد بين نقطتين..."
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/30"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs font-black text-[var(--text-primary)]">
            عدد صفحات A4 المستهدفة:
          </span>
          <div className="flex items-center gap-1.5">
            {[2, 4, 6, 8].map((pages) => (
              <button
                key={pages}
                type="button"
                onClick={() => onChangeTargetPagesCount(pages)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-black cursor-pointer transition border ${
                  targetPagesCount === pages
                    ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] border-[var(--brand-gold)]/70"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]"
                }`}
              >
                {pages} ص
              </button>
            ))}
          </div>
        </div>
      </div>
    </StudioCollapsibleSectionCard>
  );
}
