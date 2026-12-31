/**
 * @file student-portal-nexus-session-bootstrap.ts
 * @description مهيئ جلسة بوابة الطالب (`/student`) ومعاملات الدخول السريع من تطبيق Academy Nexus:
 * يطبق وضع الألوان (`theme=light|dark`)، ويسجل جلسة الطالب تلقائياً عبر كوده عندما يكون داخل WebView التطبيق،
 * ويوجهه للتبويب أو الاختبار المطلوب (`tab`, `examId`, `gradeId`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import {
  isInsideAcademyNexusApp,
  parseNexusStudentEntryParams,
} from "@/core/integrations/academy-nexus-bridge-client";
import { applyThemeModeSSOT } from "@/core/ssot/theme-mode-ssot";
import {
  clearRememberedSessionSSOT,
  loadRememberedSessionSSOT,
  saveRememberedSessionSSOT,
  type RememberedUserSessionSSOT,
} from "@/core/ssot/teacher-identity-ssot";

export const MODULE_ID_STUDENT_PORTAL_NEXUS_SESSION_BOOTSTRAP =
  "student_portal_nexus_session_bootstrap" as const;

export interface BootstrappedStudentPortalState {
  readonly resolved: boolean;
  readonly isTeacherPreview: boolean;
  readonly studentCode?: string;
  readonly studentNameAr: string;
  readonly gradeId: string;
  readonly urlTab: string;
  readonly urlExamId: string;
  readonly urlHomeworkId: string;
  readonly urlGradeId: string;
}

function matchesStudentCode(session: RememberedUserSessionSSOT | null, rawCode: string): boolean {
  if (!session || session.role !== "student" || !session.studentCode || !rawCode) return false;
  const target = rawCode.trim().toUpperCase().replace(/^MATH-/i, "");
  const current = session.studentCode.trim().toUpperCase().replace(/^MATH-/i, "");
  return Boolean(target && current && target === current);
}

export async function bootstrapStudentPortalSession(params: {
  readonly search: string;
  readonly defaultGradeId: string;
}): Promise<BootstrappedStudentPortalState> {
  const entry = parseNexusStudentEntryParams(params.search);

  if (entry.theme === "light" || entry.theme === "dark") {
    applyThemeModeSSOT(entry.theme);
  }

  let session = loadRememberedSessionSSOT();
  let verifiedOnServer = false;

  if (
    entry.studentCode &&
    isInsideAcademyNexusApp() &&
    !matchesStudentCode(session, entry.studentCode)
  ) {
    try {
      const bridgeRes = await fetch("/api/auth/student-nexus-bridge-login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-academy-nexus-bridge": "1",
        },
        body: JSON.stringify({
          studentCode: entry.studentCode,
          gradeId: entry.gradeId,
        }),
      });
      if (bridgeRes.ok) {
        const bridgeData = (await bridgeRes.json()) as {
          success?: boolean;
          student?: {
            studentCode: string;
            fullNameAr: string;
            gradeId: string;
            isSibling?: boolean;
          };
        };
        if (bridgeData.success && bridgeData.student) {
          const nextSession: RememberedUserSessionSSOT = {
            role: "student",
            studentCode: bridgeData.student.studentCode,
            studentNameAr: bridgeData.student.fullNameAr,
            gradeId: bridgeData.student.gradeId || entry.gradeId,
            isSibling: Boolean(bridgeData.student.isSibling),
            savedAtIso: new Date().toISOString(),
          };
          saveRememberedSessionSSOT(nextSession);
          session = nextSession;
          verifiedOnServer = true;
        }
      }
    } catch {
      // fall through to standard session check
    }
  }

  if (session?.role === "student" && !verifiedOnServer) {
    try {
      const checkRes = await fetch("/api/auth/student-session-check", { cache: "no-store" });
      if (checkRes.ok) {
        const checkData = (await checkRes.json()) as {
          isAuthenticated?: boolean;
          student?: {
            studentCode: string;
            fullNameAr: string;
            gradeId: string;
            isSibling?: boolean;
          };
        };
        if (checkData.isAuthenticated && checkData.student) {
          const refreshed: RememberedUserSessionSSOT = {
            role: "student",
            studentCode: checkData.student.studentCode,
            studentNameAr: checkData.student.fullNameAr,
            gradeId: checkData.student.gradeId,
            isSibling: Boolean(checkData.student.isSibling),
            savedAtIso: new Date().toISOString(),
          };
          saveRememberedSessionSSOT(refreshed);
          session = refreshed;
          verifiedOnServer = true;
        } else if (checkData.isAuthenticated === false) {
          clearRememberedSessionSSOT();
          session = null;
        }
      }
    } catch {
      // offline: gracefully keep cached local session
    }
  }

  if (!session) {
    try {
      const res = await fetch("/api/auth/student-session-check");
      const data = (await res.json()) as {
        isAuthenticated?: boolean;
        student?: {
          studentCode: string;
          fullNameAr: string;
          gradeId: string;
          isSibling?: boolean;
        };
      };
      if (data?.isAuthenticated && data.student) {
        const nextSession: RememberedUserSessionSSOT = {
          role: "student",
          studentCode: data.student.studentCode,
          studentNameAr: data.student.fullNameAr,
          gradeId: data.student.gradeId,
          isSibling: Boolean(data.student.isSibling),
          savedAtIso: new Date().toISOString(),
        };
        saveRememberedSessionSSOT(nextSession);
        session = nextSession;
      }
    } catch {
      session = null;
    }
  }

  if (!session) {
    if (typeof window !== "undefined" && (entry.tab || entry.examId || entry.homeworkId)) {
      try {
        window.sessionStorage.setItem(
          "math_platform_pending_redirect",
          window.location.pathname + window.location.search
        );
      } catch {
        // ignore
      }
    }
    return {
      resolved: false,
      isTeacherPreview: false,
      studentNameAr: "",
      gradeId: entry.gradeId || params.defaultGradeId,
      urlTab: entry.tab,
      urlExamId: entry.examId,
      urlHomeworkId: entry.homeworkId,
      urlGradeId: entry.gradeId,
    };
  }

  if (session.role === "teacher") {
    try {
      const tRes = await fetch("/api/auth/teacher-session-check", { cache: "no-store" });
      const tData = (await tRes.json()) as { isAuthenticated?: boolean };
      if (!tRes.ok || !tData?.isAuthenticated) {
        clearRememberedSessionSSOT();
        return {
          resolved: false,
          isTeacherPreview: false,
          studentNameAr: "",
          gradeId: entry.gradeId || params.defaultGradeId,
          urlTab: entry.tab,
          urlExamId: entry.examId,
          urlHomeworkId: entry.homeworkId,
          urlGradeId: entry.gradeId,
        };
      }
    } catch {
      clearRememberedSessionSSOT();
      return {
        resolved: false,
        isTeacherPreview: false,
        studentNameAr: "",
        gradeId: entry.gradeId || params.defaultGradeId,
        urlTab: entry.tab,
        urlExamId: entry.examId,
        urlHomeworkId: entry.homeworkId,
        urlGradeId: entry.gradeId,
      };
    }
    return {
      resolved: true,
      isTeacherPreview: true,
      studentNameAr: "",
      gradeId: entry.gradeId || params.defaultGradeId || "prep-3",
      urlTab: entry.tab,
      urlExamId: entry.examId,
      urlHomeworkId: entry.homeworkId,
      urlGradeId: entry.gradeId,
    };
  }

  return {
    resolved: true,
    isTeacherPreview: false,
    studentCode: session.studentCode,
    studentNameAr: session.studentNameAr || "",
    gradeId: session.gradeId || entry.gradeId || params.defaultGradeId,
    urlTab: entry.tab,
    urlExamId: entry.examId,
    urlHomeworkId: entry.homeworkId,
    urlGradeId: entry.gradeId,
  };
}
