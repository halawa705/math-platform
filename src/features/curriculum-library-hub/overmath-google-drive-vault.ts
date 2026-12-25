/**
 * @file overmath-google-drive-vault.ts
 * @description محرك خزينة الموقع السحابية (In-Platform Cloud Document Vault):
 * يحفظ المذكرات والمراجعات والاختبارات والنماذج في سحابة المنصة بصيغة خفيفة، مع منع التكرار
 * عبر التحديث في نفس السجل وتمرير معرف ملف Google Drive للحذف والاستبدال الدقيقين.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import type { MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import type { WorksheetSubModeId } from "@/core/ssot/studio-state-persistence-ssot";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import type { VaultQuestionOverridePatch, VaultRawNotebookSourcePayload } from "./vault-raw-reply-rehydrator";
import {
  OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL,
  buildOvermathDriveFolderSegments,
  matchesVaultKindGroup,
  type OvermathDriveArchivedRecord,
  type VaultArchiveKindGroup,
  type VaultDocumentKind,
} from "./overmath-drive-folder-hierarchy";

export {
  DEFAULT_VAULT_UNIT_FOLDER_AR,
  OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL,
  appendDifficultyToDocumentTitle,
  buildCanonicalVaultFileTitle,
  buildOvermathDriveFolderSegments,
  filterVaultDocumentsForStudentGrade,
  matchesVaultKindGroup,
  sanitizeUnitFolderName,
  type OvermathDriveArchivedRecord,
  type VaultArchiveKindGroup,
  type VaultDocumentKind,
} from "./overmath-drive-folder-hierarchy";

export const MODULE_ID_OVERMATH_GOOGLE_DRIVE_VAULT = "overmath_google_drive_vault" as const;
const STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE = "math_platform_overmath_drive_archive_v1" as const;
const SUPABASE_VAULT_STATE_ID = "vault_archive_v2" as const;
export const OVERMATH_DRIVE_UPDATED_EVENT = "overmath_drive_archive_updated" as const;

function buildSupabaseHeaders(): HeadersInit {
  return {
    apikey: SUPABASE_PUBLIC_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates",
  };
}

export function loadOvermathDriveArchive(): readonly OvermathDriveArchivedRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OvermathDriveArchivedRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function syncVaultArchiveToSupabaseCloud(records: readonly OvermathDriveArchivedRecord[]): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const cloudRecords = records.map((r) => ({
      ...r,
      questions: r.rawSourcePayload ? undefined : r.questions,
      htmlContent: r.rawSourcePayload || (r.questions && r.questions.length > 0) ? undefined : r.htmlContent,
    }));
    const res = await fetch(`${SUPABASE_URL}/rest/v1/platform_ssot_state?on_conflict=id`, {
      method: "POST",
      headers: buildSupabaseHeaders(),
      body: JSON.stringify({
        id: SUPABASE_VAULT_STATE_ID,
        identity_json: { records: cloudRecords },
        updated_at: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pullVaultArchiveFromSupabaseCloud(): Promise<readonly OvermathDriveArchivedRecord[]> {
  const local = loadOvermathDriveArchive();
  if (typeof window === "undefined") return local;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.${SUPABASE_VAULT_STATE_ID}&select=identity_json`,
      { method: "GET", headers: buildSupabaseHeaders() }
    );
    if (!res.ok) return local;
    const rows = (await res.json()) as Array<{ identity_json?: { records?: OvermathDriveArchivedRecord[] } }>;
    const cloudRecords = rows[0]?.identity_json?.records;
    if (!Array.isArray(cloudRecords)) return local;

    const localById = new Map(local.map((l) => [l.id, l]));
    const merged = cloudRecords
      .map((c) => {
        const localMatch = localById.get(c.id);
        return localMatch ? { ...c, htmlContent: localMatch.htmlContent ?? c.htmlContent } : c;
      })
      .sort((a, b) => Date.parse(b.syncedAtIso || "") - Date.parse(a.syncedAtIso || ""));
    try { window.localStorage.setItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE, JSON.stringify(merged)); } catch { /* ignore */ }
    return merged;
  } catch {
    return local;
  }
}

function persistLocalVaultArchive(records: readonly OvermathDriveArchivedRecord[], syncToCloud: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE, JSON.stringify(records));
  } catch {
    try {
      const slim = records.map((r) => ({ ...r, htmlContent: undefined }));
      window.localStorage.setItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE, JSON.stringify(slim));
    } catch { /* ignore quota limits */ }
  }
  window.dispatchEvent(new Event(OVERMATH_DRIVE_UPDATED_EVENT));
  if (syncToCloud) void syncVaultArchiveToSupabaseCloud(records);
}

export function deleteDocumentFromOvermathDriveVault(recordId: string): readonly OvermathDriveArchivedRecord[] {
  const next = loadOvermathDriveArchive().filter((r) => r.id !== recordId);
  persistLocalVaultArchive(next, true);
  return next;
}

export function deleteAllDocumentsFromOvermathDriveVault(filter?: {
  readonly kindGroup?: VaultArchiveKindGroup;
  readonly gradeAr?: string;
  readonly termNumber?: 1 | 2 | "all";
}): readonly OvermathDriveArchivedRecord[] {
  const current = loadOvermathDriveArchive();
  const hasFilter = filter && ((filter.kindGroup && filter.kindGroup !== "all") || (filter.gradeAr && filter.gradeAr !== "all") || (filter.termNumber && filter.termNumber !== "all"));
  const next = hasFilter
    ? current.filter((r) => {
        const matchKind = !filter.kindGroup || matchesVaultKindGroup(r.docKind, filter.kindGroup);
        const matchGrade = !filter.gradeAr || filter.gradeAr === "all" || (r.gradeAr || "صفوف عامة") === filter.gradeAr;
        const matchTerm = !filter.termNumber || filter.termNumber === "all" || (r.termNumber ?? 1) === filter.termNumber;
        return !(matchKind && matchGrade && matchTerm);
      })
    : [];
  persistLocalVaultArchive(next, true);
  return next;
}

export interface VaultRecordUpdatePatch {
  readonly titleAr?: string; readonly docKind?: VaultDocumentKind; readonly termNumber?: 1 | 2;
  readonly unitAr?: string; readonly difficultyLevel?: MathDifficultyLevel;
  readonly pagesCount?: number; readonly fontUsed?: string; readonly settings?: PDFPrintSettingsStateSSOT;
  readonly questionPatchesById?: Readonly<Record<string, VaultQuestionOverridePatch>>;
  readonly questions?: readonly PrintableMathQuestionItem[]; readonly clearRawSourcePayload?: boolean;
  readonly externalDriveUrl?: string; readonly externalDriveFileId?: string;
}

export function updateVaultRecordFullMetadata(recordId: string, patch: VaultRecordUpdatePatch): OvermathDriveArchivedRecord | null {
  const current = loadOvermathDriveArchive();
  let updatedRecord: OvermathDriveArchivedRecord | null = null;
  const next = current.map((r) => {
    if (r.id !== recordId) return r;
    const nextTitle = patch.titleAr?.trim() || r.titleAr;
    const nextKind = patch.docKind ?? r.docKind;
    const nextTerm = patch.termNumber ?? r.termNumber;
    const nextUnit = patch.unitAr !== undefined ? patch.unitAr.trim() || undefined : r.unitAr;
    const slimSettings = patch.settings
      ? { ...patch.settings, watermarkImageDataUrl: undefined, customDocumentTitle: nextTitle }
      : r.settings
        ? { ...r.settings, customDocumentTitle: nextTitle }
        : r.settings;
    updatedRecord = {
      ...r,
      titleAr: nextTitle,
      docKind: nextKind,
      termNumber: nextTerm,
      unitAr: nextUnit,
      pagesCount: patch.pagesCount ?? r.pagesCount,
      fontUsed: patch.fontUsed ?? r.fontUsed,
      ...("difficultyLevel" in patch ? { difficultyLevel: patch.difficultyLevel } : {}),
      settings: slimSettings,
      driveFolderPathAr: buildOvermathDriveFolderSegments(nextTerm, nextKind, r.gradeAr, nextUnit).join(" / "),
      ...(patch.clearRawSourcePayload ? { rawSourcePayload: undefined } : {}),
      ...("questionPatchesById" in patch ? { questionPatchesById: patch.questionPatchesById } : {}),
      ...(patch.questions !== undefined ? { questions: patch.questions } : {}),
      ...(patch.externalDriveUrl !== undefined ? { externalDriveUrl: patch.externalDriveUrl, driveViewUrl: patch.externalDriveUrl, syncStatus: "synced_in_drive" as const } : {}),
      ...(patch.externalDriveFileId !== undefined ? { externalDriveFileId: patch.externalDriveFileId } : {}),
      syncedAtIso: new Date().toISOString(),
    };
    return updatedRecord;
  });
  if (!updatedRecord) return null;
  persistLocalVaultArchive(next, true);
  return updatedRecord;
}

export const updateVaultRecordPatchOrDriveUrl = updateVaultRecordFullMetadata;

const normalizeMatchKey = (v?: string): string => (v || "").replace(/\s+/g, " ").trim().toLowerCase();

export function findMatchingOvermathDriveRecord(input: {
  readonly existingRecordId?: string;
  readonly titleAr: string;
  readonly docKind: VaultDocumentKind;
  readonly gradeAr: string;
  readonly termNumber?: 1 | 2;
  readonly difficultyLevel?: MathDifficultyLevel;
}): OvermathDriveArchivedRecord | undefined {
  const current = loadOvermathDriveArchive();
  const normTitle = normalizeMatchKey(input.titleAr);
  const normGrade = normalizeMatchKey(input.gradeAr);
  return (
    (input.existingRecordId ? current.find((r) => r.id === input.existingRecordId) : undefined) ??
    current.find(
      (r) =>
        r.docKind === input.docKind &&
        (r.termNumber ?? 1) === (input.termNumber ?? 1) &&
        (r.difficultyLevel ?? undefined) === (input.difficultyLevel ?? undefined) &&
        normalizeMatchKey(r.gradeAr) === normGrade &&
        normalizeMatchKey(r.titleAr) === normTitle
    )
  );
}

export function saveDocumentToOvermathDriveVault(input: {
  readonly existingRecordId?: string;
  readonly titleAr: string; readonly docKind: VaultDocumentKind; readonly worksheetSubMode?: WorksheetSubModeId; readonly branchAr: string;
  readonly gradeAr: string; readonly gradeId?: string; readonly unitAr?: string; readonly termNumber?: 1 | 2;
  readonly difficultyLevel?: MathDifficultyLevel;
  readonly pagesCount: number; readonly fontUsed: string;
  readonly rawSourcePayload?: VaultRawNotebookSourcePayload;
  readonly questionPatchesById?: Readonly<Record<string, VaultQuestionOverridePatch>>;
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly settings?: PDFPrintSettingsStateSSOT; readonly htmlContent?: string;
}): OvermathDriveArchivedRecord {
  const current = loadOvermathDriveArchive();
  const matched = findMatchingOvermathDriveRecord(input);

  const docId = matched?.id ?? `doc_${Date.now()}`;
  const folderSegments = buildOvermathDriveFolderSegments(input.termNumber, input.docKind, input.gradeAr, input.unitAr);
  const inSiteLink = `/library?tab=archive&doc=${docId}`;
  const hasRawSource = Boolean(input.rawSourcePayload);
  const hasStructuredQuestions = Boolean(input.questions && input.questions.length > 0);
  const slimSettings = input.settings ? { ...input.settings, watermarkImageDataUrl: undefined } : undefined;
  const effectiveSubMode = input.worksheetSubMode ?? input.rawSourcePayload?.worksheetSubMode;

  const newRecord: OvermathDriveArchivedRecord = {
    id: docId, titleAr: input.titleAr, docKind: input.docKind,
    ...(effectiveSubMode ? { worksheetSubMode: effectiveSubMode } : {}),
    branchAr: input.branchAr,
    gradeAr: input.gradeAr, gradeId: input.gradeId, unitAr: input.unitAr?.trim() || undefined, termNumber: input.termNumber,
    ...(input.difficultyLevel ? { difficultyLevel: input.difficultyLevel } : {}),
    pagesCount: input.pagesCount, fontUsed: input.fontUsed,
    driveOwnerEmail: OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL,
    driveFolderPathAr: folderSegments.join(" / "),
    syncStatus: "synced_in_drive",
    driveViewUrl: matched?.externalDriveUrl || inSiteLink,
    driveDownloadUrl: inSiteLink,
    externalDriveUrl: matched?.externalDriveUrl,
    externalDriveFileId: matched?.externalDriveFileId,
    syncedAtIso: new Date().toISOString(),
    rawSourcePayload: input.rawSourcePayload,
    questionPatchesById: input.questionPatchesById,
    questions: hasRawSource ? undefined : input.questions,
    settings: slimSettings,
    htmlContent: hasRawSource || hasStructuredQuestions ? undefined : input.htmlContent,
  };

  persistLocalVaultArchive([newRecord, ...current.filter((r) => r.id !== docId)], false);
  return newRecord;
}

export async function saveDocumentToOvermathDriveVaultAsync(
  input: Parameters<typeof saveDocumentToOvermathDriveVault>[0]
): Promise<{ readonly record: OvermathDriveArchivedRecord; readonly cloudSynced: boolean }> {
  const record = saveDocumentToOvermathDriveVault(input);
  const cloudSynced = await syncVaultArchiveToSupabaseCloud(loadOvermathDriveArchive());
  if (typeof window !== "undefined" && record.gradeId) {
    void fetch("/api/content/notify-published", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "document",
        gradeId: record.gradeId,
        gradeAr: record.gradeAr,
        branchAr: record.branchAr,
        docKind: record.docKind,
        titleAr: record.titleAr,
        lessonTitleAr: record.unitAr || record.titleAr,
        pagesCount: record.pagesCount,
        fontUsed: record.fontUsed,
        driveFileId: record.externalDriveFileId || record.id,
        driveViewUrl: record.driveViewUrl,
        driveDownloadUrl: record.driveDownloadUrl,
        driveFolderPathAr: record.driveFolderPathAr,
      }),
    }).catch(() => undefined);
  }
  return { record, cloudSynced };
}
