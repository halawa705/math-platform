"use client";

/**
 * @file modern-editorial-page-chrome.tsx
 * @description عناصر الترويسة والتذييل والإطار الجانبي المهشّر وأشرطة الأقسام للقالب المدرسي الحديث (المذكرة والمراجعة)
 * مستجيبة بالكامل لجميع السمات اللونية السبع في المنصة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 245 سطراً).
 */

import React from "react";
import type { OwnerTeacherIdentity } from "../ssot/pdf-teacher-branding-contract";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
export {
  ModernEditorialSectionRibbonBar,
  ModernEditorialSubQuestionBanner,
} from "./modern-editorial-section-banners";

export const MODULE_ID_MODERN_EDITORIAL_PAGE_CHROME =
  "modern_editorial_page_chrome" as const;

export function parseGradeRibbonInfo(
  subtitleAr: string,
  documentTitle: string
): { readonly gradeNumber: string; readonly stageLabelAr: string } {
  const tryDetect = (src: string): { grade?: string; stage?: string } => {
    let grade: string | undefined;
    if (/سادس|(?:^|[\s\-•])6\s*ب(?=$|[\s\-•])/i.test(src)) grade = "6";
    else if (/خامس|(?:^|[\s\-•])5\s*ب(?=$|[\s\-•])/i.test(src)) grade = "5";
    else if (/رابع|(?:^|[\s\-•])4\s*ب(?=$|[\s\-•])/i.test(src)) grade = "4";
    else if (/(?:الصف\s+ال)?ثالث\s+(?:ال)?(?:ابتدائي|إعدادي|اعدادي|ثانوي)|(?:^|[\s\-•])3\s*[بعث](?=$|[\s\-•])/i.test(src)) grade = "3";
    else if (/(?:الصف\s+ال)?ثان[ي|ى]\s+(?:ال)?(?:ابتدائي|إعدادي|اعدادي|ثانوي)|(?:^|[\s\-•])2\s*[بعث](?=$|[\s\-•])/i.test(src)) grade = "2";
    else if (/(?:الصف\s+ال)?أول\s+(?:ال)?(?:ابتدائي|إعدادي|اعدادي|ثانوي)|(?:^|[\s\-•])1\s*[بعث](?=$|[\s\-•])/i.test(src)) grade = "1";

    let stage: string | undefined;
    if (/ابتدائي|(?:^|[\s\-•])\d\s*ب(?=$|[\s\-•])/i.test(src)) stage = "ابتدائي";
    else if (/ثانوي|(?:^|[\s\-•])\d\s*ث(?=$|[\s\-•])/i.test(src)) stage = "ثانوي";
    else if (/إعدادي|اعدادي|(?:^|[\s\-•])\d\s*ع(?=$|[\s\-•])/i.test(src)) stage = "إعدادي";

    return { grade, stage };
  };

  const fromSub = tryDetect(subtitleAr);
  const fromDoc = tryDetect(documentTitle);
  return {
    gradeNumber: fromSub.grade ?? fromDoc.grade ?? "1",
    stageLabelAr: fromSub.stage ?? fromDoc.stage ?? "إعدادي",
  };
}

export function ModernEditorialPageHeader({
  identity,
  palette,
  documentTitle,
  subtitleAr = "",
  customSubtitle = "",
  durationText = "",
  showDuration = false,
  showGradeBadge = true,
  showStudentInfoBar = false,
  isFirstPage = true,
  compact = false,
  isSolvedMode,
  numeralMode,
}: {
  readonly identity: OwnerTeacherIdentity;
  readonly palette: PrintThemePaletteTokens;
  readonly documentTitle: string;
  readonly subtitleAr?: string;
  readonly customSubtitle?: string;
  readonly durationText?: string;
  readonly showDuration?: boolean;
  readonly showGradeBadge?: boolean;
  readonly showStudentInfoBar?: boolean;
  readonly isFirstPage?: boolean;
  readonly compact?: boolean;
  readonly isSolvedMode: boolean;
  readonly numeralMode: NumeralDisplayMode;
}) {
  const isPhotocopy = palette.primaryHex === "#000000";
  const { gradeNumber, stageLabelAr } = parseGradeRibbonInfo(subtitleAr, documentTitle);
  const brandName = identity.platformBrandName || "منصة الفارس";
  const editionLabel = isSolvedMode ? "نسخة الإجابات النموذجية" : "نسخة الطالب";
  const trimmedSub = customSubtitle.trim();
  const trimmedDuration = durationText.trim();

  return (
    <div style={{ marginBottom: compact ? "3px" : "5px" }} className="w-full shrink-0">
      <header
        style={{
          backgroundColor: isPhotocopy ? "#F8FAFC" : palette.badgeBgHex,
          borderBottom: `1.2px solid ${palette.borderHex}66`,
          borderRadius: "4px 4px 0 0",
          minHeight: compact ? "38px" : "46px",
          overflow: "hidden",
        }}
        className="w-full flex items-stretch justify-between gap-2 select-none"
      >
        {/* اليمين: اسم المنصة في الرياضيات + عنوان المستند ونسخة الطالب */}
        <div className={`px-3 ${compact ? "py-0.5" : "py-1"} flex items-center gap-2.5 min-w-0 flex-1`}>
          {identity.platformLogoUrl && (
            <img
              src={identity.platformLogoUrl}
              alt={brandName}
              className={`${compact ? "w-7 h-7" : "w-8 h-8"} rounded-md object-contain shrink-0`}
            />
          )}
          <div className="min-w-0 text-right space-y-0.5">
            <div className="leading-tight flex items-baseline gap-1.5 flex-wrap">
              <span style={{ color: palette.primaryHex }} className={`${compact ? "text-[11.5pt]" : "text-[13pt]"} font-black`}>
                {brandName}
              </span>
              <span style={{ color: palette.secondaryHex }} className="text-[9.5pt] font-extrabold">
                في الرياضيات
              </span>
              {showDuration && trimmedDuration && (
                <span
                  style={{
                    border: `1px solid ${palette.borderHex}66`,
                    color: palette.primaryHex,
                    backgroundColor: "rgba(255,255,255,0.7)",
                  }}
                  className="px-1.5 py-0.2 rounded-full text-[8pt] font-black whitespace-nowrap"
                >
                  الزمن: {formatNumeralsByModeSSOT(trimmedDuration, numeralMode)}
                </span>
              )}
            </div>
            <div
              style={{ color: isPhotocopy ? "#0F172A" : palette.questionKeywordHex }}
              className="text-[8.8pt] font-black leading-tight flex items-center gap-1 min-w-0 flex-wrap"
            >
              <span className="truncate min-w-0">{documentTitle}</span>
              {trimmedSub && (
                <span style={{ color: palette.secondaryHex }} className="shrink-0 whitespace-nowrap font-extrabold">
                  — {trimmedSub}
                </span>
              )}
              <span className="shrink-0 whitespace-nowrap">| {editionLabel}</span>
            </div>
          </div>
        </div>

        {/* اليسار: شارة الصف المصمتة المميزة (تُخفى عند الرغبة) */}
        {showGradeBadge && (
          <div
            style={{
              backgroundColor: palette.primaryHex,
              color: "#FFFFFF",
            }}
            className="shrink-0 flex items-center gap-2 px-3.5 py-1.5"
          >
            <span
              style={{
                border: "1.8px solid rgba(255, 255, 255, 0.92)",
                borderRadius: "3px",
                minWidth: "24px",
                height: "24px",
              }}
              className="inline-flex items-center justify-center text-[13pt] font-black leading-none px-1"
            >
              {formatNumeralsByModeSSOT(gradeNumber, numeralMode)}
            </span>
            <span className="text-[12.5pt] font-black tracking-tight">{stageLabelAr}</span>
          </div>
        )}
      </header>
      {isFirstPage && showStudentInfoBar && (
        <div
          style={{
            backgroundColor: isPhotocopy ? "#FFFFFF" : palette.ruleBgHex,
            borderBottom: `1px solid ${palette.borderHex}55`,
          }}
          className="px-3 py-0.5 flex flex-wrap items-center justify-between gap-2 text-[7.8pt] font-black text-slate-800"
        >
          <span>اسم الطالب: ....................................</span>
          <span>المجموعة: ...............</span>
          <span>الفصل: .........</span>
          <span style={{ color: palette.primaryHex }}>الدرجة: ........</span>
        </div>
      )}
    </div>
  );
}

export function ModernEditorialSideHatchedRails({
  palette,
  pageKey,
}: {
  readonly palette: PrintThemePaletteTokens;
  readonly pageKey: string | number;
}) {
  const patternId = `editorial-hatch-${String(pageKey).replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const strokeColor = palette.primaryHex === "#000000" ? "#475569" : palette.borderHex;

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        top: "64px",
        bottom: "44px",
        right: "7px",
        left: "7px",
        pointerEvents: "none",
        zIndex: 5,
      }}
    >
      <svg
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
      >
        <defs>
          <pattern
            id={patternId}
            width="5"
            height="5"
            patternTransform="rotate(45)"
            patternUnits="userSpaceOnUse"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="5"
              stroke={strokeColor}
              strokeWidth="1.4"
              strokeOpacity="0.68"
            />
          </pattern>
        </defs>
        <rect x="0" y="0" width="4" height="100%" fill={`url(#${patternId})`} />
        <line x1="4.2" y1="0" x2="4.2" y2="100%" stroke={strokeColor} strokeWidth="0.6" strokeOpacity="0.45" />
        <rect x="calc(100% - 4px)" y="0" width="4" height="100%" fill={`url(#${patternId})`} />
        <line x1="calc(100% - 4.2px)" y1="0" x2="calc(100% - 4.2px)" y2="100%" stroke={strokeColor} strokeWidth="0.6" strokeOpacity="0.45" />
      </svg>
    </div>
  );
}

export function ModernEditorialPageFooter({
  identity,
  palette,
  pageNumber,
  numeralMode,
  showFooter = true,
}: {
  readonly identity: OwnerTeacherIdentity;
  readonly palette: PrintThemePaletteTokens;
  readonly pageNumber: number;
  readonly numeralMode: NumeralDisplayMode;
  readonly showFooter?: boolean;
}) {
  if (!showFooter) return null;
  const isPhotocopy = palette.primaryHex === "#000000";
  const teacherName = identity.teacherFullName || "أ/ إسلام محمد";
  const teacherPhone = identity.teacherPhone || "";

  return (
    <footer
      style={{
        backgroundColor: isPhotocopy ? "#F8FAFC" : palette.badgeBgHex,
        borderTop: `1px solid ${palette.borderHex}55`,
        minHeight: "28px",
        display: "grid",
        gridTemplateColumns: "1fr auto 1fr",
        alignItems: "stretch",
      }}
      className="w-full text-[9.8pt] font-black select-none shrink-0"
    >
      <div className="px-3.5 flex items-center justify-start truncate">
        <span style={{ color: palette.primaryHex }}>{teacherName}</span>
      </div>
      <div
        style={{
          backgroundColor: palette.primaryHex,
          color: "#FFFFFF",
          minWidth: "36px",
        }}
        className="px-3 flex items-center justify-center font-mono text-[10.5pt] font-black"
      >
        {formatNumeralsByModeSSOT(pageNumber, numeralMode)}
      </div>
      <div className="px-3.5 flex items-center justify-end font-mono truncate">
        <span dir="ltr" style={{ color: palette.primaryHex }}>
          {teacherPhone ? formatNumeralsByModeSSOT(teacherPhone, numeralMode) : ""}
        </span>
      </div>
    </footer>
  );
}
