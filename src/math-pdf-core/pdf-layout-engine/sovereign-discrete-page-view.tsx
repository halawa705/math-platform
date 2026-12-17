"use client";

/**
 * @file sovereign-discrete-page-view.tsx
 * @description ورقة A4 منفصلة (794×1123px) تعرض مقاطع التدفق: مقاطع بعرض كامل، ومقاطع بعمودين متوازنين (الأيمن ثم الأيسر).
 * حجم الخط ثابت = الحجم المختار بالضبط (لا تصغير)، والفراغ المتبقي يُوزَّع كمسافة مرنة ثم كتمديد محدود لبطاقات الأسئلة (targetHeightPxById).
 */

import React from "react";
import type { PDFPrintSettingsStateSSOT, PrintFontFamilySpecification } from "../ssot/pdf-print-settings-ssot";
import { resolveEffectiveHeaderIdentitySSOT } from "../ssot/pdf-print-settings-ssot";
import type { OwnerTeacherIdentity } from "../ssot/pdf-teacher-branding-contract";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import type { FlowItem, FlowPage } from "./flow-item-model";
import {
  FLOW_COLUMN_GAP_PX,
  resolveFlowPageDimensions,
} from "./flow-page-geometry-constants";
import {
  SovereignFirstPageHeader,
  SovereignPageNumberFooterBar,
  SovereignRunningPageHeader,
} from "./sovereign-a4-page-chrome-elements";
import {
  OfficialSchoolFirstPageHeader,
  OfficialSchoolRunningPageHeader,
} from "./official-school-exam-page-chrome";
import {
  OfficialSchoolCornerCropMarks,
  OfficialSchoolPageFooterBar,
} from "./official-school-exam-frame-and-footer";
import { PdfDecorativeWatermarkLayer } from "./pdf-decorative-watermark-layer";

export const MODULE_ID_SOVEREIGN_DISCRETE_PAGE_VIEW =
  "sovereign_discrete_page_view" as const;

export interface SovereignDiscretePageViewProps {
  readonly page: FlowPage;
  readonly totalPagesCount: number;
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly identity: OwnerTeacherIdentity;
  readonly palette: PrintThemePaletteTokens;
  readonly activeFont: PrintFontFamilySpecification;
  readonly subtitleAr?: string;
  readonly isSolvedMode: boolean;
  readonly totalIdeasCount: number;
  readonly totalQuestionsCount: number;
  readonly totalMarks: number;
  readonly isBookletDocument?: boolean;
  readonly renderFlowItem: (item: FlowItem, extraStretchPx?: number, extraAutoFillLines?: number) => React.ReactNode;
}

function isAutoFillEssayCandidate(item: FlowItem): boolean {
  return (
    item.kind === "question" &&
    item.question.kind !== "mcq" &&
    !(item.question.mcqChoicesAr && item.question.mcqChoicesAr.length > 0) &&
    !item.question.hasCustomAnswerLines
  );
}

export function computeExamPageAutoFillEssayLines(params: {
  readonly page: FlowPage;
  readonly isSchoolExam: boolean;
  readonly isSolvedMode: boolean;
  readonly autoFillExamEssaySpace?: boolean;
  readonly answerSpaceStyle?: string;
}): number {
  if (!params.isSchoolExam || params.isSolvedMode || params.autoFillExamEssaySpace === false || params.answerSpaceStyle === "hidden") {
    return 0;
  }
  const pageItems: FlowItem[] = [];
  for (const seg of params.page.segments) {
    if (seg.kind === "full") pageItems.push(seg.item);
    else pageItems.push(...seg.rightItems, ...seg.leftItems);
  }
  const essayCount = pageItems.filter(isAutoFillEssayCandidate).length;
  const remainingSlackPx = Math.max(0, params.page.budgetHeightPx - params.page.usedHeightPx - 16);
  if (essayCount <= 0 || remainingSlackPx < 24 * essayCount) return 0;
  return Math.min(8, Math.floor(remainingSlackPx / (essayCount * 24)));
}

/** غلاف الكائن في الصفحة: يمنحه الارتفاع المستهدف (عند التمديد) ويملأ المحتوى هذا الارتفاع بدل ترك فراغ تحت البطاقة. */
function FlowItemSlot({ item, baseHeightPx, targetHeightPx, renderFlowItem, isSchoolExam = false, extraEssayLines = 0 }: {
  readonly item: FlowItem;
  readonly baseHeightPx?: number;
  readonly targetHeightPx: number | undefined;
  readonly renderFlowItem: (item: FlowItem, extraStretchPx?: number, extraAutoFillLines?: number) => React.ReactNode;
  readonly isSchoolExam?: boolean;
  readonly extraEssayLines?: number;
}) {
  const extraStretchPx = !isSchoolExam && targetHeightPx && baseHeightPx !== undefined ? Math.max(0, targetHeightPx - baseHeightPx) : 0;
  const appliedLines = extraEssayLines > 0 && isAutoFillEssayCandidate(item) ? extraEssayLines : 0;
  return (
    <div className="w-full min-w-0 flex flex-col" style={!isSchoolExam && targetHeightPx ? { minHeight: `${targetHeightPx}px` } : undefined}>
      <div className="flex-1 min-w-0 flex flex-col">{renderFlowItem(item, extraStretchPx, appliedLines)}</div>
    </div>
  );
}

function FlowColumn({ items, gapPx, targets, renderFlowItem, isSchoolExam = false, extraEssayLines = 0 }: {
  readonly items: readonly FlowItem[];
  readonly gapPx: number;
  readonly targets: Readonly<Record<string, number>>;
  readonly renderFlowItem: (item: FlowItem, extraStretchPx?: number, extraAutoFillLines?: number) => React.ReactNode;
  readonly isSchoolExam?: boolean;
  readonly extraEssayLines?: number;
}) {
  return (
    <div className="flex flex-col min-w-0" style={{ gap: `${gapPx}px` }}>
      {items.map((item) => (
        <FlowItemSlot key={item.id} item={item} targetHeightPx={targets[item.id]} renderFlowItem={renderFlowItem} isSchoolExam={isSchoolExam} extraEssayLines={extraEssayLines} />
      ))}
    </div>
  );
}

export const SovereignDiscretePageView = React.memo(function SovereignDiscretePageView({
  page, totalPagesCount, settings, identity, palette, activeFont, subtitleAr = "",
  isSolvedMode, totalIdeasCount, totalQuestionsCount, totalMarks, isBookletDocument = false, renderFlowItem,
}: SovereignDiscretePageViewProps) {
  const isSchoolExam = settings.paperTemplateId === "official_school_exam";
  const isSchoolBooklet = Boolean(
    isSchoolExam &&
      (isBookletDocument ||
        page.segments.some((s) =>
          s.kind === "full"
            ? s.item.kind === "idea_capsule" ||
              s.item.kind === "official_practice_header" ||
              (s.item.kind === "question" && (s.item.isWorkedExample || s.item.isPracticeDrill))
            : [...s.rightItems, ...s.leftItems].some(
                (it) => it.kind === "question" && (it.isWorkedExample || it.isPracticeDrill)
              )
        ))
  );
  const effectiveIdentity = resolveEffectiveHeaderIdentitySSOT(identity, settings);
  const effectiveSubtitle = settings.headerCustomSubtitle?.trim() || subtitleAr;
  const showFooter = settings.headerShowFooter !== false;
  const baseOrientation = settings.pageOrientation ?? "portrait";
  const sheetOrientation = page.pageOrientation ?? baseOrientation;
  const pageDims = resolveFlowPageDimensions(sheetOrientation);
  const baseDims = resolveFlowPageDimensions(baseOrientation);
  const mixedScaleFactor = sheetOrientation !== baseOrientation ? Number((baseDims.pageWidthPx / pageDims.pageWidthPx).toFixed(4)) : 1;
  const isMixedScaled = mixedScaleFactor < 1;
  const extraEssayLines = computeExamPageAutoFillEssayLines({
    page,
    isSchoolExam,
    isSolvedMode,
    autoFillExamEssaySpace: settings.autoFillExamEssaySpace,
    answerSpaceStyle: settings.answerSpaceStyle,
  });

  const sheetSection = (
    <section
      data-pdf-page-number={page.pageNumber}
      data-page-orientation={sheetOrientation}
      style={{
        width: `${pageDims.pageWidthPx}px`,
        height: `${pageDims.pageHeightPx}px`,
        minWidth: `${pageDims.pageWidthPx}px`,
        transform: isMixedScaled ? `scale(${mixedScaleFactor})` : undefined,
        transformOrigin: isMixedScaled ? "top center" : undefined,
        backgroundColor: "#ffffff",
        color: "#0f172a",
        fontFamily: activeFont.cssFontStack,
        fontSize: `${settings.exactFontSizePt}pt`,
        lineHeight: activeFont.optimalLineHeight,
        boxShadow: isSchoolExam ? undefined : `inset 0 0 0 1px ${palette.borderHex}33`,
        borderRadius: isSchoolExam ? "4pt" : undefined,
        isolation: "isolate",
      }}
      className={`sovereign-a4-page-sheet bg-white text-slate-950 shadow-2xl ${
        settings.boldProseText ? "pdf-bold-prose" : "pdf-normal-prose"
      } ${settings.boldMathExpressions !== false ? "pdf-bold-math" : "pdf-normal-math"} ${
        isSchoolExam ? "px-[16px] py-[12px]" : "px-[18px] py-[14px]"
      } flex flex-col justify-between relative overflow-hidden rounded-sm border border-slate-300 print:border-0 print:rounded-none print:shadow-none`}
    >
      {!isSchoolExam && (
        <OfficialSchoolCornerCropMarks
          primaryHex={palette.primaryHex}
          accentHex={palette.borderHex}
        />
      )}

      <div className="w-full min-w-0 flex-1 flex flex-col relative z-10">
        {isSchoolExam ? (
          page.isFirstPage ? (
            <OfficialSchoolFirstPageHeader
              identity={effectiveIdentity} documentTitle={settings.customDocumentTitle} subtitleAr={effectiveSubtitle}
              durationText={settings.customDurationText} numeralMode={settings.numeralMode} isSolvedMode={isSolvedMode}
              palette={palette} showStudentInfoBar={settings.headerShowStudentInfoBar ?? true}
              showGradeBadge={settings.headerShowGradeBadge !== false} showDuration={settings.headerShowDuration !== false}
              compact={settings.compactHeader} totalMarks={totalMarks}
              totalIdeasCount={totalIdeasCount} isBookletMode={isSchoolBooklet}
            />
          ) : (
            <OfficialSchoolRunningPageHeader
              identity={effectiveIdentity} documentTitle={settings.customDocumentTitle} subtitleAr={effectiveSubtitle}
              pageNumber={page.pageNumber} totalPages={totalPagesCount} numeralMode={settings.numeralMode} palette={palette}
            />
          )
        ) : page.isFirstPage ? (
          <SovereignFirstPageHeader
            identity={effectiveIdentity} palette={palette} documentTitle={settings.customDocumentTitle} subtitleAr={effectiveSubtitle}
            isSolvedMode={isSolvedMode} totalIdeasCount={totalIdeasCount} totalQuestionsCount={totalQuestionsCount} totalMarks={totalMarks}
            numeralMode={settings.numeralMode} compact={page.isHeaderCompact ?? settings.compactHeader}
            showStudentInfoBar={settings.headerShowStudentInfoBar ?? true} durationText={settings.customDurationText} showDuration={Boolean(settings.headerShowDuration)}
          />
        ) : (
          <SovereignRunningPageHeader
            identity={effectiveIdentity} palette={palette} documentTitle={settings.customDocumentTitle} subtitleAr={effectiveSubtitle}
            pageNumber={page.pageNumber} totalPages={totalPagesCount} numeralMode={settings.numeralMode}
          />
        )}

        <div className="w-full min-w-0 flex flex-col" style={{ gap: isSchoolExam && !isSchoolBooklet ? "2px" : `${page.gapPx}px` }}>
          {page.segments.map((segment, index) =>
            segment.kind === "full" ? (
              <FlowItemSlot
                key={segment.item.id} item={segment.item} baseHeightPx={segment.heightPx} targetHeightPx={page.targetHeightPxById[segment.item.id]}
                renderFlowItem={renderFlowItem} isSchoolExam={isSchoolExam} extraEssayLines={extraEssayLines}
              />
            ) : (
              <div key={`columns-${index}`} className="relative grid grid-cols-2 items-start w-full min-w-0" style={{ columnGap: `${FLOW_COLUMN_GAP_PX}px` }}>
                {settings.showColumnDivider && !isSchoolExam && segment.leftItems.length > 0 && segment.rightItems.length > 0 && (
                  <span aria-hidden="true" style={{ backgroundColor: `${palette.borderHex}26` }} className="pointer-events-none absolute inset-y-1 left-1/2 -translate-x-1/2 w-px" />
                )}
                <FlowColumn items={segment.rightItems} gapPx={isSchoolExam && !isSchoolBooklet ? 2 : page.gapPx} targets={page.targetHeightPxById} renderFlowItem={renderFlowItem} isSchoolExam={isSchoolExam} extraEssayLines={extraEssayLines} />
                <FlowColumn items={segment.leftItems} gapPx={isSchoolExam && !isSchoolBooklet ? 2 : page.gapPx} targets={page.targetHeightPxById} renderFlowItem={renderFlowItem} isSchoolExam={isSchoolExam} extraEssayLines={extraEssayLines} />
              </div>
            )
          )}
        </div>
      </div>

      {showFooter && (
        <div className="relative z-10 w-full">
          {isSchoolExam ? (
            <OfficialSchoolPageFooterBar
              identity={effectiveIdentity}
              pageNumber={page.pageNumber}
              totalPages={totalPagesCount}
              numeralMode={settings.numeralMode}
              palette={palette}
            />
          ) : (
            <SovereignPageNumberFooterBar
              identity={effectiveIdentity}
              palette={palette}
              pageNumber={page.pageNumber}
              totalPages={totalPagesCount}
              numeralMode={settings.numeralMode}
            />
          )}
        </div>
      )}

      <PdfDecorativeWatermarkLayer
        settings={settings}
        teacherFallbackName={effectiveIdentity.teacherFullName}
        palette={palette}
      />
    </section>
  );

  if (!isMixedScaled) return sheetSection;
  return (
    <div style={{ width: `${baseDims.pageWidthPx}px`, height: `${Math.round(pageDims.pageHeightPx * mixedScaleFactor)}px` }} className="mixed-orientation-sheet-shell flex justify-center items-start overflow-visible print:w-auto print:h-auto print:block">
      {sheetSection}
    </div>
  );
});
