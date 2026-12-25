"use client";

/**
 * @file studio-worksheet-laws-encyclopedia-panel.tsx
 * @description لوحة إعدادات التبويب الثاني «موسوعة القوانين»:
 * - وضع «قوانين فقط» (افتراضي لملخص وحدة أو منهج كامل) أو «قوانين + تطبيق سريع» (مثال وأسئلة خفيفة).
 * - تفرض برومبتاً مضغوطاً (< 1500 حرف في الوضع الصافي) يناسب مرحلة الصف تلقائياً (بلا رموز جامعية للابتدائي).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطراً).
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
  readonly includeQuickPractice: boolean;
  readonly onToggleQuickPractice: (enabled: boolean) => void;
  readonly workedExamplesCount: number;
  readonly onChangeWorkedExamplesCount: (count: number) => void;
  readonly quickMcqCount: number;
  readonly onChangeQuickMcqCount: (count: number) => void;
  readonly quickEssayCount: number;
  readonly onChangeQuickEssayCount: (count: number) => void;
}

export default function StudioWorksheetLawsEncyclopediaPanel({
  scopeDisplayAr,
  customLessonsListAr,
  onChangeCustomLessonsListAr,
  targetPagesCount,
  onChangeTargetPagesCount,
  includeQuickPractice,
  onToggleQuickPractice,
  workedExamplesCount,
  onChangeWorkedExamplesCount,
  quickMcqCount,
  onChangeQuickMcqCount,
  quickEssayCount,
  onChangeQuickEssayCount,
}: StudioWorksheetLawsEncyclopediaPanelProps) {
  return (
    <StudioCollapsibleSectionCard
      icon="book"
      titleAr="إعدادات موسوعة القوانين"
      summaryAr={`${includeQuickPractice ? "قوانين + تطبيق سريع" : "قوانين فقط"} • ${targetPagesCount} ص`}
      defaultOpen
    >
      <div className="space-y-3 pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onToggleQuickPractice(false)}
            className={`min-h-[46px] px-3 py-2 rounded-xl border text-right cursor-pointer transition ${
              !includeQuickPractice
                ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] border-[var(--brand-gold)]/70"
                : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]"
            }`}
          >
            <div className="text-xs font-black">📐 قوانين فقط (الافتراضي)</div>
            <div className={`text-[10px] font-bold ${!includeQuickPractice ? "text-[var(--brand-gold)]" : "text-[var(--text-secondary)]"}`}>
              مثالي لملخص وحدة أو منهج كامل بدون أسئلة
            </div>
          </button>

          <button
            type="button"
            onClick={() => onToggleQuickPractice(true)}
            className={`min-h-[46px] px-3 py-2 rounded-xl border text-right cursor-pointer transition ${
              includeQuickPractice
                ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] border-[var(--brand-gold)]/70"
                : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]"
            }`}
          >
            <div className="text-xs font-black">✍️ قوانين + تطبيق سريع</div>
            <div className={`text-[10px] font-bold ${includeQuickPractice ? "text-[var(--brand-gold)]" : "text-[var(--text-secondary)]"}`}>
              يضيف مثالاً توضيحياً وأسئلة خفيفة بعد القوانين
            </div>
          </button>
        </div>

        {includeQuickPractice && (
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2 rounded-xl border border-emerald-300/70 bg-emerald-50/40 dark:bg-emerald-950/15 space-y-1">
              <span className="block text-[10.5px] font-black text-emerald-900 dark:text-emerald-200 text-center">أمثلة محلولة</span>
              <input
                type="number" min={0} max={4} value={workedExamplesCount}
                onChange={(e) => onChangeWorkedExamplesCount(Math.max(0, Math.min(4, parseInt(e.target.value || "0", 10))))}
                className="w-full min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-center text-xs font-black"
              />
            </div>
            <div className="p-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1">
              <span className="block text-[10.5px] font-black text-center">اختر</span>
              <input
                type="number" min={0} max={20} value={quickMcqCount}
                onChange={(e) => onChangeQuickMcqCount(Math.max(0, Math.min(20, parseInt(e.target.value || "0", 10))))}
                className="w-full min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-center text-xs font-black"
              />
            </div>
            <div className="p-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1">
              <span className="block text-[10.5px] font-black text-center">مقالي</span>
              <input
                type="number" min={0} max={10} value={quickEssayCount}
                onChange={(e) => onChangeQuickEssayCount(Math.max(0, Math.min(10, parseInt(e.target.value || "0", 10))))}
                className="w-full min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-center text-xs font-black"
              />
            </div>
          </div>
        )}

        <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-800/60 text-[11px] leading-relaxed text-indigo-950 dark:text-indigo-100 font-bold">
          ✓ برومبت مضغوط (يعمل على الحساب المجاني وPro) • مناسب لمرحلة الصف (بلا رموز جامعية للابتدائي) • كل قانون في سطر مستقل + (يُستخدم في: ...) + مثال عددي واحد محلول تحت كل قانون (أساسي أو فرعي).
        </div>

        <div className="space-y-1">
          <div className="text-xs font-black text-[var(--text-primary)]">النطاق المحدد من المستكشف:</div>
          <div className="px-3 py-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-secondary)]">
            {scopeDisplayAr || "اختر درساً أو أكثر من مستكشف المنهج بالأعلى"}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="laws-custom-lessons-input" className="block text-xs font-black text-[var(--text-primary)]">
            تحديد الدروس باختصار (اختياري — وللتعليمات التفصيلية استخدم «توجيهات المعلم» بالأسفل):
          </label>
          <textarea
            id="laws-custom-lessons-input"
            rows={2}
            value={customLessonsListAr}
            onChange={(e) => onChangeCustomLessonsListAr(e.target.value)}
            placeholder="مثال: ع.م.أ و م.م.أ، معادلة الخط المستقيم، البعد بين نقطتين..."
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/30"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs font-black text-[var(--text-primary)]">عدد صفحات A4 المستهدفة:</span>
          <div className="flex items-center gap-1.5">
            {[2, 4, 6, 8].map((pages) => (
              <button
                key={pages}
                type="button"
                onClick={() => onChangeTargetPagesCount(pages)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-black cursor-pointer transition border ${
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
