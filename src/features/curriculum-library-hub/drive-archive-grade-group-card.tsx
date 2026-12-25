"use client";

/**
 * @file drive-archive-grade-group-card.tsx
 * @description بطاقة مجموعة الصف الدراسي داخل خزينة المنصة السحابية:
 * تعرض الوثائق المحفوظة الخاصة بصف دراسي واحد بتصميم هادئ قابل للطي لمنع التكدس والزحمة،
 * مع إتاحة فتح المعاينة الفورية للطباعة داخل الموقع أو نسخ رابط المذكرة الداخلي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 160 سطراً).
 */

import { useState } from "react";
import {
  DEFAULT_VAULT_UNIT_FOLDER_AR,
  sanitizeUnitFolderName,
  type OvermathDriveArchivedRecord,
} from "./overmath-google-drive-vault";
import {
  getMathDifficultyLabelArSSOT,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import PlatformVectorIcon, { type PlatformVectorIconName } from "@/core/design-system/platform-vector-icon-registry";
import DriveArchiveInlineTitleEditor from "./drive-archive-inline-title-editor";
import {
  resolveVaultWorksheetSubMode,
  WORKSHEET_SUBMODE_BADGE_MAP,
} from "./vault-worksheet-submode-badge-resolver";

const DIFFICULTY_BADGE_CLASSES: Readonly<Record<MathDifficultyLevel, string>> = {
  easy: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300/60",
  medium: "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-300/60",
  above_medium: "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-300/60",
  hard: "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300/60",
  gifted: "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-300/60",
};

export const MODULE_ID_DRIVE_ARCHIVE_GRADE_GROUP_CARD =
  "drive_archive_grade_group_card" as const;

export interface DriveArchiveGradeGroupCardProps {
  readonly gradeNameAr: string;
  readonly items: readonly OvermathDriveArchivedRecord[];
  readonly defaultOpen?: boolean;
  readonly onPreviewRecord: (record: OvermathDriveArchivedRecord) => void;
  readonly onDeleteRecord: (recordId: string) => void;
  readonly onRenameRecord?: (recordId: string, nextTitleAr: string) => void;
}

const DOC_KIND_BADGE: Record<
  OvermathDriveArchivedRecord["docKind"],
  { readonly label: string; readonly icon: PlatformVectorIconName; readonly colorClass: string }
> = {
  booklet: {
    label: "مذكرة درس",
    icon: "book",
    colorClass: "bg-[var(--bg-surface-muted)] text-[var(--brand-primary)] border-[var(--border-hairline)]",
  },
  monthly_review: {
    label: "مراجعة شهرية",
    icon: "award",
    colorClass: "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-300/60",
  },
  final_review: {
    label: "مراجعة نهائية",
    icon: "award",
    colorClass: "bg-[var(--podium-first-bg)] text-[var(--brand-gold)] border-[var(--podium-first-border)]/60",
  },
  worksheet: {
    label: "ورقة عمل",
    icon: "zap",
    colorClass: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-300/60",
  },
  exam: {
    label: "اختبار",
    icon: "file",
    colorClass: "bg-[var(--bg-surface-muted)] text-[var(--brand-gold)] border-[var(--brand-gold)]/40",
  },
  exam_forms: {
    label: "نماذج امتحانية",
    icon: "archive",
    colorClass: "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 border-indigo-300/60",
  },
};

export default function DriveArchiveGradeGroupCard({
  gradeNameAr,
  items,
  defaultOpen = true,
  onPreviewRecord,
  onDeleteRecord,
  onRenameRecord,
}: DriveArchiveGradeGroupCardProps) {
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyDocLink = (docId: string) => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/library?tab=archive&doc=${encodeURIComponent(docId)}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(docId);
    setTimeout(() => setCopiedId((prev) => (prev === docId ? null : prev)), 2500);
  };

  const unitGroups = (() => {
    const map = new Map<string, OvermathDriveArchivedRecord[]>();
    for (const doc of items) {
      const unitKey = sanitizeUnitFolderName(doc.unitAr);
      const list = map.get(unitKey) ?? [];
      list.push(doc);
      map.set(unitKey, list);
    }
    return [...map.entries()];
  })();

  return (
    <section className="rounded-2xl platform-card overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-right hover:bg-[var(--bg-surface-muted)]/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
            <PlatformVectorIcon name="student" className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
              {gradeNameAr}
            </h3>
            <p className="text-[11px] font-bold text-slate-500">
              {items.length} {items.length === 1 ? "ملف محفوظ" : "ملفات محفوظة"} • {unitGroups.length} مجلد وحدة
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-xs font-black text-slate-700 dark:text-slate-300">
            {items.length}
          </span>
          <span className={`text-[var(--text-secondary)] transition-transform ${isOpen ? "rotate-180 text-[var(--brand-gold)]" : ""}`}>
            <PlatformVectorIcon name="chevron-down" className="w-4 h-4" />
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="border-t border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
          {unitGroups.map(([unitFolderName, unitItems]) => (
            <div key={unitFolderName}>
              <div className="px-3.5 sm:px-4 py-1.5 bg-[var(--bg-surface-muted)]/65 flex items-center justify-between text-[11px] font-black text-slate-700 dark:text-slate-200">
                <span>📁 {unitFolderName === DEFAULT_VAULT_UNIT_FOLDER_AR ? "ملفات عامة / بدون وحدة محددة" : unitFolderName}</span>
                <span className="text-[10px] text-slate-500">{unitItems.length}</span>
              </div>
              <ul className="divide-y divide-[var(--border-hairline)]">
                {unitItems.map((doc) => {
            const badge = DOC_KIND_BADGE[doc.docKind] || DOC_KIND_BADGE.booklet;
            const dateStr = doc.syncedAtIso
              ? new Date(doc.syncedAtIso).toLocaleDateString("ar-EG", {
                  month: "short",
                  day: "numeric",
                })
              : "";
            return (
              <li
                key={doc.id}
                className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-surface-muted)]/45 transition-colors"
              >
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black border ${badge.colorClass}`}
                    >
                      <PlatformVectorIcon name={badge.icon} className="w-3 h-3" />
                      <span>{badge.label}</span>
                    </span>
                    {doc.docKind === "worksheet" && (() => {
                      const subMeta = WORKSHEET_SUBMODE_BADGE_MAP[resolveVaultWorksheetSubMode(doc)];
                      return (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-black border ${subMeta.colorClass}`}
                        >
                          {subMeta.label}
                        </span>
                      );
                    })()}
                    <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-surface-muted)] text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      {doc.branchAr}
                    </span>
                    {doc.termNumber && (
                      <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-surface-muted)] text-[10px] font-black text-[var(--brand-primary)]">
                        {doc.termNumber === 2 ? "ترم ٢" : "ترم ١"}
                      </span>
                    )}
                    {doc.difficultyLevel && (
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${DIFFICULTY_BADGE_CLASSES[doc.difficultyLevel]}`}
                      >
                        مستوى: {getMathDifficultyLabelArSSOT(doc.difficultyLevel)}
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-slate-400">
                      {doc.pagesCount} ص • {doc.fontUsed} {dateStr ? `• ${dateStr}` : ""}
                    </span>
                  </div>
                  <DriveArchiveInlineTitleEditor
                    titleAr={doc.titleAr}
                    canRename={Boolean(onRenameRecord)}
                    onOpenPreview={() => onPreviewRecord(doc)}
                    onSaveTitle={onRenameRecord ? (nextTitle) => onRenameRecord(doc.id, nextTitle) : undefined}
                  />
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPreviewRecord(doc)}
                    className="min-h-[42px] flex-1 sm:flex-initial px-3.5 rounded-xl bg-[var(--hero-bg)] hover:bg-[var(--brand-primary-hover)] text-[var(--hero-fg)] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                  >
                    <PlatformVectorIcon name="eye" className="w-3.5 h-3.5" />
                    <span>معاينة / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyDocLink(doc.id)}
                    className="min-h-[42px] flex-1 sm:flex-initial px-3 rounded-xl border border-[var(--border-hairline)] hover:bg-[var(--bg-surface-muted)] text-xs font-black flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <span>🔗</span>
                    <span>{copiedId === doc.id ? "✓ تم النسخ" : "رابط المذكرة"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`هل أنت متأكد من حذف «${doc.titleAr}»؟`)) {
                        onDeleteRecord(doc.id);
                      }
                    }}
                    title="حذف هذا الملف فقط"
                    className="min-h-[42px] px-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-black cursor-pointer transition-colors"
                  >
                    🗑️
                  </button>
                </div>
              </li>
                );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
