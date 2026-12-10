"use client";

/**
 * @file official-school-exam-page-chrome.tsx
 * @description ترويسات ورقة A4 لقالب الامتحان المدرسي الرسمي بتخطيط عرضي انسيابي هادئ
 * يمنع التكدس الطولي للعناوين ويزيل الخلفيات الداكنة الصارخة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 230 سطراً).
 */

import React from "react";
import type { OwnerTeacherIdentity } from "../ssot/pdf-teacher-branding-contract";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import { PdfClockIcon, PdfShieldIcon } from "./pdf-inline-vector-badge-icons";

const BITMAP_EMOJI_SYMBOL_REGEX =
  /[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u270D\u26A1\u2B50\u2705\u26A0\u274C\u2714\u2716]/u;

export const MODULE_ID_OFFICIAL_SCHOOL_EXAM_PAGE_CHROME =
  "official_school_exam_page_chrome" as const;

export interface OfficialSchoolFirstPageHeaderProps {
  readonly identity: OwnerTeacherIdentity;
  readonly documentTitle: string;
  readonly subtitleAr?: string;
  readonly durationText?: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly isSolvedMode?: boolean;
  readonly palette?: PrintThemePaletteTokens;
  readonly showStudentInfoBar?: boolean;
  readonly showGradeBadge?: boolean;
  readonly showDuration?: boolean;
  readonly compact?: boolean;
  readonly totalMarks?: number;
}

function splitExamTitleAndFormBadge(rawTitle: string): {
  readonly mainTitle: string;
  readonly formBadge?: string;
} {
  const cleaned = (rawTitle || "").trim();
  const trailingMatch = cleaned.match(/^(.*?)\s*[—–\-]\s*(النموذج\s*\([^)]+\))\s*$/);
  if (trailingMatch) {
    return { mainTitle: trailingMatch[1].trim(), formBadge: trailingMatch[2].trim() };
  }
  const inlineMatch = cleaned.match(/(النموذج\s*\([^)]+\))/);
  if (inlineMatch) {
    const rest = cleaned.replace(inlineMatch[1], "").replace(/[—–\-\s]+$/g, "").trim();
    return { mainTitle: rest || cleaned, formBadge: inlineMatch[1].trim() };
  }
  return { mainTitle: cleaned };
}

export function OfficialSchoolFirstPageHeader({
  identity,
  documentTitle,
  subtitleAr = "",
  durationText = "ساعة ونصف",
  numeralMode = "western",
  isSolvedMode = false,
  palette,
  showStudentInfoBar = true,
  showGradeBadge = true,
  showDuration = true,
  compact = false,
  totalMarks,
}: OfficialSchoolFirstPageHeaderProps) {
  const teacherName = identity.teacherFullName || "أ/ إسلام محمد";
  const teacherPhone = identity.teacherPhone || "";
  const academyName = identity.platformBrandName || "منصة الفارس";
  const gradeName = subtitleAr || "الصف الثالث الإعدادي";
  const duration = durationText || "ساعة ونصف";
  const primaryHex = palette?.primaryHex || "#172B5E";
  const isPhotocopy = primaryHex === "#000000";
  const accentHex = isPhotocopy ? "#0F172A" : primaryHex;
  const { mainTitle, formBadge } = splitExamTitleAndFormBadge(documentTitle);

  return (
    <header
      style={{
        backgroundColor: "#ffffff",
        border: `1px solid ${isPhotocopy ? "#0F172A" : "#CBD5E1"}`,
        borderTop: `3.5px solid ${accentHex}`,
        borderRadius: "8px",
        padding: compact ? "5px 10px" : "7px 11px",
        marginBottom: compact ? "5px" : "7px",
      }}
      className="w-full bg-white text-slate-900 select-none"
    >
      {/* ١. الصف الأول: الهوية المؤسسية بتباين عالٍ على خلفية بيضاء نقية */}
      <div
        style={{ borderBottom: "1px solid #E2E8F0", paddingBottom: "4px" }}
        className="flex items-center justify-between gap-2 text-[11px] font-bold"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            style={{
              backgroundColor: isPhotocopy ? "#FFFFFF" : "#F8FAFC",
              border: `1.2px solid ${accentHex}`,
              color: accentHex,
            }}
            className="w-[18px] h-[18px] rounded-sm flex items-center justify-center text-[10px] font-black overflow-hidden shrink-0"
          >
            {identity.platformLogoUrl ? (
              <img src={identity.platformLogoUrl} alt={academyName} className="w-full h-full object-cover" />
            ) : !identity.platformLogoSymbol || BITMAP_EMOJI_SYMBOL_REGEX.test(identity.platformLogoSymbol) ? (
              <PdfShieldIcon />
            ) : (
              <span>{identity.platformLogoSymbol}</span>
            )}
          </span>
          <span className="font-black text-slate-900 truncate">{academyName}</span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-700 font-extrabold truncate">
            {showGradeBadge ? `الرياضيات • ${gradeName}` : "الرياضيات"}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[10.5px]">
          <span className="text-slate-700">
            المعلم: <strong className="font-black text-slate-900">{teacherName}</strong>
            {teacherPhone ? (
              <span className="text-slate-600 font-bold"> ({formatNumeralsByModeSSOT(teacherPhone, numeralMode)})</span>
            ) : null}
          </span>
          {showDuration && (
            <span
              style={{
                backgroundColor: isPhotocopy ? "#ffffff" : "#F8FAFC",
                border: "1px solid #CBD5E1",
                color: "#0F172A",
                borderRadius: "9999px",
                padding: "1px 8px",
              }}
              className="font-black text-[10px] whitespace-nowrap inline-flex items-center gap-1"
            >
              <PdfClockIcon />
              <span>الزمن: {formatNumeralsByModeSSOT(duration, numeralMode)}</span>
            </span>
          )}
        </div>
      </div>

      {/* ٢. الصف الثاني: شريط العنوان الرسمي مع شارة النموذج البارزة */}
      <div
        style={{
          backgroundColor: isPhotocopy ? "#ffffff" : "#F8FAFC",
          border: "1px solid #E2E8F0",
          borderRadius: "6px",
        }}
        className="w-full my-1.5 py-1.5 px-3 flex flex-wrap items-center justify-center gap-2 text-center"
      >
        <span className="text-[12.5px] font-black text-slate-900 tracking-tight leading-snug">
          {mainTitle}
        </span>
        {formBadge && (
          <span
            style={{
              backgroundColor: accentHex,
              color: "#ffffff",
              WebkitPrintColorAdjust: "exact",
              printColorAdjust: "exact",
            }}
            className="px-2.5 py-0.5 rounded-full text-[10.5px] font-black shrink-0"
          >
            {formBadge}
          </span>
        )}
        {isSolvedMode && (
          <span
            style={{
              backgroundColor: "#ffffff",
              border: `1.2px solid ${accentHex}`,
              color: accentHex,
            }}
            className="px-2 py-0.5 rounded-full text-[10px] font-black shrink-0"
          >
            نموذج الإجابة
          </span>
        )}
      </div>

      {/* ٣. الصف الثالث: شريط بيانات الطالب */}
      {showStudentInfoBar && (
        <div className="grid grid-cols-12 gap-2.5 pt-0.5 text-[11px] font-bold text-slate-900 items-center">
          <div className="col-span-6 flex items-center gap-1.5">
            <span className="shrink-0 font-black text-slate-900">اسم الطالب:</span>
            <span style={{ borderBottom: "1.4px dotted #94A3B8" }} className="flex-1 h-3.5 block" />
          </div>
          <div className="col-span-3 flex items-center gap-1.5">
            <span className="shrink-0 font-black text-slate-900">المجموعة:</span>
            <span style={{ borderBottom: "1.4px dotted #94A3B8" }} className="flex-1 h-3.5 block" />
          </div>
          <div className="col-span-3 flex items-center gap-1.5">
            <span className="shrink-0 font-black text-slate-900">الدرجة:</span>
            <span
              style={{
                backgroundColor: "#ffffff",
                border: "1.3px solid #64748B",
                borderRadius: "5px",
                height: "19px",
              }}
              className="flex-1 flex items-center justify-end px-1.5 text-[9.5px] font-black text-slate-500"
            >
              {totalMarks && totalMarks > 0 ? `/ ${formatNumeralsByModeSSOT(totalMarks, numeralMode)}` : ""}
            </span>
          </div>
        </div>
      )}
    </header>
  );
}

export interface OfficialSchoolRunningPageHeaderProps {
  readonly identity: OwnerTeacherIdentity;
  readonly documentTitle: string;
  readonly subtitleAr?: string;
  readonly pageNumber: number;
  readonly totalPages: number;
  readonly numeralMode?: NumeralDisplayMode;
  readonly palette?: PrintThemePaletteTokens;
}

export function OfficialSchoolRunningPageHeader({
  identity,
  documentTitle,
  subtitleAr = "",
  pageNumber,
  totalPages,
  numeralMode = "western",
  palette,
}: OfficialSchoolRunningPageHeaderProps) {
  const teacherName = identity.teacherFullName || "أ/ إسلام محمد";
  const gradeName = subtitleAr || "الصف الثالث الإعدادي";
  const primaryHex = palette?.primaryHex || "#172B5E";
  const isPhotocopy = primaryHex === "#000000";
  const accentHex = isPhotocopy ? "#0F172A" : primaryHex;
  const { mainTitle, formBadge } = splitExamTitleAndFormBadge(documentTitle);

  return (
    <div
      style={{
        backgroundColor: "#ffffff",
        border: "1px solid #E2E8F0",
        borderBottom: `1.5px solid ${accentHex}`,
        borderRadius: "7px",
        padding: "4px 9px",
        marginBottom: "6px",
      }}
      className="w-full flex items-center justify-between gap-2 text-[11px] font-bold text-slate-900 select-none"
    >
      <div className="flex items-center gap-1.5 min-w-0 truncate">
        <span className="font-black text-[10.5px] text-slate-900 truncate">{mainTitle}</span>
        {formBadge && (
          <span
            style={{
              backgroundColor: accentHex,
              color: "#ffffff",
              WebkitPrintColorAdjust: "exact",
              printColorAdjust: "exact",
            }}
            className="px-2 py-0.2 rounded-full text-[9.5px] font-black shrink-0"
          >
            {formBadge}
          </span>
        )}
        <span className="text-slate-500 font-bold text-[10px] shrink-0">({gradeName})</span>
      </div>
      <div className="flex items-center gap-2.5 text-[10.5px] shrink-0">
        <span className="text-slate-700">
          المعلم: <strong className="font-black text-slate-900">{teacherName}</strong>
        </span>
        <span
          style={{
            backgroundColor: isPhotocopy ? "#ffffff" : "#F1F5F9",
            color: "#0F172A",
            border: "1px solid #CBD5E1",
            borderRadius: "9999px",
            padding: "1px 8px",
          }}
          className="font-mono font-black text-[10px]"
        >
          صفحة {formatNumeralsByModeSSOT(pageNumber, numeralMode)} من{" "}
          {formatNumeralsByModeSSOT(totalPages, numeralMode)}
        </span>
      </div>
    </div>
  );
}
