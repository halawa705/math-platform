"use client";

/**
 * @file modern-editorial-try-yourself-badge.tsx
 * @description شارة «حاول بنفسك [الرقم]:» لكل سؤال تدريبي يطلب من الطالب حله في القالب المدرسي الحديث.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 55 سطراً).
 */

import React from "react";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import { PdfTargetIcon } from "./pdf-inline-vector-badge-icons";

export const MODULE_ID_MODERN_EDITORIAL_TRY_YOURSELF_BADGE =
  "modern_editorial_try_yourself_badge" as const;

export interface ModernEditorialTryYourselfBadgeProps {
  readonly formattedNumber: string;
  readonly palette: PrintThemePaletteTokens;
  readonly isPhotocopy: boolean;
}

export function ModernEditorialTryYourselfBadge({
  formattedNumber,
  palette,
  isPhotocopy,
}: ModernEditorialTryYourselfBadgeProps) {
  const borderColor = isPhotocopy ? "#000000" : palette.primaryHex;
  const textColor = isPhotocopy ? "#000000" : palette.primaryHex;
  const bgColor = isPhotocopy ? "#F1F5F9" : palette.badgeBgHex;

  return (
    <span
      style={{
        backgroundColor: bgColor,
        border: `1.4px solid ${borderColor}`,
        color: textColor,
        borderRadius: "6px",
        padding: "1px 7px",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
      className="shrink-0 select-none whitespace-nowrap inline-flex items-center gap-1 text-[0.78em] font-black leading-[1.25]"
    >
      <PdfTargetIcon className="w-[0.95em] h-[0.95em]" />
      <span>حاول بنفسك {formattedNumber}:</span>
    </span>
  );
}
