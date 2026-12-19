"use client";

/**
 * @file use-preview-document-vault-saved-state.ts
 * @description خطاف ذري يتحقق من وجود المذكرة أو المراجعة المعروضة حالياً داخل خزينة الموقع
 * ويستمع لأحداث تحديث الخزينة والتخزين المحلي ليُبقي علامة الصح (✓) دقيقة ومستمرة بعد إعادة التحميل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 60 سطراً).
 */

import { useEffect, useState } from "react";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import {
  OVERMATH_DRIVE_UPDATED_EVENT,
  findMatchingOvermathDriveRecord,
  type VaultDocumentKind,
} from "@/features/curriculum-library-hub/overmath-google-drive-vault";
import type { MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";

export const MODULE_ID_USE_PREVIEW_DOCUMENT_VAULT_SAVED_STATE =
  "use_preview_document_vault_saved_state" as const;

export function usePreviewDocumentVaultSavedState(params: {
  readonly titleAr: string;
  readonly docKind: VaultDocumentKind;
  readonly gradeAr: string;
  readonly difficultyLevel?: MathDifficultyLevel;
}): boolean {
  const { titleAr, docKind, gradeAr, difficultyLevel } = params;
  const [isAlreadySaved, setIsAlreadySaved] = useState<boolean>(false);

  useEffect(() => {
    const checkSaved = () => {
      const activeTerm = loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1;
      const matched = findMatchingOvermathDriveRecord({
        titleAr,
        docKind,
        gradeAr,
        termNumber: activeTerm,
        difficultyLevel,
      });
      setIsAlreadySaved(Boolean(matched));
    };

    checkSaved();
    window.addEventListener(OVERMATH_DRIVE_UPDATED_EVENT, checkSaved);
    window.addEventListener("storage", checkSaved);
    return () => {
      window.removeEventListener(OVERMATH_DRIVE_UPDATED_EVENT, checkSaved);
      window.removeEventListener("storage", checkSaved);
    };
  }, [titleAr, docKind, gradeAr, difficultyLevel]);

  return isAlreadySaved;
}
