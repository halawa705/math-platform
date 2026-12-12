"use client";

/**
 * @file modern-editorial-discrete-page-sheet.tsx
 * @description ورقة A4 منفصلة ومعزولة خاصة بالقالب المدرسي الحديث (`modern_editorial_handout`):
 * تدعم الصفحات الطولية الافتراضية، وتدوير ورقة الجدول العريض المتعذّر فقط بالعرض (`landscape`)
 * مع توسيط وتحجيم متجاوب نظيف في المعاينة والطباعة دون أي تداخل مع القوالب الأخرى.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import React from "react";
import type { PDFPrintSettingsStateSSOT, PrintFontFamilySpecification } from "../ssot/pdf-print-settings-ssot";
import { resolveEffectiveHeaderIdentitySSOT } from "../ssot/pdf-print-settings-ssot";
import type { OwnerTeacherIdentity } from "../ssot/pdf-teacher-branding-contract";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import type { FlowItem, FlowPage } from "./flow-item-model";
import { resolveFlowPageDimensions } from "./flow-page-geometry-constants";
import {
  ModernEditorialPageFooter,
  ModernEditorialPageHeader,
  ModernEditorialSideHatchedRails,
} from "./modern-editorial-page-chrome";
import { PdfDecorativeWatermarkLayer } from "./pdf-decorative-watermark-layer";

export const MODULE_ID_MODERN_EDITORIAL_DISCRETE_PAGE_SHEET =
  "modern_editorial_discrete_page_sheet" as const;

export interface ModernEditorialDiscretePageSheetProps {
  readonly page: FlowPage;
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly identity: OwnerTeacherIdentity;
  readonly palette: PrintThemePaletteTokens;
  readonly activeFont: PrintFontFamilySpecification;
  readonly subtitleAr?: string;
  readonly isSolvedMode: boolean;
  readonly renderFlowItem: (
    item: FlowItem,
    extraStretchPx?: number,
    trimmedLinesCount?: number
  ) => React.ReactNode;
}

export const ModernEditorialDiscretePageSheet = React.memo(
  function ModernEditorialDiscretePageSheet({
    page,
    settings,
    identity,
    palette,
    activeFont,
    subtitleAr = "",
    isSolvedMode,
    renderFlowItem,
  }: ModernEditorialDiscretePageSheetProps) {
    const baseOrientation = settings.pageOrientation ?? "portrait";
    const sheetOrientation = page.pageOrientation ?? baseOrientation;
    const pageDims = resolveFlowPageDimensions(sheetOrientation);
    const baseDims = resolveFlowPageDimensions(baseOrientation);
    const effectiveIdentity = resolveEffectiveHeaderIdentitySSOT(identity, settings);
    const mixedScaleFactor =
      sheetOrientation !== baseOrientation
        ? Number((baseDims.pageWidthPx / pageDims.pageWidthPx).toFixed(4))
        : 1;
    const isMixedScaled = mixedScaleFactor < 1;

    const sheetSection = (
      <section
        data-pdf-page-number={page.pageNumber}
        data-page-orientation={sheetOrientation}
        style={{
          width: `${pageDims.pageWidthPx}px`,
          height: `${pageDims.pageHeightPx}px`,
          minWidth: `${pageDims.pageWidthPx}px`,
          backgroundColor: "#ffffff",
          color: "#0f172a",
          fontFamily: activeFont.cssFontStack,
          fontSize: `${settings.exactFontSizePt}pt`,
          lineHeight: activeFont.optimalLineHeight,
          isolation: "isolate",
          transform: isMixedScaled ? `scale(${mixedScaleFactor})` : undefined,
          transformOrigin: isMixedScaled ? "top center" : undefined,
        }}
        className={`sovereign-a4-page-sheet bg-white text-slate-950 shadow-2xl ${
          settings.boldProseText ? "pdf-bold-prose" : "pdf-normal-prose"
        } ${
          settings.boldMathExpressions !== false ? "pdf-bold-math" : "pdf-normal-math"
        } px-[16px] py-[12px] flex flex-col justify-between relative overflow-hidden rounded-sm border border-slate-300 print:border-0 print:rounded-none print:shadow-none`}
      >
        <ModernEditorialSideHatchedRails palette={palette} pageKey={page.pageNumber} />

        <div className="w-full min-w-0 flex-1 flex flex-col relative z-10">
          <ModernEditorialPageHeader
            identity={effectiveIdentity}
            palette={palette}
            documentTitle={settings.customDocumentTitle}
            subtitleAr={subtitleAr}
            customSubtitle={settings.headerCustomSubtitle}
            durationText={settings.customDurationText}
            showDuration={settings.headerShowDuration}
            showGradeBadge={settings.headerShowGradeBadge !== false}
            showStudentInfoBar={Boolean(settings.headerShowStudentInfoBar)}
            isFirstPage={page.isFirstPage}
            compact={settings.compactHeader}
            isSolvedMode={isSolvedMode}
            numeralMode={settings.numeralMode}
          />

          <div className="w-full min-w-0 flex flex-col" style={{ gap: `${page.gapPx}px` }}>
            {page.segments.map((segment) => {
              if (segment.kind !== "full") return null;
              const allowEssayAutoFill = settings.autoFillExamEssaySpace !== false;
              const targetHeightPx = page.targetHeightPxById[segment.item.id];
              const extraStretchPx =
                allowEssayAutoFill && targetHeightPx !== undefined
                  ? Math.max(0, targetHeightPx - segment.heightPx)
                  : 0;
              const trimmedLinesCount = page.trimmedLinesById?.[segment.item.id] ?? 0;
              return (
                <div
                  key={segment.item.id}
                  className="w-full min-w-0 flex flex-col"
                  style={allowEssayAutoFill && targetHeightPx ? { minHeight: `${targetHeightPx}px` } : undefined}
                >
                  <div className="flex-1 min-w-0 flex flex-col">
                    {renderFlowItem(segment.item, extraStretchPx, trimmedLinesCount)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 w-full">
          <ModernEditorialPageFooter
            identity={effectiveIdentity}
            palette={palette}
            pageNumber={page.pageNumber}
            numeralMode={settings.numeralMode}
            showFooter={settings.headerShowFooter !== false}
          />
        </div>

        <PdfDecorativeWatermarkLayer
          settings={settings}
          teacherFallbackName={effectiveIdentity.teacherFullName}
          palette={palette}
        />
      </section>
    );

    if (!isMixedScaled) return sheetSection;

    return (
      <div
        style={{
          width: `${baseDims.pageWidthPx}px`,
          height: `${Math.round(pageDims.pageHeightPx * mixedScaleFactor)}px`,
        }}
        className="mixed-orientation-sheet-shell flex justify-center items-start overflow-visible print:w-auto print:h-auto print:block"
      >
        {sheetSection}
      </div>
    );
  }
);
