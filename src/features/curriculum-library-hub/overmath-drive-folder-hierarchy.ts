/**
 * @file overmath-drive-folder-hierarchy.ts
 * @description التعريفات الذرية وباني مسارات المجلدات الهرمية في Google Drive وخزينة الموقع:
 * `منصة الفارس / الترم / النوع / الصف الدراسي / الوحدة` مع تسمية الملف بالوحدة وفلترة الطالب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 سطراً).
 */

import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import {
  getMathDifficultyLabelArSSOT,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import type { WorksheetSubModeId } from "@/core/ssot/studio-state-persistence-ssot";
import type {
  VaultQuestionOverridePatch,
  VaultRawNotebookSourcePayload,
} from "./vault-raw-reply-rehydrator";

export const OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL = "overmath.math@gmail.com" as const;

export type VaultDocumentKind =
  | "booklet"
  | "monthly_review"
  | "final_review"
  | "worksheet"
  | "exam"
  | "exam_forms";

export type VaultArchiveKindGroup =
  | "all"
  | "booklet"
  | "reviews"
  | "worksheet"
  | "exam"
  | "exam_forms";

export interface OvermathDriveArchivedRecord {
  readonly id: string;
  readonly titleAr: string;
  readonly docKind: VaultDocumentKind;
  readonly worksheetSubMode?: WorksheetSubModeId;
  readonly branchAr: string;
  readonly gradeAr: string;
  readonly gradeId?: string;
  readonly unitAr?: string;
  readonly termNumber?: 1 | 2;
  readonly difficultyLevel?: MathDifficultyLevel;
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
  readonly externalDriveFileId?: string;
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly settings?: PDFPrintSettingsStateSSOT;
  readonly htmlContent?: string;
}

export const DEFAULT_VAULT_UNIT_FOLDER_AR = "عام - كل الوحدات" as const;

const DOC_KIND_DRIVE_FOLDER_MAP: Record<VaultDocumentKind, string> = {
  booklet: "المذكرات",
  monthly_review: "المراجعات الشهرية",
  final_review: "المراجعات النهائية",
  worksheet: "أوراق العمل",
  exam: "الاختبارات",
  exam_forms: "النماذج الامتحانية",
};

export function sanitizeUnitFolderName(unitAr?: string): string {
  const clean = (unitAr || "").replace(/\s+/g, " ").trim();
  if (!clean) return DEFAULT_VAULT_UNIT_FOLDER_AR;
  return clean.slice(0, 80);
}

export function buildOvermathDriveFolderSegments(
  termNumber: 1 | 2 | undefined,
  docKind: VaultDocumentKind,
  gradeAr: string,
  unitAr?: string
): readonly [string, string, string, string, string] {
  const termFolder = termNumber === 2 ? "الترم الثاني" : "الترم الأول";
  const categoryFolder = DOC_KIND_DRIVE_FOLDER_MAP[docKind] ?? "المذكرات";
  const gradeFolder = gradeAr?.trim() || "صفوف عامة";
  const unitFolder = sanitizeUnitFolderName(unitAr);
  return ["منصة الفارس", termFolder, categoryFolder, gradeFolder, unitFolder];
}

export function appendDifficultyToDocumentTitle(
  titleAr: string,
  difficultyLevel?: MathDifficultyLevel
): string {
  const baseTitle = (titleAr || "مستند رياضيات").replace(/\s+/g, " ").trim();
  if (!difficultyLevel) return baseTitle;
  const label = getMathDifficultyLabelArSSOT(difficultyLevel);
  if (
    baseTitle.includes("مستوى:") ||
    baseTitle.includes(`[${label}]`) ||
    baseTitle.includes(`(${label})`)
  ) {
    return baseTitle;
  }
  return `${baseTitle} — [مستوى: ${label}]`;
}

export function buildCanonicalVaultFileTitle(
  titleAr: string,
  unitAr?: string,
  difficultyLevel?: MathDifficultyLevel
): string {
  const baseTitle = (titleAr || "مستند رياضيات").replace(/\s+/g, " ").trim();
  const unitClean = (unitAr || "").replace(/\s+/g, " ").trim();
  let withUnit = baseTitle;
  if (unitClean && unitClean !== DEFAULT_VAULT_UNIT_FOLDER_AR) {
    const compactBase = baseTitle.replace(/[\[\]()—–\-\s]/g, "");
    const compactUnit = unitClean.replace(/[\[\]()—–\-\s]/g, "");
    if (!compactUnit || !compactBase.includes(compactUnit)) {
      withUnit = `${baseTitle} — [${unitClean}]`;
    }
  }
  return appendDifficultyToDocumentTitle(withUnit, difficultyLevel);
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
  readonly category?: "all" | "booklet" | "reviews" | "worksheet" | "laws_encyclopedia";
  readonly termNumber?: 1 | 2;
}): readonly OvermathDriveArchivedRecord[] {
  const { records, gradeId, gradeNameAr, category = "all", termNumber } = params;
  if (!gradeId && !gradeNameAr) return [];
  return records.filter((r) => {
    if (r.docKind === "exam" || r.docKind === "exam_forms") return false;
    if (termNumber && (r.termNumber ?? 1) !== termNumber) return false;
    if (category === "laws_encyclopedia") {
      if (r.docKind !== "worksheet") return false;
      const mode = r.worksheetSubMode ?? r.rawSourcePayload?.worksheetSubMode;
      const isLaws =
        mode === "laws_encyclopedia" ||
        (mode === undefined &&
          (/موسوعة\s*القوانين|قوانين\s*فقط/.test(r.titleAr) ||
            Boolean(r.questions && r.questions.length > 0 && r.questions.every((q) => q.isLawsOnlyAnchor))));
      if (!isLaws) return false;
    } else if (category !== "all" && !matchesVaultKindGroup(r.docKind, category)) {
      return false;
    }
    if (r.gradeId && gradeId) return r.gradeId === gradeId;
    return gradeNameAr ? r.gradeAr === gradeNameAr : false;
  });
}
