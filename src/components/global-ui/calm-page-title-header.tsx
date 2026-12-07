/**
 * @file calm-page-title-header.tsx
 * @description ترويسة عنوان هادئة موحدة لصفحات المراكز بالهوية الكريمية والكحلية والذهبية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

export const MODULE_ID_CALM_PAGE_TITLE_HEADER = "calm_page_title_header" as const;

export interface CalmPageTitleHeaderProps {
  readonly titleAr: string;
  readonly hintAr?: string;
}

export default function CalmPageTitleHeader({ titleAr, hintAr }: CalmPageTitleHeaderProps) {
  return (
    <header className="px-1 space-y-0.5">
      <div className="flex items-center gap-2">
        <span className="w-1.5 h-5 rounded-full bg-[var(--brand-gold)] shrink-0" aria-hidden="true" />
        <h1 className="text-lg sm:text-xl font-black text-[var(--text-primary)] tracking-tight">
          {titleAr}
        </h1>
      </div>
      {hintAr && (
        <p className="text-xs font-bold text-[var(--text-secondary)] pr-3.5">{hintAr}</p>
      )}
    </header>
  );
}
