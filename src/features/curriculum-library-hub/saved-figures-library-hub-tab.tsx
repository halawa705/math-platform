"use client";

/**
 * @file saved-figures-library-hub-tab.tsx
 * @description تبويب «مكتبة الرسومات المحفوظة» داخل مركز المكتبة:
 * يتيح للمعلم استعراض جميع رسوماته المعتمدة، البحث والفلترة بالفرع، التكبير، إعادة التسمية، التنزيل كملف SVG نقي، والحذف.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 200 سطراً).
 */

import { useEffect, useMemo, useState } from "react";
import CalmEmptyStateCard from "@/components/global-ui/calm-empty-state-card";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import ExamQuestionFigureZoomModal from "@/features/student-learning-portal/exam-session/exam-question-figure-zoom-modal";
import {
  SAVED_FIGURES_LIBRARY_UPDATED_EVENT,
  deleteFigureFromLibrarySSOT,
  loadSavedFiguresLibrarySSOT,
  pullSavedFiguresLibraryFromCloudSSOT,
  renameFigureInLibrarySSOT,
  type SavedFigureCategoryId,
  type SavedFigureLibraryRecord,
} from "@/core/ssot/saved-figures-library-ssot";

export const MODULE_ID_SAVED_FIGURES_LIBRARY_HUB_TAB =
  "saved_figures_library_hub_tab" as const;

const CATEGORY_META: Record<SavedFigureCategoryId, { readonly labelAr: string; readonly badgeClass: string }> = {
  geometry: { labelAr: "هندسة", badgeClass: "bg-[var(--bg-surface-muted)] text-[var(--brand-primary)] dark:bg-[var(--hero-bg)] " },
  graph: { labelAr: "دوال وإحداثيات", badgeClass: "bg-[var(--bg-surface-muted)] text-[var(--brand-gold)]  " },
  statistics: { labelAr: "إحصاء", badgeClass: "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200" },
  primary: { labelAr: "ابتدائي", badgeClass: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200" },
};

const FILTER_OPTIONS: readonly { readonly id: SavedFigureCategoryId | "all"; readonly labelAr: string }[] = [
  { id: "all", labelAr: "الكل" },
  { id: "geometry", labelAr: "هندسة" },
  { id: "graph", labelAr: "دوال" },
  { id: "statistics", labelAr: "إحصاء" },
  { id: "primary", labelAr: "ابتدائي" },
];

export default function SavedFiguresLibraryHubTab() {
  const [records, setRecords] = useState<readonly SavedFigureLibraryRecord[]>(() =>
    loadSavedFiguresLibrarySSOT()
  );
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<SavedFigureCategoryId | "all">("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [zoomState, setZoomState] = useState<{ readonly svg: string } | null>(null);

  useEffect(() => {
    const syncLocal = () => setRecords(loadSavedFiguresLibrarySSOT());
    syncLocal();
    void pullSavedFiguresLibraryFromCloudSSOT().then(setRecords);
    window.addEventListener(SAVED_FIGURES_LIBRARY_UPDATED_EVENT, syncLocal);
    return () => window.removeEventListener(SAVED_FIGURES_LIBRARY_UPDATED_EVENT, syncLocal);
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return records.filter((r) => {
      if (category !== "all" && r.categoryId !== category) return false;
      if (!term) return true;
      return r.titleAr.toLowerCase().includes(term);
    });
  }, [records, category, search]);

  const handleDownloadSvg = (rec: SavedFigureLibraryRecord) => {
    const svg = renderQuestionFigureSvg(
      { geometryFigure: rec.geometryFigure, graphSpec: rec.graphSpec, rawSvgMarkup: rec.rawSvgMarkup },
      { widthPx: 420, heightPx: 290, backgroundColorHex: "#FFFFFF", strokeColorHex: "#0F172A", numeralMode: "western", notationLanguage: "english" }
    );
    if (!svg || typeof window === "undefined") return;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${rec.titleAr.replace(/[^\w\u0621-\u064A-]+/g, "_")}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmRename = (id: string) => {
    setRecords(renameFigureInLibrarySSOT(id, renameDraft));
    setEditingId(null);
  };

  return (
    <div className="space-y-3">
      <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black text-[var(--brand-primary)]">
            📐 مكتبة الرسومات المعتمدة المحفوظة ({records.length} رسم)
          </span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم الرسم..."
            className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-bold"
          />
          <div className="flex flex-wrap items-center gap-1">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCategory(opt.id)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-black cursor-pointer ${
                  category === opt.id
                    ? "bg-[var(--hero-bg)] text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                }`}
              >
                {opt.labelAr}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <CalmEmptyStateCard
          icon="pen"
          titleAr="لا توجد رسومات محفوظة مطابقة بعد"
          hintAr="افتح أي سؤال في استوديو التوليد واضغط «⭐ حفظ الرسم بالمكتبة» ليظهر هنا جاهزاً لإعادة الاستخدام في أي درس أو اختبار."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((rec) => {
            const cat = CATEGORY_META[rec.categoryId];
            const svg = renderQuestionFigureSvg(
              { geometryFigure: rec.geometryFigure, graphSpec: rec.graphSpec, rawSvgMarkup: rec.rawSvgMarkup },
              { widthPx: 250, heightPx: 165, backgroundColorHex: "#FFFFFF", strokeColorHex: "#0F172A", numeralMode: "western", notationLanguage: "english" }
            );
            const isRenaming = editingId === rec.id;

            return (
              <div key={rec.id} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  {isRenaming ? (
                    <div className="flex-1 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        className="flex-1 min-h-[36px] px-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-[var(--brand-gold)]/45 text-xs font-bold"
                      />
                      <button type="button" onClick={() => handleConfirmRename(rec.id)} className="min-h-[36px] px-2.5 rounded-lg bg-emerald-600 text-white text-xs font-black cursor-pointer">✓</button>
                      <button type="button" onClick={() => setEditingId(null)} className="min-h-[36px] px-2.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-black cursor-pointer">✕</button>
                    </div>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">{rec.titleAr}</div>
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded-lg text-[10px] font-black ${cat.badgeClass}`}>{cat.labelAr}</span>
                    </div>
                  )}
                </div>

                {svg && (
                  <button
                    type="button"
                    onClick={() => setZoomState({ svg })}
                    className="w-full rounded-xl bg-white p-2 border border-slate-200 flex justify-center cursor-pointer hover:border-[var(--brand-gold)]/45 transition"
                  >
                    <div className="max-w-[250px] w-full flex justify-center" dangerouslySetInnerHTML={{ __html: svg }} />
                  </button>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {svg && (
                    <button type="button" onClick={() => setZoomState({ svg })} className="min-h-[36px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black cursor-pointer">🔍 تكبير</button>
                  )}
                  <button
                    type="button"
                    onClick={() => { setEditingId(rec.id); setRenameDraft(rec.titleAr); }}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] text-[var(--brand-primary)] text-xs font-black cursor-pointer"
                  >
                    ✏️ تسمية
                  </button>
                  {svg && (
                    <button type="button" onClick={() => handleDownloadSvg(rec)} className="min-h-[36px] px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 text-xs font-black cursor-pointer">⬇️ SVG</button>
                  )}
                  {rec.rawCardTag && (
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(rec.rawCardTag!);
                        setCopiedId(rec.id);
                        window.setTimeout(() => setCopiedId(null), 1800);
                      }}
                      className="min-h-[36px] px-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 text-xs font-black cursor-pointer"
                    >
                      {copiedId === rec.id ? "✓ نُسخت" : "📋 نسخ البطاقة"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRecords(deleteFigureFromLibrarySSOT(rec.id))}
                    className="min-h-[36px] px-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-black cursor-pointer"
                  >
                    🗑️ حذف
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {zoomState && (
        <ExamQuestionFigureZoomModal
          questionNumber={1}
          modalSvg={zoomState.svg}
          closeLabelAr="✓ إغلاق المعاينة"
          onClose={() => setZoomState(null)}
        />
      )}
    </div>
  );
}
