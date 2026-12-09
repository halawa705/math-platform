"use client";

/**
 * @file student-assigned-booklets-tab.tsx
 * @description تبويب المذكرات وأوراق المراجعة المخصصة لصف الطالب (من خزينة المنصة السحابية)،
 * مع فتح المذكرة ومعاينتها وطباعتها مباشرة داخل الموقع دون مغادرة المنصة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { useEffect, useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { loadEnabledGradesSSOT } from "@/core/ssot/teacher-identity-ssot";
import {
  loadOvermathDriveArchive,
  pullVaultArchiveFromSupabaseCloud,
  type OvermathDriveArchivedRecord,
} from "@/features/curriculum-library-hub/overmath-google-drive-vault";
import DriveArchivePreviewModal from "@/features/curriculum-library-hub/drive-archive-preview-modal";
import StudentPublishedRemedialWorksheetsCard from "./student-published-remedial-worksheets-card";

export const MODULE_ID_STUDENT_ASSIGNED_BOOKLETS_TAB =
  "student_assigned_booklets_tab" as const;

export default function StudentAssignedBookletsTab({
  gradeId,
}: {
  readonly gradeId?: string;
}) {
  const [records, setRecords] = useState<readonly OvermathDriveArchivedRecord[]>([]);
  const [previewRecord, setPreviewRecord] = useState<OvermathDriveArchivedRecord | null>(null);

  useEffect(() => {
    const gradeName = loadEnabledGradesSSOT().find((g) => g.id === gradeId)?.nameArabic;
    const filterForStudent = (all: readonly OvermathDriveArchivedRecord[]) =>
      all.filter(
        (r) =>
          r.docKind !== "exam" && (!gradeName || r.gradeAr === gradeName)
      );

    setRecords(filterForStudent(loadOvermathDriveArchive()));
    void pullVaultArchiveFromSupabaseCloud().then((merged) => {
      setRecords(filterForStudent(merged));
    });
  }, [gradeId]);

  return (
    <div className="space-y-4">
      <StudentPublishedRemedialWorksheetsCard gradeId={gradeId} compactIfEmpty />

      {records.length === 0 ? (
        <div className="p-8 rounded-3xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-strong)] text-center space-y-2">
          <div className="w-11 h-11 mx-auto rounded-2xl bg-[var(--bg-surface-muted)] text-[var(--brand-gold)] flex items-center justify-center">
            <PlatformVectorIcon name="book" className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-black text-[var(--text-primary)]">
            لا توجد مذكرات محفوظة لصفك بعد
          </h3>
          <p className="text-xs font-bold text-[var(--text-secondary)]">
            ستظهر المذكرات والمراجعات هنا فور حفظها من المعلم.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {records.map((bk) => (
            <div
              key={bk.id}
              className="p-4 rounded-2xl platform-card flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[var(--brand-gold)]/15 text-[var(--brand-gold)] text-[11px] font-black">
                    {bk.branchAr}
                  </span>
                  <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                    {bk.pagesCount} صفحة
                  </span>
                </div>
                <h4 className="text-sm font-black mt-1.5 text-[var(--text-primary)]">
                  {bk.titleAr}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRecord(bk)}
                className="min-h-[42px] rounded-xl bg-[var(--hero-bg)] hover:opacity-95 text-[var(--hero-fg)] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PlatformVectorIcon name="file" className="w-4 h-4 text-[var(--brand-gold)]" />
                <span>فتح ومعاينة المذكرة</span>
              </button>
            </div>
          ))}
        </div>
      )}

      <DriveArchivePreviewModal
        record={previewRecord}
        onClose={() => setPreviewRecord(null)}
      />
    </div>
  );
}
