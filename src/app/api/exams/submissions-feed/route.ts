/**
 * @file route.ts
 * @description نقطة آمنة لجلب تسليمات الاختبارات (`/api/exams/submissions-feed`):
 * - للمعلم: تعيد تسليمات الصف أو المنصة (مع التفاصيل الكاملة عند طلبها فقط لتخفيف الضغط).
 * - للطالب: تعيد ملخص الدرجات فقط لقاعة المتميزين داخل صفه، والتفاصيل الخاصة به فقط دون كشف إجابات أو صور زملائه.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 150 سطراً).
 */

import { NextResponse } from "next/server";
import {
  TEACHER_AUTH_COOKIE_NAME,
  verifyTeacherSessionToken,
} from "@/core/auth/teacher-auth-server-ssot";
import {
  STUDENT_AUTH_COOKIE_NAME,
  verifyStudentSessionToken,
} from "@/core/auth/student-auth-server-ssot";
import { readCookieFromRequest } from "@/core/auth/exam-server-supabase-helper";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

export const dynamic = "force-dynamic";

interface SubmissionRow {
  readonly id?: string;
  readonly submission_code?: string | null;
  readonly exam_code?: string | null;
  readonly exam_title_ar?: string | null;
  readonly grade_id?: string | null;
  readonly student_code?: string | null;
  readonly student_name?: string | null;
  readonly percentage?: number | null;
  readonly is_reviewed_by_teacher?: boolean | null;
  readonly submitted_at?: string | null;
  readonly started_at?: string | null;
  readonly answers_json?: unknown;
  readonly result_json?: unknown;
}

const SUMMARY_SELECT =
  "id,submission_code,exam_code,exam_title_ar,grade_id,student_code,student_name,percentage,is_reviewed_by_teacher,submitted_at,started_at";

function stripProofPhotosFromAnswers(answers: unknown): unknown {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) return answers;
  const out: Record<string, unknown> = {};
  for (const [qId, val] of Object.entries(answers as Record<string, unknown>)) {
    if (val && typeof val === "object" && !Array.isArray(val) && "proofImageDataUrl" in val) {
      const { proofImageDataUrl: _photo, ...rest } = val as Record<string, unknown>;
      out[qId] = rest;
    } else {
      out[qId] = val;
    }
  }
  return out;
}

export async function GET(req: Request) {
  try {
    const isTeacher = await verifyTeacherSessionToken(
      readCookieFromRequest(req, TEACHER_AUTH_COOKIE_NAME)
    );
    const studentSession = !isTeacher
      ? await verifyStudentSessionToken(
          readCookieFromRequest(req, STUDENT_AUTH_COOKIE_NAME)
        )
      : null;

    if (!isTeacher && !studentSession) {
      return NextResponse.json(
        { success: false, error: "يرجى تسجيل الدخول أولاً." },
        { status: 401 }
      );
    }

    const url = new URL(req.url);
    const requestedGradeId = (url.searchParams.get("gradeId") || "").trim();
    const includeDetails = url.searchParams.get("includeDetails") === "1";

    const headers = buildSupabaseServerHeaders();

    if (isTeacher) {
      const gradeFilter = requestedGradeId
        ? `grade_id=eq.${encodeURIComponent(requestedGradeId)}&`
        : "";
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/exam_submissions?${gradeFilter}select=${SUMMARY_SELECT},answers_json,result_json&order=submitted_at.desc&limit=500`,
        { method: "GET", headers, cache: "no-store" }
      );
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: "تعذر جلب التسليمات حالياً." },
          { status: 502 }
        );
      }
      const rows = (await res.json()) as SubmissionRow[];
      const safeRows = Array.isArray(rows)
        ? includeDetails
          ? rows
          : rows.map((r) => ({
              ...r,
              answers_json: stripProofPhotosFromAnswers(r.answers_json),
            }))
        : [];
      return NextResponse.json({
        success: true,
        rows: safeRows,
      });
    }

    const gradeId = studentSession!.gradeId;
    const studentCode = studentSession!.studentCode;
    const [summaryRes, selfRes] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/exam_submissions?grade_id=eq.${encodeURIComponent(gradeId)}&select=${SUMMARY_SELECT}&order=submitted_at.desc&limit=500`,
        { method: "GET", headers, cache: "no-store" }
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/exam_submissions?student_code=eq.${encodeURIComponent(studentCode)}&select=submission_code,exam_code,student_code,answers_json,result_json&limit=200`,
        { method: "GET", headers, cache: "no-store" }
      ),
    ]);

    if (!summaryRes.ok) {
      return NextResponse.json(
        { success: false, error: "تعذر جلب النتائج حالياً." },
        { status: 502 }
      );
    }

    const summaryRows = (await summaryRes.json()) as SubmissionRow[];
    const selfDetails = new Map<string, Pick<SubmissionRow, "answers_json" | "result_json">>();
    if (selfRes.ok) {
      const selfRows = (await selfRes.json()) as SubmissionRow[];
      if (Array.isArray(selfRows)) {
        for (const s of selfRows) {
          const key = s.submission_code || `${s.exam_code || ""}__${s.student_code || ""}`;
          selfDetails.set(key, {
            answers_json: s.answers_json,
            result_json: s.result_json,
          });
        }
      }
    }

    const merged = (Array.isArray(summaryRows) ? summaryRows : []).map((r) => {
      const key = r.submission_code || `${r.exam_code || ""}__${r.student_code || ""}`;
      const detail = selfDetails.get(key);
      return detail
        ? { ...r, answers_json: detail.answers_json, result_json: detail.result_json }
        : r;
    });

    return NextResponse.json({ success: true, rows: merged });
  } catch {
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع أثناء جلب النتائج." },
      { status: 500 }
    );
  }
}
