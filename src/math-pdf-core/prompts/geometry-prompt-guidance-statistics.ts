/**
 * @file geometry-prompt-guidance-statistics.ts
 * @description التوجيه الذكي لرسوم الإحصاء والجداول لـ NotebookLM (< 440 حرف):
 * يعتمد الصيغ المسطحة المحمية من تلف زر النسخ لكل القوالب الإحصائية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 65 سطراً).
 */

export const MODULE_ID_GEOMETRY_PROMPT_GUIDANCE_STATISTICS =
  "geometry_prompt_guidance_statistics" as const;

export function buildStatisticsFigurePromptGuidance(): string {
  return (
    `📊 بطاقة الرسم والجدول الإحصائي (اكتب القوائم نصاً \`"labels":"أ،ب","values":"40,60"\`، \`"counts":"2:3"\`، \`"stems":"1|2,5"\`): جدول \`|\`، أو \`[رسم إحصائي: نوع=قطاعات دائرية ; الفئات=أ، ب ; القيم=40، 60]\`، أو \`[شكل: {...}]\` كاملة (\`box_plot\`|\`dot_plot\`|\`bar_chart\`|\`histogram\`|\`pie_chart\`|\`frequency_polygon\`|\`stem_and_leaf\`|\`frequency_table\`|\`venn_diagram\`|\`null\`). مثل: \`[شكل: {"template":"box_plot","min":10,"q1":15,"median":25,"q3":32,"max":40}]\`.`
  );
}
