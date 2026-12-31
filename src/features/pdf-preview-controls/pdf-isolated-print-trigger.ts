/**
 * @file pdf-isolated-print-trigger.ts
 * @description محرك استخراج وتصدير ملفات الـ PDF السيادي المستقل (Sovereign A4 PDF Exporter):
 * ينشئ نافذة طباعة معزولة (iframe) ويحقن أنماط A4 الدقيقة من `pdf-print-stylesheet-builder.ts`
 * مع دعم الصفحات المختلطة طولياً وعرضياً في مستند واحد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { buildIsolatedA4PrintCss } from "./pdf-print-stylesheet-builder";

function escapeHtmlTitle(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildIsolatedA4PrintHtml(
  printableHtmlContent: string,
  settings: PDFPrintSettingsStateSSOT,
  options?: { readonly standaloneForExternalPdf?: boolean }
): string {
  const isAppleWebKit =
    typeof navigator !== "undefined" &&
    /AppleWebKit/.test(navigator.userAgent) &&
    !/Chrome|Chromium|Edg(?!iOS)|OPR/.test(navigator.userAgent);
  const printCss = buildIsolatedA4PrintCss({ settings, isAppleWebKit });

  let headStylesHtml = "";
  let rootFontClasses = "";
  if (typeof document !== "undefined") {
    rootFontClasses = document.documentElement.className.replace(/\bdark\b/g, "").trim();
    if (options?.standaloneForExternalPdf) {
      const stylePieces: string[] = [];
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          const rules = Array.from(sheet.cssRules || []).map((r) => r.cssText).join("\n");
          if (rules) stylePieces.push(`<style>${rules}</style>`);
        } catch { /* cross-origin stylesheet skipped; CDN links included below */ }
      }
      stylePieces.push(
        `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Almarai:wght@400;700;800&family=Amiri:wght@400;700&family=Cairo:wght@500;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;600;700&family=Rakkas&family=Readex+Pro:wght@400;600;700&family=Scheherazade+New:wght@400;700&family=Tajawal:wght@400;700;800&display=swap" />`,
        `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />`
      );
      headStylesHtml = stylePieces.join("\n");
    } else {
      headStylesHtml = Array.from(document.head.querySelectorAll('style, link[rel="stylesheet"]'))
        .map((el) => el.outerHTML)
        .join("\n");
    }
  }

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar" class="${rootFontClasses} light">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtmlTitle(settings.customDocumentTitle || "")}</title>
  ${headStylesHtml}
  <style>${printCss}
    [data-no-print="true"], .print\\:hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="a4-ministerial-sheet">
    ${printableHtmlContent}
  </div>
</body>
</html>`;
}

export function triggerIsolatedA4Print(
  printableHtmlContent: string,
  settings: PDFPrintSettingsStateSSOT
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const isLandscape = settings.pageOrientation === "landscape";
  const sheetWidthMm = isLandscape ? "297mm" : "210mm";
  const sheetHeightMm = isLandscape ? "210mm" : "297mm";

  const existingFrame = document.getElementById("isolated-math-a4-print-frame");
  if (existingFrame) existingFrame.remove();

  const originalDocTitle = document.title;
  if (settings.customDocumentTitle) {
    document.title = settings.customDocumentTitle;
  }

  const iframe = document.createElement("iframe");
  iframe.id = "isolated-math-a4-print-frame";
  iframe.setAttribute(
    "style",
    `position:fixed;top:0;right:0;width:${sheetWidthMm};height:${sheetHeightMm};border:0;opacity:0.001;pointer-events:none;z-index:-1;`
  );
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) return;

  doc.open();
  doc.write(buildIsolatedA4PrintHtml(printableHtmlContent, settings));
  doc.close();

  const runPrint = () => {
    const frameWin = iframe.contentWindow;
    const cleanupAndRestore = () => {
      if (originalDocTitle) {
        document.title = originalDocTitle;
      }
      window.setTimeout(() => {
        iframe.remove();
      }, 300);
    };
    if (frameWin) {
      frameWin.addEventListener("afterprint", cleanupAndRestore, { once: true });
      frameWin.focus();
      frameWin.print();
    }
    window.addEventListener("afterprint", cleanupAndRestore, { once: true });
    setTimeout(cleanupAndRestore, 5000);
  };

  if (doc.fonts && doc.fonts.ready) {
    Promise.race([
      doc.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 650)),
    ])
      .then(runPrint)
      .catch(runPrint);
  } else {
    setTimeout(runPrint, 450);
  }
}
