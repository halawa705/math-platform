/**
 * @file student-grades-report-print-exporter.ts
 * @description مصدّر تقرير درجات الطالب التراكمي بصيغة A4 بيضاء جاهزة للطباعة أو الحفظ كـ PDF.
 * يعتمد على هوية المنصة والمعلم من `teacher-identity-ssot.ts`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطر).
 */

import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import type {
  StudentCumulativeGradesSummary,
  StudentExamHistoryItem,
} from "@/features/teacher-home-dashboard/grade-honor-roll-calculator";

export const MODULE_ID_STUDENT_GRADES_REPORT_PRINT_EXPORTER =
  "student_grades_report_print_exporter" as const;

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function exportStudentGradesLedgerReportPdf(params: {
  readonly studentNameAr: string;
  readonly studentCode?: string;
  readonly gradeNameAr: string;
  readonly history: readonly StudentExamHistoryItem[];
  readonly summary: StudentCumulativeGradesSummary;
}): boolean {
  if (typeof window === "undefined") return false;
  const identity = loadTeacherIdentitySSOT();
  const printDate = new Date().toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const quickCode = params.studentCode
    ? params.studentCode.replace(/^MATH-/i, "")
    : "—";

  const rowsHtml = params.history
    .map((item, idx) => {
      const dateStr = item.submittedAtIso
        ? new Date(item.submittedAtIso).toLocaleDateString("ar-EG", {
            year: "numeric",
            month: "short",
            day: "numeric",
          })
        : "—";
      return `<tr>
        <td>${idx + 1}</td>
        <td style="text-align:right;font-weight:700">${esc(item.examTitleAr)}${item.isArchived ? ' <span class="badge">مؤرشف</span>' : ""}</td>
        <td>${esc(dateStr)}</td>
        <td style="font-weight:800">${item.earnedMarks} / ${item.allocatedMarks}</td>
        <td style="font-weight:800;color:#182644">${item.studentPercentage}٪</td>
        <td>${item.classAveragePercentage}٪</td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>تقرير درجات ${esc(params.studentNameAr || "الطالب")}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #ffffff !important; color: #191B22; font-family: "Cairo", "Almarai", Tahoma, sans-serif; font-size: 12pt; line-height: 1.6; }
    .header { border-bottom: 2px solid #182644; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 16pt; font-weight: 900; color: #182644; }
    .teacher { font-size: 10.5pt; font-weight: 700; color: #9A6B1C; }
    .meta { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; padding: 10px 12px; border: 1px solid #D9D2C5; border-radius: 10px; margin-bottom: 14px; font-size: 10.5pt; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 10.5pt; }
    th, td { border: 1px solid #D9D2C5; padding: 8px 6px; text-align: center; }
    th { background: #182644; color: #ffffff; font-weight: 800; }
    tr:nth-child(even) td { background: #FAF8F4; }
    .badge { display: inline-block; padding: 1px 6px; border: 1px solid #C68B2C; border-radius: 99px; font-size: 8.5pt; color: #9A6B1C; margin-right: 4px; }
    .total { border: 2px solid #C68B2C; background: #FBF6EA; border-radius: 12px; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; font-weight: 900; }
    .footer { margin-top: 18px; text-align: center; font-size: 9.5pt; color: #66635B; border-top: 1px solid #E5DFD3; padding-top: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">${esc(identity.platformBrandName)} — تقرير درجات الطالب</div>
      <div class="teacher">${esc(identity.teacherFullName)} • ${esc(identity.teacherTitle)}</div>
    </div>
    <div style="font-size:10pt;font-weight:700;color:#66635B">تاريخ الطباعة: ${esc(printDate)}</div>
  </div>
  <div class="meta">
    <div><strong>اسم الطالب:</strong> ${esc(params.studentNameAr || "طالب المنصة")}</div>
    <div><strong>الصف الدراسي:</strong> ${esc(params.gradeNameAr || "—")}</div>
    <div><strong>كود الطالب:</strong> ${esc(quickCode)}</div>
    <div><strong>عدد الاختبارات:</strong> ${params.summary.examsCount}</div>
  </div>
  <table>
    <thead>
      <tr><th>#</th><th>اسم الاختبار</th><th>تاريخ التأدية</th><th>الدرجة</th><th>النسبة</th><th>متوسط الصف</th></tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="total">
    <div>مجموع الدرجات حتى الآن: ${params.summary.totalEarnedMarks} / ${params.summary.totalAllocatedMarks}</div>
    <div style="color:#9A6B1C;font-size:13.5pt">النسبة التراكمية: ${params.summary.cumulativePercentage}٪</div>
  </div>
  <div class="footer">${esc(identity.footerText)}</div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=860,height=920");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

export function buildStudentGradesWhatsAppUrl(params: {
  readonly studentNameAr: string;
  readonly studentCode?: string;
  readonly gradeNameAr: string;
  readonly history: readonly StudentExamHistoryItem[];
  readonly summary: StudentCumulativeGradesSummary;
}): string {
  const identity = loadTeacherIdentitySSOT();
  const quickCode = params.studentCode ? params.studentCode.replace(/^MATH-/i, "") : "—";
  const lines = [
    `*${identity.platformBrandName}* — تقرير درجات الطالب`,
    `الطالب: ${params.studentNameAr || "طالب المنصة"} (${params.gradeNameAr || "—"})`,
    `الكود: ${quickCode}`,
    "",
    ...params.history.map((item, idx) => {
      const d = item.submittedAtIso
        ? new Date(item.submittedAtIso).toLocaleDateString("ar-EG", { month: "short", day: "numeric" })
        : "—";
      return `${idx + 1}. ${item.examTitleAr} (${d}): ${item.earnedMarks}/${item.allocatedMarks} (${item.studentPercentage}٪)`;
    }),
    "",
    `المجموع التراكمي حتى الآن: *${params.summary.totalEarnedMarks} / ${params.summary.totalAllocatedMarks}* (${params.summary.cumulativePercentage}٪)`,
    `إشراف: ${identity.teacherFullName}`,
  ];
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}
