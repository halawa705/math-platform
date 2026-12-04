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
    `📐 بطاقة النماذج والأشكال للابتدائي (بلا SVG): لا ترفق شكلاً لمسألة مباشرة. ` +
    `عند وجود نموذج استخدم \`[شكل: {...}]\` من: ` +
    `\`bar_model\` | \`analog_clock\` | \`fraction_model\` | \`area_grid\` | \`number_sets_venn\` | \`triangle\` | \`quadrilateral\`، وإلا \`[شكل: null]\`. ` +
    `اكتب كل أرقام وقياسات الشكل كاملة بلا نقص أو حقول فارغة. ` +
    `مثال: \`[شكل: {"template":"bar_model","whole":50,"parts":[20,"؟"]}]\`.`
  );
}
