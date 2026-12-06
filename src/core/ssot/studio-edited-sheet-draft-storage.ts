/**
 * @file studio-edited-sheet-draft-storage.ts
 * @description مخزن ذري لحفظ واسترجاع مسودة الأسئلة والنماذج المعدّلة تلقائياً في المتصفح لكل تبويب بالاستوديو،
 * لمنع فقدان تعديلات أو حذوفات المعلم عند تحديث الصفحة أو إغلاق الهاتف.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";
import {
  deleteStudioDraftFromIndexedDb,
  readStudioDraftFromIndexedDb,
  writeStudioDraftToIndexedDb,
} from "./studio-draft-indexeddb-mirror";

export const MODULE_ID_STUDIO_EDITED_SHEET_DRAFT_STORAGE =
  "studio_edited_sheet_draft_storage" as const;

export const CURRENT_ENGINE_HEAL_VERSION = 7 as const;

export interface StudioEditedSheetDraft {
  readonly tabId: string;
  readonly sheetTitle: string;
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
  readonly engineHealVersion?: number;
  readonly savedAtIso: string;
}

const STORAGE_KEY_PREFIX = "math_platform_studio_edited_draft_v1_";
const inMemoryDrafts = new Map<string, string>();
const hasLocalStorage = () => typeof window !== "undefined" && typeof window.localStorage !== "undefined";

function resolveKey(tabId: string): string {
  return `${STORAGE_KEY_PREFIX}${tabId || "default"}`;
}

function parseDraftJson(raw: string | null, tabId: string): StudioEditedSheetDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StudioEditedSheetDraft;
    if (!parsed || typeof parsed !== "object" || parsed.tabId !== tabId) return null;
    const hasQs = Array.isArray(parsed.questions) && parsed.questions.length > 0;
    const hasFs = Array.isArray(parsed.forms) && parsed.forms.length > 0;
    return hasQs || hasFs ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStudioEditedSheetDraft(draft: StudioEditedSheetDraft): void {
  const key = resolveKey(draft.tabId);
  try {
    const serialized = JSON.stringify(draft);
    inMemoryDrafts.set(key, serialized);
    void writeStudioDraftToIndexedDb(key, serialized);
    if (hasLocalStorage()) {
      try {
        window.localStorage.setItem(key, serialized);
      } catch {
        // إذا امتلأت مساحة localStorage نحذف مسودات التبويبات الأخرى الأقدم ونعيد المحاولة للتبويب الحالي
        try {
          for (let i = window.localStorage.length - 1; i >= 0; i--) {
            const k = window.localStorage.key(i);
            if (k && k.startsWith(STORAGE_KEY_PREFIX) && k !== key) {
              window.localStorage.removeItem(k);
            }
          }
          window.localStorage.setItem(key, serialized);
        } catch {
          // تظل النسخة محفوظة بالكامل في IndexedDB والذاكرة
        }
      }
    }
  } catch {
    // تجاهل أخطاء التسلسل غير المتوقعة بأمان
  }
}

export function loadStudioEditedSheetDraft(tabId: string): StudioEditedSheetDraft | null {
  const key = resolveKey(tabId);
  const raw = (hasLocalStorage() ? window.localStorage.getItem(key) : null) ?? inMemoryDrafts.get(key) ?? null;
  return parseDraftJson(raw, tabId);
}

export async function loadStudioEditedSheetDraftAsync(
  tabId: string
): Promise<StudioEditedSheetDraft | null> {
  const syncDraft = loadStudioEditedSheetDraft(tabId);
  const key = resolveKey(tabId);
  const idbRaw = await readStudioDraftFromIndexedDb(key);
  const idbDraft = parseDraftJson(idbRaw, tabId);

  if (!idbDraft) return syncDraft;
  if (!syncDraft) return idbDraft;
  return Date.parse(idbDraft.savedAtIso || "") > Date.parse(syncDraft.savedAtIso || "")
    ? idbDraft
    : syncDraft;
}

export function clearStudioEditedSheetDraft(tabId: string): void {
  const key = resolveKey(tabId);
  inMemoryDrafts.delete(key);
  void deleteStudioDraftFromIndexedDb(key);
  try {
    if (hasLocalStorage()) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}
