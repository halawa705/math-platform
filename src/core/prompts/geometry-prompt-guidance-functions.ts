/**
 * @file geometry-prompt-guidance-functions.ts
 * @description التوجيه الذكي المضغوط للرسوم البيانية الكارتيزية والدوال لـ NotebookLM (المهمة 1.3):
 * يغطي الدوال الخطية والتربيعية ودوال المقياس والمستوى الإحداثي (Zero-DSL) (< 450 حرف).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 65 سطراً).
 */

import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_GEOMETRY_PROMPT_GUIDANCE_FUNCTIONS =
  "geometry_prompt_guidance_functions" as const;

export function buildCartesianFunctionsPromptGuidance(
  _notationLanguage: MathNotationLanguage = "english"
): string {
  return (
    `📈 بطاقة الرسم البياني للدوال والفترات (بلا كود رسم أو SVG): استخدم سطر \`[شكل: {...}]\` حصراً من القوالب: ` +
    `\`cartesian_graph\` (للدوال: \`linear\`، \`quadratic\`، \`absolute\`، \`horizontal_line\`، \`vertical_line\`، المتباينات، والنقاط) | \`number_line\` (للفترات والأعداد)، وإلا \`[شكل: null]\`. ` +
    `مثال معتمد: \`[شكل: {"template":"cartesian_graph","xMin":-4,"xMax":4,"yMin":-5,"yMax":6,"functions":[{"kind":"quadratic","a":1,"b":0,"c":-4,"label":"f(x)=x²-4"}]}]\`.`
  );
}
