"use client";

/**
 * @file mcq-explanations-classified-grid-card.tsx
 * @description بطاقة ذرية مضغوطة من عمودين لعرض شرح وخطوات حل أسئلة الاختيار من متعدد داخل كراسة الإجابات
 * بدون إعادة نص السؤال والبدائل لتوفير الورق، مع شارة السؤال وحرف الإجابة الصحيحة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 135 سطراً).
 */

import React from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import {
  formatNumeralsByModeSSOT,
  getChoiceLetterByNotationSSOT,
} from "../ssot/numeral-and-unit-ssot";
import type { PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import type { PrintThemePaletteTokens, PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { getCleanMcqExplanationSteps } from "./mcq-explanation-extractor-helper";

export const MODULE_ID_MCQ_EXPLANATIONS_CLASSIFIED_GRID_CARD =
  "mcq_explanations_classified_grid_card" as const;

export interface McqExplanationEntry {
  readonly question: PrintableMathQuestionItem;
  readonly displayNumber: number;
}

export interface McqExplanationsClassifiedGridCardProps {
  readonly entries: readonly McqExplanationEntry[];
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly palette: PrintThemePaletteTokens;
}

export function McqExplanationsClassifiedGridCard({
  entries,
  settings,
  palette,
}: McqExplanationsClassifiedGridCardProps) {
  if (entries.length === 0) return null;
  const isPhotocopy = settings.colorThemeId === "photocopy_black";
  const numeralMode = settings.numeralMode;
  const notationLanguage = settings.notationLanguage;

  return (
    <div className={`grid gap-1.5 w-full ${entries.length >= 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      {entries.map((entry, idx) => {
        const q = entry.question;
        const steps = getCleanMcqExplanationSteps(q);
        const qNum = formatNumeralsByModeSSOT(entry.displayNumber, numeralMode);
        const choiceIdx = q.correctMcqIndex;
        const letter =
          choiceIdx !== undefined
            ? getChoiceLetterByNotationSSOT(choiceIdx, notationLanguage)
            : undefined;
        const choiceText =
          choiceIdx !== undefined && q.mcqChoicesAr
            ? (q.mcqChoicesAr[choiceIdx] ?? "").trim()
            : "";

        return (
          <div
            key={`${q.id || idx}-exp`}
            style={{
              borderColor: isPhotocopy ? "#334155" : palette.solutionStripBorderHex,
              backgroundColor: "#FFFFFF",
              WebkitPrintColorAdjust: "exact",
              printColorAdjust: "exact",
            }}
            className="rounded-md border overflow-hidden flex flex-col min-w-0"
          >
            <div
              style={{
                backgroundColor: isPhotocopy ? "#F1F5F9" : palette.solutionStripBgHex,
                borderColor: isPhotocopy ? "#334155" : palette.solutionStripBorderHex,
                WebkitPrintColorAdjust: "exact",
                printColorAdjust: "exact",
              }}
              className="px-2 py-0.5 border-b flex items-center justify-between gap-1.5 min-w-0"
            >
              <span
                style={{
                  backgroundColor: isPhotocopy ? "#000000" : palette.primaryHex,
                  color: "#FFFFFF",
                  WebkitPrintColorAdjust: "exact",
                  printColorAdjust: "exact",
                }}
                className="px-1.5 py-0.2 rounded text-[0.76em] font-black shrink-0 whitespace-nowrap"
              >
                س {qNum}
              </span>
              {letter && (
                <span
                  style={{
                    color: isPhotocopy ? "#000000" : palette.primaryHex,
                    borderColor: isPhotocopy ? "#334155" : palette.primaryHex,
                    backgroundColor: "#FFFFFF",
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded border text-[0.75em] font-black min-w-0 truncate"
                >
                  <span className="shrink-0">الإجابة: ({letter})</span>
                  {choiceText && choiceText.length <= 28 && (
                    <span className="truncate">
                      <SafeKaTeXBiDiMathRenderer
                        text={choiceText}
                        numeralMode={numeralMode}
                        notationLanguage={notationLanguage}
                        className="inline !leading-none"
                      />
                    </span>
                  )}
                </span>
              )}
            </div>

            <div className="px-2 py-1 space-y-0.5 text-[0.79em] font-semibold text-slate-900 leading-[1.4] min-w-0">
              {steps.map((st, sIdx) => (
                <div key={sIdx} className="flex items-start gap-1 min-w-0">
                  <span
                    aria-hidden="true"
                    style={{ color: isPhotocopy ? "#334155" : palette.secondaryHex }}
                    className="shrink-0 font-black text-[0.82em] mt-0.5 select-none"
                  >
                    ▪
                  </span>
                  <div className="min-w-0 flex-1 break-words">
                    <SafeKaTeXBiDiMathRenderer
                      text={st}
                      numeralMode={numeralMode}
                      notationLanguage={notationLanguage}
                      className="inline !leading-[1.4]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
