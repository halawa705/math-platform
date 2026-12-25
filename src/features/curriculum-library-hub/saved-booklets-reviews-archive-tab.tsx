"use client";

/**
 * @file saved-booklets-reviews-archive-tab.tsx
 * @description خزينة وعارض المذكرات والمراجعات وأوراق العمل والاختبارات المحفوظة سحابياً داخل الموقع:
 * - مقسمة حسب النوع (المذكرات، المراجعات الشهرية والنهائية، أوراق العمل، الاختبارات، الكل) والصف والفصل الدراسي.
 * - تدعم التصيير الفوري أونلاين أو طباعة/تصدير PDF، مع حذف منفرد وحذف جماعي بتأكيد مزدوج.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 250 سطراً).
 */

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import CalmEmptyStateCard from "@/components/global-ui/calm-empty-state-card";
import SegmentedWorkspaceTabsBar, {
  type SegmentedTabItem,
} from "@/components/global-ui/segmented-workspace-tabs-bar";
import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  OVERMATH_DRIVE_UPDATED_EVENT,
  deleteAllDocumentsFromOvermathDriveVault,
  deleteDocumentFromOvermathDriveVault,
  loadOvermathDriveArchive,
  matchesVaultKindGroup,
  pullVaultArchiveFromSupabaseCloud,
  updateVaultRecordFullMetadata,
  type OvermathDriveArchivedRecord,
  type VaultArchiveKindGroup,
} from "./overmath-google-drive-vault";
import { deleteFilesFromGoogleDriveBridge } from "./google-drive-bridge-uploader";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import DriveArchiveGradeGroupCard from "./drive-archive-grade-group-card";
import DriveArchiveDifficultyFilterPills from "./drive-archive-difficulty-filter-pills";
import DriveArchiveWorksheetSubmodeFilterPills, {
  type ArchiveWorksheetSubModeFilter,
} from "./drive-archive-worksheet-submode-filter-pills";
import { resolveVaultWorksheetSubMode } from "./vault-worksheet-submode-badge-resolver";
import DriveArchivePreviewModal from "./drive-archive-preview-modal";
import VaultDoubleConfirmDeleteModal from "./vault-double-confirm-delete-modal";
import CloudStorageHealthWarningCard from "@/features/teacher-home-dashboard/cloud-storage-health-warning-card";
import type { MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";

export const MODULE_ID_SAVED_BOOKLETS_REVIEWS_ARCHIVE_TAB =
  "saved_booklets_reviews_archive_tab" as const;

const ARCHIVE_KIND_TABS: readonly SegmentedTabItem[] = [
  { id: "booklet", labelAr: "المذكرات", icon: "book" },
  { id: "reviews", labelAr: "المراجعات", icon: "award" },
  { id: "worksheet", labelAr: "أوراق العمل", icon: "zap" },
  { id: "exam", labelAr: "الاختبارات", icon: "file" },
  { id: "exam_forms", labelAr: "النماذج", icon: "archive" },
  { id: "all", labelAr: "الكل", icon: "compass" },
];

export default function SavedBookletsReviewsArchiveTab() {
  const [records, setRecords] = useState<readonly OvermathDriveArchivedRecord[]>([]);
  const [activeKind, setActiveKind] = useState<VaultArchiveKindGroup>("booklet");
  const [worksheetSubModeFilter, setWorksheetSubModeFilter] =
    useState<ArchiveWorksheetSubModeFilter>("all");
  const [termFilter, setTermFilter] = useState<"all" | 1 | 2>("all");
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | MathDifficultyLevel>("all");
  const [selectedGradeAr, setSelectedGradeAr] = useState<string>("all");
  const [previewRecord, setPreviewRecord] = useState<OvermathDriveArchivedRecord | null>(null);
  const [deleteAllModalOpen, setDeleteAllModalOpen] = useState<boolean>(false);

  useEffect(() => {
    const applyLoaded = (loaded: readonly OvermathDriveArchivedRecord[]) => {
      setRecords(loaded);
      if (loaded.length > 0 && !loaded.some((r) => r.docKind === "booklet")) {
        setActiveKind("all");
      }
      if (typeof window !== "undefined") {
        const docId = new URLSearchParams(window.location.search).get("doc");
        if (docId) {
          const found = loaded.find((r) => r.id === docId);
          if (found) setPreviewRecord(found);
        }
      }
    };

    const syncLocal = () => applyLoaded(loadOvermathDriveArchive());
    syncLocal();
    void pullVaultArchiveFromSupabaseCloud().then(applyLoaded);

    window.addEventListener(OVERMATH_DRIVE_UPDATED_EVENT, syncLocal);
    window.addEventListener("storage", syncLocal);
    return () => {
      window.removeEventListener(OVERMATH_DRIVE_UPDATED_EVENT, syncLocal);
      window.removeEventListener("storage", syncLocal);
    };
  }, []);

  const kindAndTermFiltered = useMemo(
    () =>
      records.filter((r) => {
        if (!matchesVaultKindGroup(r.docKind, activeKind)) return false;
        if (
          activeKind === "worksheet" &&
          worksheetSubModeFilter !== "all" &&
          resolveVaultWorksheetSubMode(r) !== worksheetSubModeFilter
        ) {
          return false;
        }
        if (termFilter !== "all" && (r.termNumber ?? 1) !== termFilter) return false;
        if (difficultyFilter !== "all" && r.difficultyLevel !== difficultyFilter) return false;
        return true;
      }),
    [records, activeKind, worksheetSubModeFilter, termFilter, difficultyFilter]
  );

  const availableGrades = useMemo(() => {
    const orderMap = new Map<string, number>(
      EGYPTIAN_MATH_GRADES_SSOT.map((g, idx) => [g.nameArabic, idx])
    );
    const unique = [...new Set(kindAndTermFiltered.map((r) => r.gradeAr || "صفوف عامة"))];
    return unique.sort((a, b) => (orderMap.get(a) ?? 99) - (orderMap.get(b) ?? 99));
  }, [kindAndTermFiltered]);

  const effectiveGradeFilter =
    selectedGradeAr === "all" || availableGrades.includes(selectedGradeAr)
      ? selectedGradeAr
      : "all";

  const visibleGrades =
    effectiveGradeFilter === "all" ? availableGrades : [effectiveGradeFilter];

  const visibleItemsCount = useMemo(
    () =>
      effectiveGradeFilter === "all"
        ? kindAndTermFiltered.length
        : kindAndTermFiltered.filter((r) => (r.gradeAr || "صفوف عامة") === effectiveGradeFilter).length,
    [kindAndTermFiltered, effectiveGradeFilter]
  );

  const getDriveWebhookUrl = () =>
    (loadTeacherIdentitySSOT().googleDriveWebhookUrl || process.env.NEXT_PUBLIC_OVERMATH_DRIVE_WEBHOOK_URL || "").trim();

  const handleDelete = (id: string) => {
    const target = records.find((r) => r.id === id);
    if (target?.externalDriveFileId) {
      void deleteFilesFromGoogleDriveBridge(getDriveWebhookUrl(), [target.externalDriveFileId]);
    }
    setRecords(deleteDocumentFromOvermathDriveVault(id));
    if (previewRecord?.id === id) setPreviewRecord(null);
  };

  const handleRename = (id: string, nextTitleAr: string) => {
    const updated = updateVaultRecordFullMetadata(id, { titleAr: nextTitleAr });
    if (!updated) return;
    setRecords((prev) => prev.map((r) => (r.id === id ? updated : r)));
    setPreviewRecord((prev) => (prev?.id === id ? updated : prev));
  };

  const handleConfirmDeleteAll = () => {
    const idsToDeleteInDrive = (effectiveGradeFilter === "all"
      ? kindAndTermFiltered
      : kindAndTermFiltered.filter((r) => (r.gradeAr || "صفوف عامة") === effectiveGradeFilter)
    ).map((r) => r.externalDriveFileId);
    if (idsToDeleteInDrive.some(Boolean)) {
      void deleteFilesFromGoogleDriveBridge(getDriveWebhookUrl(), idsToDeleteInDrive);
    }
    const next = deleteAllDocumentsFromOvermathDriveVault({
      kindGroup: activeKind,
      gradeAr: effectiveGradeFilter,
      termNumber: termFilter,
    });
    setRecords(next);
    setPreviewRecord(null);
    setDeleteAllModalOpen(false);
  };

  const activeKindLabel =
    ARCHIVE_KIND_TABS.find((t) => t.id === activeKind)?.labelAr || "الملفات";
  const deleteAllScopeLabel = [
    activeKindLabel,
    effectiveGradeFilter === "all" ? "كل الصفوف" : effectiveGradeFilter,
    termFilter === "all" ? "كل الترمين" : termFilter === 1 ? "الترم الأول" : "الترم الثاني",
  ].join(" • ");

  return (
    <div className="space-y-3">
      <CloudStorageHealthWarningCard compactWarningOnly />

      <div className="p-3.5 rounded-2xl platform-card flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/45 flex items-center justify-center text-lg shrink-0">
            ☁️
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              خزينة المذكرات والمراجعات وأوراق العمل بالموقع
            </div>
            <p className="text-[11px] font-bold text-[var(--brand-gold)] truncate">
              محفوظة بصيغة خفيفة وتُصيّر أونلاين أو PDF عند الفتح • {records.length} ملف محفوظ
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {visibleItemsCount > 0 && (
            <button
              type="button"
              onClick={() => setDeleteAllModalOpen(true)}
              className="min-h-[40px] px-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300 text-xs font-black cursor-pointer hover:bg-rose-100 transition-colors"
            >
              🗑️ مسح الكل ({visibleItemsCount})
            </button>
          )}
          <Link
            href="/studio"
            className="min-h-[40px] px-3.5 rounded-xl bg-[var(--hero-bg)] text-white text-xs font-black flex items-center gap-1.5"
          >
            <span>⚡</span>
            <span>توليد جديد</span>
          </Link>
        </div>
      </div>

      <SegmentedWorkspaceTabsBar
        tabs={ARCHIVE_KIND_TABS}
        activeTabId={activeKind}
        onSelectTab={(id) => {
          setActiveKind(id as VaultArchiveKindGroup);
          setWorksheetSubModeFilter("all");
          setSelectedGradeAr("all");
        }}
      />

      {activeKind === "worksheet" && (
        <DriveArchiveWorksheetSubmodeFilterPills
          value={worksheetSubModeFilter}
          onChange={setWorksheetSubModeFilter}
        />
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap py-0.5">
        {([
          { id: "all", label: "كل الترمين" },
          { id: 1, label: "الترم ١" },
          { id: 2, label: "الترم ٢" },
        ] as const).map((tf) => (
          <button
            key={String(tf.id)}
            type="button"
            onClick={() => setTermFilter(tf.id)}
            className={`min-h-[36px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${
              termFilter === tf.id
                ? "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)]"
                : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
            }`}
          >
            {tf.label}
          </button>
        ))}

        <span className="text-slate-300 px-1">|</span>
        <span className="text-[11px] font-black text-slate-500 shrink-0">الصف:</span>
        <button
          type="button"
          onClick={() => setSelectedGradeAr("all")}
          className={`min-h-[36px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${
            effectiveGradeFilter === "all"
              ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]"
              : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
          }`}
        >
          كل الصفوف ({kindAndTermFiltered.length})
        </button>
        {availableGrades.map((gradeName) => {
          const count = kindAndTermFiltered.filter(
            (r) => (r.gradeAr || "صفوف عامة") === gradeName
          ).length;
          return (
            <button
              key={gradeName}
              type="button"
              onClick={() => setSelectedGradeAr(gradeName)}
              className={`min-h-[36px] px-3 rounded-xl text-[11px] font-black cursor-pointer shrink-0 ${
                effectiveGradeFilter === gradeName
                  ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]"
                  : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
              }`}
            >
              {gradeName} ({count})
            </button>
          );
        })}
      </div>

      <DriveArchiveDifficultyFilterPills value={difficultyFilter} onChange={setDifficultyFilter} />

      {kindAndTermFiltered.length === 0 ? (
        <CalmEmptyStateCard
          icon="archive"
          titleAr="لا توجد ملفات محفوظة في هذا التبويب بعد"
          hintAr="بعد مراجعة المذكرة أو المراجعة أو ورقة العمل في معاينة الـ PDF والتأكد من خلوها من المشاكل، اضغط «💾 حفظ في الموقع» لتظهر هنا وفي حسابات طلاب الصف."
        />
      ) : (
        <div className="space-y-3">
          {visibleGrades.map((gradeName, idx) => {
            const gradeItems = kindAndTermFiltered.filter(
              (r) => (r.gradeAr || "صفوف عامة") === gradeName
            );
            if (gradeItems.length === 0) return null;
            return (
              <DriveArchiveGradeGroupCard
                key={gradeName}
                gradeNameAr={gradeName}
                items={gradeItems}
                defaultOpen={idx === 0 || visibleGrades.length <= 3}
                onPreviewRecord={setPreviewRecord}
                onDeleteRecord={handleDelete}
                onRenameRecord={handleRename}
              />
            );
          })}
        </div>
      )}

      <DriveArchivePreviewModal
        record={previewRecord}
        onRecordUpdated={(updated) => {
          setPreviewRecord(updated);
          setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        }}
        onClose={() => setPreviewRecord(null)}
      />

      <VaultDoubleConfirmDeleteModal
        isOpen={deleteAllModalOpen}
        targetCount={visibleItemsCount}
        scopeLabelAr={deleteAllScopeLabel}
        onCancel={() => setDeleteAllModalOpen(false)}
        onConfirmFinalDelete={handleConfirmDeleteAll}
      />
    </div>
  );
}
