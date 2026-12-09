"use client";

/**
 * @file student-portal-loading-skeleton.tsx
 * @description شاشة تحميل هادئة (Skeleton) باللون الكريمي والذهبي لبوابة الطالب أثناء التحقق من الجلسة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 65 سطراً).
 */

import TopFourCentersNavigationBar from "@/components/global-ui/top-four-centers-navigation-bar";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";

export const MODULE_ID_STUDENT_PORTAL_LOADING_SKELETON =
  "student_portal_loading_skeleton" as const;

export default function StudentPortalLoadingSkeleton() {
  return (
    <div dir="rtl" className={PLATFORM_UI_SSOT.pageShell}>
      <TopFourCentersNavigationBar activeCenter="student" />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-5 animate-pulse">
        <div className="h-24 rounded-3xl bg-[var(--hero-bg)]/85 border border-[var(--brand-gold)]/25 p-5 flex flex-col justify-center gap-2.5">
          <div className="h-5 w-40 rounded-lg bg-white/20" />
          <div className="h-3.5 w-24 rounded-lg bg-white/15" />
        </div>

        <div className="h-14 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] p-2 flex items-center gap-2">
          <div className="h-full flex-1 rounded-xl bg-[var(--bg-surface)]" />
          <div className="h-full flex-1 rounded-xl bg-[var(--bg-surface)]/45" />
          <div className="h-full flex-1 rounded-xl bg-[var(--bg-surface)]/45" />
        </div>

        <div className="platform-card rounded-3xl p-6 space-y-4">
          <div className="h-5 w-36 rounded-lg bg-[var(--bg-surface-muted)]" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="h-28 rounded-2xl bg-[var(--bg-surface-muted)]" />
            <div className="h-36 rounded-2xl bg-[var(--podium-first-bg)] border border-[var(--podium-first-border)]/45" />
            <div className="h-24 rounded-2xl bg-[var(--bg-surface-muted)]" />
          </div>
        </div>
      </main>
    </div>
  );
}
