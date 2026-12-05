"use client";

/**
 * @file studio-prompt-budget-live-meter.tsx
 * @description عداد أحرف حي ومؤشر قياس فوري لميزانية برومبت NotebookLM (سقف 2,700 حرف)
 * يظهر أسفل خانة توجيهات المعلم لتحذير المعلم فورياً عند الاقتراب من السقف أو تجاوزه.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 90 سطراً).
 */

export const MODULE_ID_STUDIO_PROMPT_BUDGET_LIVE_METER =
  "studio_prompt_budget_live_meter" as const;

export const NOTEBOOKLM_PROMPT_CHAR_BUDGET = 2700 as const;
export const NOTEBOOKLM_PROMPT_WARNING_THRESHOLD = 2450 as const;

export type PromptBudgetSeverity = "safe" | "near_limit" | "exceeded";

export interface PromptCharBudgetStatus {
  readonly directiveChars: number;
  readonly totalChars: number;
  readonly remainingChars: number;
  readonly usagePct: number;
  readonly severity: PromptBudgetSeverity;
  readonly statusMessageAr: string;
}

export function evaluatePromptCharBudgetStatus(params: {
  readonly directiveText: string;
  readonly totalPromptLength?: number;
  readonly maxBudgetChars?: number;
}): PromptCharBudgetStatus {
  const maxBudget = params.maxBudgetChars ?? NOTEBOOKLM_PROMPT_CHAR_BUDGET;
  const directiveChars = (params.directiveText ?? "").trim().length;
  const totalChars = Math.max(0, params.totalPromptLength ?? directiveChars);
  const remainingChars = maxBudget - totalChars;
  const usagePct = Math.min(100, Math.round((totalChars / maxBudget) * 100));

  if (totalChars > maxBudget) {
    const excess = totalChars - maxBudget;
    return {
      directiveChars,
      totalChars,
      remainingChars,
      usagePct: 100,
      severity: "exceeded",
      statusMessageAr: `⛔ تجاوز البرومبت سقف NotebookLM (${maxBudget} حرف) بـ ${excess} حرفاً — اختصر التوجيه حتى لا يُقصّ الرد.`,
    };
  }

  if (totalChars >= NOTEBOOKLM_PROMPT_WARNING_THRESHOLD) {
    return {
      directiveChars,
      totalChars,
      remainingChars,
      usagePct,
      severity: "near_limit",
      statusMessageAr: `⚠️ اقترب البرومبت من سقف NotebookLM (متبقٍ ${remainingChars} حرفاً فقط من أصل ${maxBudget}).`,
    };
  }

  return {
    directiveChars,
    totalChars,
    remainingChars,
    usagePct,
    severity: "safe",
    statusMessageAr: `✓ ضمن النطاق الآمن لـ NotebookLM (متبقٍ ${remainingChars} حرفاً).`,
  };
}

export function StudioPromptBudgetLiveMeter({
  directiveText,
  totalPromptLength,
}: {
  readonly directiveText: string;
  readonly totalPromptLength?: number;
}) {
  const status = evaluatePromptCharBudgetStatus({ directiveText, totalPromptLength });

  const boxClass =
    status.severity === "exceeded"
      ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200"
      : status.severity === "near_limit"
        ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200"
        : "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200";

  const barClass =
    status.severity === "exceeded"
      ? "bg-rose-600"
      : status.severity === "near_limit"
        ? "bg-amber-500"
        : "bg-emerald-600";

  return (
    <div dir="rtl" className={`p-2 rounded-xl border text-[11px] font-extrabold space-y-1.5 ${boxClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span>
          التوجيه: <strong className="font-mono">{status.directiveChars}</strong> حرف
          {totalPromptLength !== undefined && (
            <>
              {" • "}إجمالي البرومبت: <strong className="font-mono">{status.totalChars}</strong> /{" "}
              <span className="font-mono">{NOTEBOOKLM_PROMPT_CHAR_BUDGET}</span>
            </>
          )}
        </span>
        <span className="font-mono text-[10px] opacity-90">{status.usagePct}%</span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
        <div
          className={`h-full transition-all duration-150 ${barClass}`}
          style={{ width: `${status.usagePct}%` }}
        />
      </div>
      <div className="leading-snug break-words">{status.statusMessageAr}</div>
    </div>
  );
}
