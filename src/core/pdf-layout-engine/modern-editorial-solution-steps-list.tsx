"use client";

/**
 * @file modern-editorial-solution-steps-list.tsx
 * @description مكون ذري مستقل لتصيير خطوات الحل المرقمة («خطوة 1»، «خطوة 2»، ...، «الناتج النهائي»)
 * داخل القالب المدرسي الحديث بتناغم بصري مع شريط الحل مع الحفاظ على استمرارية الترقيم عبر الصفحات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 120 سطراً).
 */

import React from "react";
import SafeKaTeXBiDiMathRenderer from "@/components/global-ui/safe-katex-bidi-math-renderer";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";

export const MODULE_ID_MODERN_EDITORIAL_SOLUTION_STEPS_LIST =
  "modern_editorial_solution_steps_list" as const;

export interface ModernEditorialSolutionStepsListProps {
  readonly steps: readonly string[];
  readonly stepOffset?: number;
  readonly totalStepsCount?: number;
  readonly isContinuedOnNextPage?: boolean;
  readonly isPhotocopy: boolean;
  readonly palette: PrintThemePaletteTokens;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
}

function cleanStepPrefix(rawStep: string): string {
  return rawStep
    .replace(/(\$)\s*\.\s*$/, "$1")
    .replace(/^(?:الناتج[_\s]النهائي|الإجابة[_\s]النهائية)\s*[:：]\s*/i, "")
    .replace(/^(?:خطوات\s*الحل(?:\s*والشرح(?:\s*بالتفصيل)?)?|الحل|البرهان)\s*[:：]\s*/i, "")
    .replace(/^(?:ال)?خطوة\s*[0-9٠-٩]+\s*[:：\-–]?\s*/i, "")
    .replace(/^[0-9٠-٩]+[\.\-–)]\s*/, "")
    .replace(/^(?:[-•*–—]\s+)+/, "")
    .trim();
}

export function ModernEditorialSolutionStepsList({
  steps,
  stepOffset = 0,
  totalStepsCount,
  isContinuedOnNextPage = false,
  isPhotocopy,
  palette,
  numeralMode,
  notationLanguage,
}: ModernEditorialSolutionStepsListProps) {
  const total = totalStepsCount ?? stepOffset + steps.length;

  return (
    <div className="flex-1 min-w-0 space-y-1 text-[0.86em] font-bold text-slate-900 leading-[1.45]">
      {steps.map((st, sIdx) => {
        const absIdx = stepOffset + sIdx;
        const isExplicitFinal = /^(?:الناتج[_\s]النهائي|الإجابة[_\s]النهائية)\s*[:：]/i.test(st.trim());
        const isFinalAnswerStep =
          !isContinuedOnNextPage && ((absIdx === total - 1 && total > 1) || isExplicitFinal);
        const cleanStep = cleanStepPrefix(st);
        const isTableStep = /^\s*\|.*\|/m.test(cleanStep);
        const stepBadgeLabel = isFinalAnswerStep
          ? "الناتج النهائي"
          : `خطوة ${formatNumeralsByModeSSOT(absIdx + 1, numeralMode)}`;

        return (
          <div
            key={sIdx}
            style={
              isFinalAnswerStep
                ? { color: isPhotocopy ? "#000000" : palette.primaryHex }
                : undefined
            }
            className={
              isTableStep
                ? `space-y-0.5 leading-[1.42] ${isFinalAnswerStep ? "font-black" : "font-semibold text-slate-900"}`
                : `flex items-start gap-1.5 leading-[1.42] ${isFinalAnswerStep ? "font-black" : "font-semibold text-slate-900"}`
            }
          >
            <span
              style={{
                backgroundColor: isFinalAnswerStep
                  ? isPhotocopy
                    ? "#000000"
                    : palette.primaryHex
                  : "#FFFFFF",
                color: isFinalAnswerStep
                  ? "#FFFFFF"
                  : isPhotocopy
                    ? "#000000"
                    : palette.primaryHex,
                borderColor: isFinalAnswerStep
                  ? isPhotocopy
                    ? "#000000"
                    : palette.primaryHex
                  : isPhotocopy
                    ? "#334155"
                    : palette.solutionStripBorderHex,
                WebkitPrintColorAdjust: "exact",
                printColorAdjust: "exact",
              }}
              className="shrink-0 inline-flex items-center px-1.5 py-0.2 rounded text-[0.76em] font-black border whitespace-nowrap mt-0.5 select-none"
            >
              {stepBadgeLabel}
            </span>
            <div className="min-w-0 flex-1 break-words">
              <SafeKaTeXBiDiMathRenderer
                text={cleanStep}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
                className={isTableStep ? "!leading-[1.42] block w-full" : "!leading-[1.42] inline"}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
