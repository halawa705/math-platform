/**
 * @file math-katex-cached-html-renderer.ts
 * @description يصيّر LaTeX إلى HTML عبر KaTeX مع ذاكرة LRU. عند الفشل (نادر بعد بوابة التسرب) يعرض نصاً آمناً
 * مُهرَّباً HTML بلا أي `\` أو `{}`، ولا يظهر خطأ KaTeX الأحمر أبداً.
 */

import katex from "katex";
import { degradeLatexToPlainUnicode } from "@math-pdf-core/math-text/math-leak-final-gate";
import { protectCompactKatexGroupsFromMidBreak } from "./math-katex-nobreak-group-protector";

export const MODULE_ID_MATH_KATEX_CACHED_HTML_RENDERER =
  "math_katex_cached_html_renderer" as const;

const MAX_CACHE_SIZE = 3000;
const htmlCache = new Map<string, string>();

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function renderKatexHtmlCached(latex: string): string {
  const cached = htmlCache.get(latex);
  if (cached !== undefined) return cached;

  let html: string;
  const slantedLatex = latex.replace(/\\parallel\b/g, "\\mathrel{/\\mkern-2.5mu/}");
  const protectedLatex = protectCompactKatexGroupsFromMidBreak(slantedLatex);
  const renderSafe = (source: string) => {
    const rawKatexHtml = katex
      .renderToString(source, { throwOnError: true, strict: "ignore", output: "html" })
      .replace('<span class="katex">', '<span class="katex" dir="ltr">');
    const withSafeBreaks =
      source.length > 26
        ? rawKatexHtml.replace(/<\/span><span class="base">/g, '</span><wbr><span class="base">')
        : rawKatexHtml;
    return withSafeBreaks.replace(
      /([\u0600-\u06FF]+(?:\s+[\u0600-\u06FF]+)*)/g,
      '<bdi dir="rtl" style="unicode-bidi:isolate">$1</bdi>'
    );
  };
  try {
    html = renderSafe(protectedLatex);
  } catch {
    try {
      html = protectedLatex !== slantedLatex ? renderSafe(slantedLatex) : `<span dir="ltr">${escapeHtml(degradeLatexToPlainUnicode(latex))}</span>`;
    } catch {
      html = `<span dir="ltr">${escapeHtml(degradeLatexToPlainUnicode(latex))}</span>`;
    }
  }
  if (htmlCache.size >= MAX_CACHE_SIZE) {
    const oldest = htmlCache.keys().next().value;
    if (oldest !== undefined) htmlCache.delete(oldest);
  }
  htmlCache.set(latex, html);
  return html;
}
