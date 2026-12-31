"use client";

/**
 * @file unified-portal-login-view.tsx
 * @description الصفحة الموحدة لتسجيل الدخول وإنشاء حساب الطالب بالهوية الكريمية والكحلية المخملية والذهبية:
 * - تتحقق تلقائياً من جلسة «تذكرني» للمعلم أو الطالب لتوجيهه فوراً.
 * - تقرأ الهوية والتذييل من مصدر الحقيقة الموحد `loadTeacherIdentitySSOT`.
 */

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  loadTeacherIdentitySSOT,
  loadRememberedSessionSSOT,
  saveRememberedSessionSSOT,
  clearRememberedSessionSSOT,
  type OwnerTeacherIdentity,
} from "@/core/ssot/teacher-identity-ssot";
import GlobalThemeModeToggleButton from "@/components/global-ui/global-theme-mode-toggle-button";
import StudentCodeLoginForm from "./student-code-login-form";
import StealthTeacherUnlockTrigger from "./stealth-teacher-unlock-trigger";

export default function UnifiedPortalLoginView() {
  const router = useRouter();
  const [isTeacherStealthOpen, setIsTeacherStealthOpen] = useState(false);
  const [unauthorizedNotice, setUnauthorizedNotice] = useState(false);
  const [identity, setIdentity] = useState<OwnerTeacherIdentity>(
    DEFAULT_OWNER_TEACHER_IDENTITY_SSOT
  );

  useEffect(() => {
    setIdentity(loadTeacherIdentitySSOT());
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("unauthorized") === "teacher-only") {
        setUnauthorizedNotice(true);
      }
    }
    const remembered = loadRememberedSessionSSOT();
    if (remembered?.role === "teacher") {
      fetch("/api/auth/teacher-session-check")
        .then((res) => res.json())
        .then((data: { isAuthenticated?: boolean }) => {
          if (data?.isAuthenticated) {
            router.replace("/dashboard");
          } else {
            clearRememberedSessionSSOT();
          }
        })
        .catch(() => {});
      return;
    }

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
          router.replace("/student");
        } else if (remembered?.role === "student") {
          clearRememberedSessionSSOT();
        }
      })
      .catch(() => {});
  }, [router]);

  return (
    <main
      dir="rtl"
      className="platform-page-shell platform-math-grid-bg min-h-screen flex flex-col justify-between p-4 sm:p-6 relative overflow-hidden"
    >
      {/* شريط علوي هادئ */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between z-10">
        <span className="px-3.5 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--brand-primary)] text-xs font-black shadow-2xs">
          {identity.platformBrandName}
        </span>
        <GlobalThemeModeToggleButton />
      </div>

      {/* بطاقة الدخول والتسجيل المركزية الهادئة */}
      <div className="my-auto max-w-md w-full mx-auto p-6 sm:p-8 rounded-3xl platform-card space-y-6 z-10">
        <div className="text-center space-y-1.5">
          <StealthTeacherUnlockTrigger
            isUnlocked={isTeacherStealthOpen}
            onUnlockSuccess={() => setIsTeacherStealthOpen((prev) => !prev)}
            onTeacherAuthenticated={() => {
              saveRememberedSessionSSOT({
                role: "teacher",
                savedAtIso: new Date().toISOString(),
              });
              router.push("/dashboard");
            }}
          />
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--text-primary)]">
            {identity.platformBrandName}
          </h1>
          <p className="text-xs font-extrabold text-[var(--brand-gold)]">
            {identity.teacherFullName}
            {identity.teacherNickname ? ` (${identity.teacherNickname})` : ""} —{" "}
            {identity.teacherTitle}
          </p>
        </div>

        {unauthorizedNotice && (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/70 dark:border-amber-700/60 text-xs font-bold text-amber-900 dark:text-amber-200 text-center">
            هذه الصفحة مخصصة للمعلم فقط — يرجى تسجيل الدخول أولاً.
          </div>
        )}

        <StudentCodeLoginForm
          onStudentSubmit={() => {
            let target = "/student";
            if (typeof window !== "undefined") {
              try {
                const pending = window.sessionStorage.getItem("math_platform_pending_redirect");
                if (pending && pending.startsWith("/student")) {
                  target = pending;
                  window.sessionStorage.removeItem("math_platform_pending_redirect");
                }
              } catch {
                // ignore
              }
            }
            router.push(target);
          }}
          onStealthCodeDetected={() => setIsTeacherStealthOpen(true)}
          onDirectTeacherLogin={() => router.push("/dashboard")}
        />
      </div>

      <footer className="text-center text-xs font-bold text-[var(--text-secondary)] z-10">
        {identity.footerText}
      </footer>
    </main>
  );
}
