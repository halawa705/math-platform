"use client";

/**
 * @file teacher-executive-dashboard-view.tsx
 * @description الصفحة الرئيسية الهادئة الفخمة للمعلم (`/dashboard`) بالهوية الكريمية والكحلية المخملية والذهبية:
 * ١. بطاقة افتتاحية راقية (Editorial Hero Card) تعرض متوسط الأداء العام وشريط التقدم الذهبي وروابط العمل السريعة.
 * ٢. شريط Bento ثلاثي للمؤشرات (المسجلون، التسليمات، بانتظار المراجعة).
 * ٣. منصة قاعة المتميزين ثلاثية الأبعاد مع محدد الصفوف.
 * ٤. بطاقتا إطلاق سريعتان (الاستوديو + الاختبارات) ولوحة التحليلات والتشخيص العميق.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import TopFourCentersNavigationBar from "@/components/global-ui/top-four-centers-navigation-bar";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import {
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  IDENTITY_UPDATED_EVENT_NAME,
  STUDENTS_REGISTRY_UPDATED_EVENT,
  loadEnabledGradesSSOT,
  loadTeacherIdentitySSOT,
  refreshRegisteredStudentsFromSupabaseSSOT,
  refreshTeacherIdentityFromSupabaseSSOT,
  type OwnerTeacherIdentity,
} from "@/core/ssot/teacher-identity-ssot";
import type { CurriculumGradeNode } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  PUBLISHED_EXAMS_UPDATED_EVENT,
  refreshPublishedExamsFromSupabaseSSOT,
} from "@/features/electronic-exams-hub/published-online-exams-store";
import {
  EXAM_SUBMISSIONS_UPDATED_EVENT,
  MIN_HONOR_ROLL_PERCENTAGE_SSOT,
  getGradeAnalyticsAndHonorRollSSOT,
  refreshExamSubmissionsFromSupabaseSSOT,
  type GradeAnalyticsMetric,
} from "./grade-honor-roll-ssot";
import { subscribeToSupabaseRealtimeTables } from "@/core/supabase/supabase-realtime-submissions-channel";
import HonorRollPodium from "./honor-roll-podium";
import TeacherPinResetRequestsBanner from "./teacher-pin-reset-requests-banner";
import TeacherPendingRegistrationsBanner from "./teacher-pending-registrations-banner";
import CloudStorageHealthWarningCard from "./cloud-storage-health-warning-card";
import GradeDeepDiagnosticAnalyticsPanel from "./grade-deep-diagnostic-analytics-panel";
import DashboardOverviewChartsPanel from "./dashboard-overview-charts-panel";
import { exportGradeTermGradesArchivePdf } from "./grade-term-grades-archive-pdf-exporter";

export default function TeacherExecutiveDashboardView() {
  const [identity, setIdentity] = useState<OwnerTeacherIdentity>(DEFAULT_OWNER_TEACHER_IDENTITY_SSOT);
  const [enabledGrades, setEnabledGrades] = useState<readonly CurriculumGradeNode[]>([]);
  const [selectedGradeId, setSelectedGradeId] = useState<string>("");
  const [analyticsTermFilter, setAnalyticsTermFilter] = useState<"all" | 1 | 2>(() =>
    loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1
  );
  const [refreshTick, setRefreshTick] = useState<number>(0);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState<boolean>(false);

  useEffect(() => {
    const syncIdentityAndGrades = () => {
      const loadedIdentity = loadTeacherIdentitySSOT();
      setIdentity(loadedIdentity);
      setAnalyticsTermFilter(loadedIdentity.activeTermNumber === 2 ? 2 : 1);
      const grades = loadEnabledGradesSSOT();
      setEnabledGrades(grades);
      setSelectedGradeId((prev) => (grades.some((g) => g.id === prev) ? prev : grades[0]?.id || ""));
    };
    let bumpTimer: number | null = null;
    const bump = () => {
      if (bumpTimer !== null) window.clearTimeout(bumpTimer);
      bumpTimer = window.setTimeout(() => setRefreshTick((t) => t + 1), 350);
    };
    const pullCloud = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void refreshTeacherIdentityFromSupabaseSSOT();
      void refreshRegisteredStudentsFromSupabaseSSOT();
      void refreshPublishedExamsFromSupabaseSSOT();
      void refreshExamSubmissionsFromSupabaseSSOT();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") pullCloud();
    };
    syncIdentityAndGrades();
    pullCloud();
    const unsubscribeRealtime = subscribeToSupabaseRealtimeTables({
      onExamSubmissionsChanged: () => void refreshExamSubmissionsFromSupabaseSSOT(),
      onPublishedExamsChanged: () => void refreshPublishedExamsFromSupabaseSSOT(),
      onStudentsChanged: () => void refreshRegisteredStudentsFromSupabaseSSOT(),
      onConnectionStatusChange: setIsRealtimeConnected,
    });
    const intervalId = window.setInterval(pullCloud, 60000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, syncIdentityAndGrades);
    window.addEventListener(STUDENTS_REGISTRY_UPDATED_EVENT, bump);
    window.addEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, bump);
    window.addEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      unsubscribeRealtime();
      if (bumpTimer !== null) window.clearTimeout(bumpTimer);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, syncIdentityAndGrades);
      window.removeEventListener(STUDENTS_REGISTRY_UPDATED_EVENT, bump);
      window.removeEventListener(EXAM_SUBMISSIONS_UPDATED_EVENT, bump);
      window.removeEventListener(PUBLISHED_EXAMS_UPDATED_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);

  const metrics: readonly GradeAnalyticsMetric[] = useMemo(() => {
    void refreshTick;
    return enabledGrades.map((g) =>
      getGradeAnalyticsAndHonorRollSSOT(g.id, g.nameArabic, analyticsTermFilter)
    );
  }, [enabledGrades, refreshTick, analyticsTermFilter]);

  const totalRegistered = metrics.reduce((s, m) => s + m.registeredCount, 0);
  const totalSubmitted = metrics.reduce((s, m) => s + m.completedExamsCount, 0);
  const totalUnreviewed = metrics.reduce((s, m) => s + m.unreviewedSubmissionsCount, 0);
  const gradesWithScores = metrics.filter((m) => m.completedExamsCount > 0);
  const overallAverage = totalSubmitted > 0
    ? Math.round(gradesWithScores.reduce((s, m) => s + m.averageScorePercentage * m.completedExamsCount, 0) / totalSubmitted)
    : null;
  const participationRate = totalRegistered > 0 ? Math.min(100, Math.round((totalSubmitted / totalRegistered) * 100)) : 0;
  const activeMetric = metrics.find((m) => m.gradeId === selectedGradeId) || metrics[0];

  const kpis = [
    { label: "الطلاب المسجلون", value: String(totalRegistered), icon: "users", highlight: false },
    { label: "تسليم مكتمل", value: String(totalSubmitted), icon: "check", highlight: false },
    { label: "بانتظار المراجعة", value: String(totalUnreviewed), icon: "clock", highlight: totalUnreviewed > 0 },
  ] as const;

  return (
    <div dir="rtl" className={PLATFORM_UI_SSOT.pageShell}>
      <TopFourCentersNavigationBar activeCenter="dashboard" />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {/* 1. بطاقة النخبة الافتتاحية (Editorial Hero Card) */}
        <section className="platform-hero-banner rounded-3xl p-5 sm:p-7 relative overflow-hidden space-y-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-14 -top-14 w-52 h-52 rounded-full border border-white/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-5 -top-5 w-32 h-32 rounded-full bg-white/[0.04] border border-[var(--brand-gold)]/25"
          />

          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h1 className="text-lg sm:text-2xl font-black tracking-tight">
                {identity.teacherFullName}{identity.teacherNickname ? ` (${identity.teacherNickname})` : ""}
              </h1>
              <p className="text-xs font-bold text-[var(--hero-muted)]">
                لوحة النخبة والمتابعة — {identity.platformBrandName}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-black text-emerald-100">
              <span className={`w-2 h-2 rounded-full ${isRealtimeConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-300"}`} />
              {isRealtimeConnected ? "بث لحظي نشط" : "مزامنة دورية"}
            </span>
          </div>

          <div className="relative space-y-2">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold text-[var(--hero-muted)]">متوسط الأداء العام</div>
                <div className="text-3xl sm:text-4xl font-black tracking-tight leading-none mt-1">
                  {overallAverage === null ? "—" : `${overallAverage}٪`}
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-[var(--brand-gold)]/22 border border-[var(--brand-gold)]/45 text-[11px] font-black text-amber-100">
                نسبة المشاركة {participationRate}٪
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                style={{ width: `${overallAverage ?? 0}%` }}
                className="h-full rounded-full bg-[var(--brand-gold)] transition-all duration-500"
              />
            </div>
          </div>

          <div className="relative grid grid-cols-2 gap-2.5 pt-1">
            <Link
              href="/assessments"
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-fg)] text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <PlatformVectorIcon name="target" className="w-4 h-4" />
              <span>الاختبارات الحية</span>
            </Link>
            <Link
              href="/studio"
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white/12 hover:bg-white/18 border border-white/20 text-[var(--hero-fg)] text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-colors"
            >
              <PlatformVectorIcon name="studio" className="w-4 h-4" />
              <span>استوديو الطباعة</span>
            </Link>
          </div>
        </section>

        <TeacherPendingRegistrationsBanner refreshTick={refreshTick} />

        <TeacherPinResetRequestsBanner refreshTick={refreshTick} />

        <CloudStorageHealthWarningCard />

        {/* 2. شريط Bento الثلاثي للمؤشرات */}
        <section className="grid grid-cols-3 gap-2.5 sm:gap-4">
          {kpis.map((k) => (
            <div
              key={k.label}
              className={`rounded-2xl p-3.5 sm:p-4 text-center space-y-1.5 border transition-colors ${
                k.highlight
                  ? "bg-[var(--bg-surface-muted)] border-[var(--brand-gold)]/60"
                  : "platform-card"
              }`}
            >
              <div
                className={`w-8 h-8 mx-auto rounded-full flex items-center justify-center ${
                  k.highlight
                    ? "bg-[var(--brand-gold)]/15 text-[var(--brand-gold)]"
                    : "bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                }`}
              >
                <PlatformVectorIcon name={k.icon} className="w-4 h-4" />
              </div>
              <div
                className={`text-xl sm:text-2xl font-black leading-none ${
                  k.highlight ? "text-[var(--brand-gold)]" : "text-[var(--text-primary)]"
                }`}
              >
                {k.value}
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-[var(--text-secondary)]">
                {k.label}
              </div>
            </div>
          ))}
        </section>

        {/* 3. قاعة المتميزين ثلاثية الأبعاد */}
        <section className="platform-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-black text-[var(--text-primary)] flex items-center gap-2">
              <PlatformVectorIcon name="crown" className="w-5 h-5 text-[var(--brand-gold)]" />
              <span>قاعة المتميزين</span>
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { id: 1, label: "ترم ١" },
                { id: 2, label: "ترم ٢" },
                { id: "all", label: "كل الترمين" },
              ] as const).map((tf) => (
                <button
                  key={String(tf.id)}
                  type="button"
                  onClick={() => setAnalyticsTermFilter(tf.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-black cursor-pointer transition ${
                    analyticsTermFilter === tf.id
                      ? "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] shadow-2xs"
                      : "bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]"
                  }`}
                >
                  {tf.label}
                </button>
              ))}
              {activeMetric && (
                <button
                  type="button"
                  onClick={() =>
                    exportGradeTermGradesArchivePdf({
                      gradeId: activeMetric.gradeId,
                      gradeNameAr: activeMetric.gradeNameAr,
                      termFilter: analyticsTermFilter,
                    })
                  }
                  className="px-3 py-1 rounded-full bg-[var(--hero-bg)] text-[var(--hero-fg)] text-[11px] font-black cursor-pointer hover:opacity-90 flex items-center gap-1"
                >
                  <PlatformVectorIcon name="printer" className="w-3 h-3" />
                  <span>أرشيف درجات الصف PDF</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {enabledGrades.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGradeId(g.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-black whitespace-nowrap cursor-pointer transition ${
                    selectedGradeId === g.id
                      ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] shadow-2xs"
                      : "bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {g.nameArabic}
                </button>
              ))}
            </div>
          </div>
          {activeMetric && (
            <HonorRollPodium
              gradeNameAr={activeMetric.gradeNameAr}
              entries={activeMetric.topThreeHonorRoll}
              hasActiveExam={activeMetric.hasActiveExam}
              activeExamTitleAr={activeMetric.activeExamTitleAr}
              finalizedExamTitleAr={activeMetric.finalizedHonorExamTitleAr}
              minPercentage={MIN_HONOR_ROLL_PERCENTAGE_SSOT}
              showStudentCodes
            />
          )}
        </section>

        {/* 4. بطاقتا الوصول السريع */}
        <section className="grid grid-cols-2 gap-3">
          <Link href="/studio" className={`${PLATFORM_UI_SSOT.cardInteractive} p-4 flex items-center gap-3`}>
            <div className="w-10 h-10 rounded-2xl bg-[var(--brand-primary)]/10 text-[var(--brand-primary)] flex items-center justify-center shrink-0">
              <PlatformVectorIcon name="printer" className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-[var(--text-primary)] truncate">استوديو الطباعة</div>
              <div className="text-[10px] sm:text-[11px] font-bold text-[var(--text-secondary)] truncate">مذكرات واختبارات A4</div>
            </div>
          </Link>
          <Link href="/library" className={`${PLATFORM_UI_SSOT.cardInteractive} p-4 flex items-center gap-3`}>
            <div className="w-10 h-10 rounded-2xl bg-[var(--brand-gold)]/15 text-[var(--brand-gold)] flex items-center justify-center shrink-0">
              <PlatformVectorIcon name="library" className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-[var(--text-primary)] truncate">مستكشف المنهج</div>
              <div className="text-[10px] sm:text-[11px] font-bold text-[var(--text-secondary)] truncate">الوحدات والأرشيف</div>
            </div>
          </Link>
        </section>

        {activeMetric && (
          <GradeDeepDiagnosticAnalyticsPanel
            gradeId={activeMetric.gradeId}
            gradeNameAr={activeMetric.gradeNameAr}
            refreshTick={refreshTick}
            termFilter={analyticsTermFilter}
          />
        )}

        <DashboardOverviewChartsPanel
          metrics={metrics}
          activeMetric={activeMetric}
          totalRegistered={totalRegistered}
          totalSubmitted={totalSubmitted}
          participationRate={participationRate}
        />
      </main>
    </div>
  );
}
