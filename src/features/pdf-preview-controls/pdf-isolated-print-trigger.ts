/**
 * @file pdf-isolated-print-trigger.ts
 * @description محرك استخراج وتصدير ملفات الـ PDF السيادي المستقل (Sovereign A4 PDF Exporter):
 * ينشئ نافذة طباعة معزولة (iframe) ويحقن أنماط A4 الدقيقة من `pdf-print-stylesheet-builder.ts`
 * مع دعم الصفحات المختلطة طولياً وعرضياً في مستند واحد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { buildIsolatedA4PrintCss } from "./pdf-print-stylesheet-builder";

export function triggerIsolatedA4Print(
  printableHtmlContent: string,
  settings: PDFPrintSettingsStateSSOT
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const isLandscape = settings.pageOrientation === "landscape";
  const sheetWidthMm = isLandscape ? "297mm" : "210mm";
  const sheetHeightMm = isLandscape ? "210mm" : "297mm";
  const isAppleWebKit =
    /AppleWebKit/.test(navigator.userAgent) &&
    !/Chrome|Chromium|Edg|OPR/.test(navigator.userAgent);

  const existingFrame = document.getElementById("isolated-math-a4-print-frame");
  if (existingFrame) existingFrame.remove();

  const headStylesHtml = Array.from(
    document.head.querySelectorAll('style, link[rel="stylesheet"]')
  )
    .map((el) => el.outerHTML)
    .join("\n");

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

  const printCss = buildIsolatedA4PrintCss({ settings, isAppleWebKit });
  const rootFontClasses = document.documentElement.className.replace(/\bdark\b/g, "").trim();

  doc.open();
  doc.write(`<!DOCTYPE html>
<html dir="rtl" lang="ar" class="${rootFontClasses} light">
<head>
  <meta charset="utf-8" />
  <title>${settings.customDocumentTitle}</title>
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
</html>`);
  doc.close();

  const runPrint = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    if (originalDocTitle) {
      const restoreTitle = () => {
        document.title = originalDocTitle;
      };
      window.addEventListener("afterprint", restoreTitle, { once: true });
      setTimeout(restoreTitle, 3500);
    }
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
