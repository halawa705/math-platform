/**
 * @file teacher-identity-ssot.ts
 * @description المصدر الوحيد للحقيقة (SSOT) القابل للتعديل الحي من صفحة الإعدادات (`/settings`):
 * هوية المعلم المالك، اسم المنصة، اللوجو، الهاتف، التذييل، العلامة المائية، والصفوف المفعّلة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 200 سطر).
 */

import { EGYPTIAN_MATH_GRADES_SSOT, type CurriculumGradeNode } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import { pullTeacherIdentityFromSupabaseCloud, syncTeacherIdentityToSupabaseCloud } from "../supabase/supabase-cloud-sync-ssot";
import { applyPalettePresetSSOT } from "@/core/design-system/platform-palette-preset-ssot";
import {
  IDENTITY_UPDATED_EVENT_NAME,
  TEACHER_SETTINGS_STORAGE_KEY,
  type AcademicTermNumber,
  type OwnerTeacherIdentity,
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  resolveGradeNotebookLmUrlSSOT,
  sanitizeTeacherIdentity,
  loadTeacherIdentitySSOT,
} from "@math-pdf-core/ssot/pdf-teacher-branding-contract";

export {
  IDENTITY_UPDATED_EVENT_NAME,
  type AcademicTermNumber,
  type OwnerTeacherIdentity,
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  resolveGradeNotebookLmUrlSSOT,
  loadTeacherIdentitySSOT,
};

export function saveTeacherIdentitySSOT(updated: OwnerTeacherIdentity): boolean {
  if (typeof window === "undefined") return false;
  const stamped: OwnerTeacherIdentity = sanitizeTeacherIdentity({ ...updated, updatedAtMs: Date.now() });
  let savedLocally = false;
  try {
    window.localStorage.setItem(TEACHER_SETTINGS_STORAGE_KEY, JSON.stringify(stamped));
    savedLocally = true;
  } catch {
    try {
      const fallback: OwnerTeacherIdentity = {
        ...stamped,
        platformLogoUrl: stamped.platformLogoUrl.startsWith("data:") ? "" : stamped.platformLogoUrl,
      };
      window.localStorage.setItem(TEACHER_SETTINGS_STORAGE_KEY, JSON.stringify(fallback));
      savedLocally = true;
    } catch {
      savedLocally = false;
    }
  }
  window.dispatchEvent(new CustomEvent(IDENTITY_UPDATED_EVENT_NAME, { detail: stamped }));
  void syncTeacherIdentityToSupabaseCloud(stamped);
  return savedLocally;
}

export async function refreshTeacherIdentityFromSupabaseSSOT(): Promise<OwnerTeacherIdentity> {
  const local = loadTeacherIdentitySSOT();
  const cloud = await pullTeacherIdentityFromSupabaseCloud();
  if (!cloud) return local;
  const localTime = local.updatedAtMs ?? 0;
  const cloudTime = typeof cloud.updatedAtMs === "number" ? cloud.updatedAtMs : 0;
  if (localTime > 0 && localTime >= cloudTime) return local;
  const merged = sanitizeTeacherIdentity({ ...local, ...cloud });
  if (typeof window !== "undefined") {
    if (merged.platformPalettePreset) {
      applyPalettePresetSSOT(merged.platformPalettePreset);
    }
    try {
      window.localStorage.setItem(TEACHER_SETTINGS_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent(IDENTITY_UPDATED_EVENT_NAME, { detail: merged }));
    } catch {
      // ignore storage write error
    }
  }
  return merged;
}

export function loadEnabledGradesSSOT(): readonly CurriculumGradeNode[] {
  const settings = loadTeacherIdentitySSOT();
  const enabledSet = new Set(settings.enabledGradeIds);
  const filtered = EGYPTIAN_MATH_GRADES_SSOT.filter((g) => enabledSet.has(g.id));
  return filtered.length > 0 ? filtered : EGYPTIAN_MATH_GRADES_SSOT;
}

export function isStealthTeacherTriggerCodeSSOT(rawInput: string): boolean {
  if (!rawInput) return false;
  const trimmed = rawInput.trim().toLowerCase();
  const settings = loadTeacherIdentitySSOT();
  if (settings.customSecretLoginCode && trimmed === settings.customSecretLoginCode.trim().toLowerCase()) return true;
  return settings.stealthTriggerCodes.some((c) => c.toLowerCase() === trimmed);
}

export function getActiveTermNumberSSOT(): AcademicTermNumber {
  return loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1;
}

export function setActiveTermNumberSSOT(termNumber: AcademicTermNumber): boolean {
  const current = loadTeacherIdentitySSOT();
  return saveTeacherIdentitySSOT({
    ...current,
    activeTermNumber: termNumber === 2 ? 2 : 1,
  });
}

export async function copyPromptAndOpenGradeNotebookLmSSOT(
  arg1: string,
  arg2: string,
  options?: { openNotebook?: boolean; termNumber?: AcademicTermNumber }
): Promise<{ copied: boolean; openedUrl: string }> {
  const isArg1Grade = /^(?:prim|prep|sec)-\d$/.test(arg1.trim());
  const gradeId = isArg1Grade ? arg1.trim() : arg2.trim();
  const promptText = isArg1Grade ? arg2 : arg1;
  const settings = loadTeacherIdentitySSOT();
  const targetUrl = resolveGradeNotebookLmUrlSSOT(settings, gradeId, options?.termNumber);

  let copied = false;
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(promptText);
      copied = true;
    } catch {
      copied = false;
    }
  }
  const shouldOpen = options?.openNotebook !== false;
  if (shouldOpen && typeof window !== "undefined") window.open(targetUrl, "_blank", "noopener,noreferrer");
  return { copied, openedUrl: shouldOpen ? targetUrl : "" };
}

export {
  STUDENTS_REGISTRY_UPDATED_EVENT,
  type RegisteredStudentRecordSSOT,
  type RememberedUserSessionSSOT,
  loadRegisteredStudentsSSOT,
  refreshRegisteredStudentsFromSupabaseSSOT,
  saveRememberedSessionSSOT,
  loadRememberedSessionSSOT,
  clearRememberedSessionSSOT,
} from "./teacher-students-session-registry";
