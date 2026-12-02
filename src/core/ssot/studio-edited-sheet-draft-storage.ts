/**
 * @file studio-edited-sheet-draft-storage.ts
 * @description مخزن ذري لحفظ واسترجاع مسودة الأسئلة والنماذج المعدّلة تلقائياً في المتصفح لكل تبويب بالاستوديو،
 * لمنع فقدان تعديلات أو حذوفات المعلم عند تحديث الصفحة أو إغلاق الهاتف.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "../pdf-layout-engine/printable-exam-forms-model";

export const MODULE_ID_STUDIO_EDITED_SHEET_DRAFT_STORAGE =
  "studio_edited_sheet_draft_storage" as const;

export interface StudioEditedSheetDraft {
  readonly tabId: string;
  readonly sheetTitle: string;
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
  readonly savedAtIso: string;
}

const STORAGE_KEY_PREFIX = "math_platform_studio_edited_draft_v1_";
const inMemoryDrafts = new Map<string, string>();
const hasLocalStorage = () => typeof window !== "undefined" && typeof window.localStorage !== "undefined";

function resolveKey(tabId: string): string {
  return `${STORAGE_KEY_PREFIX}${tabId || "default"}`;
}

export function saveStudioEditedSheetDraft(draft: StudioEditedSheetDraft): void {
  const key = resolveKey(draft.tabId);
  try {
    const serialized = JSON.stringify(draft);
    inMemoryDrafts.set(key, serialized);
    if (hasLocalStorage()) {
      window.localStorage.setItem(key, serialized);
    }
  } catch {
    // تجاهل أخطاء امتلاء مساحة المتصفح بأمان دون تعطيل واجهة المعلم
  }
}

export function loadStudioEditedSheetDraft(tabId: string): StudioEditedSheetDraft | null {
  const key = resolveKey(tabId);
  try {
    const raw = (hasLocalStorage() ? window.localStorage.getItem(key) : null) ?? inMemoryDrafts.get(key) ?? null;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudioEditedSheetDraft;
    if (!parsed || typeof parsed !== "object" || parsed.tabId !== tabId) return null;
    const hasQs = Array.isArray(parsed.questions) && parsed.questions.length > 0;
    const hasFs = Array.isArray(parsed.forms) && parsed.forms.length > 0;
    return hasQs || hasFs ? parsed : null;
  } catch {
    return null;
  }
}

export function clearStudioEditedSheetDraft(tabId: string): void {
  const key = resolveKey(tabId);
  inMemoryDrafts.delete(key);
  try {
    if (hasLocalStorage()) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}
