"use client";

/**
 * @file studio-custom-directives-card.tsx
 * @description بطاقة إدخال توجيهات المعلم الخاصة بالذكاء الاصطناعي في الاستوديو مع تنبيه مرئي دائم
 * لأي توجيه نشط أو موقوف تلقائياً بسبب تغيير الصف، وعدّاد أحرف حي لميزانية NotebookLM.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 140 سطراً).
 */

import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";
import {
  evaluatePromptCharBudgetStatus,
  StudioPromptBudgetLiveMeter,
} from "./studio-prompt-budget-live-meter";

export const MODULE_ID_STUDIO_CUSTOM_DIRECTIVES_CARD =
  "studio_custom_directives_card" as const;

export interface StudioCustomDirectivesCardProps {
  readonly customDirectives: string;
  readonly onChangeDirectives: (text: string) => void;
  readonly totalPromptLength?: number;
  readonly defaultOpen?: boolean;
  readonly isPausedForDifferentGrade?: boolean;
  readonly pausedFromGradeNameAr?: string;
  readonly onActivateForCurrentGrade?: () => void;
  readonly onClearDirectives?: () => void;
}

export default function StudioCustomDirectivesCard({
  customDirectives,
  onChangeDirectives,
  totalPromptLength,
  defaultOpen,
  isPausedForDifferentGrade = false,
  pausedFromGradeNameAr,
  onActivateForCurrentGrade,
  onClearDirectives,
}: StudioCustomDirectivesCardProps) {
  const hasText = customDirectives.trim().length > 0;
  const budget = evaluatePromptCharBudgetStatus({
    directiveText: isPausedForDifferentGrade ? "" : customDirectives,
    totalPromptLength,
  });
  const handleClear = () => {
    if (onClearDirectives) onClearDirectives();
    else onChangeDirectives("");
  };

  const summary = isPausedForDifferentGrade
    ? `⏸️ موقوف تلقائياً (محفوظ لـ ${pausedFromGradeNameAr || "صف سابق"})`
    : budget.severity === "exceeded"
      ? `⛔ تجاوز سقف 2,400 حرف (${budget.totalChars} حرفاً)`
      : hasText
        ? `💡 توجيه نشط (${budget.directiveChars} حرف): "${customDirectives.trim().slice(0, 32)}..."`
        : "لا توجد توجيهات إضافية (افتراضي)";

  return (
    <div className="space-y-1.5">
      {isPausedForDifferentGrade && hasText && (
        <div className="p-2.5 rounded-xl border border-amber-400/80 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 space-y-2">
          <p className="text-xs font-black leading-relaxed">
            ⚠️ تم إيقاف توجيه محفوظ من صف سابق ({pausedFromGradeNameAr || "صف مختلف"}) تلقائياً حتى لا يختلط بالموضوع الحالي.
          </p>
          <p className="text-[11px] font-bold opacity-85 line-clamp-2">
            «{customDirectives.trim()}»
          </p>
          <div className="flex flex-wrap gap-2">
            {onActivateForCurrentGrade && (
              <button
                type="button"
                onClick={onActivateForCurrentGrade}
                className="min-h-[44px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer"
              >
                تفعيل لهذا الصف
              </button>
            )}
            <button
              type="button"
              onClick={handleClear}
              className="min-h-[44px] px-3 rounded-lg border border-rose-300 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 text-xs font-black cursor-pointer"
            >
              مسح التوجيه القديم
            </button>
          </div>
        </div>
      )}

      {!isPausedForDifferentGrade && hasText && (
        <div className="px-3 py-2 rounded-xl border border-amber-300/70 bg-amber-50/70 dark:bg-amber-950/25 flex items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold text-amber-900 dark:text-amber-200 truncate">
            {`💡 توجيه نشط مُدمج في البرومبت: "${customDirectives.trim().slice(0, 52)}${customDirectives.trim().length > 52 ? "…" : ""}"`}
          </span>
          <button
            type="button"
            onClick={handleClear}
            className="min-h-[36px] px-2.5 shrink-0 rounded-lg border border-rose-300 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 text-[11px] font-black cursor-pointer"
          >
            مسح
          </button>
        </div>
      )}

      <StudioCollapsibleSectionCard
        icon="lightbulb"
        titleAr="توجيهات المعلم الخاصة لـ NotebookLM (اختياري)"
        summaryAr={summary}
        defaultOpen={defaultOpen ?? false}
      >
        <div className="space-y-2 pt-2">
          <textarea
            rows={3}
            value={customDirectives}
            onChange={(e) => onChangeDirectives(e.target.value)}
            placeholder="مثال: اشرح كل شكل هندسي مطلوب بدقة وتفصيل (الأضلاع والزوايا والتوازي والتناظر) حتى يستطيع النظام رسم شكل مطابق تماماً..."
            className="w-full p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs font-bold leading-relaxed focus:outline-none focus:ring-1 focus:ring-amber-500 text-slate-900 dark:text-white"
          />
          <StudioPromptBudgetLiveMeter
            directiveText={isPausedForDifferentGrade ? "" : customDirectives}
            totalPromptLength={totalPromptLength}
          />
          <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-500">
            <span>تُدمج هذه التوجيهات تلقائياً في البرومبت للالتزام بها ضمن الصف الحالي فقط.</span>
            {hasText && (
              <button
                type="button"
                onClick={handleClear}
                className="text-rose-600 hover:underline cursor-pointer min-h-[36px] px-1"
              >
                مسح التوجيه
              </button>
            )}
          </div>
        </div>
      </StudioCollapsibleSectionCard>
    </div>
  );
}
