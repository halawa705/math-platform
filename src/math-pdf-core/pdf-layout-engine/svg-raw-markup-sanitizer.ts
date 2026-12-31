/**
 * @file svg-raw-markup-sanitizer.ts
 * @description بوابة تعقيم حتمية لأي كود SVG خام قبل دمجه في المعاينة أو الطباعة،
 * لمنع الوسوم الخطرة أو الأحداث المضمنة أو روابط التنفيذ.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 80 سطراً).
 */

export const MODULE_ID_SVG_RAW_MARKUP_SANITIZER = "svg_raw_markup_sanitizer" as const;

export function sanitizeRawSvgMarkupForEmbed(svgMarkup: string): string {
  if (!svgMarkup || typeof svgMarkup !== "string") return "";

  let clean = svgMarkup
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<script\b[^>]*\/\s*>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, "")
    .replace(/<style\b[^>]*\/\s*>/gi, "")
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject\s*>/gi, "")
    .replace(/<foreignObject\b[^>]*\/\s*>/gi, "")
    .replace(/<(iframe|object|embed|animate|animateTransform|animateMotion|set|use)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(iframe|object|embed|animate|animateTransform|animateMotion|set|use)\b[^>]*\/?\s*>/gi, "");

  // إزالة معالجات الأحداث المضمنة (مثل onload="..." أو onclick=...)
  clean = clean.replace(
    /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    ""
  );

  // إزالة روابط javascript: أو vbscript: أو data:text/html أو data:image/svg+xml أو المشفرة بـ entities
  clean = clean.replace(
    /\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*(?:text\/html|image\/svg\+xml)|&#[0-9x]+;)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*(?:text\/html|image\/svg\+xml)|&#[0-9x]+;)[^']*')/gi,
    ""
  );
  clean = clean.replace(
    /url\(\s*['"]?\s*(?:javascript|vbscript|data\s*:\s*(?:text\/html|image\/svg\+xml))[^)]*\)/gi,
    "none"
  );

  return clean.trim();
}
