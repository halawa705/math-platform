"use client";

/**
 * @file studio-collapsible-section-card.tsx
 * @description بطاقة قسم قابلة للطي (Accordion) بالهوية الكريمية والكحلية والذهبية.
 * تُبقي المحتوى محملاً في الصفحة (`hidden`) حتى لا تضيع حالة الحقول عند الطي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import { useState, type ReactNode } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";

export const MODULE_ID_STUDIO_COLLAPSIBLE_SECTION_CARD =
  "studio_collapsible_section_card" as const;

export interface StudioCollapsibleSectionCardProps {
  readonly icon: string;
  readonly titleAr: string;
  readonly summaryAr?: string;
  readonly defaultOpen?: boolean;
  readonly children: ReactNode;
}

export default function StudioCollapsibleSectionCard({
  icon,
  titleAr,
  summaryAr,
  defaultOpen = false,
  children,
}: StudioCollapsibleSectionCardProps) {
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);

  return (
    <section className="platform-card rounded-2xl overflow-hidden">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-right cursor-pointer hover:bg-[var(--bg-surface-muted)]/45 transition-colors"
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--brand-primary)] shrink-0">
            <PlatformVectorIcon name={icon} className="w-4 h-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-black text-[var(--text-primary)]">
              {titleAr}
            </span>
            {summaryAr && (
              <span className="block text-[11px] font-bold text-[var(--text-secondary)] truncate">
                {summaryAr}
              </span>
            )}
          </span>
        </span>
        <span
          className={`w-7 h-7 rounded-lg bg-[var(--bg-surface-muted)] flex items-center justify-center text-[var(--text-secondary)] transition-transform shrink-0 ${
            isOpen ? "rotate-180 text-[var(--brand-gold)]" : ""
          }`}
        >
          <PlatformVectorIcon name="chevron-down" className="w-4 h-4" />
        </span>
      </button>
      <div
        className={`${
          isOpen ? "block" : "hidden"
        } px-4 pb-4 pt-2 border-t border-[var(--border-hairline)]`}
      >
        {children}
      </div>
    </section>
  );
}
