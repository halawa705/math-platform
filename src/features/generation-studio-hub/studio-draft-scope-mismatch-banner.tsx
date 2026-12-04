"use client";

/**
 * @file studio-draft-scope-mismatch-banner.tsx
 * @description تنبيه ذري يظهر عندما تختلف ترويسة المسودة المحفوظة عن النطاق المختار في الأعلى أو عند تحديثها تلقائياً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import { isDraftTitleMismatchedWithScope } from "./studio-scope-draft-sync-helper";

export const MODULE_ID_STUDIO_DRAFT_SCOPE_MISMATCH_BANNER =
  "studio_draft_scope_mismatch_banner" as const;

export interface StudioDraftScopeMismatchBannerProps {
  readonly currentSheetTitle: string;
  readonly expectedScopeTitle: string;
  readonly questionsCount: number;
  readonly wasAutoSynced?: boolean;
  readonly onSyncTitleToScope: (nextTitle: string) => void;
  readonly onClearDraft: () => void;
}

export default function StudioDraftScopeMismatchBanner({
  currentSheetTitle,
  expectedScopeTitle,
  questionsCount,
  wasAutoSynced = false,
  onSyncTitleToScope,
  onClearDraft,
}: StudioDraftScopeMismatchBannerProps) {
  if (questionsCount <= 0 || !expectedScopeTitle) return null;

  const isMismatched = isDraftTitleMismatchedWithScope(
    currentSheetTitle,
    expectedScopeTitle
  );

  if (isMismatched) {
    return (
      <div
        role="alert"
        className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-black text-amber-950 dark:text-amber-100"
      >
        <p className="leading-relaxed">
          ⚠️ ترويسة المسودة الحالية («{currentSheetTitle || "غير محدد"}») لا تطابق النطاق المختار حالياً («{expectedScopeTitle}»).
        </p>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSyncTitleToScope(expectedScopeTitle)}
            className="min-h-[44px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
          >
            🔄 تحديث الترويسة للنطاق الحالي
          </button>
          <button
            type="button"
            onClick={onClearDraft}
            className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-400 text-amber-900 dark:text-amber-200 cursor-pointer"
          >
            🗑️ مسح المسودة القديمة
          </button>
        </div>
      </div>
    );
  }

  if (wasAutoSynced) {
    return (
      <div
        role="status"
        className="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-black text-sky-950 dark:text-sky-100"
      >
        <p className="leading-relaxed">
          ℹ️ تم تحديث عنوان المسودة تلقائياً إلى: «{currentSheetTitle}» — إذا كانت الأسئلة المعروضة تخص درساً سابقاً يمكنك مسح المسودة.
        </p>
        <button
          type="button"
          onClick={onClearDraft}
          className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-sky-400 text-sky-900 dark:text-sky-200 shrink-0 cursor-pointer"
        >
          🗑️ مسح المسودة القديمة
        </button>
      </div>
    );
  }

  return null;
}
