/**
 * @file geometry-prompt-guidance-statistics.ts
 * @description التوجيه الذكي المضغوط للرسوم الإحصائية لـ NotebookLM (المهمة 1.3):
 * يغطي مخطط الصندوق، المدرج التكراري، مخطط الساق والأوراق، الأعمدة البيانية، مخطط النقاط، والقطاعات الدائرية (Zero-DSL) (< 450 حرف).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 65 سطراً).
 */

export const MODULE_ID_GEOMETRY_PROMPT_GUIDANCE_STATISTICS =
  "geometry_prompt_guidance_statistics" as const;

export function buildStatisticsFigurePromptGuidance(): string {
  return (
    `📊 بطاقة الرسم والجدول الإحصائي: للجداول استخدم Markdown بـ \`|\`، وللرسوم \`[شكل: {...}]\` من: ` +
    `\`box_plot\` | \`dot_plot\` | \`bar_chart\` | \`histogram\` | \`pie_chart\` | \`frequency_polygon\` | \`stem_and_leaf\` | \`frequency_table\`، وإلا \`[شكل: null]\`. ` +
    `للقطاعات والأعمدة اكتب \`[رسم إحصائي: نوع=قطاعات دائرية ; الفئات=أ، ب ; القيم=40، 60]\` بأرقام كاملة وبلا \`[40,60]\`. ` +
    `مثال: \`[شكل: {"template":"box_plot","min":10,"q1":15,"median":25,"q3":32,"max":40}]\`.`
  );
}
