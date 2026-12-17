"use client";

/**
 * @file official-exam-booklet-idea-capsule.tsx
 * @description مصير ذري مستقل لكبسولة الفكرة والمفهوم والقاعدة في قالب ورقة الامتحان الرسمي:
 * شريط فكرة ممتد بلون السمة المختارة مع كبسولة بيضاء «الفكرة (١)» ومستوى الفكرة،
 * وأسفله بطاقة بيضاء مؤطرة تجمع «المفهوم الرياضي والتمهيد» و«القاعدة والقانون الرياضي».
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import React from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type {
  PrintableMathQuestionItem,
  PrintThemePaletteTokens,
} from "./a4-vector-html-sheet-renderer";
import { resolveFlowBannerKind } from "./flow-banner-kind-resolver";
import {
  TrigSpecialAnglesPedagogicalTable,
  isSpecialAnglesTrigRule,
} from "./trig-special-angles-pedagogical-table";
import { WorksheetLawsComparisonTable } from "./worksheet-laws-comparison-table";
import { maskLawsTableValueCellsForPractice } from "./worksheet-laws-student-blanker";
import {
  PdfBoltIcon,
  PdfBookIcon,
  PdfBulbIcon,
  PdfRuleRulerIcon,
} from "./pdf-inline-vector-badge-icons";

export const MODULE_ID_OFFICIAL_EXAM_BOOKLET_IDEA_CAPSULE =
  "official_exam_booklet_idea_capsule" as const;

const ARABIC_ORDINAL_MAP: Record<string, string> = {
  "الأولى": "1", "الاولى": "1", "الأول": "1", "الاول": "1",
  "الثانية": "2", "الثاني": "2", "الثالثة": "3", "الثالث": "3",
  "الرابعة": "4", "الرابع": "4", "الخامسة": "5", "الخامس": "5",
  "السادسة": "6", "السادس": "6", "السابعة": "7", "السابع": "7",
  "الثامنة": "8", "الثامن": "8", "التاسعة": "9", "التاسع": "9",
  "العاشرة": "10", "العاشر": "10", "الحادية عشرة": "11", "الحادية عشر": "11",
  "الثانية عشرة": "12", "الثانية عشر": "12",
};

export interface OfficialExamBookletIdeaCapsuleProps {
  readonly item: PrintableMathQuestionItem;
  readonly palette: PrintThemePaletteTokens;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly ideaIndex?: number;
  readonly boldProseText?: boolean;
  readonly maskLawsForStudent?: boolean;
}

export function OfficialExamBookletIdeaCapsule({
  item,
  palette,
  numeralMode,
  notationLanguage,
  ideaIndex,
  boldProseText = false,
  maskLawsForStudent = false,
}: OfficialExamBookletIdeaCapsuleProps) {
  const hasLawsTables = Boolean(item.worksheetLawsTables && item.worksheetLawsTables.length > 0);
  if (
    !item.ideaBannerTitleAr &&
    !item.conceptExplanationAr &&
    !item.framedRuleAr &&
    !hasLawsTables
  ) {
    return null;
  }

  const rawBanner = item.ideaBannerTitleAr || "";
  let ideaNumberText = ideaIndex !== undefined ? String(ideaIndex) : "";
  if (!ideaNumberText) {
    const numMatch = rawBanner.match(/الفكرة\s*\(?(\d+|[٠-٩]+)\)?/);
    if (numMatch?.[1]) {
      ideaNumberText = numMatch[1];
    } else {
      for (const [word, val] of Object.entries(ARABIC_ORDINAL_MAP)) {
        if (rawBanner.includes(word)) {
          ideaNumberText = val;
          break;
        }
      }
    }
  }
  if (!ideaNumberText) ideaNumberText = "1";

  const bannerKind = resolveFlowBannerKind(rawBanner);
  const isHomeworkSection = bannerKind === "homework";
  const isPlainSection = bannerKind === "section";
  const isWorksheetSection = bannerKind === "worksheet";

  const isPhotocopy = palette.primaryHex === "#000000";
  const themeAccentHex = isPhotocopy ? "#0F172A" : palette.primaryHex;
  const subtleBorderHex = isPhotocopy ? "#94A3B8" : palette.borderHex;
  const softTintHex = isPhotocopy ? "#F8FAFC" : palette.softSurfaceHex;

  return (
    <div
      style={{ breakInside: "avoid" }}
      className="official-exam-idea-capsule w-full min-w-0 my-0.5 space-y-1.5"
    >
      {item.ideaBannerTitleAr && (
        <div
          style={{
            backgroundColor: themeAccentHex,
            color: "#FFFFFF",
            borderRadius: "8px",
            padding: "5px 10px",
            WebkitPrintColorAdjust: "exact",
            printColorAdjust: "exact",
          }}
          className="w-full flex items-center justify-between gap-2.5 select-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            {isWorksheetSection ? (
              <span
                style={{ backgroundColor: "#FFFFFF", color: themeAccentHex }}
                className="px-2 py-0.5 rounded-[5px] text-[0.82em] font-black shrink-0 inline-flex items-center gap-1"
              >
                <PdfBoltIcon />
                <span>ورقة عمل</span>
              </span>
            ) : isPlainSection ? null : isHomeworkSection ? (
              <span
                style={{ backgroundColor: "#FFFFFF", color: themeAccentHex }}
                className="px-2 py-0.5 rounded-[5px] text-[0.82em] font-black shrink-0 inline-flex items-center gap-1"
              >
                <PdfBookIcon />
                <span>الواجب المنزلي</span>
              </span>
            ) : (
              <span
                style={{ backgroundColor: "#FFFFFF", color: themeAccentHex }}
                className="px-2.5 py-0.5 rounded-[5px] text-[0.82em] font-black shrink-0"
              >
                الفكرة ({formatNumeralsByModeSSOT(ideaNumberText, numeralMode)})
              </span>
            )}
            <span className="font-black text-[0.94em] text-white break-words leading-snug">
              <SafeKaTeXBiDiMathRenderer
                text={
                  isWorksheetSection
                    ? rawBanner.replace(/^ورقة\s*عمل\s*[:\-–]?\s*/i, "")
                    : rawBanner
                }
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
              />
            </span>
          </div>
          <span className="text-[0.78em] font-bold text-white/95 shrink-0 whitespace-nowrap">
            {item.branchBadgeAr || "المستوى: تأسيسي"}
          </span>
        </div>
      )}

      {(item.conceptExplanationAr || item.framedRuleAr) && (
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: `1.2px solid ${themeAccentHex}`,
            borderRadius: "9px",
            padding: "8px 11px",
          }}
          className="w-full min-w-0 space-y-2"
        >
          {item.conceptExplanationAr && (
            <div className="space-y-1">
              <div className="flex items-center">
                <span
                  style={{
                    backgroundColor: themeAccentHex,
                    color: "#FFFFFF",
                    borderRadius: "5px",
                    padding: "1.5px 9px",
                    WebkitPrintColorAdjust: "exact",
                    printColorAdjust: "exact",
                  }}
                  className="inline-flex items-center gap-1 text-[0.78em] font-black"
                >
                  <PdfBulbIcon />
                  <span>{isWorksheetSection ? "الفكرة العامة:" : "المفهوم الرياضي والتمهيد:"}</span>
                </span>
              </div>
              <div
                className={`text-slate-900 text-[0.9em] leading-[1.6] break-words ${
                  boldProseText ? "font-extrabold" : "font-semibold"
                }`}
              >
                <SafeKaTeXBiDiMathRenderer
                  text={item.conceptExplanationAr}
                  numeralMode={numeralMode}
                  notationLanguage={notationLanguage}
                />
              </div>
            </div>
          )}

          {item.framedRuleAr && (
            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: `1px solid ${subtleBorderHex}`,
                borderRadius: "7px",
                padding: "5px 9px",
              }}
              className="w-full flex flex-wrap items-center gap-2.5"
            >
              <span
                style={{
                  backgroundColor: softTintHex,
                  border: `1px solid ${subtleBorderHex}`,
                  color: themeAccentHex,
                  borderRadius: "5px",
                  padding: "2px 8px",
                  WebkitPrintColorAdjust: "exact",
                  printColorAdjust: "exact",
                }}
                className="inline-flex items-center gap-1 text-[0.78em] font-black shrink-0"
              >
                <PdfRuleRulerIcon />
                <span>{isWorksheetSection ? "مفاتيح الحل:" : "القاعدة والقانون الرياضي:"}</span>
              </span>
              <div className="flex-1 min-w-0 text-center font-extrabold text-[0.92em] text-slate-950 break-words">
                {isSpecialAnglesTrigRule(item.framedRuleAr) ? (
                  <TrigSpecialAnglesPedagogicalTable
                    palette={palette}
                    numeralMode={numeralMode}
                    notationLanguage={notationLanguage}
                  />
                ) : (
                  <SafeKaTeXBiDiMathRenderer
                    text={item.framedRuleAr.replace(/^\s*[-•]\s+/gm, "• ")}
                    numeralMode={numeralMode}
                    notationLanguage={notationLanguage}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {hasLawsTables && item.worksheetLawsTables && (
        <div className="space-y-1.5 w-full min-w-0">
          {item.worksheetLawsTables.map((lawsTable, tIdx) => (
            <WorksheetLawsComparisonTable
              key={tIdx}
              table={maskLawsTableValueCellsForPractice(lawsTable, maskLawsForStudent)}
              palette={palette}
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
            />
          ))}
        </div>
      )}
    </div>
  );
}
