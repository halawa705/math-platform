"use client";

/**
 * @file structured-step-by-step-solution-box.tsx
 * @description مكون ذري مستقل لتصيير خطوات الحل النموذجي المؤطرة والمنظمة بذكاء داخل بطاقة السؤال في A4.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 160 سطراً).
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
import type { FlowSolutionSlice } from "./flow-item-model";
import type { PrintColorThemeId, SolutionStepsDisplayStyle } from "../ssot/pdf-print-settings-ssot";
import { resolveAnswerThemeTokens } from "./question-card-palette-resolver";
import { PdfPenIcon } from "./pdf-inline-vector-badge-icons";
import { SolutionCartesianGraphBox } from "./solution-cartesian-graph-box";
import { stripStructuredFigureTagsFromText } from "@math-pdf-core/structured-figures/structured-figure-json-extractor";
import { cleanMarkdownBackticksFromMathStep } from "@math-pdf-core/ingestion/solution-step-figure-and-backtick-cleaner";

export const MODULE_ID_STRUCTURED_STEP_BY_STEP_SOLUTION_BOX =
  "structured_step_by_step_solution_box" as const;

/**
 * فحص ما إذا كانت الخطوة قصيرة ومباشرة بحيث تتسع في نصف عرض البطاقة (عمود واحد)
 * دون أي تكدس أو تداخل، أو أنها خطوة مركبة/تعويض معقد يتطلب عرض البطاقة كاملاً.
 */
function isCompactStep(stepText: string, isLast: boolean): boolean {
  if (isLast) return false;
  if (/^\s*\|.*\|/m.test(stepText)) return false;
  const fractionCount = (stepText.match(/\\frac/g) || []).length;
  if (fractionCount > 1) return false;
  if (/\\left\(|\\times.*\\times|\+.*\-.*=/.test(stepText)) return false;

  const mathMatches = stepText.match(/\$([^$]*)\$/g) || [];
  const mathChars = mathMatches.reduce((acc, m) => acc + m.length, 0);
  const textChars = stepText.replace(/\$[^$]*\$/g, "").trim().length;

  if (mathChars > 38 || textChars > 30 || stepText.length > 55) return false;
  return true;
}

export function StructuredStepByStepSolutionBox({
  item,
  displayQuestionNumber,
  palette,
  themeId,
  numeralMode,
  notationLanguage,
  compactScale = 1,
  slice,
  columnsCount = 2,
  solutionStepsStyle = "numbered_badges",
}: {
  readonly item: PrintableMathQuestionItem;
  readonly displayQuestionNumber?: number;
  readonly palette: PrintThemePaletteTokens;
  readonly themeId?: PrintColorThemeId;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly compactScale?: number;
  /** شريحة الخطوات المعروضة عند تقسيم الحل بين صفحتين (الخطوة تُعرض كاملة دائماً). */
  readonly slice?: FlowSolutionSlice;
  readonly columnsCount?: 1 | 2;
  readonly solutionStepsStyle?: SolutionStepsDisplayStyle;
}) {
  const rawSteps =
    item.solutionStepsAr && item.solutionStepsAr.length > 0
      ? item.solutionStepsAr
      : item.modelAnswerAr && item.modelAnswerAr.trim().length > 0
        ? [item.modelAnswerAr]
        : [];
  const allSteps = rawSteps.filter((s) => s && s.trim().length > 0);
  if (allSteps.length === 0) return null;
  const stepOffset = slice ? slice.from : 0;
  const steps = slice ? allSteps.slice(slice.from, slice.to) : allSteps;
  const isContinuation = Boolean(slice && (slice.from > 0 || slice.isTail));
  const isContinuedOnNextPage =
    Boolean(slice?.isContinuedOnNextPage) || (slice !== undefined && slice.to < allSteps.length);
  const effectiveQuestionNumber = displayQuestionNumber ?? item.questionNumber;
  const formattedQNum = formatNumeralsByModeSSOT(effectiveQuestionNumber, numeralMode);

  const effectiveEm = Number((0.86 * compactScale).toFixed(2));
  if (steps.length === 0 && isContinuedOnNextPage) {
    return (
      <div style={{ fontSize: `${effectiveEm}em` }} className="mt-1 pt-0.5 border-t border-slate-200/90 text-[0.8em] font-black text-slate-500 text-left">
        يتبع الحل في الصفحة التالية ◂
      </div>
    );
  }
  const isOddQuestion = effectiveQuestionNumber % 2 === 1;
  const isPhotocopy = themeId === "photocopy_black";
  const answerTokens = resolveAnswerThemeTokens(themeId, isOddQuestion);
  const useTwoColLayout = columnsCount === 1 && steps.length >= 2;
  const isExampleItem = Boolean(item.isWorkedExample) || item.id.startsWith("booklet-s1-example-");

  return (
    <div
      style={{ fontSize: `${effectiveEm}em` }}
      className="mt-1 pt-0.5 border-t border-slate-200/90 space-y-1 min-w-0"
    >
      {/* رأس قسم خطوات الحل */}
      <div
        style={{
          background: palette.solutionStripGradientCss,
          backgroundColor: palette.solutionStripBgHex,
          borderColor: palette.solutionStripBorderHex,
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
        className="font-black flex flex-wrap items-center justify-between gap-1 text-slate-900 text-[0.86em] px-2 py-0.5 rounded border"
      >
        <span className="inline-flex items-center gap-1">
          <span
            style={{
              background: answerTokens.badgeGradientCss,
              boxShadow: "0 1.5px 4px rgba(0, 0, 0, 0.12)",
            }}
            className="px-1.5 py-0.2 rounded text-white text-[0.82em] font-black shrink-0 inline-flex items-center gap-1"
          >
            <PdfPenIcon />
            <span>
              {isContinuation
                ? `${isExampleItem ? "تابع حل المثال" : "تابع الحـــــــــل"} (س ${formattedQNum})`
                : `${isExampleItem ? "حل المثال" : "إجابة سؤال"} ${formattedQNum}`}
            </span>
          </span>
          {!isContinuation && (
            <span style={{ color: palette.solutionStripTextHex }} className="font-bold text-[0.8em]">
              خطوات الحل والشرح:
            </span>
          )}
        </span>
        {!isContinuation && item.kind === "mcq" && item.correctMcqIndex !== undefined && (
          <span
            style={{
              background: answerTokens.badgeGradientCss,
              color: "#ffffff",
              boxShadow: "0 1.5px 4px rgba(0, 0, 0, 0.12)",
            }}
            className="px-2 py-0.2 rounded text-[0.8em] font-black"
          >
            الإجابة الصحيحة: ({getChoiceLetterByNotationSSOT(item.correctMcqIndex, notationLanguage)})
          </span>
        )}
      </div>

      {/* شبكة خطوات الحل المؤطرة والمنظمة بذكاء + التمثيل البياني أو الإحصائي للحل إن وُجد */}
      {(() => {
        const hasSolutionVisual = Boolean(item.solutionGraphSpec || item.solutionRawSvgMarkup);
        return (
      <div
        className={
          hasSolutionVisual && !isContinuedOnNextPage && columnsCount === 1
            ? "flex flex-row items-start justify-between gap-3 w-full"
            : hasSolutionVisual && !isContinuedOnNextPage
              ? "space-y-1.5 w-full"
              : "w-full"
        }
      >
        <div className={`flex-1 min-w-0 ${useTwoColLayout && !hasSolutionVisual ? "grid grid-cols-2 gap-1 items-stretch" : "space-y-1"}`}>
        {steps.map((rawStepText, idx) => {
          const isExplicitFinal = /^الناتج\s*النهائي\s*:/i.test(rawStepText);
          const absIdx = idx + stepOffset;
          const isLast =
            !isContinuedOnNextPage &&
            ((absIdx === allSteps.length - 1 && allSteps.length > 1) || isExplicitFinal);
          const cleanStepText = cleanMarkdownBackticksFromMathStep(
            stripStructuredFigureTagsFromText(rawStepText)
              .replace(/^الناتج\s*النهائي\s*:\s*/i, "")
              .replace(/^(?:خطوات\s*الحل(?:\s*والشرح(?:\s*بالتفصيل)?)?|الحل|البرهان)\s*[:：]\s*/i, "")
              .replace(/^\d+[\.\-–]\s*/, "")
              .replace(/^(?:[-•*–—]\s+)+/, "")
              .trim()
          );

          const canBeHalf = useTwoColLayout && !hasSolutionVisual && isCompactStep(cleanStepText, isLast);

          return (
            <div
              key={idx}
              style={{
                backgroundColor: isLast
                  ? isPhotocopy
                    ? "#FFFFFF"
                    : "#ECFDF5"
                  : isPhotocopy
                    ? "#FFFFFF"
                    : "#F8FAFC",
                borderRightWidth: isLast ? "3.5px" : "1px",
                borderRightColor: isLast ? answerTokens.accentStepBorderHex : undefined,
              }}
              className={`px-1.5 py-0.5 rounded-md border min-w-0 flex items-start gap-1.5 text-[0.88em] leading-[1.48] break-inside-avoid shadow-2xs ${
                canBeHalf ? "col-span-1" : "col-span-2"
              } ${
                isLast
                  ? "border-emerald-200 font-black text-slate-950"
                  : "border-slate-200/90 font-medium text-slate-900"
              }`}
            >
              {/* شارة رقم الخطوة أو نقطة مختصرة */}
              {solutionStepsStyle === "compact_bullets" && !isLast ? (
                <span
                  aria-hidden="true"
                  style={{ color: isPhotocopy ? "#475569" : answerTokens.badgeBgColorHex }}
                  className="shrink-0 mt-0.5 text-[0.82em] font-black select-none"
                >
                  ▪
                </span>
              ) : (
                <span
                  style={{
                    background: isLast ? answerTokens.badgeGradientCss : "#FFFFFF",
                    color: isLast ? "#FFFFFF" : answerTokens.badgeBgColorHex,
                    borderColor: isLast ? answerTokens.badgeBgColorHex : "#CBD5E1",
                  }}
                  className="shrink-0 px-1 py-0.2 rounded text-[0.74em] font-black border shadow-2xs mt-0.5 whitespace-nowrap"
                >
                  {isLast ? "الناتج النهائي" : `خطوة ${formatNumeralsByModeSSOT(absIdx + 1, numeralMode)}`}
                </span>
              )}

              {/* نص ومعادلات الخطوة */}
              <div className="min-w-0 flex-1 break-words font-medium text-slate-900 [&_.katex-display]:my-0.5 [&_.katex-display]:py-0 [&_.katex]:leading-[1.48]">
                <SafeKaTeXBiDiMathRenderer
                  text={cleanStepText}
                  numeralMode={numeralMode}
                  notationLanguage={notationLanguage}
                />
              </div>
            </div>
          );
        })}
        </div>

        {hasSolutionVisual && !isContinuedOnNextPage && (
          <SolutionCartesianGraphBox
            solutionGraphSpec={item.solutionGraphSpec}
            solutionRawSvgMarkup={item.solutionRawSvgMarkup}
            primaryHex={palette.primaryHex}
            accentHex={palette.secondaryHex}
            borderHex={palette.borderHex}
            numeralMode={numeralMode}
            notationLanguage={notationLanguage}
            monochromePrintSafe={isPhotocopy}
            widthPx={item.solutionRawSvgMarkup ? 235 : columnsCount === 1 ? 205 : 185}
            heightPx={columnsCount === 1 ? 155 : 140}
          />
        )}
      </div>
        );
      })()}

      {isContinuedOnNextPage && (
        <div className="text-[0.8em] font-black text-slate-500 text-left">يتبع الحل في الصفحة التالية ◂</div>
      )}
    </div>
  );
}
