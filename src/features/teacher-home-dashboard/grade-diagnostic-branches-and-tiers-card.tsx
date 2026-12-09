"use client";

/**
 * @file grade-diagnostic-branches-and-tiers-card.tsx
 * @description بطاقة تشخيص إتقان الفروع الرياضية وتوزيع مستويات الطلاب الأربعة وقائمة المتابعة
 * مع زر تنبيه ولي الأمر عبر واتساب والالتزام بالهوية الموحدة والأيقونات الخطية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type {
  BranchMasteryStat,
  StudentMasteryTierBreakdown,
} from "@/core/exam-grading/exam-diagnostic-metrics-calculator";
import {
  loadRegisteredStudentsSSOT,
  loadTeacherIdentitySSOT,
} from "@/core/ssot/teacher-identity-ssot";

export const MODULE_ID_GRADE_DIAGNOSTIC_BRANCHES_AND_TIERS_CARD =
  "grade_diagnostic_branches_and_tiers_card" as const;

export interface GradeDiagnosticBranchesAndTiersCardProps {
  readonly branchStats: readonly BranchMasteryStat[];
  readonly studentTiers: StudentMasteryTierBreakdown;
  readonly gradeNameAr?: string;
}

function buildAtRiskParentWhatsAppUrl(params: {
  readonly studentCode: string;
  readonly studentNameAr: string;
  readonly averagePct: number;
  readonly weakestLessonAr: string;
  readonly gradeNameAr: string;
}): string {
  const identity = loadTeacherIdentitySSOT();
  const studentRecord = loadRegisteredStudentsSSOT().find(
    (s) => s.studentCode.toUpperCase() === params.studentCode.toUpperCase()
  );
  const rawPhone = (studentRecord?.studentPhone || "").replace(/\D+/g, "");
  const intlPhone = rawPhone.startsWith("0")
    ? `2${rawPhone}`
    : rawPhone.startsWith("20")
      ? rawPhone
      : "";
  const message = [
    `*${identity.platformBrandName}* — متابعة مستوى الطالب`,
    `السلام عليكم ولي أمر الطالب/ة: *${params.studentNameAr}* (${params.gradeNameAr || "الصف"})`,
    `متوسط الطالب في الاختبارات الحالية: *${params.averagePct}٪*`,
    `الدرس الأكثر احتياجاً للمراجعة: *${params.weakestLessonAr}*`,
    `نرجو تشجيعه على حل ورقة العمل المخصصة للمراجعة والتركيز على هذا الدرس.`,
    `مع تحيات: ${identity.teacherFullName}`,
  ].join("\n");
  return `https://wa.me/${intlPhone}?text=${encodeURIComponent(message)}`;
}

export default function GradeDiagnosticBranchesAndTiersCard({
  branchStats,
  studentTiers,
  gradeNameAr = "",
}: GradeDiagnosticBranchesAndTiersCardProps) {
  if (branchStats.length === 0 && studentTiers.totalUniqueStudents === 0) return null;

  const tiers = [
    { label: "متفوق (≥ ٨٥٪)", count: studentTiers.excellentCount, tone: "bg-emerald-600 text-white" },
    { label: "جيد (٧٠–٨٤٪)", count: studentTiers.goodCount, tone: "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)]" },
    { label: "يحتاج دعم (٥٠–٦٩٪)", count: studentTiers.needsSupportCount, tone: "bg-amber-500 text-amber-950" },
    { label: "تدخل عاجل (< ٥٠٪)", count: studentTiers.urgentInterventionCount, tone: "bg-rose-600 text-white" },
  ] as const;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
      {branchStats.length > 0 && (
        <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)] space-y-3">
          <h3 className="text-xs font-black text-[var(--text-primary)] flex items-center gap-1.5">
            <PlatformVectorIcon name="compass" className="w-4 h-4 text-[var(--brand-gold)]" />
            <span>مصفوفة إتقان الفروع الرياضية</span>
          </h3>
          <div className="space-y-2.5">
            {branchStats.map((b) => {
              const barCls =
                b.tone === "strong"
                  ? "bg-emerald-600"
                  : b.tone === "moderate"
                    ? "bg-amber-500"
                    : "bg-rose-600";
              return (
                <div key={b.branchId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-black text-[var(--text-primary)]">
                    <span className="truncate">
                      <span className="font-mono text-[var(--brand-gold)] ml-1">{b.symbolBadge}</span>
                      {b.branchNameAr}
                    </span>
                    <span className="font-mono shrink-0">{b.masteryPct}٪</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
                    <div className={`h-full rounded-full ${barCls}`} style={{ width: `${b.masteryPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {studentTiers.totalUniqueStudents > 0 && (
        <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)] space-y-3">
          <h3 className="text-xs font-black text-[var(--text-primary)] flex items-center gap-1.5">
            <PlatformVectorIcon name="users" className="w-4 h-4 text-[var(--brand-gold)]" />
            <span>شرائح مستويات الطلاب ({studentTiers.totalUniqueStudents} طالب)</span>
          </h3>

          <div className="grid grid-cols-2 gap-2">
            {tiers.map((t) => (
              <div key={t.label} className={`px-3 py-2 rounded-xl text-[11px] font-black flex items-center justify-between ${t.tone}`}>
                <span className="truncate">{t.label}</span>
                <span className="font-mono text-sm">{t.count}</span>
              </div>
            ))}
          </div>

          {studentTiers.atRiskStudents.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
              <div className="text-[11px] font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <PlatformVectorIcon name="alert" className="w-3.5 h-3.5" />
                <span>طلاب بحاجة لمتابعة أو ورقة عمل مراجعة (&lt; ٧٠٪):</span>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {studentTiers.atRiskStudents.map((st) => (
                  <div
                    key={st.studentCode}
                    className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-rose-500/25 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-black text-[var(--text-primary)] truncate flex items-center gap-1.5">
                        <span>{st.studentNameAr}</span>
                        {st.isSibling && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--brand-primary)] text-[9px] inline-flex items-center gap-1">
                            <PlatformVectorIcon name="users" className="w-2.5 h-2.5" />
                            <span>إخوة</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-bold text-[var(--text-secondary)] truncate">
                        أضعف درس: {st.weakestLessonAr}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 font-black font-mono">
                        {st.averagePct}٪
                      </span>
                      <a
                        href={buildAtRiskParentWhatsAppUrl({
                          studentCode: st.studentCode,
                          studentNameAr: st.studentNameAr,
                          averagePct: st.averagePct,
                          weakestLessonAr: st.weakestLessonAr,
                          gradeNameAr,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-600/25 font-black inline-flex items-center gap-1 hover:bg-emerald-600/25"
                      >
                        <PlatformVectorIcon name="share" className="w-3 h-3" />
                        <span>واتساب</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
