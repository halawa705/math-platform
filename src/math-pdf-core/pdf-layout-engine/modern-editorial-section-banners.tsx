"use client";

/**
 * @file modern-editorial-section-banners.tsx
 * @description أشرطة الأقسام الرئيسية والفرعية في القالب المدرسي الحديث (شريط «المقالي» / «اختر» وشريط «السؤال الأول: ...»).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import React from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";

export const MODULE_ID_MODERN_EDITORIAL_SECTION_BANNERS =
  "modern_editorial_section_banners" as const;

export function ModernEditorialSectionRibbonBar({
  titleArabic,
  palette,
}: {
  readonly titleArabic: string;
  readonly palette: PrintThemePaletteTokens;
}) {
  return (
    <div
      style={{
        backgroundColor: palette.primaryHex,
        color: "#FFFFFF",
        borderRadius: "3px",
        padding: "3px 12px",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
      className="w-full text-center font-black text-[1.08em] tracking-tight break-inside-avoid print:break-inside-avoid"
    >
      {titleArabic}
    </div>
  );
}

export function ModernEditorialSubQuestionBanner({
  badgeLabelAr,
  instructionAr,
  palette,
  numeralMode = "western",
  notationLanguage = "english",
}: {
  readonly badgeLabelAr: string;
  readonly instructionAr?: string;
  readonly palette: PrintThemePaletteTokens;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
}) {
  const isPhotocopy = palette.primaryHex === "#000000";
  return (
    <div
      style={{
        background: isPhotocopy ? "#F1F5F9" : palette.solutionStripGradientCss,
        backgroundColor: isPhotocopy ? "#F1F5F9" : palette.softSurfaceHex,
        borderTop: `1px solid ${palette.solutionStripBorderHex}`,
        borderBottom: `1px solid ${palette.solutionStripBorderHex}`,
        borderRight: `9px solid ${palette.solutionStripTextHex}`,
        padding: "2.5px 8px",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
      className="w-full flex flex-wrap items-center gap-2 break-inside-avoid print:break-inside-avoid"
    >
      <span
        style={{
          border: `1.4px solid ${palette.solutionStripTextHex}`,
          color: palette.solutionStripTextHex,
          backgroundColor: "#FFFFFF",
          borderRadius: "9999px",
          padding: "0px 8px",
        }}
        className="text-[0.84em] font-black shrink-0"
      >
        {badgeLabelAr}
      </span>
      {instructionAr && (
        <span
          style={{ color: isPhotocopy ? "#0F172A" : palette.questionKeywordHex }}
          className="editorial-kw-highlight text-[0.88em] font-black"
        >
          <SafeKaTeXBiDiMathRenderer
            text={instructionAr}
            numeralMode={numeralMode}
            notationLanguage={notationLanguage}
            className="!leading-[1.25]"
          />
        </span>
      )}
    </div>
  );
}
