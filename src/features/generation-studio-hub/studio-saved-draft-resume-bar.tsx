"use client";

/**
 * @file studio-saved-draft-resume-bar.tsx
 * @description شريط ذري لعرض تنبيه استئناف المسودة المحفوظة تلقائياً في المتصفح مع أزرار المعاينة والطباعة السريعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 50 سطراً).
 */

export const MODULE_ID_STUDIO_SAVED_DRAFT_RESUME_BAR =
  "studio_saved_draft_resume_bar" as const;

export interface StudioSavedDraftResumeBarProps {
  readonly questionsCount: number;
  readonly onOpenInspect: () => void;
  readonly onOpenPreview: () => void;
}

export default function StudioSavedDraftResumeBar({
  questionsCount,
  onOpenInspect,
  onOpenPreview,
}: StudioSavedDraftResumeBarProps) {
  return (
    <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-2 text-xs font-black text-emerald-900 dark:text-emerald-200">
      <span>✅ لديك نسخة محفوظة تلقائياً ({questionsCount} سؤالاً) لن تضيع عند التحديث</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenInspect}
          className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
        >
          ✏️ العودة لتعديلاتك المحفوظة
        </button>
        <button
          type="button"
          onClick={onOpenPreview}
          className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-400 text-emerald-800 dark:text-emerald-200 cursor-pointer"
        >
          🖨️ المعاينة والطباعة
        </button>
      </div>
    </div>
  );
}
