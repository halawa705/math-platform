/**
 * @file overmath-google-drive-vault.ts
 * @description محرك خزينة الموقع السحابية (In-Platform Cloud Document Vault):
 * يحفظ المذكرات والمراجعات النهائية والاختبارات المولدة داخل قاعدة بيانات المنصة السحابية (Supabase)
 * والمتصفح مع أسئلتها وإعدادات طباعتها وروابطها الداخلية (`/library?doc=...`) لمعاينتها وطباعتها مباشرة داخل الموقع.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 195 سطراً).
 */

import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import type {
  VaultQuestionOverridePatch,
  VaultRawNotebookSourcePayload,
} from "./vault-raw-reply-rehydrator";

export const MODULE_ID_OVERMATH_GOOGLE_DRIVE_VAULT =
  "overmath_google_drive_vault" as const;

export const OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL =
  "overmath.math@gmail.com" as const;

export type VaultDocumentKind = "booklet" | "monthly_review" | "final_review" | "worksheet" | "exam";

export type VaultArchiveKindGroup = "all" | "booklet" | "reviews" | "worksheet" | "exam";

export interface OvermathDriveArchivedRecord {
  readonly id: string;
  readonly titleAr: string;
  readonly docKind: VaultDocumentKind;
  readonly branchAr: string;
  readonly gradeAr: string;
  readonly gradeId?: string;
  readonly termNumber?: 1 | 2;
  readonly pagesCount: number;
  readonly fontUsed: string;
  readonly driveOwnerEmail: typeof OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL;
  readonly driveFolderPathAr: string;
  readonly syncStatus: "synced_in_drive" | "pending_upload";
  /** الرابط الداخلي للمذكرة داخل الموقع نفسه */
  readonly driveViewUrl: string;
  readonly driveDownloadUrl: string;
  readonly syncedAtIso: string;
  readonly rawSourcePayload?: VaultRawNotebookSourcePayload;
  readonly questionPatchesById?: Readonly<Record<string, VaultQuestionOverridePatch>>;
  readonly externalDriveUrl?: string;
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly settings?: PDFPrintSettingsStateSSOT;
  readonly htmlContent?: string;
}

export function buildOvermathDriveFolderSegments(
  termNumber: 1 | 2 | undefined,
  docKind: VaultDocumentKind,
  gradeAr: string
): readonly [string, string, string, string] {
  const termFolder = termNumber === 2 ? "الترم الثاني" : "الترم الأول";
  const categoryFolder =
    docKind === "booklet"
      ? "المذكرات"
      : docKind === "monthly_review"
        ? "المراجعات الشهرية"
        : docKind === "final_review"
          ? "المراجعات النهائية"
          : docKind === "worksheet"
            ? "أوراق العمل"
            : "الاختبارات والنماذج";
  return ["منصة الفارس", termFolder, categoryFolder, gradeAr?.trim() || "صفوف عامة"];
}

const STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE =
  "math_platform_overmath_drive_archive_v1" as const;

const SUPABASE_VAULT_STATE_ID = "vault_archive_v2" as const;

export const OVERMATH_DRIVE_UPDATED_EVENT =
  "overmath_drive_archive_updated" as const;

function buildSupabaseHeaders(): HeadersInit {
  return {
    apikey: SUPABASE_PUBLIC_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates",
  };
}

/**
 * استرجاع قائمة المذكرات والمراجعات والاختبارات المحفوظة محلياً
 */
export function loadOvermathDriveArchive(): readonly OvermathDriveArchivedRecord[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OvermathDriveArchivedRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * مزامنة سجل الخزينة إلى قاعدة بيانات المنصة السحابية (Supabase)
 */
export async function syncVaultArchiveToSupabaseCloud(
  records: readonly OvermathDriveArchivedRecord[]
): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    // نخزن الأسئلة والإعدادات والبيانات الوصفية دون تكرار htmlContent الثقيل إذا كانت الأسئلة موجودة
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

/**
 * سحب المذكرات والاختبارات المحفوظة من سحابة المنصة (Supabase) ودمجها مع النسخة المحلية
 */
export async function pullVaultArchiveFromSupabaseCloud(): Promise<
  readonly OvermathDriveArchivedRecord[]
> {
  const local = loadOvermathDriveArchive();
  if (typeof window === "undefined") return local;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.${SUPABASE_VAULT_STATE_ID}&select=identity_json`,
      { method: "GET", headers: buildSupabaseHeaders() }
    );
    if (!res.ok) return local;
    const rows = (await res.json()) as Array<{
      identity_json?: { records?: OvermathDriveArchivedRecord[] };
    }>;
    const cloudRecords = rows[0]?.identity_json?.records;
    if (!Array.isArray(cloudRecords)) return local;

    const byId = new Map<string, OvermathDriveArchivedRecord>();
    for (const c of cloudRecords) byId.set(c.id, c);
    for (const l of local) {
      const existing = byId.get(l.id);
      byId.set(l.id, existing ? { ...existing, htmlContent: l.htmlContent ?? existing.htmlContent } : l);
    }
    const merged = [...byId.values()].sort(
      (a, b) => Date.parse(b.syncedAtIso || "") - Date.parse(a.syncedAtIso || "")
    );
    try {
      window.localStorage.setItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE, JSON.stringify(merged));
    } catch {
      // ignore quota limits
    }
    return merged;
  } catch {
    return local;
  }
}

export function matchesVaultKindGroup(
  docKind: VaultDocumentKind,
  group: VaultArchiveKindGroup
): boolean {
  if (group === "all") return true;
  if (group === "reviews") return docKind === "monthly_review" || docKind === "final_review";
  return docKind === group;
}

export function filterVaultDocumentsForStudentGrade(params: {
  readonly records: readonly OvermathDriveArchivedRecord[];
  readonly gradeId?: string;
  readonly gradeNameAr?: string;
  readonly category?: "all" | "booklet" | "reviews" | "worksheet";
  readonly termNumber?: 1 | 2;
}): readonly OvermathDriveArchivedRecord[] {
  const { records, gradeId, gradeNameAr, category = "all", termNumber } = params;
  if (!gradeId && !gradeNameAr) return [];
  return records.filter((r) => {
    if (r.docKind === "exam") return false;
    if (termNumber && (r.termNumber ?? 1) !== termNumber) return false;
    if (category !== "all" && !matchesVaultKindGroup(r.docKind, category)) return false;
    if (r.gradeId && gradeId) return r.gradeId === gradeId;
    if (gradeNameAr) return r.gradeAr === gradeNameAr;
    return false;
  });
}

/**
 * حذف ملف محفوظ من سجل الخزينة المحلية والسحابية
 */
export function deleteDocumentFromOvermathDriveVault(recordId: string): readonly OvermathDriveArchivedRecord[] {
  const next = loadOvermathDriveArchive().filter((r) => r.id !== recordId);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE, JSON.stringify(next));
      window.dispatchEvent(new Event(OVERMATH_DRIVE_UPDATED_EVENT));
    } catch { /* ignore */ }
    void syncVaultArchiveToSupabaseCloud(next);
  }
  return next;
}

/**
 * تحديث أسئلة مستند محفوظ في خزينة الموقع (المتصفح والسحابة) بعد المراجعة والتصحيح المباشر
 */
export function updateDocumentQuestionsInOvermathDriveVault(
  recordId: string,
  nextQuestions: readonly PrintableMathQuestionItem[]
): OvermathDriveArchivedRecord | null {
  const current = loadOvermathDriveArchive();
  let updatedRecord: OvermathDriveArchivedRecord | null = null;
  const next = current.map((r) => {
    if (r.id !== recordId) return r;
    updatedRecord = { ...r, questions: nextQuestions, syncedAtIso: new Date().toISOString() };
    return updatedRecord;
  });
  if (!updatedRecord) return null;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE, JSON.stringify(next));
      window.dispatchEvent(new Event(OVERMATH_DRIVE_UPDATED_EVENT));
    } catch { /* ignore */ }
    void syncVaultArchiveToSupabaseCloud(next);
  }
  return updatedRecord;
}

/**
 * مسح جماعي للمستندات المحفوظة (حسب الفلتر أو الكل) من المتصفح والسحابة
 */
export function deleteAllDocumentsFromOvermathDriveVault(filter?: {
  readonly kindGroup?: VaultArchiveKindGroup;
  readonly gradeAr?: string;
  readonly termNumber?: 1 | 2 | "all";
}): readonly OvermathDriveArchivedRecord[] {
  const current = loadOvermathDriveArchive();
  const hasFilter =
    filter &&
    ((filter.kindGroup && filter.kindGroup !== "all") ||
      (filter.gradeAr && filter.gradeAr !== "all") ||
      (filter.termNumber && filter.termNumber !== "all"));

  const next = hasFilter
    ? current.filter((r) => {
        const matchKind = !filter.kindGroup || matchesVaultKindGroup(r.docKind, filter.kindGroup);
        const matchGrade = !filter.gradeAr || filter.gradeAr === "all" || (r.gradeAr || "صفوف عامة") === filter.gradeAr;
        const matchTerm = !filter.termNumber || filter.termNumber === "all" || (r.termNumber ?? 1) === filter.termNumber;
        return !(matchKind && matchGrade && matchTerm);
      })
    : [];

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE, JSON.stringify(next));
      window.dispatchEvent(new Event(OVERMATH_DRIVE_UPDATED_EVENT));
    } catch { /* ignore */ }
    void syncVaultArchiveToSupabaseCloud(next);
  }
  return next;
}

/**
 * حفظ وثيقة جديدة (مذكرة / مراجعة شهرية أو نهائية / ورقة عمل / اختبار) داخل خزينة الموقع السحابية
 * بصيغة خفيفة (بيانات الأسئلة والإعدادات فقط دون HTML ثقيل عند توفر الأسئلة) لتصييرها عند الفتح
 */
export function updateVaultRecordPatchOrDriveUrl(
  recordId: string,
  patch: {
    readonly questionPatchesById?: Readonly<Record<string, VaultQuestionOverridePatch>>;
    readonly questions?: readonly PrintableMathQuestionItem[];
    readonly externalDriveUrl?: string;
  }
): OvermathDriveArchivedRecord | null {
  const current = loadOvermathDriveArchive();
  let updatedRecord: OvermathDriveArchivedRecord | null = null;
  const next = current.map((r) => {
    if (r.id !== recordId) return r;
    updatedRecord = {
      ...r,
      ...(patch.questionPatchesById !== undefined ? { questionPatchesById: patch.questionPatchesById } : {}),
      ...(patch.questions !== undefined ? { questions: patch.questions } : {}),
      ...(patch.externalDriveUrl !== undefined
        ? { externalDriveUrl: patch.externalDriveUrl, driveViewUrl: patch.externalDriveUrl, syncStatus: "synced_in_drive" as const }
        : {}),
      syncedAtIso: new Date().toISOString(),
    };
    return updatedRecord;
  });
  if (!updatedRecord) return null;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE, JSON.stringify(next));
      window.dispatchEvent(new Event(OVERMATH_DRIVE_UPDATED_EVENT));
    } catch { /* ignore */ }
    void syncVaultArchiveToSupabaseCloud(next);
  }
  return updatedRecord;
}

export function saveDocumentToOvermathDriveVault(input: {
  readonly titleAr: string; readonly docKind: VaultDocumentKind; readonly branchAr: string;
  readonly gradeAr: string; readonly gradeId?: string; readonly termNumber?: 1 | 2;
  readonly pagesCount: number; readonly fontUsed: string;
  readonly rawSourcePayload?: VaultRawNotebookSourcePayload;
  readonly questionPatchesById?: Readonly<Record<string, VaultQuestionOverridePatch>>;
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly settings?: PDFPrintSettingsStateSSOT; readonly htmlContent?: string;
}): OvermathDriveArchivedRecord {
  const folderSegments = buildOvermathDriveFolderSegments(input.termNumber, input.docKind, input.gradeAr);
  const docId = `doc_${Date.now()}`;
  const inSiteLink = `/library?tab=archive&doc=${docId}`;
  const hasRawSource = Boolean(input.rawSourcePayload);
  const hasStructuredQuestions = Boolean(input.questions && input.questions.length > 0);
  const slimSettings = input.settings ? { ...input.settings, watermarkImageDataUrl: undefined } : undefined;

  const newRecord: OvermathDriveArchivedRecord = {
    id: docId, titleAr: input.titleAr, docKind: input.docKind, branchAr: input.branchAr,
    gradeAr: input.gradeAr, gradeId: input.gradeId, termNumber: input.termNumber,
    pagesCount: input.pagesCount, fontUsed: input.fontUsed,
    driveOwnerEmail: OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL,
    driveFolderPathAr: folderSegments.join(" / "),
    syncStatus: "synced_in_drive", driveViewUrl: inSiteLink, driveDownloadUrl: inSiteLink,
    syncedAtIso: new Date().toISOString(),
    rawSourcePayload: input.rawSourcePayload,
    questionPatchesById: input.questionPatchesById,
    questions: hasRawSource ? undefined : input.questions,
    settings: slimSettings,
    htmlContent: hasRawSource || hasStructuredQuestions ? undefined : input.htmlContent,
  };

  if (typeof window !== "undefined") {
    const current = loadOvermathDriveArchive();
    const updated = [newRecord, ...current];
    try {
      window.localStorage.setItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE, JSON.stringify(updated));
    } catch {
      const slimUpdated = [{ ...newRecord, htmlContent: undefined }, ...current.map((r) => ({ ...r, htmlContent: undefined }))];
      try { window.localStorage.setItem(STORAGE_KEY_OVERMATH_DRIVE_ARCHIVE, JSON.stringify(slimUpdated)); } catch { /* ignore */ }
    }
    window.dispatchEvent(new Event(OVERMATH_DRIVE_UPDATED_EVENT));
  }
  return newRecord;
}

export async function saveDocumentToOvermathDriveVaultAsync(
  input: Parameters<typeof saveDocumentToOvermathDriveVault>[0]
): Promise<{ readonly record: OvermathDriveArchivedRecord; readonly cloudSynced: boolean }> {
  const record = saveDocumentToOvermathDriveVault(input);
  const all = loadOvermathDriveArchive();
  const cloudSynced = await syncVaultArchiveToSupabaseCloud(all);
  return { record, cloudSynced };
}
