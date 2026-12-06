"use client";

/**
 * @file editorial-worked-example-choices-strip.tsx
 * @description شريط عرض بدائل الاختيار من متعدد `(أ) (ب) (جـ) (د)` داخل الأمثلة المحلولة في القالب المدرسي الحديث،
 * مع تمييز الاختيار الصحيح باللون الأخضر في وضع الحل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import React from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import {
  getChoiceLetterByNotationSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import { estimateVisualChoiceLength } from "./compact-mcq-inline-prompt-renderer";

export const MODULE_ID_EDITORIAL_WORKED_EXAMPLE_CHOICES_STRIP =
  "editorial_worked_example_choices_strip" as const;

export interface EditorialWorkedExampleChoicesStripProps {
  readonly choices: readonly string[];
  readonly correctMcqIndex?: number;
  readonly synthesizedMcqIndices?: readonly number[];
  readonly isSolved: boolean;
  readonly isPhotocopy: boolean;
  readonly palette: PrintThemePaletteTokens;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
}

export function EditorialWorkedExampleChoicesStrip({
  choices,
  correctMcqIndex,
  synthesizedMcqIndices,
  isSolved,
  isPhotocopy,
  palette,
  numeralMode,
  notationLanguage,
}: EditorialWorkedExampleChoicesStripProps) {
  if (choices.length < 2) return null;

  const maxLen = Math.max(...choices.map(estimateVisualChoiceLength));
  const gridColsClass =
    maxLen <= 14 ? "grid-cols-4 gap-x-2 gap-y-1" : maxLen <= 34 ? "grid-cols-2 gap-x-3 gap-y-1" : "grid-cols-1 gap-y-1";

  return (
    <div dir="rtl" className={`grid ${gridColsClass} items-center w-full pt-1 pr-5`}>
      {choices.slice(0, 4).map((choiceText, optIdx) => {
        const isCorrect = isSolved && correctMcqIndex === optIdx;
        const isSynthesized = Boolean(synthesizedMcqIndices?.includes(optIdx));
        const letter = getChoiceLetterByNotationSSOT(optIdx, notationLanguage);
        const badgeBg = isSynthesized
          ? "#16A34A"
          : isCorrect
            ? isPhotocopy
              ? "#000000"
              : "#15803D"
            : "rgba(255, 255, 255, 0.9)";
        const badgeBorder = isSynthesized
          ? "#15803D"
          : isCorrect
            ? isPhotocopy
              ? "#000000"
              : "#15803D"
            : palette.primaryHex;

        return (
          <div key={optIdx} className="min-w-0 flex items-center gap-1.5">
            <span
              style={{
                backgroundColor: badgeBg,
                color: isSynthesized || isCorrect ? "#FFFFFF" : palette.primaryHex,
                border: `1.4px solid ${badgeBorder}`,
                width: "17px",
                height: "17px",
                borderRadius: "9999px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "0.74em",
                fontWeight: 900,
                lineHeight: 1,
              }}
              className="shrink-0 select-none"
            >
              {letter}
            </span>
            <div
              style={{ color: isSynthesized ? "#15803D" : isCorrect ? "#064E3B" : "#0F172A" }}
              className="flex-1 min-w-0 text-right font-extrabold text-[0.88em] break-words leading-tight"
            >
              <SafeKaTeXBiDiMathRenderer
                text={choiceText}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
                className="!leading-[1.28]"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
