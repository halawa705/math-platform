/**
 * @file isolated-iframe-html-printer.ts
 * @description طابعة تقارير وأوراق عمل مستقلة عبر إطار مخفي (`iframe`) تعمل بثبات على الهواتف
 * ومتصفحات iOS/Android ووضع PWA دون الاعتماد على نوافذ `window.open` المنبثقة التي قد تُحظر.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 70 سطراً).
 */

export const MODULE_ID_ISOLATED_IFRAME_HTML_PRINTER =
  "isolated_iframe_html_printer" as const;

export function printStandaloneHtmlViaIframe(htmlDocument: string): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  try {
    const existing = document.getElementById("isolated-report-print-frame");
    if (existing) existing.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "isolated-report-print-frame";
    iframe.setAttribute(
      "style",
      "position:fixed;top:0;right:0;width:210mm;height:297mm;border:0;opacity:0.001;pointer-events:none;z-index:-1;"
    );
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = win?.document;
    if (!win || !doc) {
      iframe.remove();
      const popup = window.open("", "_blank", "width=860,height=920");
      if (!popup) return false;
      popup.document.open();
      popup.document.write(htmlDocument);
      popup.document.close();
      return true;
    }

    const sanitizedDoc = htmlDocument.replace(
      /<script>\s*window\.onload\s*=\s*function\(\)\s*\{\s*window\.print\(\);\s*\};\s*<\/script>/gi,
      ""
    );
    doc.open();
    doc.write(sanitizedDoc);
    doc.close();

    const cleanup = () => {
      window.setTimeout(() => iframe.remove(), 300);
    };

    const runPrint = () => {
      try {
        win.addEventListener("afterprint", cleanup, { once: true });
        win.focus();
        win.print();
        window.setTimeout(cleanup, 6000);
      } catch {
        cleanup();
      }
    };

    if (doc.fonts && doc.fonts.ready) {
      Promise.race([doc.fonts.ready, new Promise((r) => setTimeout(r, 700))])
        .then(runPrint)
        .catch(runPrint);
    } else {
      window.setTimeout(runPrint, 450);
    }
    return true;
  } catch {
    return false;
  }
}
