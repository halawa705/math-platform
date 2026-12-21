"use client";

/**
 * @file modern-editorial-three-subitems-block.tsx
 * @description مصيّر ذري لسؤال المقال الواحد ذي الـ 3 فروع القصيرة المتجاورة في القالب المدرسي الحديث (مطابق لسؤال 51 في الدحيح):
 * يعرض رأس السؤال بعرض كامل في الأعلى، وتحته الفروع الثلاثة مرقمة بشارات مربعة في 3 أعمدة متوازية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 80 سطراً).
 */

import React from "react";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import type { ExtractedInlineThreeSubItems } from "./modern-editorial-adaptive-columns-solver";
import {
  ModernEditorialDoubleRingNumberBadge,
  renderEditorialHighlightedPrompt,
} from "./modern-editorial-mcq-row";
import { ModernEditorialTryYourselfBadge } from "./modern-editorial-try-yourself-badge";

export const MODULE_ID_MODERN_EDITORIAL_THREE_SUBITEMS_BLOCK =
  "modern_editorial_three_subitems_block" as const;

export function ModernEditorialThreeSubItemsBlock({
  formattedNum,
  extracted,
  numeralMode,
  notationLanguage,
  palette,
  isPhotocopy,
  boldProseText,
  isPracticeDrill = false,
}: {
  readonly formattedNum: string;
  readonly extracted: ExtractedInlineThreeSubItems;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly palette: PrintThemePaletteTokens;
  readonly isPhotocopy: boolean;
  readonly boldProseText?: boolean;
  readonly isPracticeDrill?: boolean;
}) {
  const hasLongSubItem = extracted.subItemsAr.some(
    (s) => s.replace(/\$|\\[a-zA-Z]+|[{}]/g, "").trim().length > 22
  );
  return (
    <div className="space-y-1 w-full">
      <div className="flex items-start gap-1.5 w-full min-w-0">
        {isPracticeDrill ? (
          <ModernEditorialTryYourselfBadge
            formattedNumber={formattedNum}
            palette={palette}
            isPhotocopy={isPhotocopy}
          />
        ) : (
          <ModernEditorialDoubleRingNumberBadge
            formattedNumber={formattedNum}
            primaryHex={palette.primaryHex}
          />
        )}
        <div
          className={`flex-1 min-w-0 text-[0.94em] text-slate-950 break-words leading-[1.38] ${
            boldProseText ? "font-extrabold" : "font-bold"
          }`}
        >
          {renderEditorialHighlightedPrompt(
            extracted.stemPromptAr,
            numeralMode,
            notationLanguage,
            palette,
            isPhotocopy
          )}
        </div>
      </div>
      <div
        style={
          hasLongSubItem
            ? { display: "flex", flexWrap: "wrap", rowGap: "4px", columnGap: "16px" }
            : { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }
        }
        className="gap-x-3 pr-6 w-full items-center"
      >
        {extracted.subItemsAr.map((subTxt, sIdx) => (
          <div key={sIdx} className="min-w-0 flex items-center gap-1.5">
            <span
              style={{ backgroundColor: palette.primaryHex, color: "#FFFFFF" }}
              className="w-[17px] h-[17px] rounded-[3px] inline-flex items-center justify-center text-[0.74em] font-black shrink-0"
            >
              {extracted.labelStyle === "arabic_letters"
                ? (["أ", "ب", "جـ"] as const)[sIdx] ?? formatNumeralsByModeSSOT(sIdx + 1, numeralMode)
                : formatNumeralsByModeSSOT(sIdx + 1, numeralMode)}
            </span>
            <div className="flex-1 min-w-0 text-[0.92em] font-bold text-slate-950 break-words">
              {renderEditorialHighlightedPrompt(
                subTxt,
                numeralMode,
                notationLanguage,
                palette,
                isPhotocopy
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
