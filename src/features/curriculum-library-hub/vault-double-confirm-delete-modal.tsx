"use client";

/**
 * @file vault-double-confirm-delete-modal.tsx
 * @description نافذة التأكيد المزدوج لحذف كل الملفات في خزينة الموقع لمنع المسح العرضي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 110 سطراً).
 */

import { useEffect, useState } from "react";

export const MODULE_ID_VAULT_DOUBLE_CONFIRM_DELETE_MODAL =
  "vault_double_confirm_delete_modal" as const;

export interface VaultDoubleConfirmDeleteModalProps {
  readonly isOpen: boolean;
  readonly targetCount: number;
  readonly scopeLabelAr: string;
  readonly onCancel: () => void;
  readonly onConfirmFinalDelete: () => void;
}

export default function VaultDoubleConfirmDeleteModal({
  isOpen,
  targetCount,
  scopeLabelAr,
  onCancel,
  onConfirmFinalDelete,
}: VaultDoubleConfirmDeleteModalProps) {
  const [step, setStep] = useState<1 | 2>(1);

  useEffect(() => {
    if (isOpen) setStep(1);
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="تأكيد المسح الجماعي"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-rose-300 dark:border-rose-900 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 flex items-center justify-center text-lg shrink-0">
            {step === 1 ? "⚠️" : "🗑️"}
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              {step === 1
                ? "التأكيد الأول: مسح جماعي من الخزينة"
                : "التأكيد النهائي (لا يمكن التراجع)"}
            </h3>
            <p className="text-xs font-bold text-[var(--text-secondary)] leading-relaxed">
              {step === 1
                ? `أنت على وشك حذف ${targetCount} ملف (${scopeLabelAr}) من خزينة الموقع السحابية وبوابة الطلاب.`
                : `هل أنت متأكد تماماً من الحذف النهائي لـ ${targetCount} ملف (${scopeLabelAr})؟ سيختفي هذا المحتوى من الموقع ومن حسابات الطلاب فوراً.`}
            </p>
          </div>
        </div>

        {step === 1 ? (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--border-hairline)] text-xs font-black text-[var(--text-secondary)] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[42px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer"
            >
              متابعة للتأكيد الثاني ←
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={onConfirmFinalDelete}
              className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer shadow-sm"
            >
              تأكيد نهائي: مسح الكل الآن ({targetCount})
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--border-hairline)] text-xs font-black text-[var(--text-secondary)] cursor-pointer"
            >
              تراجع والاحتفاظ بالملفات
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
