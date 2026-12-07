"use client";

/**
 * @file segmented-workspace-tabs-bar.tsx
 * @description شريط التبويبات الموحد بالهوية الكريمية والكحلية المخملية والذهبية.
 * مصمم بأولوية الهاتف المحمول (Mobile-First Horizontal Snap Scroll + 44px Touch Targets) مع أيقونات خطية موحدة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import { useEffect, useRef, useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";

export const MODULE_ID_SEGMENTED_WORKSPACE_TABS_BAR =
  "segmented_workspace_tabs_bar" as const;

export interface SegmentedTabItem {
  readonly id: string;
  readonly labelAr: string;
  readonly subtitleAr?: string;
  readonly icon: string;
  readonly badgeText?: string;
}

export interface SegmentedWorkspaceTabsBarProps {
  readonly tabs: readonly SegmentedTabItem[];
  readonly activeTabId: string;
  readonly onSelectTab: (tabId: string) => void;
}

export default function SegmentedWorkspaceTabsBar({
  tabs,
  activeTabId,
  onSelectTab,
}: SegmentedWorkspaceTabsBarProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [hasOverflow, setHasOverflow] = useState(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const measure = () => {
      setHasOverflow(el.scrollWidth > el.clientWidth + 6);
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [tabs]);

  const scrollTabsBy = (deltaPx: number) => {
    scrollerRef.current?.scrollBy({ left: deltaPx, behavior: "smooth" });
  };

  return (
    <div className="space-y-1.5 w-full">
      <div className="relative flex items-center gap-1.5 w-full">
        {hasOverflow && (
          <button
            type="button"
            aria-label="تمرير التبويبات لليمين"
            onClick={() => scrollTabsBy(180)}
            className="shrink-0 min-h-[42px] w-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] flex items-center justify-center shadow-2xs cursor-pointer hover:border-[var(--brand-gold)]/60 transition-colors"
          >
            <PlatformVectorIcon name="chevron-right" className="w-4 h-4" />
          </button>
        )}
        <div
          ref={scrollerRef}
          role="tablist"
          aria-label="تبويبات مساحة العمل"
          className="w-full min-w-0 overflow-x-auto lg:overflow-visible lg:flex-wrap snap-x snap-mandatory p-1.5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] flex items-center gap-1.5"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`snap-start shrink-0 min-h-[44px] px-3.5 py-2 rounded-xl flex items-center gap-2 text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  isActive
                    ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] border border-[var(--border-hairline)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/55 border border-transparent"
                }`}
              >
                <PlatformVectorIcon
                  name={tab.icon}
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-[var(--brand-gold)]" : "text-[var(--text-secondary)]"
                  }`}
                />
                <div className="text-right">
                  <div className="leading-tight whitespace-nowrap">{tab.labelAr}</div>
                  {tab.subtitleAr && (
                    <div className="text-[10px] font-bold hidden sm:block text-[var(--text-secondary)]">
                      {tab.subtitleAr}
                    </div>
                  )}
                </div>
                {tab.badgeText && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isActive
                        ? "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)]"
                    }`}
                  >
                    {tab.badgeText}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {hasOverflow && (
          <button
            type="button"
            aria-label="تمرير التبويبات لليسار"
            onClick={() => scrollTabsBy(-180)}
            className="shrink-0 min-h-[42px] w-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] flex items-center justify-center shadow-2xs cursor-pointer hover:border-[var(--brand-gold)]/60 transition-colors"
          >
            <PlatformVectorIcon name="chevron-left" className="w-4 h-4" />
          </button>
        )}
      </div>
      {hasOverflow && (
        <div className="lg:hidden flex items-center justify-center text-[10px] font-bold text-[var(--text-secondary)]">
          اسحب التبويبات أو استخدم الأسهم لعرض جميع الأقسام ({tabs.length})
        </div>
      )}
    </div>
  );
}
