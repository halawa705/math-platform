/**
 * @file geometry-prompt-guidance-prep.ts
 * @description التوجيه الذكي المحدث لرسوم المرحلة الإعدادية (1–3) والدوائر لـ NotebookLM:
 * يعرّف كل القوالب المعتمدة وأوامر الإنشاء `constructions` ويحيل لمرجع الصيغ عند الحاجة ويمنع `[شكل: null]` للهروب من الإحداثيات (< 575 حرف).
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
    `📐 بطاقة الشكل الهندسي: ممنوع «في الشكل المقابل» بلا \`[شكل: {...}]\` كاملة (التزم بمرجع صيغ الرسوم بالمصادر؛ وممنوع \`[شكل: null]\` لصعوبة الإحداثيات). ` +
    `القوالب: \`triangle\`|\`quadrilateral\`|\`paired_polygons\`|\`dilation_figure\`|\`parallel_transversal\`|\`parallel_zigzag\`|\`pythagoras_squares\`|\`polygon_regular\`|\`solid_3d\`|\`venn_diagram\`|\`circle\`(M,A,B,P)|\`two_circles\`(intersecting|tangent_external|shade)|` +
    `\`geometry_scene\`(\`"A":"-3,0"\` مع \`constructions\`: midpoint,foot_perpendicular,parallel_point,intersect_lines,tangent_points). مثل:\`[شكل: {"template":"triangle","vertices":${poly}}]\`.`
  );
}
