"use client";

/**
 * @file pdf-header-branding-editor.tsx
 * @description خاصية ذرية مستقلة (Micro-Feature): تحرير شامل للترويسة والتذييل على ورقة الـ A4
 * (العنوان، السطر الفرعي، الزمن، تعديل سريع لاسم المنصة/المعلم/الهاتف، وأزرار إظهار شريط الطالب والدرجات والاعتماد).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import { useState } from "react";
import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";

export const MODULE_ID_PDF_HEADER_BRANDING_EDITOR = "pdf_header_branding_editor" as const;

export interface PDFHeaderBrandingEditorProps {
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly onChange: (patch: Partial<PDFPrintSettingsStateSSOT>) => void;
  readonly onApplyAndSave?: () => void;
}

function ToggleChip({
  labelAr,
  active,
  onClick,
}: {
  readonly labelAr: string;
  readonly active: boolean;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-black transition-all cursor-pointer text-right flex items-center justify-between gap-2 ${
        active
          ? "bg-[var(--hero-bg)] text-white border-[var(--brand-gold)]/45 shadow-2xs"
          : "bg-[var(--bg-surface)] text-slate-700 dark:text-slate-200 border-[var(--border-hairline)] hover:bg-[var(--bg-surface-muted)]"
      }`}
    >
      <span>{labelAr}</span>
      <span className="text-[10px] opacity-90">{active ? "ظاهر" : "مخفي"}</span>
    </button>
  );
}

export default function PDFHeaderBrandingEditor({
  settings,
  onChange,
  onApplyAndSave,
}: PDFHeaderBrandingEditorProps) {
  const [savedToast, setSavedToast] = useState(false);
  const defaultStudentBar = settings.paperTemplateId !== "modern_editorial_handout";
  const showStudentBar = settings.headerShowStudentInfoBar ?? defaultStudentBar;
  const showGradeBadge = settings.headerShowGradeBadge !== false;
  const showDuration = settings.headerShowDuration ?? (settings.paperTemplateId === "official_school_exam");
  const showPhone = settings.headerShowPhone !== false;
  const showFooter = settings.headerShowFooter !== false;
  const showAccreditation = !settings.hideAccreditation;
  const isCompactHeader = Boolean(settings.compactHeader);
  const hasCustomIdentity = Boolean(
    settings.headerCustomBrandName?.trim() ||
      settings.headerCustomTeacherName?.trim() ||
      settings.headerCustomPhone?.trim()
  );

  return (
    <div className="space-y-3">
      {/* 1. بيانات المستند الأساسية */}
      <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)]/80 space-y-2">
        <div className="text-[11px] font-black text-slate-600 dark:text-slate-300">
          📄 نصوص الترويسة الرئيسية
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={settings.customDocumentTitle}
            onChange={(e) => onChange({ customDocumentTitle: e.target.value })}
            placeholder="عنوان الاختبار أو المذكرة..."
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-slate-900 dark:text-white w-full"
          />
          <input
            type="text"
            value={settings.customDurationText}
            onChange={(e) => onChange({ customDurationText: e.target.value })}
            placeholder="الزمن (مثال: ساعة ونصف)"
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-slate-900 dark:text-white w-full"
          />
        </div>
        <input
          type="text"
          value={settings.headerCustomSubtitle ?? ""}
          onChange={(e) => onChange({ headerCustomSubtitle: e.target.value })}
          placeholder="سطر فرعي أو الفصل الدراسي (اختياري، مثال: الفصل الدراسي الأول — مراجعة ليلة الامتحان)"
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-slate-900 dark:text-white w-full"
        />
      </div>

      {/* 2. تخصيص سريع للهوية على هذه الورقة فقط */}
      <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)]/80 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">
            🏫 تخصيص سريع للهوية على هذه الورقة (اتركه فارغاً للافتراضي)
          </span>
          {hasCustomIdentity && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  headerCustomBrandName: "",
                  headerCustomTeacherName: "",
                  headerCustomPhone: "",
                })
              }
              className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-black text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              ↺ استعادة الافتراضي
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={settings.headerCustomBrandName ?? ""}
            onChange={(e) => onChange({ headerCustomBrandName: e.target.value })}
            placeholder="اسم المنصة أو السنتر..."
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-slate-900 dark:text-white w-full"
          />
          <input
            type="text"
            value={settings.headerCustomTeacherName ?? ""}
            onChange={(e) => onChange({ headerCustomTeacherName: e.target.value })}
            placeholder="اسم المعلم..."
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-slate-900 dark:text-white w-full"
          />
          <input
            type="text"
            value={settings.headerCustomPhone ?? ""}
            onChange={(e) => onChange({ headerCustomPhone: e.target.value })}
            placeholder="رقم الهاتف..."
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-slate-900 dark:text-white w-full"
          />
        </div>
      </div>

      {/* 3. أزرار إظهار وإخفاء عناصر الترويسة والتذييل */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-black text-slate-600 dark:text-slate-300">
          🎛️ عناصر الترويسة والتذييل في الصفحة
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          <ToggleChip
            labelAr="📝 شريط بيانات الطالب (الاسم/الدرجة)"
            active={showStudentBar}
            onClick={() => onChange({ headerShowStudentInfoBar: !showStudentBar })}
          />
          <ToggleChip
            labelAr="🎓 شارة الصف والمرحلة"
            active={showGradeBadge}
            onClick={() => onChange({ headerShowGradeBadge: !showGradeBadge })}
          />
          <ToggleChip
            labelAr="⏱️ إظهار الزمن في الترويسة"
            active={showDuration}
            onClick={() => onChange({ headerShowDuration: !showDuration })}
          />
          <ToggleChip
            labelAr="📞 رقم الهاتف في الورقة"
            active={showPhone}
            onClick={() => onChange({ headerShowPhone: !showPhone })}
          />
          <ToggleChip
            labelAr="🗜️ ترويسة مضغوطة (مساحة أكبر)"
            active={isCompactHeader}
            onClick={() => onChange({ compactHeader: !isCompactHeader })}
          />
          <ToggleChip
            labelAr="⬇️ التذييل السفلي وأرقام الصفحات"
            active={showFooter}
            onClick={() => onChange({ headerShowFooter: !showFooter })}
          />
          <ToggleChip
            labelAr="🏅 صندوق الاعتماد الختامي"
            active={showAccreditation}
            onClick={() => onChange({ hideAccreditation: showAccreditation })}
          />
        </div>
      </div>

      {/* 4. زر تطبيق وحفظ صريح للترويسة والتذييل */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)]">
        <button
          type="button"
          onClick={() => {
            onApplyAndSave?.();
            setSavedToast(true);
            setTimeout(() => setSavedToast(false), 3000);
          }}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shadow-xs transition-all flex items-center gap-1.5"
        >
          <span>{savedToast ? "✓ تم تطبيق وحفظ التعديلات على الورقة" : "✓ تطبيق وحفظ تعديلات الترويسة"}</span>
        </button>
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
          تُحفظ تعديلاتك وتبقى ظاهرة حتى بعد تحديث الصفحة (Refresh)
        </span>
      </div>
    </div>
  );
}
