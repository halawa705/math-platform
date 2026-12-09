/**
 * @file grade-diagnostic-pdf-report-exporter.ts
 * @description مصدّر التقرير التشخيصي للصف بصيغة A4 بيضاء للطباعة أو الحفظ كـ PDF:
 * يعرض ملخص الدروس المحتاجة لمراجعة، الدروس المتقنة، إتقان الفروع، وقائمة الطلاب دون ٧٠٪.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import type {
  BranchMasteryStat,
  AtRiskStudentSummary,
} from "@/core/exam-grading/exam-diagnostic-metrics-calculator";
import type { LessonMasteryDiagnosticItem } from "@/core/exam-grading/lesson-mastery-and-trend-aggregator";
import type { ReviewedLessonTagRecord } from "@/core/ssot/remedial-lesson-review-state-ssot";

export const MODULE_ID_GRADE_DIAGNOSTIC_PDF_REPORT_EXPORTER =
  "grade_diagnostic_pdf_report_exporter" as const;

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function printGradeDiagnosticReportA4(params: {
  readonly gradeNameAr: string;
  readonly scopeLabelAr: string;
  readonly errorThresholdPct: number;
  readonly weakLessons: readonly LessonMasteryDiagnosticItem[];
  readonly masteredLessons: readonly LessonMasteryDiagnosticItem[];
  readonly reviewedMap: Readonly<Record<string, ReviewedLessonTagRecord>>;
  readonly branchStats: readonly BranchMasteryStat[];
  readonly atRiskStudents: readonly AtRiskStudentSummary[];
}): boolean {
  if (typeof window === "undefined") return false;
  const identity = loadTeacherIdentitySSOT();
  const printDate = new Date().toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const weakRows = params.weakLessons
    .map((l, idx) => {
      const reviewed = Boolean(params.reviewedMap[l.lessonKey]);
      return `<tr>
        <td>${idx + 1}</td>
        <td style="text-align:right;font-weight:800">${esc(l.lessonTitleAr)}</td>
        <td>${esc(l.branchNameAr)}</td>
        <td style="color:#B91C1C;font-weight:800">${l.examineeErrorPct}٪ (${l.uniqueWrongExamineesCount}/${l.uniqueExamineesCount})</td>
        <td>${reviewed ? "تمت المراجعة ✓" : "بانتظار المراجعة"}</td>
      </tr>`;
    })
    .join("");

  const masteredRows = params.masteredLessons
    .map(
      (l, idx) => `<tr>
        <td>${idx + 1}</td>
        <td style="text-align:right;font-weight:700">${esc(l.lessonTitleAr)}</td>
        <td>${esc(l.branchNameAr)}</td>
        <td style="color:#047857;font-weight:800">${l.masteryPct}٪</td>
      </tr>`
    )
    .join("");

  const atRiskRows = params.atRiskStudents
    .map(
      (s, idx) => `<tr>
        <td>${idx + 1}</td>
        <td style="text-align:right;font-weight:700">${esc(s.studentNameAr)}</td>
        <td>${esc(s.weakestLessonAr)}</td>
        <td style="color:#B91C1C;font-weight:800">${s.averagePct}٪</td>
      </tr>`
    )
    .join("");

  const branchesLine = params.branchStats
    .map((b) => `${esc(b.branchNameAr)}: <strong>${b.masteryPct}٪</strong>`)
    .join(" &nbsp;|&nbsp; ");

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>التقرير التشخيصي — ${esc(params.gradeNameAr)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #ffffff !important; color: #191B22; font-family: "Cairo", "Almarai", Tahoma, sans-serif; font-size: 12pt; line-height: 1.55; }
    .header { border-bottom: 2px solid #182644; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 15pt; font-weight: 900; color: #182644; }
    .sub { font-size: 10pt; font-weight: 700; color: #9A6B1C; }
    h2 { font-size: 12pt; font-weight: 900; color: #182644; margin: 14px 0 6px; border-right: 4px solid #C68B2C; padding-right: 8px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 10pt; }
    th, td { border: 1px solid #D9D2C5; padding: 6px 8px; text-align: center; }
    th { background: #182644; color: #ffffff; font-weight: 800; }
    tr:nth-child(even) td { background: #FAF8F4; }
    .strip { padding: 8px 12px; border: 1px solid #D9D2C5; border-radius: 8px; background: #FAF8F4; font-size: 10pt; }
    .footer { margin-top: 16px; border-top: 1px solid #E5DFD3; padding-top: 8px; text-align: center; font-size: 9.5pt; color: #66635B; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">${esc(identity.platformBrandName)} — التقرير التشخيصي للصف</div>
      <div class="sub">${esc(params.gradeNameAr)} • ${esc(params.scopeLabelAr)} • ${esc(identity.teacherFullName)}</div>
    </div>
    <div style="font-size:10pt;font-weight:700;color:#66635B">${esc(printDate)}</div>
  </div>

  ${branchesLine ? `<div class="strip"><strong>إتقان الفروع:</strong> ${branchesLine}</div>` : ""}

  <h2>١. دروس تحتاج إلى مراجعة (نسبة الخطأ ≥ ${params.errorThresholdPct}٪)</h2>
  ${weakRows
    ? `<table><thead><tr><th>#</th><th>الدرس</th><th>الفرع</th><th>نسبة الخطأ</th><th>حالة المراجعة</th></tr></thead><tbody>${weakRows}</tbody></table>`
    : `<p style="font-size:10.5pt;color:#047857;font-weight:700">لا توجد دروس متعثرة تتجاوز ${params.errorThresholdPct}٪ في هذا النطاق.</p>`}

  <h2>٢. دروس يتقنها الطلاب جيداً (≥ ٨٠٪)</h2>
  ${masteredRows
    ? `<table><thead><tr><th>#</th><th>الدرس</th><th>الفرع</th><th>نسبة الإتقان</th></tr></thead><tbody>${masteredRows}</tbody></table>`
    : `<p style="font-size:10.5pt;color:#66635B">لا توجد دروس متقنة ≥ ٨٠٪ في هذا النطاق حتى الآن.</p>`}

  ${atRiskRows
    ? `<h2>٣. طلاب بحاجة لمتابعة ودعم (&lt; ٧٠٪)</h2><table><thead><tr><th>#</th><th>اسم الطالب</th><th>أضعف درس</th><th>المعدل</th></tr></thead><tbody>${atRiskRows}</tbody></table>`
    : ""}

  <div class="footer">${esc(identity.footerText)}</div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=880,height=940");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
