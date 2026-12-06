/**
 * @file teacher-directive-structure-harmonizer.ts
 * @description مهيئ توجيهات المعلم الخاصة لورقة العمل: ينظف نص التوجيه ويلزم NotebookLM
 * بتنفيذ كل طلبات المعلم (جداول مقارنة، صفوف قوانين، تقسيم أفكار) حصراً داخل القالب القياسي
 * (`WORKSHEET_CORE` و`LAWS_TABLE` بأبعادها المعلنة و`QUESTION`) دون الخروج إلى Markdown حر.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 50 سطراً).
 */

export const MODULE_ID_TEACHER_DIRECTIVE_STRUCTURE_HARMONIZER =
  "teacher_directive_structure_harmonizer" as const;

export function buildHarmonizedTeacherDirectiveBlock(
  customDirectivesArabic?: string
): string | undefined {
  const cleaned = customDirectivesArabic?.replace(/\s+/g, " ").trim();
  if (!cleaned) return undefined;

  return [
    `💡 توجيهات المعلم الخاصة (إلزامي التنفيذ داخل القالب): ${cleaned}`,
    "⚙️ قيد القالب للتوجيه: نفّذ أي جداول أو صفوف طلبها المعلم داخل [LAWS_TABLE: 1] بأبعادها المعلنة (و[LAWS_TABLE: 2] فقط عند اختلاف أعمدة جدول آخر جذرياً)، والأقسام داخل حصر_الأفكار، والأسئلة في [QUESTION] بلا Markdown حر.",
  ].join("\n");
}
