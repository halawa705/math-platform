/**
 * @file google-drive-bridge-uploader.ts
 * @description مساعد ذري للمزامنة الثنائية مع جوجل درايف (`/api/drive/upload`):
 * يرفع/يستبدل ملف الـ PDF داخل `منصة الفارس / الترم / النوع / الصف / الوحدة` ويحذفه عند الإزالة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import type { MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import { buildIsolatedA4PrintHtml } from "@/features/pdf-preview-controls/pdf-isolated-print-trigger";
import {
  buildCanonicalVaultFileTitle,
  buildOvermathDriveFolderSegments,
  type VaultDocumentKind,
} from "./overmath-google-drive-vault";

export async function uploadSheetToGoogleDriveBridge(params: {
  readonly webhookUrl: string;
  readonly innerHtml: string;
  readonly titleAr: string;
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly termNumber: 1 | 2;
  readonly docKind: VaultDocumentKind;
  readonly gradeDisplay: string;
  readonly unitAr?: string;
  readonly difficultyLevel?: MathDifficultyLevel;
  readonly existingFileId?: string;
}): Promise<{ readonly uploaded: boolean; readonly fileId?: string; readonly fileUrl?: string }> {
  if (!params.webhookUrl || !params.innerHtml) return { uploaded: false };
  try {
    const [, termFolderAr, categoryFolderAr, gradeFolderAr, unitFolderAr] = buildOvermathDriveFolderSegments(
      params.termNumber,
      params.docKind,
      params.gradeDisplay,
      params.unitAr
    );
    const canonicalTitle = buildCanonicalVaultFileTitle(
      params.titleAr,
      params.unitAr,
      params.difficultyLevel
    );
    const htmlContent = buildIsolatedA4PrintHtml(
      params.innerHtml,
      { ...params.settings, customDocumentTitle: canonicalTitle },
      { standaloneForExternalPdf: true }
    );
    const res = await fetch("/api/drive/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsert",
        webhookUrl: params.webhookUrl,
        titleAr: canonicalTitle,
        termFolderAr,
        categoryFolderAr,
        gradeFolderAr,
        unitFolderAr,
        existingFileId: params.existingFileId || "",
        htmlContent,
      }),
    });
    const data = (await res.json()) as { success?: boolean; fileId?: string; fileUrl?: string };
    return res.ok && data.success ? { uploaded: true, fileId: data.fileId, fileUrl: data.fileUrl } : { uploaded: false };
  } catch {
    return { uploaded: false };
  }
}

export async function deleteFilesFromGoogleDriveBridge(
  webhookUrl: string,
  fileIds: readonly (string | undefined)[]
): Promise<{ readonly deleted: boolean; readonly deletedCount: number }> {
  const cleanIds = [...new Set(fileIds.map((id) => (id || "").trim()).filter(Boolean))];
  if (!webhookUrl.trim() || cleanIds.length === 0) return { deleted: false, deletedCount: 0 };
  try {
    const res = await fetch("/api/drive/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", webhookUrl: webhookUrl.trim(), fileIds: cleanIds }),
    });
    const data = (await res.json()) as { success?: boolean; deletedCount?: number };
    return res.ok && data.success
      ? { deleted: true, deletedCount: data.deletedCount ?? cleanIds.length }
      : { deleted: false, deletedCount: 0 };
  } catch {
    return { deleted: false, deletedCount: 0 };
  }
}
