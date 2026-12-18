"use client";

/**
 * @file student-mobile-bottom-dock.tsx
 * @description شريط تنقل سفلي عائم للهاتف لبوابة الطالب (لمسة إبهام واحدة + شارة تنبيه للاختبارات غير المحلولة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import PlatformVectorIcon, {
  type PlatformVectorIconName,
} from "@/core/design-system/platform-vector-icon-registry";

export const MODULE_ID_STUDENT_MOBILE_BOTTOM_DOCK =
  "student_mobile_bottom_dock" as const;

interface StudentMobileDockItem {
  readonly id: string;
  readonly labelAr: string;
  readonly icon: PlatformVectorIconName;
}

export const ENABLE_STUDENT_HOMEWORK_DOCK_TAB = false as boolean;

const STUDENT_DOCK_ITEMS: readonly StudentMobileDockItem[] = [
  { id: "overview", labelAr: "الرئيسية", icon: "dashboard" },
  { id: "grades", labelAr: "درجاتي", icon: "award" },
  { id: "live_exam", labelAr: "الاختبار", icon: "target" },
  { id: "booklets", labelAr: "المذكرات", icon: "book" },
  ...(ENABLE_STUDENT_HOMEWORK_DOCK_TAB
    ? ([{ id: "homework", labelAr: "الواجب", icon: "pen" }] as const)
    : []),
];

export default function StudentMobileBottomDock({
  activeTabId,
  pendingExamsCount,
  onSelectTab,
}: {
  readonly activeTabId: string;
  readonly pendingExamsCount: number;
  readonly onSelectTab: (tabId: string) => void;
}) {
  return (
    <nav
      aria-label="تنقل الطالب السريع للهاتف"
      className="no-print lg:hidden fixed bottom-3 inset-x-3 z-50 rounded-3xl platform-floating-dock p-1.5 flex items-center gap-1"
    >
      {STUDENT_DOCK_ITEMS.map((item) => {
        const isActive = item.id === activeTabId;
        const showBadge = item.id === "live_exam" && pendingExamsCount > 0;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            className={`relative min-h-[46px] flex-1 py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition-all cursor-pointer ${
              isActive
                ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <PlatformVectorIcon
              name={item.icon}
              className="w-4 h-4"
              strokeWidth={isActive ? 2.3 : 1.9}
            />
            <span className="truncate max-w-[58px]">{item.labelAr}</span>
            {showBadge && (
              <span className="absolute top-1 left-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center shadow-xs">
                {pendingExamsCount > 9 ? "9+" : pendingExamsCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
