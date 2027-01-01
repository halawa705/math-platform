/**
 * @file student-mistakes-sheet-a4-printer.ts
 * @description مولّد وطابعة ورقة أخطائي الشخصية للطالب بصيغة A4 بيضاء ناصعة للطباعة أو الحفظ كـ PDF
 * مع دعم العمل دون إنترنت وخلو تام من أي إشارات للذكاء الاصطناعي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import { printStandaloneHtmlViaIframe } from "@/core/print/isolated-iframe-html-printer";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import { sanitizeRawSvgMarkupForEmbed } from "@math-pdf-core/pdf-layout-engine/svg-raw-markup-sanitizer";

export const MODULE_ID_STUDENT_MISTAKES_SHEET_A4_PRINTER =
  "student_mistakes_sheet_a4_printer" as const;

export interface PrintableStudentMistakeEntry {
  readonly id: string;
  readonly examId: string;
  readonly examTitleAr: string;
  readonly promptArabic: string;
  readonly studentAnswerLabelAr: string;
  readonly notationLanguage: "arabic" | "english";
  readonly numeralMode: "eastern" | "western";
  readonly figureSvg: string | null;
  readonly imageUrl?: string;
}

function escapeHtml(raw: string): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cleanPrintMathText(raw: string): string {
  return escapeHtml(
    String(raw ?? "")
      .replace(/\\\(|\\\)/g, "")
      .replace(/\$/g, "")
      .replace(/\\text\{([^{}]*)\}/g, "$1")
      .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1 / $2)")
      .replace(/\\sqrt\{([^{}]*)\}/g, "√($1)")
      .replace(/\\angle/g, "∠")
      .replace(/\\triangle/g, "△")
      .replace(/\\therefore/g, "∴")
      .replace(/\\because/g, "∵")
      .replace(/\\circ/g, "°")
  );
}

export function buildStudentMistakesSheetA4Html(params: {
  readonly studentNameAr?: string;
  readonly studentCode: string;
  readonly entries: readonly PrintableStudentMistakeEntry[];
  readonly teacherFullName?: string;
  readonly platformBrandName?: string;
}): string {
  const teacherName = params.teacherFullName || "أ/ إسلام حلاوة";
  const brandName = params.platformBrandName || "منصة الفارس";
  const todayStr = new Date().toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const rowsHtml = params.entries
    .map((m, idx) => {
      const safeSvg = m.figureSvg ? sanitizeRawSvgMarkupForEmbed(m.figureSvg) : "";
      const safeImg =
        !safeSvg && m.imageUrl && /^(https?:|data:image\/)/.test(m.imageUrl)
          ? `<div class="fig-box"><img src="${escapeHtml(m.imageUrl)}" alt="رسم السؤال" /></div>`
          : "";
      const figHtml = safeSvg
        ? `<div class="fig-box">${safeSvg}</div>`
        : safeImg;
      return `
        <article class="q-card">
          <div class="q-meta">
            <span class="q-num">${idx + 1}</span>
            <span class="q-exam">${escapeHtml(m.examTitleAr)}</span>
          </div>
          <div class="q-prompt">${cleanPrintMathText(m.promptArabic)}</div>
          ${figHtml}
          <div class="q-ans">إجابتك المسجلة: <span>${cleanPrintMathText(m.studentAnswerLabelAr)}</span></div>
          <div class="q-work">
            <div class="q-work-label">مساحة إعادة الحل والمراجعة:</div>
            <div class="q-line"></div>
            <div class="q-line"></div>
          </div>
        </article>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>ورقة أخطائي للمراجعة — ${escapeHtml(params.studentNameAr || params.studentCode)}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 0; background: #ffffff !important; color: #0f172a !important;
      font-family: "Cairo", "Almarai", "IBM Plex Sans Arabic", sans-serif;
      font-size: 12pt; line-height: 1.55;
      -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
    }
    .sheet-header {
      border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 12px;
      display: flex; justify-content: space-between; align-items: flex-end; gap: 12px;
    }
    .sheet-title { font-size: 16pt; font-weight: 800; margin: 0; }
    .sheet-sub { font-size: 10.5pt; color: #334155; font-weight: 700; margin-top: 2px; }
    .q-card {
      border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 12px;
      margin-bottom: 10px; break-inside: avoid; page-break-inside: avoid; background: #ffffff;
    }
    .q-meta { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
    .q-num {
      display: inline-flex; width: 24px; height: 24px; border-radius: 999px;
      background: #0f172a; color: #fff; font-weight: 800; font-size: 10.5pt;
      align-items: center; justify-content: center; flex-shrink: 0;
    }
    .q-exam { font-size: 10pt; font-weight: 700; color: #475569; }
    .q-prompt { font-weight: 700; margin-bottom: 6px; }
    .fig-box { text-align: center; margin: 6px auto; max-width: 300px; }
    .fig-box svg, .fig-box img { max-width: 100%; height: auto; }
    .q-ans { font-size: 10.5pt; font-weight: 700; color: #9f1239; margin-bottom: 6px; }
    .q-work-label { font-size: 9.5pt; font-weight: 700; color: #64748b; margin-bottom: 4px; }
    .q-line { border-bottom: 1px dashed #94a3b8; height: 18px; }
    .sheet-footer {
      margin-top: 14px; border-top: 1px solid #cbd5e1; padding-top: 6px;
      display: flex; justify-content: space-between; font-size: 9.5pt; color: #475569; font-weight: 700;
    }
  </style>
</head>
<body>
  <header class="sheet-header">
    <div>
      <h1 class="sheet-title">ورقة أخطائي الشخصية للمراجعة</h1>
      <div class="sheet-sub">${escapeHtml(brandName)} — ${escapeHtml(teacherName)}</div>
    </div>
    <div style="text-align:left">
      <div class="sheet-sub">${escapeHtml(params.studentNameAr || params.studentCode)}</div>
      <div style="font-size:9.5pt;color:#475569">${todayStr} • ${params.entries.length} سؤال</div>
    </div>
  </header>
  ${rowsHtml}
  <footer class="sheet-footer">
    <span>${escapeHtml(brandName)} — ${escapeHtml(teacherName)}</span>
    <span>كود الطالب: ${escapeHtml(params.studentCode)}</span>
  </footer>
</body>
</html>`;
}

export function printStudentMistakesSheetA4(params: {
  readonly studentNameAr?: string;
  readonly studentCode: string;
  readonly entries: readonly PrintableStudentMistakeEntry[];
}): boolean {
  const identity = loadTeacherIdentitySSOT();
  const html = buildStudentMistakesSheetA4Html({
    ...params,
    teacherFullName: identity.teacherFullName,
    platformBrandName: identity.platformBrandName,
  });
  return printStandaloneHtmlViaIframe(html);
}
