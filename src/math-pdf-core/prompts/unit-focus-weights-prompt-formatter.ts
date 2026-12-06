/**
 * @file unit-focus-weights-prompt-formatter.ts
 * @description عقد بيانات توزيع أوزان الأسئلة على الوحدات ودالة تنسيقها النصي داخل البرومبتات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

export const MODULE_ID_UNIT_FOCUS_WEIGHTS_PROMPT_FORMATTER =
  "unit_focus_weights_prompt_formatter" as const;

export interface UnitFocusWeightItem {
  readonly unitId: string;
  readonly unitTitle: string;
  readonly unitOrderIndex: number;
  readonly percentage: number;
  readonly questionCount?: number;
}

/**
 * يصيغ توزيع نسب الأسئلة على الوحدات للبرومبت بشكل حازم ومكثف
 */
export function formatUnitFocusWeightsForPrompt(
  weights: readonly UnitFocusWeightItem[]
): string {
  if (weights.length <= 1) return "";
  const lines = [
    "⚖️ نسب التركيز وتوزيع الأسئلة الإلزامي على الوحدات (التزم بها حرفياً بلا زيادة أو نقصان):",
    ...weights.map(
      (w) =>
        `- ${w.unitTitle}: ${w.percentage}%${
          w.questionCount !== undefined && w.questionCount > 0
            ? ` (${w.questionCount} أسئلة)`
            : ""
        }`
    ),
    "ممنوع الإخلال بهذه الأوزان أو تفضيل وحدة على أخرى خلافاً لهذه النسب.",
  ];
  return lines.join("\n");
}
