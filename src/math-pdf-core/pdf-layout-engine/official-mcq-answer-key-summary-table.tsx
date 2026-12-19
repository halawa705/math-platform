"use client";

/**
 * @file official-mcq-answer-key-summary-table.tsx
 * @description جدول مفتاح إجابات الاختيار من متعدد الرسمي والمختصر في أسفل ورقة الـ A4
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 100 سطر).
 */

import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import {
  getChoiceLetterByNotationSSOT,
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type {
  PrintableMathQuestionItem,
  PrintThemePaletteTokens,
} from "./a4-vector-html-sheet-renderer";
import { estimateVisualChoiceLength } from "./compact-mcq-inline-prompt-renderer";
import { formatCompoundMcqChoiceForDisplay } from "./mcq-compound-choice-display-formatter";
import { PdfKeyIcon } from "./pdf-inline-vector-badge-icons";

export const MODULE_ID_OFFICIAL_MCQ_ANSWER_KEY_SUMMARY_TABLE =
  "official_mcq_answer_key_summary_table" as const;

export function OfficialMcqAnswerKeySummaryTable({
  questions,
  palette,
  numeralMode,
  notationLanguage,
  displayNumberByQuestionId,
}: {
  readonly questions: readonly PrintableMathQuestionItem[];
  readonly palette: PrintThemePaletteTokens;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly displayNumberByQuestionId?: Readonly<Record<string, number>>;
}) {
  const mcqItems = questions.filter(
    (q) =>
      q.kind === "mcq" &&
      q.mcqChoicesAr &&
      !q.isWorkedExample &&
      !(q.id.startsWith("booklet-s1-") && !q.id.includes("-drill-"))
  );
  if (mcqItems.length === 0) return null;

  const longAnswerCount = mcqItems.filter((q) => {
    const idx = q.correctMcqIndex ?? 0;
    const raw = (q.mcqChoicesAr?.[idx] || q.modelAnswerAr || "").replace(/[،,.;]+$/g, "").trim();
    return estimateVisualChoiceLength(raw) > 22;
  }).length;
  const gridCols = mcqItems.length >= 25 && longAnswerCount < 3 ? 5 : 4;

  return (
    <div style={{ borderColor: palette.primaryHex }} className="mt-2 pt-1 border-t-2 break-inside-avoid print:break-inside-avoid">
      <div
        style={{ backgroundColor: "#FFFFFF", color: palette.primaryHex }}
        className="px-2 py-0.5 rounded-t-md bg-white font-black text-[0.82em] flex items-center justify-between border border-b-0 border-slate-300 shadow-2xs"
      >
        <span className="inline-flex items-center gap-1.5">
          <PdfKeyIcon />
          <span>جدول مفتاح إجابات الاختيار من متعدد السريع</span>
        </span>
        <span>إجمالي الأسئلة الموضوعية: {formatNumeralsByModeSSOT(mcqItems.length, numeralMode)}</span>
      </div>
      <div
        style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
        className="grid border-t border-r border-slate-300 bg-white text-[0.78em]"
      >
        {mcqItems.map((q) => {
          const idx = q.correctMcqIndex ?? 0;
          const letter = getChoiceLetterByNotationSSOT(idx, notationLanguage);
          const displayNum = displayNumberByQuestionId?.[q.id] ?? q.questionNumber;
          const rawChoiceVal = q.mcqChoicesAr?.[idx] || q.modelAnswerAr || "";
          const choiceVal = rawChoiceVal.replace(/[،,.;]+$/g, "").trim();
          const visLen = estimateVisualChoiceLength(choiceVal);
          const showChoiceValue = choiceVal.length > 0;
          const isLongChoice = visLen > (gridCols === 5 ? 16 : 18);
          const isMediumChoice = visLen > (gridCols === 5 ? 11 : 12);
          const valueFontClass = isLongChoice
            ? gridCols === 5
              ? "text-[0.62em]"
              : "text-[0.65em]"
            : isMediumChoice
              ? gridCols === 5
                ? "text-[0.66em]"
                : "text-[0.70em]"
              : "text-[0.80em]";
          return (
            <div key={q.id} className={`${isLongChoice && gridCols === 5 ? "px-1" : "px-1.5"} py-0.5 border-l border-b border-slate-200 flex items-center justify-between gap-0.5 min-w-0 overflow-hidden`}>
              <span style={{ backgroundColor: palette.primaryHex }} className="text-white font-black px-1.5 py-0.2 rounded text-[0.82em] shrink-0 shadow-2xs whitespace-nowrap">
                س{formatNumeralsByModeSSOT(displayNum, numeralMode)}
              </span>
              <span
                data-no-math-wrap="true"
                style={{ color: palette.primaryHex }}
                className={`font-bold inline-flex flex-nowrap items-center justify-end gap-0.5 min-w-0 whitespace-nowrap ${valueFontClass} leading-tight text-right overflow-hidden`}
              >
                <bdi dir="ltr" className="font-black text-slate-800 shrink-0">({letter})</bdi>
                {showChoiceValue && (
                  <span className="min-w-0 truncate inline-flex items-center">
                    <SafeKaTeXBiDiMathRenderer text={formatCompoundMcqChoiceForDisplay(choiceVal)} numeralMode={numeralMode} notationLanguage={notationLanguage} className="whitespace-nowrap inline-flex items-center" />
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
