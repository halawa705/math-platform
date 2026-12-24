/**
 * @file drive-archive-settings-initializer.ts
 * @description دوال ذرية نقية لتهيئة إعدادات المعاينة للمستندات المحفوظة في الخزينة،
 * واستنتاج فرع الرياضيات، وتحديد استراتيجية حفظ تعديلات الأسئلة (فروق خفيفة أو مصفوفة كاملة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 سطراً).
 */

import {
  DEFAULT_PDF_PRINT_SETTINGS_SSOT,
  loadPersistedPDFPrintSettingsSSOT,
  type DocumentAnswerVisibilityMode,
  type PDFPrintSettingsStateSSOT,
} from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { MATH_BRANCHES_SSOT, type MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { OvermathDriveArchivedRecord } from "./overmath-google-drive-vault";
import {
  computeMinimalQuestionOverridePatches,
  type VaultQuestionOverridePatch,
} from "./vault-raw-reply-rehydrator";

export const MODULE_ID_DRIVE_ARCHIVE_SETTINGS_INITIALIZER =
  "drive_archive_settings_initializer" as const;

export function buildInitialVaultPreviewSettings(
  record: OvermathDriveArchivedRecord,
  defaultAnswerMode?: DocumentAnswerVisibilityMode
): PDFPrintSettingsStateSSOT {
  const saved = record.settings;
  const fallbackWatermarkImage =
    saved?.watermarkMode === "custom_image" && !saved.watermarkImageDataUrl
      ? loadPersistedPDFPrintSettingsSSOT().watermarkImageDataUrl
      : saved?.watermarkImageDataUrl;

  return {
    ...DEFAULT_PDF_PRINT_SETTINGS_SSOT,
    ...(saved ?? {}),
    customDocumentTitle: saved?.customDocumentTitle?.trim() || record.titleAr,
    answerVisibilityMode:
      defaultAnswerMode ?? saved?.answerVisibilityMode ?? "questions_only",
    ...(fallbackWatermarkImage ? { watermarkImageDataUrl: fallbackWatermarkImage } : {}),
  };
}

export function resolveVaultRecordBranchId(
  record: OvermathDriveArchivedRecord
): MathBranchId {
  if (record.rawSourcePayload?.branchId) {
    return record.rawSourcePayload.branchId;
  }
  const cleanName = (record.branchAr || "").replace(/\s+/g, " ").trim();
  const matched = Object.values(MATH_BRANCHES_SSOT).find(
    (b) => b.nameArabic === cleanName || cleanName.includes(b.nameArabic)
  );
  return matched?.id ?? "plane_geometry";
}

export interface VaultQuestionPersistenceResult {
  readonly questionPatchesById?: Readonly<Record<string, VaultQuestionOverridePatch>>;
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly clearRawSourcePayload?: boolean;
}

export function buildVaultQuestionPersistencePatch(params: {
  readonly record: OvermathDriveArchivedRecord;
  readonly rehydratedBaseQuestions: readonly PrintableMathQuestionItem[];
  readonly currentQuestions: readonly PrintableMathQuestionItem[];
}): VaultQuestionPersistenceResult {
  const { record, rehydratedBaseQuestions, currentQuestions } = params;
  if (!record.rawSourcePayload) {
    return { questions: currentQuestions };
  }
  const sameOrderAndIds =
    rehydratedBaseQuestions.length === currentQuestions.length &&
    rehydratedBaseQuestions.every((q, idx) => q.id === currentQuestions[idx]?.id);

  if (sameOrderAndIds) {
    const patches = computeMinimalQuestionOverridePatches(
      rehydratedBaseQuestions,
      currentQuestions
    );
    return { questionPatchesById: patches };
  }

  return {
    questions: currentQuestions,
    questionPatchesById: undefined,
    clearRawSourcePayload: true,
  };
}
