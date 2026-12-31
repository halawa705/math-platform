"use client";

/**
 * @file student-learning-portal-view.tsx
 * @description بوابة الطالب بالهوية الكريمية والكحلية المخملية والذهبية: تعتمد على هوية الطالب المسجل فعلياً
 * وتبدأ بترويسة راقية ثم قاعة المتميزين ثلاثية الأبعاد لصفه ودرجاته الفعلية. لا توجد أي بيانات وهمية.
 */

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import TopFourCentersNavigationBar from "@/components/global-ui/top-four-centers-navigation-bar";
import SegmentedWorkspaceTabsBar, { type SegmentedTabItem } from "@/components/global-ui/segmented-workspace-tabs-bar";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  IDENTITY_UPDATED_EVENT_NAME,
  loadEnabledGradesSSOT,
  loadTeacherIdentitySSOT,
  refreshTeacherIdentityFromSupabaseSSOT,
} from "@/core/ssot/teacher-identity-ssot";
import { bootstrapStudentPortalSession } from "./student-portal-nexus-session-bootstrap";
import {
  PUBLISHED_EXAMS_UPDATED_EVENT,
  loadActiveExamsForGradeSSOT,
  refreshPublishedExamsFromSupabaseSSOT,
  type PublishedOnlineExam,
} from "@/features/electronic-exams-hub/published-online-exams-store";
import {
  EXAM_SUBMISSIONS_UPDATED_EVENT,
  MIN_HONOR_ROLL_PERCENTAGE_SSOT,
  findStudentSubmissionForExamSSOT,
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
import StudentPersonalDiagnosticsCard from "./student-personal-diagnostics-card";
import StudentMobileBottomDock from "./student-mobile-bottom-dock";
import StudentPortalHeroBanner from "./student-portal-hero-banner";
import StudentActiveExamCountdownBanner from "./student-active-exam-countdown-banner";

const TabLoadingFallback = () => (
  <div className="p-8 rounded-3xl platform-card text-center text-xs font-black text-[var(--text-secondary)]">
    جارٍ تحميل القسم...
  </div>
);
const StudentAssignedExamsTab = dynamic(() => import("./student-assigned-exams-tab"), { ssr: false, loading: TabLoadingFallback });
const StudentAssignedBookletsTab = dynamic(() => import("./student-assigned-booklets-tab"), { ssr: false, loading: TabLoadingFallback });
const StudentGradesLedgerTab = dynamic(() => import("./student-grades-ledger-tab"), { ssr: false, loading: TabLoadingFallback });
const StudentAssignedVideosTab = dynamic(() => import("./student-assigned-videos-tab"), { ssr: false, loading: TabLoadingFallback });
const StudentAssignedHomeworkTab = dynamic(() => import("./student-assigned-homework-tab"), { ssr: false, loading: TabLoadingFallback });

export const MODULE_ID_STUDENT_LEARNING_PORTAL_VIEW = "student_learning_portal_view" as const;
const ENABLE_STUDENT_VIDEO_TAB = false as boolean;
const ENABLE_STUDENT_HOMEWORK_TAB = false as boolean;

const STUDENT_PORTAL_TABS: readonly SegmentedTabItem[] = [
  { id: "overview", labelAr: "الرئيسية", subtitleAr: "المتميزون ودرجاتي", icon: "dashboard" },
  { id: "grades", labelAr: "درجاتي", subtitleAr: "السجل والمجموع", icon: "award" },
  { id: "live_exam", labelAr: "الاختبار", subtitleAr: "حل فوري", icon: "target" },
  { id: "booklets", labelAr: "المذكرات", subtitleAr: "ملفات الدروس", icon: "book" },
  ...(ENABLE_STUDENT_HOMEWORK_TAB ? ([{ id: "homework", labelAr: "الواجب", subtitleAr: "تدريب بالخطوات", icon: "pen" }] as const) : []),
  ...(ENABLE_STUDENT_VIDEO_TAB ? ([{ id: "videos", labelAr: "المحاضرات", subtitleAr: "فيديو الشرح", icon: "video" }] as const) : []),
];

export default function StudentLearningPortalView() {
  const router = useRouter();
  const [activeTabId, setActiveTabId] = useState<string>("overview");
  const [ready, setReady] = useState<boolean>(false);
  const [isTeacherPreview, setIsTeacherPreview] = useState<boolean>(false);
  const [studentCode, setStudentCode] = useState<string | undefined>(undefined);
  const [studentName, setStudentName] = useState<string>("");
  const [studentAvatarUrl, setStudentAvatarUrl] = useState<string>("");
  const [studentGradeId, setStudentGradeId] = useState<string>("");
  const [targetExamId, setTargetExamId] = useState<string>("");
  const [targetHomeworkId, setTargetHomeworkId] = useState<string>("");
  const [enabledGrades, setEnabledGrades] = useState(() => loadEnabledGradesSSOT());
  const [metric, setMetric] = useState<GradeAnalyticsMetric | null>(null);
  const [history, setHistory] = useState<readonly StudentExamHistoryItem[]>([]);
  const [personalDiagnostics, setPersonalDiagnostics] = useState<StudentPersonalDiagnosticSummary | null>(null);
  const [unsolvedActiveExams, setUnsolvedActiveExams] = useState<readonly PublishedOnlineExam[]>([]);
  const [footerText, setFooterText] = useState<string>(DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.footerText);

  useEffect(() => {
    let cancelled = false;
    const grades = loadEnabledGradesSSOT();
    setEnabledGrades(grades);
    setFooterText(loadTeacherIdentitySSOT().footerText);

    void bootstrapStudentPortalSession({
      search: typeof window !== "undefined" ? window.location.search : "",
      defaultGradeId: grades[0]?.id || "",
    }).then((state) => {
      if (cancelled) return;
      if (!state.resolved) {
        router.replace("/");
        return;
      }
      if (state.urlTab && STUDENT_PORTAL_TABS.some((t) => t.id === state.urlTab)) {
        setActiveTabId(state.urlTab);
      } else if (state.urlExamId) {
        setActiveTabId("live_exam");
      } else if (state.urlHomeworkId && ENABLE_STUDENT_HOMEWORK_TAB) {
        setActiveTabId("homework");
      }
      if (state.urlExamId) setTargetExamId(state.urlExamId);
      if (state.urlHomeworkId) setTargetHomeworkId(state.urlHomeworkId);

      if (state.isTeacherPreview) {
        setIsTeacherPreview(true);
        setStudentGradeId(state.gradeId || "prep-3");
        if (state.urlGradeId && !grades.some((g) => g.id === state.urlGradeId)) {
          const extraGrade = EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === state.urlGradeId);
          if (extraGrade) setEnabledGrades([...grades, extraGrade]);
        }
      } else {
        setStudentCode(state.studentCode);
        setStudentName(state.studentNameAr);
        setStudentGradeId(state.gradeId);
      }
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [router]);

  const gradeObj =
    enabledGrades.find((g) => g.id === studentGradeId) ||
    EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === studentGradeId);
  const gradeName = gradeObj?.nameArabic || "";

  useEffect(() => {
    if (!ready) return;
    const refresh = () => {
      const latestIdentity = loadTeacherIdentitySSOT();
      const activeTerm: 1 | 2 = latestIdentity.activeTermNumber === 2 ? 2 : 1;
      setFooterText(latestIdentity.footerText);
      setMetric(getGradeAnalyticsAndHonorRollSSOT(studentGradeId, gradeName, activeTerm));
      setHistory(studentCode ? loadStudentExamHistorySSOT(studentCode) : []);
      setPersonalDiagnostics(
        studentCode
          ? analyzeStudentPersonalDiagnosticsSSOT(studentCode, studentGradeId, activeTerm)
          : null
      );
      if (studentGradeId && studentCode && !isTeacherPreview) {
        const active = loadActiveExamsForGradeSSOT(studentGradeId);
        setUnsolvedActiveExams(
          active.filter((ex) => !findStudentSubmissionForExamSSOT(ex.examId, studentCode))
        );
      } else {
        setUnsolvedActiveExams([]);
      }
    };
    const pullCloud = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void refreshTeacherIdentityFromSupabaseSSOT();
      void refreshPublishedExamsFromSupabaseSSOT(isTeacherPreview ? undefined : studentGradeId || undefined);
      void refreshExamSubmissionsFromSupabaseSSOT(
        isTeacherPreview ? undefined : { gradeId: studentGradeId || undefined, studentCode }
      );
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && activeTabId !== "live_exam") pullCloud();
    };
    refresh();
    pullCloud();
    const intervalId = window.setInterval(() => {
      if (activeTabId !== "live_exam") pullCloud();
    }, 60_000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, refresh);
    window.addEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, refresh);
    window.addEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, refresh);
      window.removeEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, refresh);
      window.removeEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [ready, studentGradeId, gradeName, studentCode, isTeacherPreview, activeTabId]);

  useEffect(() => {
    if (!studentCode || isTeacherPreview) return;
    let active = true;
    fetch(`/api/students/public-avatars?codes=${encodeURIComponent(studentCode)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { success?: boolean; avatars?: Record<string, string> } | null) => {
        if (active && data?.avatars) {
          setStudentAvatarUrl(data.avatars[studentCode.toUpperCase()] || "");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [studentCode, isTeacherPreview]);

  if (!ready) return <StudentPortalLoadingSkeleton />;

  return (
    <div dir="rtl" className={PLATFORM_UI_SSOT.pageShell}>
      <TopFourCentersNavigationBar activeCenter="student" />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        <StudentPortalHeroBanner
          isTeacherPreview={isTeacherPreview}
          studentName={studentName}
          studentCode={studentCode}
          avatarUrl={studentAvatarUrl}
          studentGradeId={studentGradeId}
          gradeName={gradeName}
          enabledGrades={enabledGrades}
          onChangePreviewGrade={setStudentGradeId}
        />

        <SegmentedWorkspaceTabsBar tabs={STUDENT_PORTAL_TABS} activeTabId={activeTabId} onSelectTab={setActiveTabId} />

        {activeTabId === "overview" && metric && (
          <div key="overview" className="platform-fade-in space-y-5">
            {!isTeacherPreview && (
              <StudentActiveExamCountdownBanner
                unsolvedExams={unsolvedActiveExams}
                onStartExam={(examId) => {
                  setTargetExamId(examId);
                  setActiveTabId("live_exam");
                }}
              />
            )}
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
                finalizedExamTitleAr={metric.finalizedHonorExamTitleAr}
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
            <StudentGradesLedgerTab
              history={history}
              studentNameAr={studentName}
              studentCode={studentCode}
              gradeNameAr={gradeName}
              isTeacherPreview={isTeacherPreview}
              onOpenExamReview={(examId) => {
                setTargetExamId(examId);
                setActiveTabId("live_exam");
              }}
            />
          </div>
        )}
        {activeTabId === "live_exam" && (
          <div key="live_exam" className="platform-fade-in">
            <StudentAssignedExamsTab studentCode={studentCode} studentNameAr={studentName} gradeId={studentGradeId} initialExamId={targetExamId} isTeacherPreview={isTeacherPreview} />
          </div>
        )}
        {ENABLE_STUDENT_VIDEO_TAB && activeTabId === "videos" && <div key="videos" className="platform-fade-in"><StudentAssignedVideosTab gradeId={studentGradeId} /></div>}
        {activeTabId === "booklets" && <div key="booklets" className="platform-fade-in"><StudentAssignedBookletsTab gradeId={studentGradeId} studentCode={studentCode} /></div>}
        {ENABLE_STUDENT_HOMEWORK_TAB && activeTabId === "homework" && <div key="homework" className="platform-fade-in"><StudentAssignedHomeworkTab gradeId={studentGradeId} studentCode={studentCode} initialHomeworkId={targetHomeworkId} /></div>}
      </main>

      <footer className="max-w-4xl mx-auto w-full px-4 pt-10 text-center text-xs font-bold text-[var(--text-secondary)]">{footerText}</footer>
      <StudentMobileBottomDock
        activeTabId={activeTabId}
        pendingExamsCount={unsolvedActiveExams.length}
        onSelectTab={setActiveTabId}
      />
    </div>
  );
}
