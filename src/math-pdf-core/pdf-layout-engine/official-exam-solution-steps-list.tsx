"use client";

/**
 * @file official-exam-solution-steps-list.tsx
 * @description مصير ذري مستقل لخطوات الحل التفصيلي في قالب ورقة الامتحان الرسمي:
 * يلتزم بنمط الترقيم المختار (شارات «خطوة 1، 2... والناتج النهائي» أو النقاط المختصرة «▪»)،
 * ويعرض كل خطوة في سطر مستقل، مع إمكانية وضع خطوتين قصيرتين متتاليتين جنباً إلى جنب بمسافة واسعة وفاصل عمودي صريح.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import React from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { SolutionStepsDisplayStyle } from "../ssot/pdf-print-settings-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import { stripStructuredFigureTagsFromText } from "@math-pdf-core/structured-figures/structured-figure-json-extractor";
import { cleanMarkdownBackticksFromMathStep } from "@math-pdf-core/ingestion/solution-step-figure-and-backtick-cleaner";

export const MODULE_ID_OFFICIAL_EXAM_SOLUTION_STEPS_LIST =
  "official_exam_solution_steps_list" as const;

export interface OfficialExamSolutionStepsListProps {
  readonly steps: readonly string[];
  readonly stepOffset?: number;
  readonly totalStepsCount?: number;
  readonly isContinuedOnNextPage?: boolean;
  readonly displayStyle?: SolutionStepsDisplayStyle;
  readonly isPhotocopy: boolean;
  readonly palette: PrintThemePaletteTokens;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly allowTwoColShortPair?: boolean;
}

export interface OfficialSolutionStepEntry {
  readonly absIdx: number;
  readonly cleanStep: string;
  readonly isFinal: boolean;
  readonly isTable: boolean;
}

export type OfficialSolutionStepRow =
  | { readonly kind: "single"; readonly item: OfficialSolutionStepEntry }
  | {
      readonly kind: "pair";
      readonly right: OfficialSolutionStepEntry;
      readonly left: OfficialSolutionStepEntry;
    };

export function cleanOfficialStepPrefix(rawStep: string): string {
  return cleanMarkdownBackticksFromMathStep(
    stripStructuredFigureTagsFromText(rawStep)
      .replace(/(\$)\s*\.\s*$/, "$1")
      .replace(/^(?:[-•*–—▪]\s+)+/, "")
      .replace(/^(?:الناتج[_\s]النهائي|الإجابة[_\s]النهائية)\s*[:：]\s*/i, "")
      .replace(/^(?:خطوات\s*الحل(?:\s*والشرح(?:\s*بالتفصيل)?)?|الحل|البرهان)\s*[:：]\s*/i, "")
      .replace(/^(?:ال)?خطوة\s*[0-9٠-٩]+\s*[:：\-–]?\s*/i, "")
      .replace(/^[0-9٠-٩]+[\.\-–)]\s*/, "")
      .replace(/^(?:[-•*–—▪]\s+)+/, "")
      .trim()
  );
}

export function isShortSingleLineStep(cleanText: string, isFinal: boolean): boolean {
  if (isFinal) return false;
  if (/^\s*\|.*\|/m.test(cleanText)) return false;
  const fractionCount = (cleanText.match(/\\frac/g) || []).length;
  if (fractionCount > 1) return false;
  if (/\\displaystyle|\\begin\{|\\left\(|\\times.*\\times/.test(cleanText)) return false;

  const mathMatches = cleanText.match(/\$([^$]*)\$/g) || [];
  const mathChars = mathMatches.reduce((acc, m) => acc + m.length, 0);
  const textChars = cleanText.replace(/\$[^$]*\$/g, "").trim().length;

  return textChars <= 26 && mathChars <= 32 && cleanText.length <= 52;
}

export function groupOfficialSolutionStepsIntoRows(params: {
  readonly steps: readonly string[];
  readonly stepOffset?: number;
  readonly totalStepsCount?: number;
  readonly isContinuedOnNextPage?: boolean;
  readonly allowTwoColShortPair?: boolean;
}): readonly OfficialSolutionStepRow[] {
  const {
    steps,
    stepOffset = 0,
    totalStepsCount,
    isContinuedOnNextPage = false,
    allowTwoColShortPair = true,
  } = params;
  const total = totalStepsCount ?? stepOffset + steps.length;
  const entries: OfficialSolutionStepEntry[] = steps.map((raw, sIdx) => {
    const absIdx = stepOffset + sIdx;
    const isExplicitFinal = /^(?:الناتج[_\s]النهائي|الإجابة[_\s]النهائية)\s*[:：]/i.test(raw.trim());
    const isFinal =
      !isContinuedOnNextPage && ((absIdx === total - 1 && total > 1) || isExplicitFinal);
    const cleanStep = cleanOfficialStepPrefix(raw);
    const isTable = /^\s*\|.*\|/m.test(cleanStep);
    return { absIdx, cleanStep, isFinal, isTable };
  });

  const rows: OfficialSolutionStepRow[] = [];
  for (let i = 0; i < entries.length; i++) {
    const cur = entries[i];
    const next = entries[i + 1];
    if (
      allowTwoColShortPair &&
      next &&
      isShortSingleLineStep(cur.cleanStep, cur.isFinal) &&
      isShortSingleLineStep(next.cleanStep, next.isFinal)
    ) {
      rows.push({ kind: "pair", right: cur, left: next });
      i++;
    } else {
      rows.push({ kind: "single", item: cur });
    }
  }
  return rows;
}

export function OfficialExamSolutionStepsList({
  steps,
  stepOffset = 0,
  totalStepsCount,
  isContinuedOnNextPage = false,
  displayStyle = "numbered_badges",
  isPhotocopy,
  palette,
  numeralMode,
  notationLanguage,
  allowTwoColShortPair = true,
}: OfficialExamSolutionStepsListProps) {
  const rows = groupOfficialSolutionStepsIntoRows({
    steps,
    stepOffset,
    totalStepsCount,
    isContinuedOnNextPage,
    allowTwoColShortPair,
  });
  const isCompactBullets = displayStyle === "compact_bullets";
  const accentHex = isPhotocopy ? "#0F172A" : palette.primaryHex;
  const dividerHex = isPhotocopy ? "#CBD5E1" : palette.borderHex;

  const renderStepEntry = (entry: OfficialSolutionStepEntry) => {
    const badgeLabel = entry.isFinal
      ? "الناتج النهائي"
      : `خطوة ${formatNumeralsByModeSSOT(entry.absIdx + 1, numeralMode)}`;

    if (isCompactBullets) {
      return (
        <div
          style={entry.isFinal ? { color: accentHex } : undefined}
          className={`flex items-start gap-1.5 min-w-0 leading-[1.48] ${
            entry.isFinal ? "font-black" : "font-bold text-slate-900"
          }`}
        >
          {!entry.isFinal ? (
            <span
              aria-hidden="true"
              style={{ color: accentHex }}
              className="shrink-0 mt-0.5 text-[0.78em] font-black select-none"
            >
              ▪
            </span>
          ) : (
            <span
              style={{
                backgroundColor: accentHex,
                color: "#FFFFFF",
                WebkitPrintColorAdjust: "exact",
                printColorAdjust: "exact",
              }}
              className="shrink-0 px-1.5 py-0.2 rounded text-[0.74em] font-black whitespace-nowrap mt-0.5 select-none"
            >
              الناتج النهائي
            </span>
          )}
          <div className="min-w-0 flex-1 break-words">
            <SafeKaTeXBiDiMathRenderer
              text={entry.cleanStep}
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
              className={entry.isTable ? "!leading-[1.45] block w-full" : "!leading-[1.45] inline"}
            />
          </div>
        </div>
      );
    }

    const firstPipeIdx = entry.isTable ? entry.cleanStep.search(/^\s*\|/m) : -1;
    const leadProse = firstPipeIdx > 0 ? entry.cleanStep.slice(0, firstPipeIdx).trim() : "";
    const tablePart = firstPipeIdx > 0 ? entry.cleanStep.slice(firstPipeIdx).trim() : entry.cleanStep;

    const badge = (
      <span
        style={{
          backgroundColor: entry.isFinal ? accentHex : "#FFFFFF",
          color: entry.isFinal ? "#FFFFFF" : accentHex,
          borderColor: entry.isFinal ? accentHex : dividerHex,
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
        className="shrink-0 inline-flex items-center px-1.5 py-0.2 rounded text-[0.75em] font-black border whitespace-nowrap mt-0.5 select-none"
      >
        {badgeLabel}
      </span>
    );

    if (entry.isTable) {
      return (
        <div
          style={entry.isFinal ? { color: accentHex } : undefined}
          className={`space-y-1 min-w-0 leading-[1.45] ${entry.isFinal ? "font-black" : "font-bold text-slate-900"}`}
        >
          <div className="flex items-start gap-1.5">
            {badge}
            {leadProse && (
              <div className="min-w-0 flex-1 break-words">
                <SafeKaTeXBiDiMathRenderer
                  text={leadProse}
                  numeralMode={numeralMode}
                  notationLanguage={notationLanguage}
                  className="!leading-[1.45] inline"
                />
              </div>
            )}
          </div>
          <div className="w-full">
            <SafeKaTeXBiDiMathRenderer
              text={tablePart}
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
              className="!leading-[1.45] block w-full"
            />
          </div>
        </div>
      );
    }

    return (
      <div
        style={entry.isFinal ? { color: accentHex } : undefined}
        className={`flex items-start gap-1.5 min-w-0 leading-[1.48] ${
          entry.isFinal ? "font-black" : "font-bold text-slate-900"
        }`}
      >
        {badge}
        <div className="min-w-0 flex-1 break-words">
          <SafeKaTeXBiDiMathRenderer
            text={entry.cleanStep}
            numeralMode={numeralMode}
            notationLanguage={notationLanguage}
            className="!leading-[1.45] inline"
          />
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 min-w-0 space-y-1.5 text-[0.88em] text-slate-900">
      {rows.map((row, idx) =>
        row.kind === "pair" ? (
          <div key={`pair-${idx}`} className="grid grid-cols-2 gap-4 items-start w-full">
            <div
              style={{ borderLeft: `1.2px solid ${dividerHex}` }}
              className="min-w-0 pl-3"
            >
              {renderStepEntry(row.right)}
            </div>
            <div className="min-w-0 pr-1">{renderStepEntry(row.left)}</div>
          </div>
        ) : (
          <div key={`single-${idx}`} className="w-full min-w-0">
            {renderStepEntry(row.item)}
          </div>
        )
      )}
    </div>
  );
}
