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
    `📐 بطاقة النماذج والأشكال للابتدائي (بلا SVG/وصف حر): لا ترفق شكلاً لمسألة مباشرة، وممنوع «في الشكل المقابل» بلا \`[شكل: {...}]\` كاملة الأرقام من: ` +
    `\`bar_model\`|\`analog_clock\`|\`fraction_model\`|\`area_grid\`|\`number_sets_venn\`|\`triangle\`|\`quadrilateral\`|\`solid_3d\`|\`geometry_scene\` (إحداثيات \`"A":"-3,0"\` بلا \`[3,0]\`) أو \`[شكل: null]\`. ` +
    `مثال: \`[شكل: {"template":"bar_model","whole":50,"parts":[20,"؟"]}]\`.`
  );
}
