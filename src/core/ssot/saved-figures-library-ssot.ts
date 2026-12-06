/**
 * @file saved-figures-library-ssot.ts
 * @description السجل الموحد لمكتبة الرسومات المعتمدة المحفوظة (Saved Figures Library SSOT):
 * يحفظ الأشكال الهندسية، الدوال، الإحصاء، ونماذج الابتدائي محلياً وفي السحابة (Supabase) لإعادة استخدامها بضغطة زر.
 * @invariant ملف SSOT ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "@math-pdf-core/ssot/geometry-archetype-ssot";
import type { CartesianGraphSpec } from "@math-pdf-core/ssot/cartesian-graph-spec-ssot";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "../supabase/supabase-config-ssot";

export const MODULE_ID_SAVED_FIGURES_LIBRARY_SSOT =
  "saved_figures_library_ssot" as const;

export type SavedFigureCategoryId = "geometry" | "graph" | "statistics" | "primary";

export interface SavedFigureLibraryRecord {
  readonly id: string;
  readonly titleAr: string;
  readonly categoryId: SavedFigureCategoryId;
  readonly geometryFigure?: CanonicalGeometryFigureIR;
  readonly graphSpec?: CartesianGraphSpec;
  readonly rawSvgMarkup?: string;
  readonly rawCardTag?: string;
  readonly savedAtIso: string;
}

const STORAGE_KEY = "math_platform_saved_figures_library_v1";
const CLOUD_ROW_ID = "saved_figures_library_v1";
export const SAVED_FIGURES_LIBRARY_UPDATED_EVENT = "math_platform_saved_figures_updated";

let inMemoryLibrary: readonly SavedFigureLibraryRecord[] = [];
const hasLocalStorage = () =>
  typeof window !== "undefined" && typeof window.localStorage !== "undefined";

function buildHeaders(): HeadersInit {
  return {
    apikey: SUPABASE_PUBLIC_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates",
  };
}

export function detectSavedFigureCategory(payload: {
  readonly geometryFigure?: CanonicalGeometryFigureIR;
  readonly graphSpec?: CartesianGraphSpec;
  readonly rawSvgMarkup?: string;
  readonly rawCardTag?: string;
}): SavedFigureCategoryId {
  if (payload.graphSpec) return "graph";
  const fam = payload.geometryFigure?.familyId;
  if (fam === "statistics_family") return "statistics";
  if (fam === "primary_visual_models_family") return "primary";
  if (fam === "analytic_coordinate_family") return "graph";
  if (
    payload.rawCardTag &&
    /(?:bar_model|analog_clock|fraction_model|area_grid|number_sets_venn|balance_scale|value_table|factor_tree|place_value_table|decimal_grid|dot_array|midpoint_rounding|elapsed_time_line|area_model|partial_quotients|protractor_angle|ruler_measurement|solid_net)/i.test(
      payload.rawCardTag
    )
  ) {
    return "primary";
  }
  if (payload.geometryFigure) return "geometry";
  if (payload.rawSvgMarkup && /صندوق|تكرار|قطاع|أعمدة|ساق|نقاط/i.test(payload.rawSvgMarkup)) {
    return "statistics";
  }
  return "geometry";
}

function persistLocal(records: readonly SavedFigureLibraryRecord[]): void {
  inMemoryLibrary = records;
  try {
    if (hasLocalStorage()) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      window.dispatchEvent(new Event(SAVED_FIGURES_LIBRARY_UPDATED_EVENT));
    }
  } catch {
    // تجاهل أخطاء امتلاء التخزين المحلي بأمان
  }
}

async function pushToCloud(records: readonly SavedFigureLibraryRecord[]): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/platform_ssot_state?on_conflict=id`, {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({
        id: CLOUD_ROW_ID,
        identity_json: { records },
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {
    // استمرار العمل دون تعطيل الواجهة عند غياب الاتصال
  }
}

export function loadSavedFiguresLibrarySSOT(): readonly SavedFigureLibraryRecord[] {
  try {
    const raw = hasLocalStorage() ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        inMemoryLibrary = parsed as SavedFigureLibraryRecord[];
        return inMemoryLibrary;
      }
    }
  } catch {
    // الرجوع إلى النسخة في الذاكرة
  }
  return inMemoryLibrary;
}

export function saveFigureToLibrarySSOT(input: {
  readonly titleAr: string;
  readonly categoryId?: SavedFigureCategoryId;
  readonly geometryFigure?: CanonicalGeometryFigureIR;
  readonly graphSpec?: CartesianGraphSpec;
  readonly rawSvgMarkup?: string;
  readonly rawCardTag?: string;
}): SavedFigureLibraryRecord {
  const existing = loadSavedFiguresLibrarySSOT();
  const record: SavedFigureLibraryRecord = {
    id: `fig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    titleAr: input.titleAr.trim() || "رسم رياضي معتمد",
    categoryId: input.categoryId ?? detectSavedFigureCategory(input),
    geometryFigure: input.geometryFigure,
    graphSpec: input.graphSpec,
    rawSvgMarkup: input.rawSvgMarkup,
    rawCardTag: input.rawCardTag?.trim() || undefined,
    savedAtIso: new Date().toISOString(),
  };
  const next = [record, ...existing].slice(0, 80);
  persistLocal(next);
  void pushToCloud(next);
  return record;
}

export function deleteFigureFromLibrarySSOT(id: string): readonly SavedFigureLibraryRecord[] {
  const next = loadSavedFiguresLibrarySSOT().filter((r) => r.id !== id);
  persistLocal(next);
  void pushToCloud(next);
  return next;
}

export function renameFigureInLibrarySSOT(
  id: string,
  nextTitleAr: string
): readonly SavedFigureLibraryRecord[] {
  const cleanTitle = nextTitleAr.trim();
  if (!cleanTitle) return loadSavedFiguresLibrarySSOT();
  const next = loadSavedFiguresLibrarySSOT().map((r) =>
    r.id === id ? { ...r, titleAr: cleanTitle } : r
  );
  persistLocal(next);
  void pushToCloud(next);
  return next;
}

export async function pullSavedFiguresLibraryFromCloudSSOT(): Promise<readonly SavedFigureLibraryRecord[]> {
  if (typeof window === "undefined") return loadSavedFiguresLibrarySSOT();
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.${CLOUD_ROW_ID}&select=identity_json`,
      { method: "GET", headers: buildHeaders() }
    );
    if (!res.ok) return loadSavedFiguresLibrarySSOT();
    const rows = (await res.json()) as Array<{
      identity_json?: { records?: SavedFigureLibraryRecord[] };
    }>;
    const cloud = rows[0]?.identity_json?.records;
    if (Array.isArray(cloud) && cloud.length > 0) {
      persistLocal(cloud);
      return cloud;
    }
  } catch {
    // استخدام المخزون المحلي عند تعذر السحابة
  }
  return loadSavedFiguresLibrarySSOT();
}
