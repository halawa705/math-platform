"use client";

/**
 * @file top-four-centers-navigation-bar.tsx
 * @description شريط التنقل الموحد للمنصة بالهوية الكريمية والكحلية المخملية والذهبية:
 * - يقرأ اسم المنصة، اسم المعلم، اللقب، ونص التذييل ديناميكياً من `teacher-identity-ssot.ts`.
 * - يستبدل الإيموجي بأيقونات خطية موحدة من `PlatformVectorIcon` ويقدم شريط تنقل سفلي عائم أنيق للهاتف.
 */

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  IDENTITY_UPDATED_EVENT_NAME,
  loadTeacherIdentitySSOT,
  clearRememberedSessionSSOT,
  type OwnerTeacherIdentity,
} from "@/core/ssot/teacher-identity-ssot";
import PlatformVectorIcon, {
  type PlatformVectorIconName,
} from "@/core/design-system/platform-vector-icon-registry";
import GlobalAcademicTermSwitcher from "./global-academic-term-switcher";
import GlobalThemeModeToggleButton from "./global-theme-mode-toggle-button";

export const MODULE_ID_TOP_FOUR_CENTERS_NAVIGATION_BAR = "top_four_centers_navigation_bar" as const;

export type PlatformCenterRouteId = "dashboard" | "studio" | "library" | "assessments" | "settings" | "student";

export interface TopFourCentersNavigationBarProps {
  readonly activeCenter: PlatformCenterRouteId;
}

const TEACHER_NAV_ITEMS: readonly {
  readonly id: PlatformCenterRouteId;
  readonly href: string;
  readonly titleAr: string;
  readonly shortMobileAr: string;
  readonly icon: PlatformVectorIconName;
}[] = [
  { id: "dashboard", href: "/dashboard", titleAr: "الرئيسية والتحليلات", shortMobileAr: "الرئيسية", icon: "dashboard" },
  { id: "studio", href: "/studio", titleAr: "استوديو التوليد والطباعة", shortMobileAr: "الاستوديو", icon: "studio" },
  { id: "library", href: "/library", titleAr: "مستكشف المنهج والأرشيف", shortMobileAr: "المنهج", icon: "library" },
  { id: "assessments", href: "/assessments", titleAr: "الاختبارات والواجبات", shortMobileAr: "التقييمات", icon: "assessments" },
  { id: "settings", href: "/settings", titleAr: "الإعدادات والصفوف", shortMobileAr: "الإعدادات", icon: "settings" },
];

export default function TopFourCentersNavigationBar({ activeCenter }: TopFourCentersNavigationBarProps) {
  const router = useRouter();
  const [identity, setIdentity] = useState<OwnerTeacherIdentity>(DEFAULT_OWNER_TEACHER_IDENTITY_SSOT);

  useEffect(() => {
    setIdentity(loadTeacherIdentitySSOT());
    const handleIdentityUpdated = () => setIdentity(loadTeacherIdentitySSOT());
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, handleIdentityUpdated);
    window.addEventListener("storage", handleIdentityUpdated);
    return () => {
      window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, handleIdentityUpdated);
      window.removeEventListener("storage", handleIdentityUpdated);
    };
  }, []);

  const isStudentMode = activeCenter === "student";

  const handleLogout = async () => {
    try {
      await fetch(
        isStudentMode ? "/api/auth/student-logout" : "/api/auth/teacher-logout",
        { method: "POST" }
      );
    } catch {
      // ignore network failure on logout
    }
    clearRememberedSessionSSOT();
    router.replace("/");
  };

  return (
    <>
      <header className="no-print sticky top-0 z-40 w-full backdrop-blur-xl bg-[var(--bg-surface)]/88 border-b border-[var(--border-hairline)]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
          <Link href={isStudentMode ? "/student" : "/dashboard"} className="min-w-0 flex items-center gap-2 sm:gap-2.5 group focus:outline-none">
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-2xl bg-[var(--hero-bg)] border border-[var(--brand-gold)]/45 text-[var(--hero-fg)] flex items-center justify-center text-lg font-black shadow-xs overflow-hidden transition-transform group-hover:scale-[1.03]">
              {identity.platformLogoUrl ? (
                <img src={identity.platformLogoUrl} alt={identity.platformBrandName} className="w-full h-full object-cover" />
              ) : (
                <span className="font-serif leading-none">
                  {identity.platformLogoSymbol && identity.platformLogoSymbol !== "🛡️"
                    ? identity.platformLogoSymbol
                    : "∑"}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-[var(--text-primary)] leading-tight truncate">
                {identity.platformBrandName}
              </div>
              <div className="text-[11px] font-bold text-[var(--brand-gold)] truncate">
                {identity.teacherFullName}{identity.teacherNickname ? ` (${identity.teacherNickname})` : ""}
              </div>
            </div>
          </Link>

          {!isStudentMode && (
            <nav className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
              {TEACHER_NAV_ITEMS.map((item) => {
                const isActive = item.id === activeCenter;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
                      isActive
                        ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/80"
                    }`}
                  >
                    <PlatformVectorIcon name={item.icon} className="w-3.5 h-3.5" />
                    <span>{item.titleAr}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {!isStudentMode && <GlobalAcademicTermSwitcher />}
            {!isStudentMode && (
              <Link
                href="/student"
                title="معاينة شاشة الطالب"
                aria-label="معاينة شاشة الطالب"
                className="inline-flex min-h-[40px] min-w-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] hover:border-[var(--brand-gold)]/60 text-xs font-black text-[var(--text-primary)] items-center justify-center gap-1.5 transition-colors"
              >
                <PlatformVectorIcon name="student" className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
                <span className="hidden sm:inline">معاينة شاشة الطالب</span>
              </Link>
            )}
            <GlobalThemeModeToggleButton />
            <button
              type="button"
              onClick={handleLogout}
              aria-label="تسجيل الخروج"
              className="min-h-[40px] min-w-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-secondary)] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 dark:hover:border-rose-900 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              title="تسجيل الخروج"
            >
              <PlatformVectorIcon name="logout" className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      {/* شارة التذييل الموحدة لأجهزة سطح المكتب دون تداخل مع المحتوى على الهاتف */}
      <div className="no-print hidden lg:flex fixed bottom-2 inset-x-0 z-20 pointer-events-none justify-center">
        <span className="px-3.5 py-0.5 rounded-full bg-[var(--bg-surface)]/85 backdrop-blur-md border border-[var(--border-hairline)] text-[10px] font-bold text-[var(--text-secondary)] shadow-xs">
          {identity.footerText}
        </span>
      </div>

      {/* شريط التنقل العائم على الهاتف */}
      {!isStudentMode && (
        <nav
          aria-label="التنقل السريع للهاتف"
          className="no-print lg:hidden fixed bottom-3 inset-x-3 z-50 rounded-3xl platform-floating-dock p-1.5 flex items-center gap-1"
        >
          {TEACHER_NAV_ITEMS.map((item) => {
            const isActive = item.id === activeCenter;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`min-h-[46px] flex-1 py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition-all ${
                  isActive
                    ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <PlatformVectorIcon name={item.icon} className="w-4 h-4" strokeWidth={isActive ? 2.3 : 1.9} />
                <span className="truncate max-w-[60px]">{item.shortMobileAr}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}
