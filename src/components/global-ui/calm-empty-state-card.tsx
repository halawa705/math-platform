/**
 * @file calm-empty-state-card.tsx
 * @description بطاقة حالة فارغة هادئة موحدة بالهوية الكريمية والذهبية: أيقونة خطية + عنوان + توجيه + رابط اختياري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import Link from "next/link";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";

export const MODULE_ID_CALM_EMPTY_STATE_CARD = "calm_empty_state_card" as const;

export interface CalmEmptyStateCardProps {
  readonly icon: string;
  readonly titleAr: string;
  readonly hintAr?: string;
  readonly actionHref?: string;
  readonly actionLabelAr?: string;
}

export default function CalmEmptyStateCard({
  icon,
  titleAr,
  hintAr,
  actionHref,
  actionLabelAr,
}: CalmEmptyStateCardProps) {
  return (
    <div className="px-5 py-9 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/70 text-center space-y-2">
      <div className="w-11 h-11 mx-auto rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--brand-gold)]">
        <PlatformVectorIcon name={icon} className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-black text-[var(--text-primary)]">{titleAr}</h3>
      {hintAr && (
        <p className="text-xs font-bold text-[var(--text-secondary)] max-w-sm mx-auto leading-relaxed">
          {hintAr}
        </p>
      )}
      {actionHref && actionLabelAr && (
        <div className="pt-1">
          <Link href={actionHref} className={PLATFORM_UI_SSOT.primaryButton}>
            {actionLabelAr}
          </Link>
        </div>
      )}
    </div>
  );
}
