"use client";

/**
 * @file studio-saved-figures-library-drawer.tsx
 * @description مكتبة الرسومات المعتمدة المحفوظة: تحفظ أي رسم ممتاز من السؤال الحالي بضغطة زر،
 * وتتيح البحث واستعراض الرسوم المحفوظة وإدراج أي منها في أي سؤال آخر.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 190 سطراً).
 */

import { useEffect, useMemo, useState } from "react";
import type { CanonicalGeometryFigureIR } from "@math-pdf-core/ssot/geometry-archetype-ssot";
import type { CartesianGraphSpec } from "@math-pdf-core/ssot/cartesian-graph-spec-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import {
  SAVED_FIGURES_LIBRARY_UPDATED_EVENT,
  deleteFigureFromLibrarySSOT,
  loadSavedFiguresLibrarySSOT,
  pullSavedFiguresLibraryFromCloudSSOT,
  saveFigureToLibrarySSOT,
  type SavedFigureCategoryId,
  type SavedFigureLibraryRecord,
} from "@/core/ssot/saved-figures-library-ssot";

export const MODULE_ID_STUDIO_SAVED_FIGURES_LIBRARY_DRAWER =
  "studio_saved_figures_library_drawer" as const;

export interface StudioSavedFiguresLibraryDrawerProps {
  readonly currentFigurePayload?: {
    readonly geometryFigure?: CanonicalGeometryFigureIR;
    readonly graphSpec?: CartesianGraphSpec;
    readonly rawSvgMarkup?: string;
    readonly rawCardTag?: string;
    readonly defaultTitleAr?: string;
  };
  readonly isLocked?: boolean;
  readonly insertButtonLabelAr?: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly onInsertFigure: (record: SavedFigureLibraryRecord) => void;
}

const CATEGORY_TABS: readonly { readonly id: SavedFigureCategoryId | "all"; readonly labelAr: string }[] = [
  { id: "all", labelAr: "الكل" },
  { id: "geometry", labelAr: "هندسة" },
  { id: "graph", labelAr: "دوال" },
  { id: "statistics", labelAr: "إحصاء" },
  { id: "primary", labelAr: "ابتدائي" },
];

export default function StudioSavedFiguresLibraryDrawer({
  currentFigurePayload,
  isLocked = false,
  insertButtonLabelAr = "✓ إدراج بالسؤال",
  numeralMode,
  notationLanguage,
  onInsertFigure,
}: StudioSavedFiguresLibraryDrawerProps) {
  const [records, setRecords] = useState<readonly SavedFigureLibraryRecord[]>(() =>
    loadSavedFiguresLibrarySSOT()
  );
  const [isOpen, setIsOpen] = useState(false);
  const [isSaveOpen, setIsSaveOpen] = useState(false);
  const [titleDraft, setTitleDraft] = useState(currentFigurePayload?.defaultTitleAr || "");
  const [saveDoneMsg, setSaveDoneMsg] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<SavedFigureCategoryId | "all">("all");

  const hasCurrentFigure = Boolean(
    currentFigurePayload?.geometryFigure ||
      currentFigurePayload?.graphSpec ||
      currentFigurePayload?.rawSvgMarkup
  );

  useEffect(() => {
    const sync = () => setRecords(loadSavedFiguresLibrarySSOT());
    window.addEventListener(SAVED_FIGURES_LIBRARY_UPDATED_EVENT, sync);
    return () => window.removeEventListener(SAVED_FIGURES_LIBRARY_UPDATED_EVENT, sync);
  }, []);

  useEffect(() => {
    if (isOpen) {
      void pullSavedFiguresLibraryFromCloudSSOT().then(setRecords);
    }
  }, [isOpen]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return records.filter((r) => {
      if (category !== "all" && r.categoryId !== category) return false;
      if (!term) return true;
      return r.titleAr.toLowerCase().includes(term);
    });
  }, [records, category, search]);

  const handleSaveCurrent = () => {
    if (!hasCurrentFigure || !currentFigurePayload) return;
    saveFigureToLibrarySSOT({
      titleAr: titleDraft.trim() || currentFigurePayload.defaultTitleAr || "رسم رياضي معتمد",
      geometryFigure: currentFigurePayload.geometryFigure,
      graphSpec: currentFigurePayload.graphSpec,
      rawSvgMarkup: currentFigurePayload.rawSvgMarkup,
      rawCardTag: currentFigurePayload.rawCardTag,
    });
    setRecords(loadSavedFiguresLibrarySSOT());
    setIsSaveOpen(false);
    setSaveDoneMsg("✓ تم حفظ الرسم في المكتبة");
    window.setTimeout(() => setSaveDoneMsg(null), 3000);
  };

  return (
    <div className="space-y-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
      <div className="flex flex-wrap items-center gap-1.5">
        {hasCurrentFigure && (
          <button
            type="button"
            onClick={() => {
              setTitleDraft(currentFigurePayload?.defaultTitleAr || "");
              setIsSaveOpen((v) => !v);
            }}
            className="min-h-[36px] px-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-200 text-[11px] font-black cursor-pointer"
          >
            ⭐ حفظ الرسم بالمكتبة
          </button>
        )}
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className="min-h-[36px] px-3 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] border border-[var(--brand-gold)]/45 text-[var(--brand-primary)] text-[11px] font-black cursor-pointer"
        >
          📚 مكتبة الرسومات المحفوظة ({records.length})
        </button>
        {saveDoneMsg && (
          <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-300">{saveDoneMsg}</span>
        )}
      </div>

      {isSaveOpen && hasCurrentFigure && (
        <div className="p-2 rounded-xl bg-amber-50/70 dark:bg-slate-900 border border-amber-200 dark:border-slate-700 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            placeholder="اسم واضح للرسم (مثال: مثلث قائم 6-8-10)"
            className="flex-1 min-w-[180px] min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold"
          />
          <button
            type="button"
            onClick={handleSaveCurrent}
            className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-black cursor-pointer"
          >
            ✓ تأكيد الحفظ
          </button>
        </div>
      )}

      {isOpen && (
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
          <div className="flex flex-col sm:flex-row gap-1.5">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الرسم..."
              className="flex-1 min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold"
            />
            <div className="flex flex-wrap gap-1">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[10px] font-black cursor-pointer ${
                    category === tab.id ? "bg-[var(--hero-bg)] text-white" : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {tab.labelAr}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="text-[11px] font-bold text-slate-500 text-center py-3">
              لا توجد رسومات محفوظة بعد — احفظ أي رسم متقن بالضغط على «⭐ حفظ الرسم بالمكتبة».
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[280px] overflow-y-auto">
              {filtered.map((rec) => {
                const thumbSvg = renderQuestionFigureSvg(
                  { geometryFigure: rec.geometryFigure, graphSpec: rec.graphSpec, rawSvgMarkup: rec.rawSvgMarkup },
                  { widthPx: 180, heightPx: 120, backgroundColorHex: "#FFFFFF", strokeColorHex: "#0F172A", numeralMode, notationLanguage }
                );
                return (
                  <div key={rec.id} className="p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <div className="text-[11px] font-black text-slate-900 dark:text-slate-100 truncate">{rec.titleAr}</div>
                    {thumbSvg && (
                      <div className="rounded-lg bg-white p-1 border border-slate-100 flex justify-center" dangerouslySetInnerHTML={{ __html: thumbSvg }} />
                    )}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => {
                          onInsertFigure(rec);
                          setIsOpen(false);
                        }}
                        className="flex-1 min-h-[34px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-40"
                      >
                        {insertButtonLabelAr}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecords(deleteFigureFromLibrarySSOT(rec.id))}
                        className="min-h-[34px] px-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[11px] font-black cursor-pointer"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
