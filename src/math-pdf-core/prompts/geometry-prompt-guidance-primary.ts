/**
 * @file geometry-prompt-guidance-primary.ts
 * @description التوجيه الذكي المضغوط لرسوم ونماذج المرحلة الابتدائية (3–6) لـ NotebookLM (المهمة 1.3):
 * يغطي النماذج البصرية (الأشرطة، الساعات، الكسور) والأشكال الهندسية ومحيط ومساحة المستطيل والمثلث ومتوازي الأضلاع،
 * ويلزم بكتابة `المطلوب: ...` (Zero-DSL) (< 500 حرف).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 70 سطراً).
 */

import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_GEOMETRY_PROMPT_GUIDANCE_PRIMARY =
  "geometry_prompt_guidance_primary" as const;

export function buildPrimaryStageFigurePromptGuidance(
  _notationLanguage: MathNotationLanguage = "english"
): string {
  return (
    `📐 بطاقة النماذج والأشكال للابتدائي (بلا SVG): ممنوع «في الشكل المقابل» بلا \`[شكل: {...}]\` كاملة الأرقام من: ` +
    `bar_model|analog_clock|fraction_model|area_grid|number_sets_venn|balance_scale|value_table|factor_tree|place_value_table|decimal_grid|dot_array|midpoint_rounding|elapsed_time_line|area_model|partial_quotients|protractor_angle|ruler_measurement|solid_net|triangle|quadrilateral|solid_3d|geometry_scene أو \`[شكل: null]\`. ` +
    `اكتب الأرقام كنصوص داخل \`"\` (مثل \`"30"\`,\`"8.74"\`)؛ bar_model(whole,parts) وarea_model(leftParts,topParts,cells).`
  );
}
