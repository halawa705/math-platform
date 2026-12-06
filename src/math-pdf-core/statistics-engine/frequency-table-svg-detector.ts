/**
 * @file frequency-table-svg-detector.ts
 * @description كاشف ذري موحد للجداول التكرارية المتجهية (`SVG`) واستخراج عرضها الطبيعي من `viewBox`
 * لضمان عرضها بالحجم الكامل المقروء في جميع القوالب سواء للنسخ الحديثة أو المحفوظة سابقاً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 45 سطراً).
 */

export const MODULE_ID_FREQUENCY_TABLE_SVG_DETECTOR =
  "frequency_table_svg_detector" as const;

export function isWideFrequencyTableSvgMarkup(svg?: string): boolean {
  if (!svg) return false;
  return (
    svg.includes('data-wide-freq-table="true"') ||
    svg.includes("جدول التوزيع التكراري") ||
    svg.includes("الجدول التكراري المتجمع")
  );
}

export function extractSvgViewBoxWidth(svg?: string): number | null {
  if (!svg) return null;
  const match = svg.match(
    /viewBox\s*=\s*"\s*-?[0-9.]+\s+-?[0-9.]+\s+([0-9.]+)\s+[0-9.]+\s*"/i
  );
  if (!match?.[1]) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}
