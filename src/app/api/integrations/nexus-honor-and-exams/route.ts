/**
 * @file route.ts
 * @description نقطة مزامنة حية لتطبيق Academy Nexus وبوت تليجرام (`/api/integrations/nexus-honor-and-exams`):
 * ترجع الاختبارات النشطة بأوقاتها المتبقية (مع تنبيه أقل من ٢٤ ساعة)، ورسالة المعلم، وترتيب الأوائل الثلاثة لكل صف.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { NextResponse } from "next/server";
import { sbSelect } from "@/core/auth/exam-server-supabase-helper";
import {
  buildNexusActiveExamsSyncList,
  computeNexusGradeHonorRollTopThree,
  type NexusSyncExamRow,
  type NexusSyncSubmissionRow,
} from "@/core/integrations/nexus-honor-roll-sync-calculator";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const expectedSecret = (process.env.ACADEMY_NEXUS_BRIDGE_SECRET || "").trim();
    if (expectedSecret) {
      const provided = (req.headers.get("x-academy-nexus-secret") || "").trim();
      if (provided !== expectedSecret) {
        return NextResponse.json(
          { success: false, error: "رمز توثيق جسر التطبيق غير صالح." },
          { status: 403 }
        );
      }
    }

    const url = new URL(req.url);
    const gradeId = (url.searchParams.get("gradeId") || "").trim();
    const gradeFilter = gradeId ? `grade_id=eq.${encodeURIComponent(gradeId)}&` : "";

    const [exams, submissions, ownerRows] = await Promise.all([
      sbSelect<NexusSyncExamRow>(
        `electronic_exams?${gradeFilter}select=exam_code,grade_id,grade_name_ar,title_ar,duration_minutes,expires_at,status,is_published,created_at&order=created_at.desc`
      ),
      sbSelect<NexusSyncSubmissionRow>(
        `exam_submissions?${gradeFilter}select=exam_code,exam_title_ar,grade_id,student_code,student_name,percentage,submitted_at&order=submitted_at.desc&limit=1000`
      ),
      sbSelect<{ identity_json?: { studentAnnouncementText?: string } }>(
        "platform_ssot_state?id=eq.owner_ssot&select=identity_json"
      ),
    ]);

    const safeExams = exams ?? [];
    const safeSubmissions = submissions ?? [];
    const announcementText = (ownerRows?.[0]?.identity_json?.studentAnnouncementText || "").trim();

    return NextResponse.json({
      success: true,
      generatedAtIso: new Date().toISOString(),
      announcementText,
      activeExams: buildNexusActiveExamsSyncList(safeExams),
      honorRollByGrade: computeNexusGradeHonorRollTopThree({
        exams: safeExams,
        submissions: safeSubmissions,
      }),
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "تعذر مزامنة بيانات الأوائل والاختبارات حالياً." },
      { status: 500 }
    );
  }
}
