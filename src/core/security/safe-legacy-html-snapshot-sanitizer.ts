/**
 * @file safe-legacy-html-snapshot-sanitizer.ts
 * @description معقم أمني خفيف للقطات HTML القديمة المحفوظة في الخزينة قبل عرضها،
 * يزيل أي وسوم تنفيذية أو معالجات أحداث مع الحفاظ الكامل على التنسيق والرسوم التعليمية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 55 سطراً).
 */

export const MODULE_ID_SAFE_LEGACY_HTML_SNAPSHOT_SANITIZER =
  "safe_legacy_html_snapshot_sanitizer" as const;

export function sanitizeLegacyHtmlSnapshot(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== "string") return "";

  return rawHtml
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<script\b[^>]*\/\s*>/gi, "")
    .replace(/<(iframe|object|embed|applet|meta|base|form)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(iframe|object|embed|applet|meta|base)\b[^>]*\/?\s*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(
      /\s+(?:src|href|xlink:href|formaction|action)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html|&#[0-9x]+;)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html|&#[0-9x]+;)[^']*')/gi,
      ""
    )
    .replace(
      /url\(\s*['"]?\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^)]*\)/gi,
      "none"
    );
}
