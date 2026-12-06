"use client";

/**
 * @file pdf-low-occupancy-quick-inspector.tsx
 * @description مدقق ومعالج الامتلاء السريع قبل الطباعة: يعرض الصفحات غير الأخيرة الأقل من ٩٠٪
 * مع أزرار قفز مباشر إليها، واقتراح تحسين فوري بنقرة واحدة من مرشحي البطولة إن وجد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطراً).
 */

import React from "react";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { FlowPage } from "@math-pdf-core/pdf-layout-engine/flow-item-model";
import { auditFlowPages } from "@math-pdf-core/pdf-layout-engine/flow-layout-quality-audit";
import type { EditorialTournamentCandidate } from "@math-pdf-core/pdf-layout-engine/autofit-composite-quality-scorer";

export const MODULE_ID_PDF_LOW_OCCUPANCY_QUICK_INSPECTOR =
  "pdf_low_occupancy_quick_inspector" as const;

export interface PDFLowOccupancyQuickInspectorProps {
  readonly pages: readonly FlowPage[];
  readonly heights: ReadonlyMap<string, number>;
  readonly candidates?: readonly EditorialTournamentCandidate[];
  readonly selectedCandidateId?: string | null;
  readonly onSelectCandidate?: (id: string) => void;
  readonly numeralMode: NumeralDisplayMode;
}

function jumpToPage(pageNumber: number) {
  if (typeof document === "undefined") return;
  document
    .querySelector<HTMLElement>(`[data-pdf-page-number="${pageNumber}"]`)
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function countLowNonLastPages(pages: readonly FlowPage[], heights: ReadonlyMap<string, number>) {
  const rows = auditFlowPages(pages, heights);
  return rows.filter((row, idx) => idx < rows.length - 1 && Math.round(row.rawFillRatio * 100) < 90);
}

export function PDFLowOccupancyQuickInspector({
  pages,
  heights,
  candidates = [],
  selectedCandidateId = null,
  onSelectCandidate,
  numeralMode,
}: PDFLowOccupancyQuickInspectorProps) {
  if (pages.length === 0) return null;

  const lowPages = countLowNonLastPages(pages, heights);
  if (lowPages.length === 0) {
    return (
      <div
        dir="rtl"
        className="print:hidden w-full max-w-[794px] mb-2.5 flex items-center justify-center"
      >
        <span className="px-3 py-1 rounded-full bg-emerald-950/75 border border-emerald-500/40 text-emerald-200 text-[11px] font-black">
          ✨ جاهز للطباعة: جميع الصفحات محققة لامتلاء ≥ {formatNumeralsByModeSSOT(90, numeralMode)}٪
        </span>
      </div>
    );
  }

  const currentMinFill = Math.min(...lowPages.map((p) => p.rawFillRatio));
  const betterCandidate =
    onSelectCandidate && candidates.length > 1
      ? candidates.find((cand) => {
          if (cand.id === selectedCandidateId || cand.metrics.overflowCount > 0) return false;
          const candLow = countLowNonLastPages(cand.pages, cand.heights);
          if (candLow.length < lowPages.length) return true;
          return cand.metrics.minNonLastFillRatio >= currentMinFill + 0.02;
        })
      : undefined;

  return (
    <div
      dir="rtl"
      className="print:hidden w-full max-w-[794px] mb-3 px-3 py-2 rounded-2xl bg-amber-950/60 border border-amber-500/40 text-amber-100 text-[11px] font-bold flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-black text-amber-300">
          صفحات دون {formatNumeralsByModeSSOT(90, numeralMode)}٪:
        </span>
        {lowPages.map((row) => {
          const pct = Math.max(0, Math.round(row.rawFillRatio * 100));
          return (
            <button
              key={row.pageNumber}
              type="button"
              onClick={() => jumpToPage(row.pageNumber)}
              className="min-h-[34px] px-2.5 py-0.5 rounded-full bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-100 font-black cursor-pointer transition-colors"
            >
              ↗ ص {formatNumeralsByModeSSOT(row.pageNumber, numeralMode)} (
              {formatNumeralsByModeSSOT(pct, numeralMode)}٪)
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {betterCandidate && (
          <button
            type="button"
            onClick={() => onSelectCandidate?.(betterCandidate.id)}
            className="min-h-[36px] px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-black cursor-pointer transition-colors shadow-sm"
          >
            ⚡ تحسين الامتلاء فوراً (خط{" "}
            {formatNumeralsByModeSSOT(betterCandidate.rung.fontPt, numeralMode)}pt •{" "}
            {formatNumeralsByModeSSOT(betterCandidate.metrics.pagesCount, numeralMode)} ص)
          </button>
        )}
        <span className="text-[10.5px] text-amber-200/90">
          💡 أضف مسألة قصيرة في نهاية الفكرة لملء الفراغ
        </span>
      </div>
    </div>
  );
}
