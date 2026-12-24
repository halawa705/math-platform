"use client";

/**
 * @file drive-archive-inline-title-editor.tsx
 * @description مكون ذري مستقل لتعديل اسم أي مذكرة أو مراجعة أو نموذج مباشرة داخل بطاقة المحفوظات
 * مع دعم الحفظ السريع بـ Enter والإلغاء بـ Escape وأهداف لمس مريحة للهاتف.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import { useState, type KeyboardEvent } from "react";

export const MODULE_ID_DRIVE_ARCHIVE_INLINE_TITLE_EDITOR =
  "drive_archive_inline_title_editor" as const;

export interface DriveArchiveInlineTitleEditorProps {
  readonly titleAr: string;
  readonly canRename?: boolean;
  readonly onOpenPreview: () => void;
  readonly onSaveTitle?: (nextTitleAr: string) => void;
}

export default function DriveArchiveInlineTitleEditor({
  titleAr,
  canRename = false,
  onOpenPreview,
  onSaveTitle,
}: DriveArchiveInlineTitleEditorProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(titleAr);

  const startEditing = () => {
    setDraft(titleAr);
    setIsEditing(true);
  };

  const commit = () => {
    const clean = draft.trim();
    if (clean && clean !== titleAr && onSaveTitle) {
      onSaveTitle(clean);
    }
    setIsEditing(false);
  };

  const cancel = () => {
    setDraft(titleAr);
    setIsEditing(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancel();
    }
  };

  if (isEditing) {
    return (
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        <input
          type="text"
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-label="الاسم الجديد للملف"
          className="flex-1 min-w-[180px] min-h-[40px] px-2.5 rounded-xl border border-[var(--brand-primary)] bg-[var(--bg-canvas)] text-xs sm:text-sm font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/30"
        />
        <button
          type="button"
          onClick={commit}
          className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shrink-0"
        >
          ✓ حفظ
        </button>
        <button
          type="button"
          onClick={cancel}
          className="min-h-[40px] px-2.5 rounded-xl border border-[var(--border-hairline)] text-slate-600 dark:text-slate-300 hover:bg-[var(--bg-surface-muted)] text-xs font-black cursor-pointer shrink-0"
        >
          ✕ إلغاء
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <button
        type="button"
        onClick={onOpenPreview}
        className="text-right text-xs sm:text-sm font-black text-slate-900 dark:text-white hover:text-[var(--brand-primary)] leading-snug truncate max-w-full cursor-pointer"
      >
        {titleAr}
      </button>
      {canRename && onSaveTitle && (
        <button
          type="button"
          onClick={startEditing}
          className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)]/70 hover:bg-[var(--bg-surface-muted)] text-[11px] font-black text-[var(--brand-primary)] cursor-pointer shrink-0 transition-colors"
        >
          ✏️ تعديل الاسم
        </button>
      )}
    </div>
  );
}
