"use client";

/**
 * @file official-school-exam-frame-and-footer.tsx
 * @description عناصر الإطار والتذييل وفواصل الأفكار وصندوق الاعتماد لقالب ورقة الامتحان الرسمي،
 * بالإضافة إلى الإطار الكلاسيكي المستخدم في القالب السيادي (`OfficialSchoolCornerCropMarks`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 270 سطراً).
 */

import React from "react";
import type { OwnerTeacherIdentity } from "../ssot/pdf-teacher-branding-contract";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import { PdfSparkleIcon } from "./pdf-inline-vector-badge-icons";

export const MODULE_ID_OFFICIAL_SCHOOL_EXAM_FRAME_AND_FOOTER =
  "official_school_exam_frame_and_footer" as const;

export function OfficialSchoolCornerCropMarks({
  primaryHex = "#172B5E",
  accentHex = "#4A6FA5",
}: {
  readonly primaryHex?: string;
  readonly accentHex?: string;
}) {
  const cornerBase: React.CSSProperties = {
    position: "absolute",
    width: "22px",
    height: "22px",
    pointerEvents: "none",
  };

  return (
    <div
      style={{
        position: "absolute",
        top: "6px",
        right: "6px",
        bottom: "6px",
        left: "6px",
        border: `2px solid ${primaryHex}`,
        borderRadius: "10px",
        boxShadow: `inset 0 0 0 2px #ffffff, 0 0 0 1px ${accentHex}33`,
        pointerEvents: "none",
        zIndex: 20,
      }}
      className="page-frame"
      aria-hidden="true"
    >
      <svg
        width="776"
        height="1105"
        viewBox="0 0 776 1105"
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{
          position: "absolute",
          top: "3px",
          right: "3px",
          bottom: "3px",
          left: "3px",
          width: "calc(100% - 6px)",
          height: "calc(100% - 6px)",
          pointerEvents: "none",
          display: "block",
        }}
      >
        <rect
          x="0.6"
          y="0.6"
          width="774.8"
          height="1103.8"
          rx="7"
          ry="7"
          fill="none"
          stroke={accentHex}
          strokeOpacity={0.55}
          strokeWidth={1.2}
          strokeDasharray="5 3.5"
        />
      </svg>
      <span style={{ ...cornerBase, top: "-2px", right: "-2px", borderTop: `4px solid ${primaryHex}`, borderRight: `4px solid ${primaryHex}`, borderTopRightRadius: "9px" }} />
      <span style={{ ...cornerBase, top: "-2px", left: "-2px", borderTop: `4px solid ${primaryHex}`, borderLeft: `4px solid ${primaryHex}`, borderTopLeftRadius: "9px" }} />
      <span style={{ ...cornerBase, bottom: "-2px", right: "-2px", borderBottom: `4px solid ${primaryHex}`, borderRight: `4px solid ${primaryHex}`, borderBottomRightRadius: "9px" }} />
      <span style={{ ...cornerBase, bottom: "-2px", left: "-2px", borderBottom: `4px solid ${primaryHex}`, borderLeft: `4px solid ${primaryHex}`, borderBottomLeftRadius: "9px" }} />
    </div>
  );
}

export interface OfficialSchoolPageFooterBarProps {
  readonly identity: OwnerTeacherIdentity;
  readonly pageNumber: number;
  readonly totalPages: number;
  readonly numeralMode?: NumeralDisplayMode;
  readonly palette?: PrintThemePaletteTokens;
}

export function OfficialSchoolPageFooterBar({
  identity,
  pageNumber,
  totalPages,
  numeralMode = "western",
  palette,
}: OfficialSchoolPageFooterBarProps) {
  const teacherName = identity.teacherFullName || "أ/ إسلام محمد";
  const teacherPhone = identity.teacherPhone || "";
  const academyName = identity.platformBrandName || "أكاديمية وسنتر الفارس";
  const primaryHex = palette?.primaryHex || "#0F172A";
  const accentHex = primaryHex === "#000000" ? "#0F172A" : primaryHex;

  return (
    <footer
      style={{
        borderTop: `1.2px solid ${accentHex}`,
        paddingTop: "4px",
      }}
      className="w-full flex items-center justify-between text-[10px] font-bold text-slate-800 select-none break-inside-avoid print:break-inside-avoid"
    >
      <span style={{ color: accentHex }} className="font-black truncate">
        الأستاذ: {teacherName}
      </span>
      <span className="inline-flex items-center gap-1 text-slate-700 font-black">
        <PdfSparkleIcon />
        <span>
          صفحة {formatNumeralsByModeSSOT(pageNumber, numeralMode)} من{" "}
          {formatNumeralsByModeSSOT(totalPages, numeralMode)}
        </span>
      </span>
      <span className="font-mono font-black text-slate-800 truncate">
        {teacherPhone ? `واتساب: ${formatNumeralsByModeSSOT(teacherPhone, numeralMode)}` : academyName}
      </span>
    </footer>
  );
}

export function OfficialSchoolEndWishBanner({ palette }: { readonly palette?: PrintThemePaletteTokens }) {
  const primaryHex = palette?.primaryHex || "#0F172A";
  const accentHex = primaryHex === "#000000" ? "#0F172A" : primaryHex;
  return (
    <div
      style={{
        backgroundColor: "#FFFFFF",
        border: `1.3px dashed ${accentHex}`,
        borderRadius: "8px",
        padding: "3px 10px",
        margin: "4px 0",
        color: accentHex,
      }}
      className="w-full text-center text-[10.5px] font-black flex items-center justify-center gap-1.5 break-inside-avoid print:break-inside-avoid"
    >
      <span className="inline-flex items-center gap-1.5">
        <PdfSparkleIcon />
        <span>مع أطيب تمنياتي لكم بالتفوق والدرجة النهائية</span>
        <PdfSparkleIcon />
      </span>
    </div>
  );
}

export function OfficialSchoolIdeaEndDivider({
  ideaIndex,
  numeralMode = "western",
  palette,
}: {
  readonly ideaIndex: number;
  readonly numeralMode?: NumeralDisplayMode;
  readonly palette?: PrintThemePaletteTokens;
}) {
  const primaryHex = palette?.primaryHex || "#0F172A";
  const accentHex = primaryHex === "#000000" ? "#0F172A" : primaryHex;
  return (
    <div className="w-full flex items-center gap-2 py-1 select-none break-inside-avoid print:break-inside-avoid">
      <div
        style={{
          borderTop: `1.8px solid ${accentHex}`,
          borderBottom: `1px solid ${accentHex}`,
          height: "4px",
        }}
        className="flex-1"
      />
      <span
        style={{
          backgroundColor: "#FFFFFF",
          border: `1.3px solid ${accentHex}`,
          color: accentHex,
          borderRadius: "9999px",
          padding: "1px 12px",
        }}
        className="text-[10px] font-black whitespace-nowrap shrink-0"
      >
        ═══ نهاية الفكرة ({formatNumeralsByModeSSOT(ideaIndex, numeralMode)}) ═══
      </span>
      <div
        style={{
          borderTop: `1.8px solid ${accentHex}`,
          borderBottom: `1px solid ${accentHex}`,
          height: "4px",
        }}
        className="flex-1"
      />
    </div>
  );
}

export function OfficialSchoolAccreditationBox({
  identity,
  palette,
  numeralMode = "western",
}: {
  readonly identity: OwnerTeacherIdentity;
  readonly palette?: PrintThemePaletteTokens;
  readonly numeralMode?: NumeralDisplayMode;
}) {
  const primaryHex = palette?.primaryHex || "#0F172A";
  const isPhotocopy = primaryHex === "#000000";
  const accentHex = isPhotocopy ? "#0F172A" : primaryHex;
  const softBgHex = isPhotocopy ? "#F8FAFC" : palette?.softSurfaceHex || "#F8FAFC";
  const teacherName = identity.teacherFullName || "أ/ إسلام محمد";
  const teacherPhone = identity.teacherPhone || "—";
  const academyName = identity.platformBrandName || "أكاديمية وسنتر الفارس";

  return (
    <div
      style={{
        backgroundColor: "#FFFFFF",
        border: `1.8px solid ${accentHex}`,
        borderRadius: "9px",
        padding: "8px 12px",
      }}
      className="w-full space-y-2 break-inside-avoid print:break-inside-avoid select-none"
    >
      <div className="flex justify-center">
        <span style={{ backgroundColor: accentHex, color: "#FFFFFF", borderRadius: "5px", padding: "1.5px 14px", WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }} className="text-[10.5px] font-black">
          اعتماد وإشراف المذكرة التعليمية
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div
          style={{
            backgroundColor: softBgHex,
            border: `1px solid ${isPhotocopy ? "#CBD5E1" : palette?.borderHex || "#CBD5E1"}`,
            borderRadius: "7px",
            padding: "5px 6px",
          }}
        >
          <div className="text-[9.5px] font-bold text-slate-600">معلم المادة المعتمد</div>
          <div style={{ color: accentHex }} className="text-[11px] font-black truncate">
            {teacherName}
          </div>
        </div>
        <div
          style={{
            backgroundColor: softBgHex,
            border: `1px solid ${isPhotocopy ? "#CBD5E1" : palette?.borderHex || "#CBD5E1"}`,
            borderRadius: "7px",
            padding: "5px 6px",
          }}
        >
          <div className="text-[9.5px] font-bold text-slate-600">للتواصل والواتساب</div>
          <div style={{ color: accentHex }} className="text-[11px] font-black font-mono truncate">
            {formatNumeralsByModeSSOT(teacherPhone, numeralMode)}
          </div>
        </div>
        <div
          style={{
            backgroundColor: softBgHex,
            border: `1px solid ${isPhotocopy ? "#CBD5E1" : palette?.borderHex || "#CBD5E1"}`,
            borderRadius: "7px",
            padding: "5px 6px",
          }}
        >
          <div className="text-[9.5px] font-bold text-slate-600">الصرح التعليمي</div>
          <div style={{ color: accentHex }} className="text-[11px] font-black truncate">
            {academyName}
          </div>
        </div>
      </div>

      <div style={{ borderTop: `1px solid ${isPhotocopy ? "#E2E8F0" : palette?.borderHex || "#E2E8F0"}`, color: accentHex }} className="pt-1 text-center text-[10px] font-black flex items-center justify-center gap-1.5">
        <span>مع أطيب التمنيات لجميع الطلاب بالتفوق الدائم والدرجة النهائية</span>
        <PdfSparkleIcon />
      </div>
    </div>
  );
}
