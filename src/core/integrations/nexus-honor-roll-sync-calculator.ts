/**
 * @file nexus-honor-roll-sync-calculator.ts
 * @description حاسبة مزامنة أوائل الصفوف الثلاثة (الأول/الثاني/الثالث) والاختبارات النشطة مع تطبيق Academy Nexus وبوت تليجرام.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";

export const MODULE_ID_NEXUS_HONOR_ROLL_SYNC_CALCULATOR =
  "nexus_honor_roll_sync_calculator" as const;

export interface NexusSyncExamRow {
  readonly exam_code: string;
  readonly grade_id: string;
  readonly grade_name_ar?: string | null;
  readonly title_ar: string;
  readonly duration_minutes?: number | null;
  readonly expires_at?: string | null;
  readonly status?: string | null;
  readonly is_published?: boolean | null;
  readonly created_at?: string | null;
}

export interface NexusSyncSubmissionRow {
  readonly exam_code?: string | null;
  readonly exam_title_ar?: string | null;
  readonly grade_id?: string | null;
  readonly student_code: string;
  readonly student_name: string;
  readonly percentage: number;
  readonly submitted_at: string;
}

export interface NexusActiveExamSyncItem {
  readonly examCode: string;
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly titleAr: string;
  readonly durationMinutes: number;
  readonly expiresAtIso: string;
  readonly hoursRemaining: number;
  readonly isUnder24Hours: boolean;
  readonly studentEntryUrl: string;
}

export interface NexusHonorWinnerItem {
  readonly rank: 1 | 2 | 3;
  readonly studentCode: string;
  readonly studentNameAr: string;
  readonly percentageScore: number;
  readonly submittedAtIso: string;
}

export interface NexusGradeHonorRollPayload {
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly examCode: string;
  readonly examTitleAr: string;
  readonly isFinalized: true;
  readonly finalizedAtIso: string;
  readonly winners: readonly NexusHonorWinnerItem[];
  readonly telegramCongratulationAr: string;
}

export function isExamDeadlineEnded(
  exam: Pick<NexusSyncExamRow, "status" | "expires_at">,
  nowMs: number = Date.now()
): boolean {
  if (exam.status === "archived") return true;
  if (exam.expires_at) {
    const expMs = Date.parse(exam.expires_at);
    if (Number.isFinite(expMs) && expMs <= nowMs) return true;
  }
  return false;
}

const RANK_MEDALS: Readonly<Record<1 | 2 | 3, string>> = {
  1: "🥇 المركز الأول",
  2: "🥈 المركز الثاني",
  3: "🥉 المركز الثالث",
};

function resolveGradeNameAr(gradeId: string, fallback?: string | null): string {
  return (
    fallback?.trim() ||
    EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === gradeId)?.nameArabic ||
    gradeId
  );
}

export function buildNexusActiveExamsSyncList(
  exams: readonly NexusSyncExamRow[],
  nowMs: number = Date.now()
): readonly NexusActiveExamSyncItem[] {
  const result: NexusActiveExamSyncItem[] = [];
  for (const exam of exams) {
    if (exam.status === "archived" || exam.is_published === false) continue;
    const expiresAtIso = exam.expires_at || "";
    const diffMs = expiresAtIso ? Date.parse(expiresAtIso) - nowMs : Infinity;
    if (expiresAtIso && (!Number.isFinite(diffMs) || diffMs <= 0)) continue;
    const hoursRemaining = Number.isFinite(diffMs)
      ? Math.max(1, Math.ceil(diffMs / 3_600_000))
      : 168;
    result.push({
      examCode: exam.exam_code,
      gradeId: exam.grade_id,
      gradeNameAr: resolveGradeNameAr(exam.grade_id, exam.grade_name_ar),
      titleAr: exam.title_ar,
      durationMinutes: exam.duration_minutes || 60,
      expiresAtIso,
      hoursRemaining,
      isUnder24Hours: Number.isFinite(diffMs) && diffMs <= 24 * 3_600_000,
      studentEntryUrl: `/student?tab=live_exam&gradeId=${encodeURIComponent(exam.grade_id)}&examId=${encodeURIComponent(exam.exam_code)}`,
    });
  }
  return result;
}

export interface NexusStudentAttentionItem {
  readonly studentCode: string;
  readonly studentNameAr: string;
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly averagePercentage: number;
  readonly examsCount: number;
}

export interface NexusStudentStreakItem {
  readonly studentCode: string;
  readonly totalCompleted: number;
  readonly consecutiveHonor: number;
}

export function computeNexusStudentAttentionAndStreaks(
  submissions: readonly NexusSyncSubmissionRow[],
  minHonorPercentage: number = 70
): {
  readonly studentsNeedingAttention: readonly NexusStudentAttentionItem[];
  readonly studentStreaksByCode: Readonly<Record<string, NexusStudentStreakItem>>;
} {
  const byStudent = new Map<string, NexusSyncSubmissionRow[]>();
  for (const s of submissions) {
    if (!s.student_code) continue;
    const key = s.student_code.trim().toUpperCase();
    const list = byStudent.get(key) ?? [];
    list.push(s);
    byStudent.set(key, list);
  }

  const studentsNeedingAttention: NexusStudentAttentionItem[] = [];
  const studentStreaksByCode: Record<string, NexusStudentStreakItem> = {};

  for (const [code, list] of byStudent.entries()) {
    const sortedDesc = [...list].sort((a, b) =>
      (b.submitted_at || "").localeCompare(a.submitted_at || "")
    );
    let consecutiveHonor = 0;
    let sum = 0;
    for (const item of sortedDesc) {
      const pct = Math.round(Number(item.percentage) || 0);
      sum += pct;
    }
    for (const item of sortedDesc) {
      if (Math.round(Number(item.percentage) || 0) >= minHonorPercentage) {
        consecutiveHonor += 1;
      } else {
        break;
      }
    }
    studentStreaksByCode[code] = {
      studentCode: sortedDesc[0].student_code,
      totalCompleted: sortedDesc.length,
      consecutiveHonor,
    };

    const avg = Math.round(sum / Math.max(1, sortedDesc.length));
    const latest = sortedDesc[0];
    if (avg < minHonorPercentage && latest.grade_id) {
      studentsNeedingAttention.push({
        studentCode: latest.student_code,
        studentNameAr: latest.student_name,
        gradeId: latest.grade_id,
        gradeNameAr: resolveGradeNameAr(latest.grade_id),
        averagePercentage: avg,
        examsCount: sortedDesc.length,
      });
    }
  }

  studentsNeedingAttention.sort((a, b) => a.averagePercentage - b.averagePercentage);
  return { studentsNeedingAttention, studentStreaksByCode };
}

export function computeNexusGradeHonorRollTopThree(params: {
  readonly exams: readonly NexusSyncExamRow[];
  readonly submissions: readonly NexusSyncSubmissionRow[];
  readonly minPercentage?: number;
  readonly nowMs?: number;
}): readonly NexusGradeHonorRollPayload[] {
  const minPct = params.minPercentage ?? 70;
  const nowMs = params.nowMs ?? Date.now();
  const subsByGrade = new Map<string, NexusSyncSubmissionRow[]>();
  for (const sub of params.submissions) {
    if (!sub.grade_id || !sub.exam_code) continue;
    const list = subsByGrade.get(sub.grade_id) ?? [];
    list.push(sub);
    subsByGrade.set(sub.grade_id, list);
  }

  const payloads: NexusGradeHonorRollPayload[] = [];
  for (const [gradeId, gradeSubs] of subsByGrade.entries()) {
    // تُمنح المراكز الثلاثة الأولى وتُرسل رسالة التهنئة فقط بعد انتهاء موعد الاختبار
    const latestEndedExam = [...params.exams]
      .filter((e) => e.grade_id === gradeId && isExamDeadlineEnded(e, nowMs))
      .sort((a, b) =>
        (b.expires_at || b.created_at || "").localeCompare(
          a.expires_at || a.created_at || ""
        )
      )[0];

    if (!latestEndedExam) continue;

    const targetExamCode = latestEndedExam.exam_code;
    const targetExamTitle = latestEndedExam.title_ar || "اختبار الرياضيات";
    const gradeNameAr = resolveGradeNameAr(gradeId, latestEndedExam.grade_name_ar);

    const winners = [...gradeSubs]
      .filter(
        (s) =>
          s.exam_code === targetExamCode &&
          Math.round(Number(s.percentage) || 0) >= minPct
      )
      .sort((a, b) => {
        const diff = Math.round(b.percentage) - Math.round(a.percentage);
        if (diff !== 0) return diff;
        return (a.submitted_at || "").localeCompare(b.submitted_at || "");
      })
      .slice(0, 3)
      .map(
        (s, idx): NexusHonorWinnerItem => ({
          rank: (idx + 1) as 1 | 2 | 3,
          studentCode: s.student_code,
          studentNameAr: s.student_name,
          percentageScore: Math.round(Number(s.percentage) || 0),
          submittedAtIso: s.submitted_at,
        })
      );

    if (winners.length === 0) continue;

    const winnerLines = winners.map(
      (w) => `${RANK_MEDALS[w.rank]}: *${w.studentNameAr}* (${w.percentageScore}٪)`
    );
    const telegramCongratulationAr = [
      `🏆 *تهنئة أوائل ${gradeNameAr}*`,
      `📝 في: ${targetExamTitle}`,
      "",
      ...winnerLines,
      "",
      "ألف مبروك لأبطال الرياضيات وبالتوفيق الدائم! 🌟",
    ].join("\n");

    payloads.push({
      gradeId,
      gradeNameAr,
      examCode: targetExamCode,
      examTitleAr: targetExamTitle,
      isFinalized: true,
      finalizedAtIso: latestEndedExam.expires_at || new Date(nowMs).toISOString(),
      winners,
      telegramCongratulationAr,
    });
  }
  return payloads;
}
