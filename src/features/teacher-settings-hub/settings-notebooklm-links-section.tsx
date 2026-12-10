"use client";

/**
 * @file settings-notebooklm-links-section.tsx
 * @description قسم ربط كل صف مفعّل برابط دفتر NotebookLM الخاص به مع عزل تام بين الترم الأول والترم الثاني.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 100 سطر).
 */

import CalmLabeledInputField from "@/components/global-ui/calm-labeled-input-field";
import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import type { AcademicTermNumber, OwnerTeacherIdentity } from "@/core/ssot/teacher-identity-ssot";

export const MODULE_ID_SETTINGS_NOTEBOOKLM_LINKS_SECTION =
  "settings_notebooklm_links_section" as const;

export interface SettingsNotebooklmLinksSectionProps {
  readonly identity: OwnerTeacherIdentity;
  readonly onChange: (next: OwnerTeacherIdentity) => void;
}

export default function SettingsNotebooklmLinksSection({
  identity,
  onChange,
}: SettingsNotebooklmLinksSectionProps) {
  const enabledGrades = EGYPTIAN_MATH_GRADES_SSOT.filter((g) =>
    identity.enabledGradeIds.includes(g.id)
  );
  const activeTerm: AcademicTermNumber = identity.activeTermNumber === 2 ? 2 : 1;
  const activeMap =
    activeTerm === 2
      ? identity.notebookLmUrlsByGradeTerm2 || {}
      : identity.notebookLmUrlsByGrade || {};

  const handleTermSwitch = (nextTerm: AcademicTermNumber) => {
    onChange({
      ...identity,
      activeTermNumber: nextTerm,
    });
  };

  const handleUrlChange = (gradeId: string, url: string) => {
    if (activeTerm === 2) {
      onChange({
        ...identity,
        notebookLmUrlsByGradeTerm2: {
          ...(identity.notebookLmUrlsByGradeTerm2 || {}),
          [gradeId]: url,
        },
      });
      return;
    }
    onChange({
      ...identity,
      notebookLmUrlsByGrade: {
        ...(identity.notebookLmUrlsByGrade || {}),
        [gradeId]: url,
      },
    });
  };

  return (
    <div className="space-y-3">
      <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-black text-[var(--text-primary)]">
          مصادر دفاتر NotebookLM الخاصة بـ:
        </span>
        <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          {([1, 2] as const).map((t) => {
            const isSelected = activeTerm === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => handleTermSwitch(t)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-black cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t === 1 ? "الفصل الدراسي الأول" : "الفصل الدراسي الثاني"}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] font-bold text-slate-500">
        {activeTerm === 2
          ? "مصادر الفصل الدراسي الثاني منفصلة تماماً؛ تعديلها هنا لا يحذف أو يغيّر روابط الترم الأول."
          : "زر «نسخ البرومبت وفتح NotebookLM» في أي أداة سيفتح رابط الترم المختار تلقائياً."}
      </p>

      {enabledGrades.map((grade) => (
        <CalmLabeledInputField
          key={`${activeTerm}-${grade.id}`}
          inputType="url"
          isLtr
          labelAr={`${grade.nameArabic} (${activeTerm === 1 ? "ترم ١" : "ترم ٢"})`}
          placeholder="https://notebooklm.google.com/notebook/..."
          value={activeMap[grade.id] || ""}
          onChange={(url) => handleUrlChange(grade.id, url)}
        />
      ))}
    </div>
  );
}
