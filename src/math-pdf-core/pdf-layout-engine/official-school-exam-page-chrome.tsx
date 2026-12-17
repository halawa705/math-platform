"use client";

/**
 * @file official-school-exam-page-chrome.tsx
 * @description ترويسات ورقة A4 لقالب ورقة الامتحان الرسمي بتخطيط ثلاثي الأعمدة نظيف مطابق للتنسيق الأكاديمي المعتمد
 * (صندوق أبيض نظيف مقسم لـ 3 أعمدة مع كبسولة الصف وشريط المعلومات السفلي، متغير الألوان حسب السمة المختارة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import React from "react";
import type { OwnerTeacherIdentity } from "../ssot/pdf-teacher-branding-contract";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import { PdfShieldIcon } from "./pdf-inline-vector-badge-icons";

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
  readonly totalIdeasCount?: number;
  readonly isBookletMode?: boolean;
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
  totalIdeasCount = 0,
  isBookletMode = false,
}: OfficialSchoolFirstPageHeaderProps) {
  const teacherName = identity.teacherFullName || "أ/ إسلام محمد";
  const teacherPhone = identity.teacherPhone || "";
  const academyName = identity.platformBrandName || "أكاديمية وسنتر الفارس";
  const gradeName = subtitleAr || "الصف الثالث الإعدادي";
  const duration = durationText || "ساعة ونصف";
  const primaryHex = palette?.primaryHex || "#0F172A";
  const isPhotocopy = primaryHex === "#000000";
  const accentHex = isPhotocopy ? "#0F172A" : primaryHex;
  const { mainTitle, formBadge } = splitExamTitleAndFormBadge(documentTitle);

  return (
    <header
      style={{
        backgroundColor: "#FFFFFF",
        border: `1.5px solid ${accentHex}`,
        borderRadius: "9px",
        overflow: "hidden",
        marginBottom: compact ? "6px" : "8px",
      }}
      className="w-full bg-white text-slate-900 select-none"
    >
      {/* الصف العلوي: 3 أعمدة مطابقة لترويسة المذكرة/الامتحان المعتمد */}
      <div
        className={`grid grid-cols-12 items-center gap-2 ${
          compact ? "px-3 py-1.5" : "px-3.5 py-2"
        }`}
      >
        {/* اليمين: اسم الأكاديمية والوصف */}
        <div className="col-span-4 text-right space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5">
            <span style={{ backgroundColor: "#FFFFFF", border: `1.2px solid ${accentHex}`, color: accentHex }} className="w-[18px] h-[18px] rounded-sm flex items-center justify-center text-[10px] font-black overflow-hidden shrink-0">
              {identity.platformLogoUrl ? (
                <img src={identity.platformLogoUrl} alt={academyName} className="w-full h-full object-cover" />
              ) : !identity.platformLogoSymbol || BITMAP_EMOJI_SYMBOL_REGEX.test(identity.platformLogoSymbol) ? (
                <PdfShieldIcon />
              ) : (
                <span>{identity.platformLogoSymbol}</span>
              )}
            </span>
            <span style={{ color: accentHex }} className="font-black text-[11.5px] truncate">{academyName}</span>
          </div>
          <div className="text-[9.5px] font-bold text-slate-600 truncate">
            {isBookletMode ? "مذكرة الشرح والتأسيس والتطبيقات المعتمدة" : "نموذج اختبار وتقييم رسمي معتمد"}
          </div>
        </div>

        {/* الوسط: العنوان الرئيسي + كبسولة الصف/النموذج */}
        <div className="col-span-4 text-center flex flex-col items-center justify-center gap-1 min-w-0">
          <div style={{ color: accentHex }} className="text-[13.5px] font-black tracking-tight leading-tight">{mainTitle}</div>
          <div className="flex flex-wrap items-center justify-center gap-1">
            <span style={{ backgroundColor: isPhotocopy ? "#FFFFFF" : palette?.softSurfaceHex || "#F8FAFC", border: `1px solid ${accentHex}`, color: accentHex, borderRadius: "9999px", padding: "1px 10px" }} className="text-[9.5px] font-black whitespace-nowrap">
              {showGradeBadge ? `الرياضيات — ${gradeName}` : "الرياضيات"}
            </span>
            {formBadge && (
              <span style={{ backgroundColor: accentHex, color: "#FFFFFF", WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }} className="px-2 py-0.5 rounded-full text-[9.5px] font-black shrink-0">
                {formBadge}
              </span>
            )}
            {isSolvedMode && (
              <span style={{ backgroundColor: "#FFFFFF", border: `1.2px solid ${accentHex}`, color: accentHex }} className="px-2 py-0.5 rounded-full text-[9.5px] font-black shrink-0">
                نموذج الإجابة
              </span>
            )}
          </div>
        </div>

        {/* اليسار: بيانات المعلم والهاتف وإجمالي الأفكار أو الزمن */}
        <div className="col-span-4 text-left space-y-0.5 text-[10px] font-bold text-slate-800 min-w-0">
          <div className="truncate">
            المعلم: <strong style={{ color: accentHex }} className="font-black">{teacherName}</strong>
          </div>
          {teacherPhone && (
            <div className="font-mono font-bold text-slate-700 truncate">
              هاتف: {formatNumeralsByModeSSOT(teacherPhone, numeralMode)}
            </div>
          )}
          {isBookletMode && totalIdeasCount > 0 ? (
            <div className="text-[9.5px] font-extrabold text-slate-600 truncate">
              إجمالي الأفكار: ({formatNumeralsByModeSSOT(totalIdeasCount, numeralMode)} أفكار رئيسية)
            </div>
          ) : (
            showDuration && (
              <div className="text-[9.5px] font-black text-slate-700 truncate">
                الزمن: {formatNumeralsByModeSSOT(duration, numeralMode)}
              </div>
            )
          )}
        </div>
      </div>

      {/* الشريط السفلي: معلومات الدرس في المذكرة أو بيانات الطالب في الامتحان */}
      <div
        style={{
          borderTop: `1.2px solid ${accentHex}`,
          backgroundColor: "#FFFFFF",
        }}
        className="px-3.5 py-1 text-[10.5px] font-bold text-slate-900"
      >
        {isBookletMode || !showStudentInfoBar ? (
          <div className="flex items-center justify-between gap-3">
            <span className="truncate">
              <strong style={{ color: accentHex }}>الصف:</strong> {gradeName}
            </span>
            <span className="truncate">
              <strong style={{ color: accentHex }}>الدرس:</strong> {mainTitle}
            </span>
            <span className="shrink-0">
              <strong style={{ color: accentHex }}>المادة:</strong> الرياضيات
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-12 gap-2.5 items-center">
            <div className="col-span-6 flex items-center gap-1.5">
              <span style={{ color: accentHex }} className="shrink-0 font-black">اسم الطالب:</span>
              <span style={{ borderBottom: "1.4px dotted #94A3B8" }} className="flex-1 h-3.5 block" />
            </div>
            <div className="col-span-3 flex items-center gap-1.5">
              <span style={{ color: accentHex }} className="shrink-0 font-black">المجموعة:</span>
              <span style={{ borderBottom: "1.4px dotted #94A3B8" }} className="flex-1 h-3.5 block" />
            </div>
            <div className="col-span-3 flex items-center gap-1.5">
              <span style={{ color: accentHex }} className="shrink-0 font-black">الدرجة:</span>
              <span style={{ backgroundColor: "#FFFFFF", border: `1.2px solid ${accentHex}`, borderRadius: "5px", height: "18px" }} className="flex-1 flex items-center justify-end px-1.5 text-[9.5px] font-black text-slate-500">
                {totalMarks && totalMarks > 0 ? `/ ${formatNumeralsByModeSSOT(totalMarks, numeralMode)}` : ""}
              </span>
            </div>
          </div>
        )}
      </div>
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
  const primaryHex = palette?.primaryHex || "#0F172A";
  const isPhotocopy = primaryHex === "#000000";
  const accentHex = isPhotocopy ? "#0F172A" : primaryHex;
  const { mainTitle, formBadge } = splitExamTitleAndFormBadge(documentTitle);

  return (
    <div
      style={{
        backgroundColor: "#FFFFFF",
        borderBottom: `1.5px solid ${accentHex}`,
        padding: "3px 4px 4px 4px",
        marginBottom: "6px",
      }}
      className="w-full flex items-center justify-between gap-2 text-[10.5px] font-bold text-slate-900 select-none"
    >
      <div className="flex items-center gap-1.5 min-w-0 truncate">
        <span style={{ color: accentHex }} className="font-black truncate">{mainTitle}</span>
        {formBadge && (
          <span
            style={{
              backgroundColor: accentHex,
              color: "#FFFFFF",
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
      <div className="flex items-center gap-2.5 text-[10px] shrink-0">
        <span className="text-slate-700">
          الأستاذ: <strong style={{ color: accentHex }} className="font-black">{teacherName}</strong>
        </span>
        <span
          style={{
            backgroundColor: "#FFFFFF",
            color: accentHex,
            border: `1px solid ${accentHex}`,
            borderRadius: "9999px",
            padding: "0.5px 8px",
          }}
          className="font-mono font-black text-[9.5px]"
        >
          صفحة {formatNumeralsByModeSSOT(pageNumber, numeralMode)} من{" "}
          {formatNumeralsByModeSSOT(totalPages, numeralMode)}
        </span>
      </div>
    </div>
  );
}
