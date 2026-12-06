"use client";

/**
 * @file pdf-autofit-candidates-pill-bar.tsx
 * @description شريط كبسولات التبديل الفوري (0ms) بين أفضل 3 تخطيطات محسوبة في بطولة القالب المدرسي الحديث.
 * مصمم mobile-first بشريط تمرير أفقي سلس متوافق مع دستور المنصة (AGENTS.md).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import React from "react";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { EditorialTournamentCandidate } from "@math-pdf-core/pdf-layout-engine/autofit-composite-quality-scorer";

export const MODULE_ID_PDF_AUTOFIT_CANDIDATES_PILL_BAR =
  "pdf_autofit_candidates_pill_bar" as const;

export interface PDFAutoFitCandidatesPillBarProps {
  readonly candidates: readonly EditorialTournamentCandidate[];
  readonly selectedId: string | null;
  readonly onSelect: (id: string) => void;
  readonly numeralMode: NumeralDisplayMode;
}

export function PDFAutoFitCandidatesPillBar({
  candidates,
  selectedId,
  onSelect,
  numeralMode,
}: PDFAutoFitCandidatesPillBarProps) {
  if (candidates.length <= 1) return null;

  return (
    <div
      dir="rtl"
      className="print:hidden w-full max-w-[794px] mb-3 overflow-x-auto no-scrollbar whitespace-nowrap sm:overflow-visible sm:whitespace-normal"
    >
      <div className="inline-flex sm:flex sm:flex-wrap items-center sm:justify-center gap-2 px-1 py-0.5">
        <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 shrink-0">
          خيارات التنسيق المقترحة:
        </span>
        {candidates.map((cand) => {
          const active = cand.id === selectedId;
          const pagesStr = formatNumeralsByModeSSOT(cand.metrics.pagesCount, numeralMode);
          const avgPct = formatNumeralsByModeSSOT(Math.round(cand.metrics.avgFillRatio * 100), numeralMode);
          const fontStr = formatNumeralsByModeSSOT(cand.rung.fontPt, numeralMode);
          return (
            <button
              key={cand.id}
              type="button"
              onClick={() => onSelect(cand.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-full border text-xs font-black transition-all inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                active
                  ? "bg-indigo-600 text-white border-indigo-400 shadow-md"
                  : "bg-white/95 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-indigo-400"
              }`}
            >
              <span>{cand.badgeIcon}</span>
              <span>{cand.labelAr}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                }`}
              >
                {pagesStr} ص • {avgPct}% • {fontStr}pt
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
