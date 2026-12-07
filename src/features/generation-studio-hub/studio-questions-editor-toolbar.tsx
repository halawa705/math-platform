"use client";

/**
 * @file studio-questions-editor-toolbar.tsx
 * @description شريط أدوات البحث والتصفية والتراجع وإضافة الأسئلة والتنقل في محرر أسئلة الاستوديو.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";

export const MODULE_ID_STUDIO_QUESTIONS_EDITOR_TOOLBAR =
  "studio_questions_editor_toolbar" as const;

export interface StudioQuestionsEditorToolbarProps {
  readonly activeCount: number;
  readonly hasSavedDraft: boolean;
  readonly canUndo: boolean;
  readonly undoCount: number;
  readonly hasForms: boolean;
  readonly forms?: readonly PrintableExamFormGroup[];
  readonly safeFormIdx: number;
  readonly searchText: string;
  readonly kindFilter: "all" | "mcq" | "essay";
  readonly onUndo: () => void;
  readonly onClearDraft?: () => void;
  readonly onBackToBuilder: () => void;
  readonly onGoToPreview: () => void;
  readonly onSelectFormIdx: (idx: number) => void;
  readonly onChangeSearchText: (val: string) => void;
  readonly onChangeKindFilter: (val: "all" | "mcq" | "essay") => void;
  readonly onAddQuestion: (kind: "mcq" | "essay_algebra") => void;
}

export default function StudioQuestionsEditorToolbar({
  activeCount,
  hasSavedDraft,
  canUndo,
  undoCount,
  hasForms,
  forms,
  safeFormIdx,
  searchText,
  kindFilter,
  onUndo,
  onClearDraft,
  onBackToBuilder,
  onGoToPreview,
  onSelectFormIdx,
  onChangeSearchText,
  onChangeKindFilter,
  onAddQuestion,
}: StudioQuestionsEditorToolbarProps) {
  return (
    <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-black text-[var(--brand-primary)]">👁️ معاينة وتعديل الأسئلة ({activeCount} سؤال)</span>
          {hasSavedDraft && <span className="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[10px] font-black text-emerald-700 dark:text-emerald-300">💾 محفوظ تلقائياً</span>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {canUndo && (
            <button type="button" onClick={onUndo} className="min-h-[40px] px-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-xs font-black text-amber-900 dark:text-amber-200 cursor-pointer">
              ↩️ تراجع ({undoCount})
            </button>
          )}
          {hasSavedDraft && onClearDraft && <button type="button" onClick={onClearDraft} className="min-h-[40px] px-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-[11px] font-black text-rose-700 dark:text-rose-300 cursor-pointer">مسح المسودة</button>}
          <button type="button" onClick={onBackToBuilder} className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black text-slate-700 dark:text-slate-200 cursor-pointer">⚙️ الإعداد</button>
          <button type="button" onClick={onGoToPreview} className="min-h-[44px] px-4 rounded-xl bg-gradient-to-l from-[var(--hero-bg)] to-emerald-700 text-white text-xs font-black cursor-pointer shadow-sm">🖨️ طباعة / تصدير PDF</button>
        </div>
      </div>

      {hasForms && forms && forms.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {forms.map((f, idx) => (
            <button key={f.formId} type="button" onClick={() => onSelectFormIdx(idx)} className={`min-h-[38px] px-3 rounded-xl text-xs font-black shrink-0 cursor-pointer ${idx === safeFormIdx ? "bg-[var(--hero-bg)] text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`}>
              {f.formTitleAr} ({f.questions.length})
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="search"
          value={searchText}
          onChange={(e) => onChangeSearchText(e.target.value)}
          placeholder="ابحث برقم السؤال (مثل 14) أو بأي كلمة من السؤال..."
          className="flex-1 min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-bold"
        />
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {([["all", "الكل"], ["mcq", "اختر"], ["essay", "مقالي"]] as const).map(([val, lbl]) => (
            <button key={val} type="button" onClick={() => onChangeKindFilter(val)} className={`min-h-[42px] px-3 rounded-xl text-xs font-black cursor-pointer shrink-0 ${kindFilter === val ? "bg-[var(--brand-gold)] text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"}`}>
              {lbl}
            </button>
          ))}
          <button type="button" onClick={() => onAddQuestion("mcq")} className="min-h-[42px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-black cursor-pointer shrink-0">
            ➕ سؤال اختر
          </button>
          <button type="button" onClick={() => onAddQuestion("essay_algebra")} className="min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] border border-[var(--brand-gold)]/45 text-[var(--brand-primary)] text-xs font-black cursor-pointer shrink-0">
            ➕ سؤال مقالي
          </button>
        </div>
      </div>
    </div>
  );
}
