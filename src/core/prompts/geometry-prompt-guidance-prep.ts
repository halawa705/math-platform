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
    `قوالب: \`triangle\`|\`quadrilateral\`|\`circle\`|\`parallel_transversal\`|\`polygon_regular\`|\`solid_3d\`|\`geometry_scene\` ` +
    `(points+constructions: midpoint/foot_perpendicular/intersect_lines/point_on_circle/tangent_points/parallel_point/equilateral_apex) أو \`[شكل: null]\`. ` +
    `مثال: \`[شكل: {"template":"triangle","vertices":${poly}}]\`.`
  );
}
