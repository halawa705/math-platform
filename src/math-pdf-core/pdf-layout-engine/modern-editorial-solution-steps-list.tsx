"use client";

/**
 * @file modern-editorial-solution-steps-list.tsx
 * @description مكون ذري مستقل لتصيير خطوات الحل المرقمة («خطوة 1»، «خطوة 2»، ...، «الناتج النهائي»)
 * داخل القالب المدرسي الحديث بتناغم بصري مع شريط الحل مع الحفاظ على استمرارية الترقيم عبر الصفحات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 120 سطراً).
 */

import React from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import type { SolutionStepsDisplayStyle } from "../ssot/pdf-print-settings-ssot";
import {
  isSpecialAnglesTrigRule,
  TrigSpecialAnglesPedagogicalTable,
} from "./trig-special-angles-pedagogical-table";

export const MODULE_ID_MODERN_EDITORIAL_SOLUTION_STEPS_LIST =
  "modern_editorial_solution_steps_list" as const;

export interface ModernEditorialSolutionStepsListProps {
  readonly steps: readonly string[];
  readonly stepOffset?: number;
  readonly totalStepsCount?: number;
  readonly isContinuedOnNextPage?: boolean;
  readonly displayStyle?: SolutionStepsDisplayStyle;
  readonly isPhotocopy: boolean;
  readonly palette: PrintThemePaletteTokens;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly preferVerticalTwoRowTable?: boolean;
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
  displayStyle = "numbered_badges",
  isPhotocopy,
  palette,
  numeralMode,
  notationLanguage,
  preferVerticalTwoRowTable = false,
}: ModernEditorialSolutionStepsListProps) {
  const total = totalStepsCount ?? stepOffset + steps.length;
  const isCompactBullets = displayStyle === "compact_bullets";
  let lastNonTableNumber = -1;
  let countScan = stepOffset;
  steps.forEach((raw) => {
    const c = cleanStepPrefix(raw);
    const isTbl = /^\s*\|.*\|/m.test(c) && c.search(/^\s*\|/m) <= 0;
    if (!isTbl) {
      countScan++;
      lastNonTableNumber = countScan;
    }
  });
  let displayedStepCounter = stepOffset;

  return (
    <div
      className={`flex-1 min-w-0 ${isCompactBullets ? "space-y-0.5" : "space-y-1"} text-[0.86em] font-bold text-slate-900 leading-[1.45]`}
    >
      {steps.map((st, sIdx) => {
        const isExplicitFinal = /^(?:الناتج[_\s]النهائي|الإجابة[_\s]النهائية)\s*[:：]/i.test(st.trim());
        const cleanStep = cleanStepPrefix(st);
        const isTableStep = /^\s*\|.*\|/m.test(cleanStep);
        const firstPipeIdx = isTableStep ? cleanStep.search(/^\s*\|/m) : -1;
        const isStandaloneTable = isTableStep && firstPipeIdx <= 0;
        const isFinalAnswerStep =
          !isContinuedOnNextPage &&
          !isStandaloneTable &&
          (((displayedStepCounter + 1 === lastNonTableNumber || displayedStepCounter + 1 === total) && total > 1) ||
            isExplicitFinal);

        if (isStandaloneTable) {
          if (isSpecialAnglesTrigRule(cleanStep)) {
            return (
              <div key={sIdx} className="w-full my-1">
                <TrigSpecialAnglesPedagogicalTable
                  palette={palette}
                  numeralMode={numeralMode}
                  notationLanguage={notationLanguage}
                />
              </div>
            );
          }
          return (
            <div key={sIdx} className="w-full my-0.5">
              <SafeKaTeXBiDiMathRenderer
                text={cleanStep}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
                preferVerticalTwoRowTable={preferVerticalTwoRowTable}
                className="!leading-[1.42] block w-full"
              />
            </div>
          );
        }

        const currentStepNum = ++displayedStepCounter;

        if (isCompactBullets) {
          const showBullet = !isFinalAnswerStep && !isTableStep;
          return (
            <div
              key={sIdx}
              style={
                isFinalAnswerStep
                  ? { color: isPhotocopy ? "#000000" : palette.primaryHex }
                  : undefined
              }
              className={`${isFinalAnswerStep ? "font-black" : "font-semibold"} leading-[1.42]`}
            >
              {showBullet && (
                <span
                  aria-hidden="true"
                  style={{ color: isPhotocopy ? "#475569" : palette.secondaryHex }}
                  className="inline-block ml-1.5 text-[0.72em] align-baseline select-none"
                >
                  ▪
                </span>
              )}
              <SafeKaTeXBiDiMathRenderer
                text={cleanStep}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
                preferVerticalTwoRowTable={preferVerticalTwoRowTable}
                className={isTableStep ? "!leading-[1.42] block w-full" : "!leading-[1.42] inline"}
              />
            </div>
          );
        }

        const stepBadgeLabel = isFinalAnswerStep
          ? "الناتج النهائي"
          : `خطوة ${formatNumeralsByModeSSOT(currentStepNum, numeralMode)}`;

        const leadProse = firstPipeIdx > 0 ? cleanStep.slice(0, firstPipeIdx).trim() : "";
        const tablePart = firstPipeIdx > 0 ? cleanStep.slice(firstPipeIdx).trim() : cleanStep;

        const badgeSpan = (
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
        );

        if (isTableStep && leadProse) {
          return (
            <div
              key={sIdx}
              style={
                isFinalAnswerStep
                  ? { color: isPhotocopy ? "#000000" : palette.primaryHex }
                  : undefined
              }
              className={`space-y-1 leading-[1.42] ${isFinalAnswerStep ? "font-black" : "font-semibold text-slate-900"}`}
            >
              <div className="flex items-start gap-1.5">
                {badgeSpan}
                <div className="min-w-0 flex-1 break-words">
                  <SafeKaTeXBiDiMathRenderer
                    text={leadProse}
                    numeralMode={numeralMode}
                    notationLanguage={notationLanguage}
                    className="!leading-[1.42] inline"
                  />
                </div>
              </div>
              <div className="w-full">
                <SafeKaTeXBiDiMathRenderer
                  text={tablePart}
                  numeralMode={numeralMode}
                  notationLanguage={notationLanguage}
                  preferVerticalTwoRowTable={preferVerticalTwoRowTable}
                  className="!leading-[1.42] block w-full"
                />
              </div>
            </div>
          );
        }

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
            {badgeSpan}
            <div className="min-w-0 flex-1 break-words">
              <SafeKaTeXBiDiMathRenderer
                text={cleanStep}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
                preferVerticalTwoRowTable={preferVerticalTwoRowTable}
                className={isTableStep ? "!leading-[1.42] block w-full" : "!leading-[1.42] inline"}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
