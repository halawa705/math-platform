/**
 * @file vault-worksheet-submode-badge-resolver.ts
 * @description محدّد النمط الفرعي لأوراق العمل داخل الأرشيف المحفوظ وبوابة الطالب:
 * يميّز بين «موسوعة قوانين»، «ورقة عمل علاجية»، و«شرح وتدريب» مع دعم الاستدلال التلقائي للسجلات القديمة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import type { WorksheetSubModeId } from "@/core/ssot/studio-state-persistence-ssot";
import type { OvermathDriveArchivedRecord } from "./overmath-drive-folder-hierarchy";

export const MODULE_ID_VAULT_WORKSHEET_SUBMODE_BADGE_RESOLVER =
  "vault_worksheet_submode_badge_resolver" as const;

export interface WorksheetSubModeBadgeMeta {
  readonly label: string;
  readonly shortLabel: string;
  readonly colorClass: string;
}

export const WORKSHEET_SUBMODE_BADGE_MAP: Readonly<
  Record<WorksheetSubModeId, WorksheetSubModeBadgeMeta>
> = {
  laws_encyclopedia: {
    label: "📐 موسوعة قوانين",
    shortLabel: "موسوعة قوانين",
    colorClass:
      "bg-indigo-50 dark:bg-indigo-950/45 text-indigo-800 dark:text-indigo-200 border-indigo-300/70",
  },
  weakness_remediation: {
    label: "🎯 ورقة عمل علاجية",
    shortLabel: "علاجية",
    colorClass:
      "bg-rose-50 dark:bg-rose-950/45 text-rose-800 dark:text-rose-200 border-rose-300/70",
  },
  concept_and_drills: {
    label: "📘 شرح وتدريب",
    shortLabel: "شرح وتدريب",
    colorClass:
      "bg-emerald-50 dark:bg-emerald-950/45 text-emerald-800 dark:text-emerald-200 border-emerald-300/70",
  },
};

export function resolveVaultWorksheetSubMode(
  record: Pick<
    OvermathDriveArchivedRecord,
    "worksheetSubMode" | "rawSourcePayload" | "titleAr" | "questions"
  >
): WorksheetSubModeId {
  const explicit = record.worksheetSubMode ?? record.rawSourcePayload?.worksheetSubMode;
  if (explicit) return explicit;

  const title = record.titleAr || "";
  if (
    /موسوعة\s*القوانين|قوانين\s*فقط/.test(title) ||
    Boolean(
      record.questions &&
        record.questions.length > 0 &&
        record.questions.every((q) => Boolean(q.isLawsOnlyAnchor))
    )
  ) {
    return "laws_encyclopedia";
  }

  if (/علاجي|مراجعة\s*أخطاء|نقاط\s*الضعف/.test(title)) {
    return "weakness_remediation";
  }

  return "concept_and_drills";
}
