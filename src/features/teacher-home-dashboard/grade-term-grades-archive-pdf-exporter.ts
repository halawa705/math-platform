/**
 * @file grade-term-grades-archive-pdf-exporter.ts
 * @description مصدّر أرشيف درجات الصف الدراسي الموحّد بصيغة A4 PDF (معزولاً حسب الترم الأول / الثاني / العام كاملاً)
 * لحفظ نسخة رسمية خارج السحابة قبل تفريغ أي اختبارات قديمة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 165 سطراً).
 */

import {
  loadRegisteredStudentsSSOT,
  loadTeacherIdentitySSOT,
} from "@/core/ssot/teacher-identity-ssot";
import { resolveExamTermNumber } from "@/features/electronic-exams-hub/published-online-exams-store";
import { loadAllExamSubmissionsSSOT } from "./grade-honor-roll-ssot";

export const MODULE_ID_GRADE_TERM_GRADES_ARCHIVE_PDF_EXPORTER =
  "grade_term_grades_archive_pdf_exporter" as const;

export interface GradeTermArchiveStudentRow {
  readonly rank: number;
  readonly studentCode: string;
  readonly studentNameAr: string;
  readonly examsCount: number;
  readonly averagePct: number;
  readonly examBreakdownAr: string;
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildGradeTermGradesArchiveRows(params: {
  readonly gradeId: string;
  readonly termFilter: "all" | 1 | 2;
}): {
  readonly rows: readonly GradeTermArchiveStudentRow[];
  readonly totalSubmissions: number;
  readonly classAveragePct: number;
} {
  const { gradeId, termFilter } = params;
  const students = loadRegisteredStudentsSSOT().filter((s) => s.gradeId === gradeId);
  const subs = loadAllExamSubmissionsSSOT().filter(
    (s) =>
      s.gradeId === gradeId &&
      (termFilter === "all" ? true : resolveExamTermNumber({ examId: s.examId }) === termFilter)
  );

  const studentMap = new Map<
    string,
    {
      studentCode: string;
      studentNameAr: string;
      scores: number[];
      details: string[];
    }
  >();

  for (const st of students) {
    const key = st.studentCode.trim().toUpperCase();
    studentMap.set(key, {
      studentCode: st.studentCode,
      studentNameAr: st.fullNameAr,
      scores: [],
      details: [],
    });
  }

  for (const sub of subs) {
    const key = sub.studentCode.trim().toUpperCase();
    const existing = studentMap.get(key) ?? {
      studentCode: sub.studentCode,
      studentNameAr: sub.studentNameAr || sub.studentCode,
      scores: [],
      details: [],
    };
    existing.scores.push(sub.percentageScore);
    existing.details.push(`${sub.examTitleAr}: ${sub.percentageScore}٪`);
    studentMap.set(key, existing);
  }

  const unsorted = Array.from(studentMap.values()).map((entry) => {
    const examsCount = entry.scores.length;
    const averagePct =
      examsCount > 0
        ? Math.round(entry.scores.reduce((a, b) => a + b, 0) / examsCount)
        : 0;
    return {
      studentCode: entry.studentCode,
      studentNameAr: entry.studentNameAr,
      examsCount,
      averagePct,
      examBreakdownAr: entry.details.join(" • ") || "لم يؤدِّ اختبارات بعد",
    };
  });

  unsorted.sort((a, b) => {
    if (b.averagePct !== a.averagePct) return b.averagePct - a.averagePct;
    if (b.examsCount !== a.examsCount) return b.examsCount - a.examsCount;
    return a.studentNameAr.localeCompare(b.studentNameAr, "ar");
  });

  const rows: GradeTermArchiveStudentRow[] = unsorted.map((r, idx) => ({
    rank: idx + 1,
    ...r,
  }));

  const classAveragePct =
    subs.length > 0
      ? Math.round(subs.reduce((a, s) => a + s.percentageScore, 0) / subs.length)
      : 0;

  return { rows, totalSubmissions: subs.length, classAveragePct };
}

export function exportGradeTermGradesArchivePdf(params: {
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly termFilter: "all" | 1 | 2;
}): boolean {
  if (typeof window === "undefined") return false;
  const identity = loadTeacherIdentitySSOT();
  const { rows, totalSubmissions, classAveragePct } = buildGradeTermGradesArchiveRows(params);
  const termLabel =
    params.termFilter === 1
      ? "الفصل الدراسي الأول"
      : params.termFilter === 2
      ? "الفصل الدراسي الثاني"
      : "العام الدراسي كاملاً";
  const printDate = new Date().toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const rowsHtml = rows
    .map(
      (r) => `<tr>
        <td>${r.rank}</td>
        <td style="font-family:monospace;font-weight:700">${esc(r.studentCode.replace(/^MATH-/i, ""))}</td>
        <td style="text-align:right;font-weight:800">${esc(r.studentNameAr)}</td>
        <td>${r.examsCount}</td>
        <td style="font-weight:900;color:${r.averagePct >= 70 ? "#047857" : r.examsCount > 0 ? "#B91C1C" : "#64748B"}">${r.examsCount > 0 ? `${r.averagePct}٪` : "—"}</td>
        <td style="text-align:right;font-size:9pt;color:#475569">${esc(r.examBreakdownAr)}</td>
      </tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>أرشيف درجات ${esc(params.gradeNameAr)} — ${esc(termLabel)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: "Cairo", "Tahoma", sans-serif; background: #ffffff; color: #0F172A; margin: 0; padding: 8px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0F2744; padding-bottom: 10px; margin-bottom: 12px; }
    .brand { font-size: 14pt; font-weight: 900; color: #0F2744; }
    .sub { font-size: 10pt; font-weight: 700; color: #475569; margin-top: 2px; }
    .stats { display: flex; gap: 12px; margin-bottom: 12px; font-size: 10pt; font-weight: 800; }
    .pill { background: #FAF8F4; border: 1px solid #D9D2C5; border-radius: 8px; padding: 6px 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
    th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: center; }
    th { background: #0F2744; color: #ffffff; font-weight: 800; }
    tr:nth-child(even) td { background: #FAF8F4; }
    .footer { margin-top: 16px; border-top: 1px solid #E2E8F0; padding-top: 8px; text-align: center; font-size: 9pt; color: #64748B; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">${esc(identity.platformBrandName)} — سجل وأرشيف درجات الصف</div>
      <div class="sub">${esc(params.gradeNameAr)} • ${esc(termLabel)} • ${esc(identity.teacherFullName)}</div>
    </div>
    <div style="font-size:9.5pt;font-weight:700;color:#64748B">${esc(printDate)}</div>
  </div>
  <div class="stats">
    <div class="pill">عدد الطلاب: ${rows.length}</div>
    <div class="pill">إجمالي التسليمات: ${totalSubmissions}</div>
    <div class="pill">متوسط الصف العام: ${classAveragePct}٪</div>
  </div>
  ${rowsHtml
    ? `<table><thead><tr><th>#</th><th>الكود</th><th>اسم الطالب</th><th>الاختبارات</th><th>المعدل</th><th>تفصيل الدرجات</th></tr></thead><tbody>${rowsHtml}</tbody></table>`
    : `<p style="font-size:11pt;font-weight:700;color:#64748B">لا توجد درجات مسجلة لهذا الصف في النطاق المحدد.</p>`}
  <div class="footer">${esc(identity.footerText)}</div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=920,height=940");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
