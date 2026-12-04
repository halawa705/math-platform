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
    `📈 بطاقة الرسم البياني للدوال والفترات (بلا SVG): ممنوع «في الشكل المقابل» بلا \`[شكل: {...}]\` كاملة المعاملات: ` +
    `\`cartesian_graph\` (linear/quadratic/absolute/نقاط) | \`number_line\` | \`geometry_scene\` (grid:true) أو \`[شكل: null]\`. ` +
    `مثال: \`[شكل: {"template":"cartesian_graph","xMin":-4,"xMax":4,"yMin":-5,"yMax":6,"functions":[{"kind":"quadratic","a":1,"b":0,"c":-4}]}]\`.`
  );
}
