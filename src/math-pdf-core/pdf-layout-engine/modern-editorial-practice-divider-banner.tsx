"use client";

/**
 * @file modern-editorial-practice-divider-banner.tsx
 * @description الفاصل البصري وعنوان «تدريبات حاول بنفسك» بين الأمثلة المحلولة وتدريبات الطالب في القالب المدرسي الحديث.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 80 سطراً).
 */

import React from "react";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import { PdfTargetIcon } from "./pdf-inline-vector-badge-icons";

export const MODULE_ID_MODERN_EDITORIAL_PRACTICE_DIVIDER_BANNER =
  "modern_editorial_practice_divider_banner" as const;

export interface ModernEditorialPracticeDividerBannerProps {
  readonly hasPrecedingWorkedExamples: boolean;
  readonly palette: PrintThemePaletteTokens;
}

export function ModernEditorialPracticeDividerBanner({
  hasPrecedingWorkedExamples,
  palette,
}: ModernEditorialPracticeDividerBannerProps) {
  const isPhotocopy = palette.primaryHex === "#000000";
  const dividerLineColor = isPhotocopy ? "#0F172A" : palette.primaryHex;
  const accentColor = isPhotocopy ? "#0F172A" : palette.questionKeywordHex;

  return (
    <div
      style={{
        borderTop: hasPrecedingWorkedExamples ? `2px dashed ${dividerLineColor}` : undefined,
        marginTop: hasPrecedingWorkedExamples ? "4px" : "2px",
        paddingTop: hasPrecedingWorkedExamples ? "5px" : "2px",
        breakInside: "avoid",
        breakAfter: "avoid",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
      className="w-full break-inside-avoid print:break-inside-avoid"
    >
      <div
        style={{
          backgroundColor: isPhotocopy ? "#F1F5F9" : palette.softSurfaceHex,
          border: `1.5px solid ${dividerLineColor}`,
          borderRight: `6px solid ${accentColor}`,
          borderRadius: "6px",
          padding: "3px 10px",
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
        className="w-full flex flex-wrap items-center justify-between gap-2"
      >
        <div
          style={{ color: isPhotocopy ? "#000000" : palette.primaryHex }}
          className="inline-flex items-center gap-1.5 font-black text-[0.95em] tracking-tight"
        >
          <PdfTargetIcon className="w-[1.05em] h-[1.05em]" />
          <span>تدريبات حاول بنفسك</span>
        </div>
        <span
          style={{
            backgroundColor: "#FFFFFF",
            border: `1.2px solid ${accentColor}`,
            color: accentColor,
            borderRadius: "9999px",
            padding: "0px 8px",
          }}
          className="text-[0.75em] font-black shrink-0"
        >
          دورك في الحل
        </span>
      </div>
    </div>
  );
}
