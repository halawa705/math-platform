"use client";

/**
 * @file drive-archive-preview-modal.tsx
 * @description غلاف نافذة معاينة المذكرات والمراجعات والنماذج المحفوظة داخل المنصة:
 * يوجّه الطالب إلى عارض القراءة الكامل النظيف (`DriveArchiveStudentReaderView`)،
 * ويوجّه المعلم إلى استوديو المعاينة والتخصيص الكامل (`DriveArchiveTeacherStudioPreview`)
 * مع ارتفاع ثابت مرن `h-[96dvh]` يضمن تمرير كل صفحات الـ A4 من أولها لآخرها بلا قصّ.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import { useEffect } from "react";
import type { DocumentAnswerVisibilityMode } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import type { OvermathDriveArchivedRecord } from "./overmath-google-drive-vault";
import DriveArchiveStudentReaderView from "./drive-archive-student-reader-view";
import DriveArchiveTeacherStudioPreview from "./drive-archive-teacher-studio-preview";

export const MODULE_ID_DRIVE_ARCHIVE_PREVIEW_MODAL =
  "drive_archive_preview_modal" as const;

export interface DriveArchivePreviewModalProps {
  readonly record: OvermathDriveArchivedRecord | null;
  readonly isStudentView?: boolean;
  readonly defaultAnswerMode?: DocumentAnswerVisibilityMode;
  readonly onRecordUpdated?: (updated: OvermathDriveArchivedRecord) => void;
  readonly onClose: () => void;
}

export default function DriveArchivePreviewModal({
  record,
  isStudentView = false,
  defaultAnswerMode,
  onRecordUpdated,
  onClose,
}: DriveArchivePreviewModalProps) {
  useEffect(() => {
    if (!record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={record.titleAr}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-1.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[96dvh] max-h-[96dvh] flex flex-col rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {isStudentView ? (
          <DriveArchiveStudentReaderView
            record={record}
            defaultAnswerMode={defaultAnswerMode}
            onClose={onClose}
          />
        ) : (
          <DriveArchiveTeacherStudioPreview
            record={record}
            defaultAnswerMode={defaultAnswerMode}
            onRecordUpdated={onRecordUpdated}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
}
