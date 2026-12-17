"use client";

/**
 * @file flow-measurement-staging-platform.tsx
 * @description منصة القياس الخفية: تعرض كل كائن تدفق بعرضه الحقيقي (عمود أو كامل)، والأسئلة ذات عرض العمود تُقاس أيضاً بعرض الصفحة
 * الكامل (مفتاح ::full) لأن البطاقة مرنة العرض، كما تقيس الترويسة الأولى والجارية والتذييل لاشتقاق ميزانية الصفحة الفعلية.
 * كل غلاف `display: flow-root` ليحتوي هوامش الأبناء (my-1 في الكبسولة) تماماً كما تفعل عناصر flex في الصفحة الحقيقية؛
 * كان غيابه يجعل القياس أقل من الواقع بـ 8px لكل كبسولة فتفيض الصفحة ويُقصّ تذييلها.
 */

import React from "react";
import type { PrintFontFamilySpecification, PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import { resolveEffectiveHeaderIdentitySSOT } from "../ssot/pdf-print-settings-ssot";
import type { OwnerTeacherIdentity } from "../ssot/pdf-teacher-branding-contract";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import { fullWidthHeightKey, type FlowItem } from "./flow-item-model";
import { buildSolutionSplitVariants } from "./flow-solution-split-variants-builder";
import { resolveFlowPageDimensions } from "./flow-page-geometry-constants";
import {
  SovereignFirstPageHeader,
  SovereignPageNumberFooterBar,
  SovereignRunningPageHeader,
} from "./sovereign-a4-page-chrome-elements";
import {
  OfficialSchoolFirstPageHeader,
  OfficialSchoolRunningPageHeader,
} from "./official-school-exam-page-chrome";
import { OfficialSchoolPageFooterBar } from "./official-school-exam-frame-and-footer";

export const MODULE_ID_FLOW_MEASUREMENT_STAGING_PLATFORM = "flow_measurement_staging_platform" as const;

export interface FlowMeasurementStagingPlatformProps {
  readonly stagingRef: React.RefObject<HTMLDivElement | null>;
  readonly flowItems: readonly FlowItem[];
  readonly renderFlowItem: (item: FlowItem) => React.ReactNode;
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly identity: OwnerTeacherIdentity;
  readonly palette: PrintThemePaletteTokens;
  readonly activeFont: PrintFontFamilySpecification;
  readonly subtitleAr: string;
  readonly isSolvedMode: boolean;
  readonly totalIdeasCount: number;
  readonly totalQuestionsCount: number;
  readonly totalMarks: number;
  readonly skipSplitVariants?: boolean;
  readonly customFirstHeader?: React.ReactNode;
  readonly customRunningHeader?: React.ReactNode;
  readonly customFooter?: React.ReactNode;
  readonly isBookletDocument?: boolean;
}

const WRAPPER_BASE_STYLE: React.CSSProperties = { display: "flow-root" };

export function FlowMeasurementStagingPlatform(props: FlowMeasurementStagingPlatformProps) {
  const {
    stagingRef,
    flowItems,
    renderFlowItem,
    settings,
    identity,
    palette,
    activeFont,
    skipSplitVariants = false,
    customFirstHeader,
    customRunningHeader,
    customFooter,
  } = props;
  const numeralMode = settings.numeralMode;
  const dims = resolveFlowPageDimensions(settings.pageOrientation);
  const effectiveIdentity = resolveEffectiveHeaderIdentitySSOT(identity, settings);
  const effectiveSubtitle = settings.headerCustomSubtitle?.trim() || props.subtitleAr;
  const showFooter = settings.headerShowFooter !== false;
  // نسخ رأس/ذيل الأمثلة المحلولة (تقسيم الحل بين صفحتين) تُقاس بعرض الصفحة الكامل عند استقرار الدرجة النهائية.
  const splitVariantItems = React.useMemo(
    () => (skipSplitVariants ? [] : [...buildSolutionSplitVariants(flowItems).values()].flatMap((vs) => vs.flatMap((v) => [v.head, v.tail]))),
    [flowItems, skipSplitVariants]
  );
  return (
    <div
      ref={stagingRef}
      dir="rtl"
      aria-hidden="true"
      data-flow-staging="true"
      className={`${settings.boldProseText ? "pdf-bold-prose" : "pdf-normal-prose"} ${
        settings.boldMathExpressions !== false ? "pdf-bold-math" : "pdf-normal-math"
      }`}
      style={{
        width: `${dims.innerWidthPx}px`,
        position: "absolute",
        top: "-99999px",
        left: "-99999px",
        visibility: "hidden",
        pointerEvents: "none",
        fontFamily: activeFont.cssFontStack,
        fontSize: `${settings.exactFontSizePt}pt`,
        lineHeight: activeFont.optimalLineHeight,
      }}
    >
      <div data-flow-chrome="first" style={WRAPPER_BASE_STYLE}>
        {customFirstHeader ? (
          customFirstHeader
        ) : settings.paperTemplateId === "official_school_exam" ? (
          <OfficialSchoolFirstPageHeader
            identity={effectiveIdentity}
            documentTitle={settings.customDocumentTitle}
            subtitleAr={effectiveSubtitle}
            durationText={settings.customDurationText}
            numeralMode={numeralMode}
            isSolvedMode={props.isSolvedMode}
            palette={palette}
            showStudentInfoBar={settings.headerShowStudentInfoBar ?? true}
            showGradeBadge={settings.headerShowGradeBadge !== false}
            showDuration={settings.headerShowDuration !== false}
            compact={settings.compactHeader}
            totalMarks={props.totalMarks}
            totalIdeasCount={props.totalIdeasCount}
            isBookletMode={Boolean(props.isBookletDocument)}
          />
        ) : (
          <SovereignFirstPageHeader
            identity={effectiveIdentity} palette={palette} documentTitle={settings.customDocumentTitle} subtitleAr={effectiveSubtitle}
            isSolvedMode={props.isSolvedMode} totalIdeasCount={props.totalIdeasCount}
            totalQuestionsCount={props.totalQuestionsCount} totalMarks={props.totalMarks} numeralMode={numeralMode}
            compact={settings.compactHeader}
            showStudentInfoBar={settings.headerShowStudentInfoBar ?? true}
            durationText={settings.customDurationText}
            showDuration={Boolean(settings.headerShowDuration)}
          />
        )}
      </div>
      <div data-flow-chrome="running" style={WRAPPER_BASE_STYLE}>
        {customRunningHeader ? (
          customRunningHeader
        ) : settings.paperTemplateId === "official_school_exam" ? (
          <OfficialSchoolRunningPageHeader
            identity={effectiveIdentity}
            documentTitle={settings.customDocumentTitle}
            subtitleAr={effectiveSubtitle}
            pageNumber={88}
            totalPages={88}
            numeralMode={numeralMode}
            palette={palette}
          />
        ) : (
          <SovereignRunningPageHeader
            identity={effectiveIdentity} palette={palette} documentTitle={settings.customDocumentTitle}
            subtitleAr={effectiveSubtitle} pageNumber={88} totalPages={88} numeralMode={numeralMode}
          />
        )}
      </div>
      <div data-flow-chrome="footer" style={WRAPPER_BASE_STYLE}>
        {!showFooter ? null : customFooter ? (
          customFooter
        ) : settings.paperTemplateId === "official_school_exam" ? (
          <OfficialSchoolPageFooterBar identity={effectiveIdentity} pageNumber={88} totalPages={88} numeralMode={numeralMode} palette={palette} />
        ) : (
          <SovereignPageNumberFooterBar identity={effectiveIdentity} palette={palette} pageNumber={88} totalPages={88} numeralMode={numeralMode} />
        )}
      </div>

      {flowItems.map((item) => {
        const needsLandscapeWidth =
          "requiresLandscapePage" in item && Boolean(item.requiresLandscapePage);
        const itemWidthPx =
          item.span === "column"
            ? dims.columnWidthPx
            : needsLandscapeWidth
              ? resolveFlowPageDimensions("landscape").innerWidthPx
              : dims.innerWidthPx;
        return (
          <React.Fragment key={item.id}>
            <div
              data-flow-item-id={item.id}
              className="min-w-0"
              style={{ ...WRAPPER_BASE_STYLE, width: `${itemWidthPx}px` }}
            >
              {renderFlowItem(item)}
            </div>
            {item.kind === "question" && item.span === "column" && (
              <div
                data-flow-item-id={fullWidthHeightKey(item.id)}
                className="min-w-0"
                style={{ ...WRAPPER_BASE_STYLE, width: `${dims.innerWidthPx}px` }}
              >
                {renderFlowItem(item)}
              </div>
            )}
          </React.Fragment>
        );
      })}
      {splitVariantItems.map((item) => (
        <React.Fragment key={item.id}>
          <div
            data-flow-item-id={item.id}
            className="min-w-0"
            style={{ ...WRAPPER_BASE_STYLE, width: item.span === "column" ? `${dims.columnWidthPx}px` : `${dims.innerWidthPx}px` }}
          >
            {renderFlowItem(item)}
          </div>
          {item.kind === "question" && (
            <div
              data-flow-item-id={`${item.id}::col`}
              className="min-w-0"
              style={{ ...WRAPPER_BASE_STYLE, width: `${dims.columnWidthPx}px` }}
            >
              {renderFlowItem({ ...item, span: "column" })}
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

