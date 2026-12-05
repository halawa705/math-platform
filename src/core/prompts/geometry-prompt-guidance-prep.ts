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
    `📐 بطاقة الشكل الهندسي: ممنوع «في الشكل المقابل» بلا \`[شكل: {...}]\` كاملة بمجهول \`؟\`. \`geometry_scene\` نقاطه نصاً \`"A":"-3,0"\`. ` +
    `قوالب: triangle(vertices,rightAt,sides,angles,equalSides,medians,centroid,midpoints,altitude,bisector,points_on_sides,parallel,exterior_angles)|` +
    `quadrilateral(subtype:rectangle|square|rhombus|parallelogram|trapezoid|general,vertices,sides,angles,diagonals,right_angles)|` +
    `parallel_transversal(lines,transversals,equal_segments,labels)|` +
    `polygon_regular(sidesCount,sideLength)|circle(center,radius,pointsOnCircle,chords)|` +
    `geometry_scene(points,polygons,segments,angles,labels,right_angles,equal_segments,parallel) أو \`[شكل: null]\`. ` +
    `مثال:\`[شكل: {"template":"triangle","vertices":${poly}}]\`.`
  );
}
