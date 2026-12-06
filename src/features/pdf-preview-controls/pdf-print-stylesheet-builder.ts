/**
 * @file pdf-print-stylesheet-builder.ts
 * @description مولد قواعد CSS المعزولة لطباعة صفحات A4 (الخطوط، معادلات KaTeX، الصفحات الطولية والعرضية المختلطة، وحماية Safari/iOS).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import {
  PRINT_FONT_FAMILIES_SSOT,
  type PDFPrintSettingsStateSSOT,
} from "@math-pdf-core/ssot/pdf-print-settings-ssot";

export const MODULE_ID_PDF_PRINT_STYLESHEET_BUILDER =
  "pdf_print_stylesheet_builder" as const;

export function buildIsolatedA4PrintCss(params: {
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly isAppleWebKit: boolean;
}): string {
  const { settings, isAppleWebKit } = params;
  const fontSpec = PRINT_FONT_FAMILIES_SSOT[settings.fontFamilyId];
  const isLandscape = settings.pageOrientation === "landscape";
  const pageSizeCss = isLandscape ? "A4 landscape" : "A4 portrait";
  const sheetWidthMm = isLandscape ? "297mm" : "210mm";
  const sheetHeightMm = isLandscape ? "210mm" : "297mm";

  const mixedOrientationRules =
    isAppleWebKit && !isLandscape
      ? `.sovereign-a4-page-sheet[data-page-orientation="landscape"] {
          width: 297mm !important;
          height: 210mm !important;
          min-height: 210mm !important;
          max-height: 210mm !important;
          transform: rotate(90deg) translateY(-100%) !important;
          transform-origin: top left !important;
        }`
      : `.sovereign-a4-page-sheet[data-page-orientation="portrait"] {
          page: sovereign-portrait-sheet !important;
          width: 210mm !important;
          height: 297mm !important;
          min-height: 297mm !important;
          max-height: 297mm !important;
          transform: none !important;
        }
        .sovereign-a4-page-sheet[data-page-orientation="landscape"] {
          page: sovereign-landscape-sheet !important;
          width: 297mm !important;
          height: 210mm !important;
          min-height: 210mm !important;
          max-height: 210mm !important;
          transform: none !important;
        }`;

  return `
    @page { size: ${pageSizeCss}; margin: 0mm !important; }
    @page sovereign-portrait-sheet { size: A4 portrait; margin: 0mm !important; }
    @page sovereign-landscape-sheet { size: A4 landscape; margin: 0mm !important; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body {
      margin: 0 !important; padding: 0 !important; width: ${sheetWidthMm} !important;
      background-color: #ffffff !important; color: #0f172a !important;
      font-family: ${fontSpec.cssFontStack} !important; direction: rtl !important;
    }
    .katex-mathml, .katex-error { display: none !important; }
    .math-fit-box, .katex, .katex-html { white-space: nowrap !important; direction: ltr !important; unicode-bidi: isolate !important; }
    .katex .base { white-space: nowrap !important; direction: ltr !important; }
    .katex .text, .katex .mord.text { unicode-bidi: isolate !important; direction: rtl !important; }
    .katex .mfrac, .katex .mfrac .vlist-t, .katex .mfrac .vlist, .katex .mfrac .mord { direction: ltr !important; unicode-bidi: isolate !important; }
    .math-fit-wrap, .math-fit-wrap .katex, .math-fit-wrap .katex-html { white-space: normal !important; }
    .katex-display { max-width: 100% !important; margin: 0.2em 0 !important; overflow-x: hidden !important; }
    .katex .mfrac { margin: 0.12em 0.12em !important; vertical-align: -0.28em !important; }
    .katex .mfrac .frac-line { border-bottom-width: 0.08em !important; min-height: 0.75pt !important; border-bottom-color: #000000 !important; }
    .pdf-normal-prose .math-prose-segment { font-weight: 500 !important; }
    .pdf-bold-prose .math-prose-segment { font-weight: 800 !important; }
    .editorial-kw-highlight { font-weight: 900 !important; }
    .pedagogical-idea-title, .pedagogical-idea-title .math-prose-segment { font-weight: 800 !important; }
    .pdf-normal-math .math-fit-box, .pdf-normal-math .katex, .pdf-normal-math .katex .mord,
    .pdf-normal-math .katex .mathnormal, .pdf-normal-math .katex .mathit, .pdf-normal-math .katex .mop,
    .pdf-normal-math .katex .mbin, .pdf-normal-math .katex .mrel {
      font-weight: 500 !important; -webkit-text-stroke: 0px transparent !important;
    }
    .pdf-normal-math .katex .mfrac { font-size: 0.90em !important; }
    .pdf-normal-math .katex .mfrac .vlist-t, .pdf-normal-math .katex .mfrac .mord,
    .pdf-normal-math .katex .mfrac .mathnormal, .pdf-normal-math .katex .mfrac .mathit,
    .pdf-normal-math .katex .mfrac .textrm, .pdf-normal-math .katex .mfrac .text {
      font-weight: 500 !important; -webkit-text-stroke: 0px transparent !important;
    }
    .pdf-normal-math .katex .mfrac .frac-line { border-bottom-width: 0.07em !important; min-height: 0.65pt !important; border-bottom-color: #000000 !important; }
    .pdf-bold-math .math-fit-box, .pdf-bold-math .katex, .pdf-bold-math .katex .mord,
    .pdf-bold-math .katex .mathnormal, .pdf-bold-math .katex .mathit, .pdf-bold-math .katex .mop,
    .pdf-bold-math .katex .mbin, .pdf-bold-math .katex .mrel {
      font-weight: 700 !important; -webkit-text-stroke: 0px transparent !important;
    }
    .pdf-bold-math .katex .mfrac { font-size: 0.90em !important; }
    .pdf-bold-math .katex .mfrac .vlist-t, .pdf-bold-math .katex .mfrac .mord,
    .pdf-bold-math .katex .mfrac .mathnormal, .pdf-bold-math .katex .mfrac .mathit,
    .pdf-bold-math .katex .mfrac .textrm, .pdf-bold-math .katex .mfrac .text {
      font-weight: 700 !important; -webkit-text-stroke: 0px transparent !important;
    }
    .pdf-bold-math .katex .mfrac .frac-line { border-bottom-width: 0.085em !important; min-height: 0.85pt !important; border-bottom-color: #000000 !important; }
    .a4-ministerial-sheet { width: ${sheetWidthMm} !important; margin: 0 !important; padding: 0 !important; background-color: #ffffff !important; }
    .sovereign-a4-page-sheet, .sovereign-a4-page-sheet *, .sovereign-a4-page-sheet *::before, .sovereign-a4-page-sheet *::after {
      box-shadow: none !important; text-shadow: none !important;
    }
    .sovereign-a4-page-sheet {
      width: ${sheetWidthMm} !important; height: ${sheetHeightMm} !important;
      min-height: ${sheetHeightMm} !important; max-height: ${sheetHeightMm} !important;
      padding: 14px 18px !important; margin: 0 !important; background-color: #ffffff !important;
      border: none !important; border-radius: 0 !important; box-shadow: none !important;
      overflow: hidden !important; isolation: isolate !important;
      display: flex !important; flex-direction: column !important; justify-content: space-between !important;
      page-break-after: always !important; break-after: page !important;
      page-break-inside: avoid !important; break-inside: avoid !important;
    }
    .sovereign-a4-page-sheet:last-of-type { page-break-after: auto !important; break-after: auto !important; }
    .mixed-orientation-sheet-shell { width: auto !important; height: auto !important; display: block !important; margin: 0 !important; padding: 0 !important; }
    ${mixedOrientationRules}
    [data-pdf-watermark="true"][data-watermark-front="true"] { z-index: 50 !important; mix-blend-mode: multiply !important; }
    .grid.grid-cols-2 { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
    .grid.grid-cols-4 { display: grid !important; grid-template-columns: repeat(4, minmax(0, 1fr)) !important; }
    .grid.grid-cols-12 { display: grid !important; grid-template-columns: repeat(12, minmax(0, 1fr)) !important; }
    svg[viewBox]:not(.katex svg):not([data-inline-icon]) { max-width: 100% !important; height: auto !important; display: block; margin: 0 auto; }
    .katex svg {
      display: block !important; position: absolute !important; width: 100% !important; height: inherit !important;
      fill: currentColor !important; stroke: currentColor !important; max-width: none !important; margin: 0 !important; overflow: visible !important;
    }
    .katex svg path { stroke: none !important; fill: currentColor !important; }
    .katex .hide-tail { width: 100% !important; position: relative !important; overflow: hidden !important; }
  `.trim();
}
