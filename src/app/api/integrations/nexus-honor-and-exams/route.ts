/**
 * @file route.ts
 * @description نقطة مزامنة حية لتطبيق Academy Nexus (`/api/integrations/nexus-honor-and-exams`):
 * ترجع الاختبارات النشطة بأوقاتها المتبقية، وأوائل كل صف منتهٍ بالصور الشخصية، ومؤشرات المتابعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { NextResponse } from "next/server";
import { sbSelect } from "@/core/auth/exam-server-supabase-helper";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";
import {
  buildNexusActiveExamsSyncList,
  computeNexusGradeHonorRollTopThree,
  computeNexusStudentAttentionAndStreaks,
  type NexusSyncExamRow,
  type NexusSyncSubmissionRow,
} from "@/core/integrations/nexus-honor-roll-sync-calculator";

export const dynamic = "force-dynamic";

function isNexusSecretValid(req: Request): boolean {
  const expectedSecret = (process.env.ACADEMY_NEXUS_BRIDGE_SECRET || "").trim();
  if (!expectedSecret) return true;
  const provided = (req.headers.get("x-academy-nexus-secret") || "").trim();
  return provided === expectedSecret;
}

export async function GET(req: Request) {
  try {
    if (!isNexusSecretValid(req)) {
      return NextResponse.json(
        { success: false, error: "رمز توثيق جسر التطبيق غير صالح." },
        { status: 403 }
      );
    }

    const url = new URL(req.url);
    const gradeId = (url.searchParams.get("gradeId") || "").trim();
    const gradeFilter = gradeId ? `grade_id=eq.${encodeURIComponent(gradeId)}&` : "";

    const [exams, submissions] = await Promise.all([
      sbSelect<NexusSyncExamRow>(
        `electronic_exams?${gradeFilter}select=exam_code,grade_id,grade_name_ar,title_ar,duration_minutes,expires_at,status,is_published,created_at&order=created_at.desc`
      ),
      sbSelect<NexusSyncSubmissionRow>(
        `exam_submissions?${gradeFilter}select=exam_code,exam_title_ar,grade_id,student_code,student_name,percentage,submitted_at&order=submitted_at.desc&limit=1000`
      ),
    ]);

    const safeExams = exams ?? [];
    const safeSubmissions = submissions ?? [];
    const honorRoll = computeNexusGradeHonorRollTopThree({
      exams: safeExams,
      submissions: safeSubmissions,
    });
    const { studentsNeedingAttention, studentStreaksByCode } =
      computeNexusStudentAttentionAndStreaks(safeSubmissions);

    const winnerCodes = Array.from(
      new Set(honorRoll.flatMap((g) => g.winners.map((w) => w.studentCode)))
    );
    const avatarByCode: Record<string, string> = {};
    if (winnerCodes.length > 0) {
      try {
        const avRes = await fetch(
          `${SUPABASE_URL}/rest/v1/rpc/get_student_public_avatars`,
          {
            method: "POST",
            headers: buildSupabaseServerHeaders(),
            body: JSON.stringify({ p_student_codes: winnerCodes }),
            cache: "no-store",
          }
        );
        if (avRes.ok) {
          const avRows = (await avRes.json()) as Array<{
            student_code?: string;
            avatar_url?: string;
          }>;
          for (const row of avRows) {
            if (row.student_code && row.avatar_url) {
              avatarByCode[row.student_code.toUpperCase()] = row.avatar_url;
            }
          }
        }
      } catch {
        // avatar enrichment is non-blocking
      }
    }
    const honorRollWithAvatars = honorRoll.map((grade) => ({
      ...grade,
      winners: grade.winners.map((w) => ({
        ...w,
        avatarUrl: avatarByCode[w.studentCode.toUpperCase()] || "",
      })),
    }));

    return NextResponse.json({
      success: true,
      generatedAtIso: new Date().toISOString(),
      activeExams: buildNexusActiveExamsSyncList(safeExams),
      honorRollByGrade: honorRollWithAvatars,
      studentsNeedingAttention,
      studentStreaksByCode,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "تعذر مزامنة بيانات الأوائل والاختبارات حالياً." },
      { status: 500 }
    );
  }
}
