"use client";

/**
 * @file official-school-exam-section-banner.tsx
 * @description شريط عنوان القسم لقالب ورقة الامتحان الرسمي (السؤال الأول: اختر... / السؤال الثاني: أجب...)
 * بشريط مصمت بلون السمة المختارة مع كبسولة بيضاء بارزة للترتيب، متطابق مع تصميم المذكرة المرفقة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 75 سطراً).
 */

import React from "react";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";

export const MODULE_ID_OFFICIAL_SCHOOL_EXAM_SECTION_BANNER =
  "official_school_exam_section_banner" as const;

export interface OfficialSchoolExamSectionBannerProps {
  readonly sectionOrdinalArabic: string;
  readonly sectionTitleArabic: string;
  readonly questionsCount: number;
  readonly numeralMode?: NumeralDisplayMode;
  readonly palette?: PrintThemePaletteTokens;
}

export function OfficialSchoolExamSectionBanner({
  sectionOrdinalArabic,
  sectionTitleArabic,
  questionsCount,
  numeralMode = "western",
  palette,
}: OfficialSchoolExamSectionBannerProps) {
  const countLabel =
    questionsCount > 2 && questionsCount <= 10 ? "أسئلة" : "سؤال";
  const primaryHex = palette?.primaryHex || "#0F172A";
  const isPhotocopy = primaryHex === "#000000";
  const barHex = isPhotocopy ? "#0F172A" : primaryHex;

  return (
    <div
      style={{
        backgroundColor: barHex,
        color: "#FFFFFF",
        borderRadius: "8px",
        padding: "4.5px 10px",
        margin: "3px 0",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
      className="w-full flex items-center justify-between gap-2 break-inside-avoid print:break-inside-avoid select-none"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          style={{
            backgroundColor: "#FFFFFF",
            color: barHex,
            borderRadius: "5px",
            padding: "1px 8px",
          }}
          className="text-xs font-black shrink-0"
        >
          السؤال {sectionOrdinalArabic}
        </span>
        <span className="text-xs sm:text-sm font-black text-white truncate">
          {sectionTitleArabic}
        </span>
      </div>
      <span className="text-[10.5px] font-bold text-white/95 font-mono shrink-0 whitespace-nowrap">
        ({formatNumeralsByModeSSOT(questionsCount, numeralMode)} {countLabel})
      </span>
    </div>
  );
}
