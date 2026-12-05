/**
 * @file geometry-prompt-guidance-prep.ts
 * @description التوجيه الذكي المضغوط لرسوم المرحلة الإعدادية (1–3) لـ NotebookLM (المهمة 1.3):
 * يغطي الزوايا والتوازي والتشابه (طاليس، إقليدس) والدائرة ومتوسطات المثلث،
 * ويلزم بتحديد الرؤوس والأطوال والزوايا وسطر `المطلوب: ...` (Zero-DSL) (< 550 حرف).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 70 سطراً).
 */

import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_GEOMETRY_PROMPT_GUIDANCE_PREP =
  "geometry_prompt_guidance_prep" as const;

export function buildPrepStageFigurePromptGuidance(
  notationLanguage: MathNotationLanguage = "english"
): string {
  const poly = notationLanguage === "arabic" ? '["أ","ب","جـ"]' : '["A","B","C"]';
  return (
    `📐 بطاقة الشكل الهندسي (الهوية الكاملة، بلا SVG/وصف حر): ممنوع «في الشكل المقابل» بلا \`[شكل: {...}]\` مكتمل الرؤوس والأطوال والزوايا والمجهول \`؟\`. ` +
    `في \`geometry_scene\` اكتب الإحداثيات نصاً \`"A":"-3,0"\` (ممنوع \`[3,0]\` لأنه يُحذف). ` +
    `قوالب: \`triangle\`|\`quadrilateral\`|\`circle\`|\`parallel_transversal\`|\`polygon_regular\`|\`solid_3d\`|\`geometry_scene\` أو \`[شكل: null]\`. ` +
    `مثال: \`[شكل: {"template":"triangle","vertices":${poly}}]\`.`
  );
}
