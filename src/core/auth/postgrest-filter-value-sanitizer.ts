/**
 * @file postgrest-filter-value-sanitizer.ts
 * @description أداة تنقية مدخلات الفلترة قبل تمريرها إلى استعلامات PostgREST (`or=(...)`) لمنع حقن المعاملات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 40 سطراً).
 */

export const MODULE_ID_POSTGREST_FILTER_VALUE_SANITIZER =
  "postgrest_filter_value_sanitizer" as const;

export function sanitizePostgrestFilterValue(raw: string): string {
  return String(raw ?? "")
    .replace(/[,()*"'\\;\r\n]/g, "")
    .trim();
}
