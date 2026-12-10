/**
 * @file svg-mobile-legibility-font-floor.ts
 * @description حارس عام لقراءة الأشكال والرسوم البيانية على شاشات الموبايل الصغيرة:
 * يرفع الحد الأدنى لأحجام الخطوط داخل أي SVG بما يتناسب مع عرض `viewBox` (باستثناء زخارف المحاور `data-furniture="1"`)
 * ويضمن تثبيت اتجاه `dir="ltr"` على جذر الـ SVG حتى لا تنعكس القوائم العددية المفصولة بفاصلة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 90 سطراً).
 */

export const MODULE_ID_SVG_MOBILE_LEGIBILITY_FONT_FLOOR =
  "svg_mobile_legibility_font_floor" as const;

function parseViewBoxWidth(svg: string): number {
  const m = svg.match(/viewBox\s*=\s*["'][^"']*?[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+[\d.]+["']/i);
  if (!m) return 300;
  const w = Number(m[1]);
  return Number.isFinite(w) && w > 0 ? w : 300;
}

function formatScaledFontSize(val: number): string {
  return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(1)));
}

export function enforceSvgMobileLegibilityFontFloor(svg: string): string {
  if (!svg || !/<svg[\s>]/i.test(svg)) return svg;

  const vbW = parseViewBoxWidth(svg);
  const minFontSize = Number(Math.max(10.5, Math.min(13.5, vbW * 0.042)).toFixed(1));
  const minStr = formatScaledFontSize(minFontSize);

  let out = svg;
  if (!/<svg\b[^>]*\bdir\s*=/i.test(out)) {
    out = out.replace(/<svg\b/i, '<svg dir="ltr"');
  }

  out = out.replace(/<text\b([^>]*)>/gi, (fullTag: string, attrs: string) => {
    if (/data-furniture\s*=\s*["']1["']/i.test(attrs)) {
      return fullTag;
    }

    let updatedAttrs = attrs.replace(
      /\bfont-size\s*=\s*(["'])(\d+(?:\.\d+)?)(?:px)?\1/gi,
      (_m, q: string, rawSize: string) => {
        const size = Number(rawSize);
        if (!Number.isFinite(size) || size <= 0 || size >= minFontSize) {
          return `font-size=${q}${rawSize}${q}`;
        }
        return `font-size=${q}${minStr}${q}`;
      }
    );

    updatedAttrs = updatedAttrs.replace(
      /(\bstyle\s*=\s*["'][^"']*?\bfont-size\s*:\s*)(\d+(?:\.\d+)?)((?:px|pt)?)/gi,
      (_m, prefix: string, rawSize: string, unit: string) => {
        const size = Number(rawSize);
        if (!Number.isFinite(size) || size <= 0 || size >= minFontSize) {
          return `${prefix}${rawSize}${unit}`;
        }
        return `${prefix}${minStr}${unit}`;
      }
    );

    return `<text${updatedAttrs}>`;
  });

  return out;
}
