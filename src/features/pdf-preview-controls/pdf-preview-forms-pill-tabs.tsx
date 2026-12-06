"use client";

/**
 * @file pdf-preview-forms-pill-tabs.tsx
 * @description شريط تبديل نماذج الامتحانات المتعددة أعلى معاينة الـ A4 PDF.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 45 سطراً).
 */

import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";

export const MODULE_ID_PDF_PREVIEW_FORMS_PILL_TABS =
  "pdf_preview_forms_pill_tabs" as const;

export default function PDFPreviewFormsPillTabs({
  forms,
  selectedFormId,
  onSelectFormId,
}: {
  readonly forms: readonly PrintableExamFormGroup[];
  readonly selectedFormId: string;
  readonly onSelectFormId: (formId: string) => void;
}) {
  if (forms.length <= 1) return null;
  return (
    <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-900 overflow-x-auto no-scrollbar">
      <button
        type="button"
        onClick={() => onSelectFormId("all")}
        className={`px-3 py-1.5 rounded-xl text-xs font-black shrink-0 cursor-pointer transition-all ${
          selectedFormId === "all"
            ? "bg-white dark:bg-slate-800 text-indigo-900 dark:text-teal-300 shadow-sm"
            : "text-slate-600 dark:text-slate-400"
        }`}
      >
        📑 جميع النماذج ({forms.length})
      </button>
      {forms.map((f) => (
        <button
          key={f.formId}
          type="button"
          onClick={() => onSelectFormId(f.formId)}
          className={`px-3 py-1.5 rounded-xl text-xs font-black shrink-0 cursor-pointer transition-all ${
            selectedFormId === f.formId
              ? "bg-white dark:bg-slate-800 text-indigo-900 dark:text-teal-300 shadow-sm"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          {f.formTitleAr} ({f.questions.length})
        </button>
      ))}
    </div>
  );
}
