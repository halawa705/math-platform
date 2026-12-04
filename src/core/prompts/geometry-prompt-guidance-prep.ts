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
  const sampleVertices = notationLanguage === "arabic" ? '["أ","ب","جـ"]' : '["A","B","C"]';
  const sampleRight = notationLanguage === "arabic" ? '"ب"' : '"B"';
  const sampleSides =
    notationLanguage === "arabic"
      ? '{"أب":"6 سم","بجـ":"8 سم"}'
      : '{"AB":"6 سم","BC":"8 سم"}';
  const sampleAsked = notationLanguage === "arabic" ? '"أجـ"' : '"AC"';
  return (
    `📐 بطاقة الشكل الهندسي (بلا كود رسم أو SVG): عند وجود شكل أضف سطراً بصيغة \`[شكل: {...}]\` حصراً من القوالب المعتمدة: ` +
    `\`triangle\` | \`quadrilateral\` | \`circle\` | \`parallel_transversal\` | \`polygon_regular\` | \`geometry_points\`. ` +
    `وإذا لم يطابق الشكل هذه القائمة أو كان سؤالاً نظرياً فاكتب \`[شكل: null]\`. ` +
    `مثال معتمد: \`[شكل: {"template":"triangle","vertices":${sampleVertices},"rightAt":${sampleRight},"sides":${sampleSides},"asked":${sampleAsked}}]\`.`
  );
}
