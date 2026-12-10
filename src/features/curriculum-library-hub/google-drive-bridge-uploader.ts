/**
 * @file google-drive-bridge-uploader.ts
 * @description مساعد ذري لإرسال المستند بصيغة A4 HTML مستقلة إلى نقطة رفع جوجل درايف (`/api/drive/upload`)
 * داخل مسار مجلدات `منصة الفارس / الترم / النوع / الصف الدراسي`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 55 سطراً).
 */

import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { buildIsolatedA4PrintHtml } from "@/features/pdf-preview-controls/pdf-isolated-print-trigger";
import {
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
}): Promise<{ readonly uploaded: boolean; readonly fileUrl?: string }> {
  if (!params.webhookUrl || !params.innerHtml) return { uploaded: false };
  try {
    const [, termFolderAr, categoryFolderAr, gradeFolderAr] = buildOvermathDriveFolderSegments(
      params.termNumber,
      params.docKind,
      params.gradeDisplay
    );
    const htmlContent = buildIsolatedA4PrintHtml(
      params.innerHtml,
      { ...params.settings, customDocumentTitle: params.titleAr },
      { standaloneForExternalPdf: true }
    );
    const res = await fetch("/api/drive/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        webhookUrl: params.webhookUrl,
        titleAr: params.titleAr,
        termFolderAr,
        categoryFolderAr,
        gradeFolderAr,
        htmlContent,
      }),
    });
    const data = (await res.json()) as { success?: boolean; fileUrl?: string };
    return res.ok && data.success ? { uploaded: true, fileUrl: data.fileUrl } : { uploaded: false };
  } catch {
    return { uploaded: false };
  }
}
