"use client";

/**
 * @file student-learning-portal-view.tsx
 * @description بوابة الطالب بالهوية الكريمية والكحلية المخملية والذهبية: تعتمد على هوية الطالب المسجل فعلياً
 * وتبدأ بترويسة راقية ثم قاعة المتميزين ثلاثية الأبعاد لصفه ودرجاته الفعلية. لا توجد أي بيانات وهمية.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import TopFourCentersNavigationBar from "@/components/global-ui/top-four-centers-navigation-bar";
import SegmentedWorkspaceTabsBar, { type SegmentedTabItem } from "@/components/global-ui/segmented-workspace-tabs-bar";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  STUDENTS_REGISTRY_UPDATED_EVENT,
  clearRememberedSessionSSOT,
  loadEnabledGradesSSOT,
  loadRememberedSessionSSOT,
  loadTeacherIdentitySSOT,
  refreshRegisteredStudentsFromSupabaseSSOT,
  refreshTeacherIdentityFromSupabaseSSOT,
  saveRememberedSessionSSOT,
} from "@/core/ssot/teacher-identity-ssot";
import {
  PUBLISHED_EXAMS_UPDATED_EVENT,
  refreshPublishedExamsFromSupabaseSSOT,
} from "@/features/electronic-exams-hub/published-online-exams-store";
import {
  EXAM_SUBMISSIONS_UPDATED_EVENT,
  MIN_HONOR_ROLL_PERCENTAGE_SSOT,
  getGradeAnalyticsAndHonorRollSSOT,
  loadStudentExamHistorySSOT,
  refreshExamSubmissionsFromSupabaseSSOT,
  type GradeAnalyticsMetric,
  type StudentExamHistoryItem,
} from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";
import { analyzeStudentPersonalDiagnosticsSSOT } from "@/features/teacher-home-dashboard/exam-strengths-weaknesses-analyzer";
import type { StudentPersonalDiagnosticSummary } from "@/core/exam-grading/student-personal-diagnostics-calculator";
import HonorRollPodium from "@/features/teacher-home-dashboard/honor-roll-podium";
import StudentPortalLoadingSkeleton from "./student-portal-loading-skeleton";
import StudentAssignedExamsTab from "./student-assigned-exams-tab";
import StudentAssignedVideosTab from "./student-assigned-videos-tab";
import StudentAssignedBookletsTab from "./student-assigned-booklets-tab";
import StudentAssignedHomeworkTab from "./student-assigned-homework-tab";
import StudentPersonalDiagnosticsCard from "./student-personal-diagnostics-card";
import StudentGradesLedgerTab from "./student-grades-ledger-tab";

export const MODULE_ID_STUDENT_LEARNING_PORTAL_VIEW = "student_learning_portal_view" as const;

const STUDENT_PORTAL_TABS: readonly SegmentedTabItem[] = [
  { id: "overview", labelAr: "الرئيسية", subtitleAr: "المتميزون ودرجاتي", icon: "dashboard" },
  { id: "grades", labelAr: "درجاتي", subtitleAr: "السجل والمجموع", icon: "award" },
  { id: "live_exam", labelAr: "الاختبار", subtitleAr: "حل فوري", icon: "target" },
  { id: "homework", labelAr: "الواجب", subtitleAr: "تدريب بالخطوات", icon: "pen" },
  { id: "booklets", labelAr: "المذكرات", subtitleAr: "ملفات الدروس", icon: "book" },
  { id: "videos", labelAr: "المحاضرات", subtitleAr: "فيديو الشرح", icon: "video" },
];

export default function StudentLearningPortalView() {
  const router = useRouter();
  const [activeTabId, setActiveTabId] = useState<string>("overview");
  const [ready, setReady] = useState<boolean>(false);
  const [isTeacherPreview, setIsTeacherPreview] = useState<boolean>(false);
  const [studentCode, setStudentCode] = useState<string | undefined>(undefined);
  const [studentName, setStudentName] = useState<string>("");
  const [studentGradeId, setStudentGradeId] = useState<string>("");
  const [targetExamId, setTargetExamId] = useState<string>("");
  const [enabledGrades, setEnabledGrades] = useState(() => loadEnabledGradesSSOT());
  const [metric, setMetric] = useState<GradeAnalyticsMetric | null>(null);
  const [history, setHistory] = useState<readonly StudentExamHistoryItem[]>([]);
  const [personalDiagnostics, setPersonalDiagnostics] = useState<StudentPersonalDiagnosticSummary | null>(null);
  const [footerText, setFooterText] = useState<string>(DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.footerText);

  useEffect(() => {
    const grades = loadEnabledGradesSSOT();
    setEnabledGrades(grades);
    setFooterText(loadTeacherIdentitySSOT().footerText);
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const urlTab = params?.get("tab") || "";
    const urlGradeId = params?.get("gradeId") || "";
    const urlExamId = params?.get("examId") || "";

    const applyTabFromUrl = () => {
      if (urlTab && STUDENT_PORTAL_TABS.some((t) => t.id === urlTab)) setActiveTabId(urlTab);
      else if (urlExamId) setActiveTabId("live_exam");
      if (urlExamId) setTargetExamId(urlExamId);
    };

    const session = loadRememberedSessionSSOT();
    if (!session) {
      fetch("/api/auth/student-session-check")
        .then((res) => res.json())
        .then((data: {
          isAuthenticated?: boolean;
          student?: { studentCode: string; fullNameAr: string; gradeId: string; isSibling?: boolean };
        }) => {
          if (data?.isAuthenticated && data.student) {
            saveRememberedSessionSSOT({
              role: "student",
              studentCode: data.student.studentCode,
              studentNameAr: data.student.fullNameAr,
              gradeId: data.student.gradeId,
              isSibling: Boolean(data.student.isSibling),
              savedAtIso: new Date().toISOString(),
            });
            applyTabFromUrl();
            setStudentCode(data.student.studentCode);
            setStudentName(data.student.fullNameAr);
            setStudentGradeId(data.student.gradeId || urlGradeId || grades[0]?.id || "");
            setReady(true);
            return;
          }
          if (typeof window !== "undefined" && (urlTab || urlExamId)) {
            try {
              window.sessionStorage.setItem(
                "math_platform_pending_redirect",
                window.location.pathname + window.location.search
              );
            } catch { /* ignore */ }
          }
          router.replace("/");
        })
        .catch(() => router.replace("/"));
      return;
    }

    applyTabFromUrl();
    if (session.role === "teacher") {
      setIsTeacherPreview(true);
      setStudentGradeId(urlGradeId || grades[0]?.id || "prep-3");
      if (urlGradeId && !grades.some((g) => g.id === urlGradeId)) {
        const extraGrade = EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === urlGradeId);
        if (extraGrade) setEnabledGrades([...grades, extraGrade]);
      }
    } else {
      setStudentCode(session.studentCode);
      setStudentName(session.studentNameAr || "");
      setStudentGradeId(session.gradeId || urlGradeId || grades[0]?.id || "");
    }
    setReady(true);
  }, [router]);

  const gradeObj =
    enabledGrades.find((g) => g.id === studentGradeId) ||
    EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === studentGradeId);
  const gradeName = gradeObj?.nameArabic || "";

  useEffect(() => {
    if (!ready) return;
    const refresh = () => {
      setMetric(getGradeAnalyticsAndHonorRollSSOT(studentGradeId, gradeName));
      setHistory(studentCode ? loadStudentExamHistorySSOT(studentCode) : []);
      setPersonalDiagnostics(
        studentCode ? analyzeStudentPersonalDiagnosticsSSOT(studentCode, studentGradeId) : null
      );
    };
    const pullCloud = () => {
      void refreshTeacherIdentityFromSupabaseSSOT();
      void refreshRegisteredStudentsFromSupabaseSSOT();
      void refreshPublishedExamsFromSupabaseSSOT();
      void refreshExamSubmissionsFromSupabaseSSOT();
    };
    refresh();
    pullCloud();
    const intervalId = window.setInterval(pullCloud, 15000);
    window.addEventListener(STUDENTS_REGISTRY_UPDATED_EVENT, refresh);
    window.addEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, refresh);
    window.addEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener(STUDENTS_REGISTRY_UPDATED_EVENT, refresh);
      window.removeEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, refresh);
      window.removeEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [ready, studentGradeId, gradeName, studentCode, activeTabId]);

  if (!ready) return <StudentPortalLoadingSkeleton />;

  return (
    <div dir="rtl" className={PLATFORM_UI_SSOT.pageShell}>
      <TopFourCentersNavigationBar activeCenter="student" />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        <section className="platform-hero-banner rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-black">
              {isTeacherPreview ? "معاينة شاشة الطالب" : `أهلاً ${studentName}`}
            </h1>
            <p className="text-xs font-bold text-[var(--hero-muted)] flex flex-wrap items-center gap-2">
              <span>{gradeName}</span>
              {studentCode && !isTeacherPreview && (
                <span className="px-2 py-0.5 rounded-full bg-white/12 border border-white/15 font-mono text-[11px] text-[var(--hero-fg)]">
                  كودك: {studentCode.replace(/^MATH-/i, "")}
                </span>
              )}
            </p>
          </div>
          {isTeacherPreview ? (
            <select
              value={studentGradeId}
              onChange={(e) => setStudentGradeId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-white/20 bg-white/12 text-[var(--hero-fg)] text-xs font-black outline-none"
            >
              {enabledGrades.map((g) => (
                <option key={g.id} value={g.id} className="text-slate-900">{g.nameArabic}</option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={() => {
                clearRememberedSessionSSOT();
                void fetch("/api/auth/student-logout", { method: "POST" }).finally(() => router.replace("/"));
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-[var(--hero-fg)] text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <PlatformVectorIcon name="logout" className="w-3.5 h-3.5" />
              <span>تبديل الحساب</span>
            </button>
          )}
        </section>

        <SegmentedWorkspaceTabsBar tabs={STUDENT_PORTAL_TABS} activeTabId={activeTabId} onSelectTab={setActiveTabId} />

        {activeTabId === "overview" && metric && (
          <div key="overview" className="platform-fade-in space-y-5">
            <section className="platform-card rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-black text-[var(--text-primary)] flex items-center gap-2">
                <PlatformVectorIcon name="crown" className="w-5 h-5 text-[var(--brand-gold)]" />
                <span>قاعة المتميزين</span>
              </h2>
              <HonorRollPodium
                gradeNameAr={gradeName}
                entries={metric.topThreeHonorRoll}
                hasActiveExam={metric.hasActiveExam}
                activeExamTitleAr={metric.activeExamTitleAr}
                minPercentage={MIN_HONOR_ROLL_PERCENTAGE_SSOT}
              />
            </section>

            <section className="platform-card rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-black text-[var(--text-primary)] flex items-center gap-2">
                <PlatformVectorIcon name="trending" className="w-5 h-5 text-[var(--brand-primary)]" />
                <span>درجاتي مقارنة بمتوسط صفي</span>
              </h2>
              {history.length === 0 ? (
                <p className="text-xs font-bold text-[var(--text-secondary)] py-4 text-center">
                  {isTeacherPreview ? "تظهر هنا درجات الطالب الفعلية بعد أدائه للاختبارات." : "لم تؤدِّ أي اختبار بعد. ستظهر درجاتك هنا بعد أول اختبار."}
                </p>
              ) : (
                <div className="space-y-4">
                  {history.map((item, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-black">
                        <span className="truncate text-[var(--text-primary)]">{item.examTitleAr}</span>
                        <span className="text-[var(--brand-gold)] shrink-0">
                          {item.studentPercentage}٪ <span className="text-[var(--text-secondary)]">/ متوسط الصف {item.classAveragePercentage}٪</span>
                        </span>
                      </div>
                      <div className="relative h-3 rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                        <div style={{ width: `${item.studentPercentage}%` }} className="absolute inset-y-0 right-0 rounded-full bg-[var(--brand-gold)]" />
                        <div style={{ right: `${item.classAveragePercentage}%` }} className="absolute inset-y-0 w-0.5 bg-[var(--brand-primary)]" title="متوسط الصف" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {personalDiagnostics && (
              <StudentPersonalDiagnosticsCard summary={personalDiagnostics} gradeId={studentGradeId} onOpenBooklets={() => setActiveTabId("booklets")} />
            )}
          </div>
        )}

        {activeTabId === "grades" && (
          <div key="grades" className="platform-fade-in">
            <StudentGradesLedgerTab history={history} studentNameAr={studentName} studentCode={studentCode} gradeNameAr={gradeName} isTeacherPreview={isTeacherPreview} />
          </div>
        )}
        {activeTabId === "live_exam" && (
          <div key="live_exam" className="platform-fade-in">
            <StudentAssignedExamsTab studentCode={studentCode} studentNameAr={studentName} gradeId={studentGradeId} initialExamId={targetExamId} isTeacherPreview={isTeacherPreview} />
          </div>
        )}
        {activeTabId === "videos" && <div key="videos" className="platform-fade-in"><StudentAssignedVideosTab gradeId={studentGradeId} /></div>}
        {activeTabId === "booklets" && <div key="booklets" className="platform-fade-in"><StudentAssignedBookletsTab gradeId={studentGradeId} /></div>}
        {activeTabId === "homework" && <div key="homework" className="platform-fade-in"><StudentAssignedHomeworkTab gradeId={studentGradeId} studentCode={studentCode} /></div>}
      </main>

      <footer className="max-w-4xl mx-auto w-full px-4 pt-10 text-center text-xs font-bold text-[var(--text-secondary)]">{footerText}</footer>
    </div>
  );
}
