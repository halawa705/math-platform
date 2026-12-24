"use client";

/**
 * @file modern-editorial-template-packer.tsx
 * @description محرك بناء ومعاينة وقياس القالب المدرسي الحديث المعزول بالكامل (`modern_editorial_handout`):
 * يعمل مستقلاً تماماً عن القالب السيادي وقالب الامتحان الرسمي، يثبت الوضع الطولي افتراضياً،
 * ويدير التوزيع التكيفي (3 / 2 / 1 أعمدة) وتدوير ورقة الجدول الضخم المتعذر وحدها بالعرض.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 235 سطراً).
 */

import React, { useState, useEffect, useRef } from "react";
import {
  PRINT_FONT_FAMILIES_SSOT,
  resolveEffectiveHeaderIdentitySSOT,
  type PDFPrintSettingsStateSSOT,
} from "../ssot/pdf-print-settings-ssot";
import { DEFAULT_OWNER_TEACHER_IDENTITY_SSOT, IDENTITY_UPDATED_EVENT_NAME, loadTeacherIdentitySSOT } from "../ssot/pdf-teacher-branding-contract";
import { formatNumeralsByModeSSOT } from "../ssot/numeral-and-unit-ssot";
import { resolvePrintThemePalette, type PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { buildScopedRungMeasureStamp, getLadderForMode } from "./autofit-ladders";
import { AutoFitStatusBadge } from "./autofit-status-badge";
import { buildModernEditorialFlowItems } from "./modern-editorial-flow-builder";
import { ModernEditorialItemRenderer } from "./modern-editorial-item-renderer";
import { ModernEditorialDiscretePageSheet } from "./modern-editorial-discrete-page-sheet";
import { ModernEditorialPageFooter, ModernEditorialPageHeader } from "./modern-editorial-page-chrome";
import { FlowMeasurementStagingPlatform } from "./flow-measurement-staging-platform";
import { resolveFlowPageBudgets } from "./flow-page-budget-resolver";
import { FLOW_DENSITY_PROFILES, resolveFlowPageDimensions } from "./flow-page-geometry-constants";
import { packModernEditorialWithBestOrder } from "./modern-editorial-boundary-pack-optimizer";
import { dropTrailingAccreditationOnlyPage, type FlowItem } from "./flow-item-model";
import { PageFillReportChip } from "./page-fill-report-chip";
import { PreExportIngestionAuditPill } from "./pre-export-ingestion-audit-pill";
import { useA4MobileZoomScale } from "./use-a4-mobile-zoom-scale";
import {
  buildEditorialInputSignature,
  resolveEditorialRungSettings,
  useEditorialAutoFitTournament,
} from "./use-editorial-autofit-tournament";
import { useFlowStagingLiveMeasurer } from "./use-flow-staging-live-measurer";
import { PDFAutoFitCandidatesPillBar } from "./pdf-autofit-candidates-pill-bar";
import { PDFLowOccupancyQuickInspector } from "./pdf-low-occupancy-quick-inspector";

export const MODULE_ID_MODERN_EDITORIAL_TEMPLATE_PACKER =
  "modern_editorial_template_packer" as const;

export interface ModernEditorialTemplatePackerProps {
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly questions: readonly PrintableMathQuestionItem[];
  readonly subtitleAr?: string;
  readonly sheetContainerRef: React.RefObject<HTMLDivElement | null>;
  readonly onPagesCountChange?: (n: number) => void;
  readonly onAutoFitResolvedLines?: (lines: number) => void;
  readonly onAutoFitResolvedFontPt?: (fontPt: number) => void;
  readonly onSweepingChange?: (isSweeping: boolean) => void;
  readonly hideTeacherDiagnostics?: boolean;
  readonly children?: React.ReactNode;
}

export default function ModernEditorialTemplatePacker({
  settings,
  questions,
  subtitleAr = "",
  sheetContainerRef,
  onPagesCountChange,
  onAutoFitResolvedLines,
  onAutoFitResolvedFontPt,
  onSweepingChange,
  hideTeacherDiagnostics = false,
  children,
}: ModernEditorialTemplatePackerProps) {
  const [identity, setIdentity] = useState(DEFAULT_OWNER_TEACHER_IDENTITY_SSOT);
  const viewportWrapperRef = useRef<HTMLDivElement>(null);
  const stagingRef = useRef<HTMLDivElement>(null);
  const baseOrientation = settings.pageOrientation ?? "portrait";
  const pageDims = resolveFlowPageDimensions(baseOrientation);
  const mobileZoomScale = useA4MobileZoomScale(viewportWrapperRef, pageDims.pageWidthPx);

  useEffect(() => {
    setIdentity(loadTeacherIdentitySSOT());
    const sync = () => setIdentity(loadTeacherIdentitySSOT());
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, sync);
    return () => window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, sync);
  }, []);

  const activeFont = PRINT_FONT_FAMILIES_SSOT[settings.fontFamilyId];
  const mode = settings.autoFitMode ?? "off";
  const ladder = React.useMemo(() => getLadderForMode(mode), [mode]);
  const hasManualLines = settings.hasManualEssayLinesLock === true;
  const inputSignature = React.useMemo(
    () => buildEditorialInputSignature(questions, settings, baseOrientation, mode),
    [questions, settings, baseOrientation, mode]
  );

  const {
    phase,
    isPendingForSignature: isSweepingOrPending,
    activeRungIndex,
    candidates,
    selectedCandidate,
    selectCandidate,
    submitRungResult,
    compatSweep,
  } = useEditorialAutoFitTournament({ mode, ladder, inputSignature });
  const rung = mode === "off" ? undefined : ladder[Math.min(activeRungIndex, Math.max(0, ladder.length - 1))];

  const effSettings = React.useMemo<PDFPrintSettingsStateSSOT>(
    () => resolveEditorialRungSettings(settings, rung, hasManualLines, "modern_editorial_handout"),
    [settings, rung, hasManualLines]
  );
  const measureStamp = buildScopedRungMeasureStamp(inputSignature, rung ? activeRungIndex : null);

  const palette = React.useMemo(
    () => resolvePrintThemePalette(effSettings.colorThemeId),
    [effSettings.colorThemeId]
  );
  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
  const isAnswerEdition = effSettings.answerVisibilityMode !== "questions_only";
  const includeAnswerKeyInFlow =
    isAnswerEdition || questions.some((q) => q.id.startsWith("booklet-s1-"));

  const { items: flowItems, totalIdeasCount } = React.useMemo(
    () =>
      buildModernEditorialFlowItems({
        questions,
        includeAnswerKey: includeAnswerKeyInFlow,
        includeAccreditation: !effSettings.hideAccreditation,
        answerVisibilityMode: effSettings.answerVisibilityMode,
        pageOrientation: baseOrientation,
      }),
    [questions, includeAnswerKeyInFlow, effSettings.hideAccreditation, effSettings.answerVisibilityMode, baseOrientation]
  );

  const shouldMountStaging = !(mode !== "off" && !isSweepingOrPending && phase === "done" && Boolean(selectedCandidate));
  const stagingStamp = `${shouldMountStaging ? 1 : 0}:${flowItems.length}:modern_editorial:${baseOrientation}:${effSettings.exactFontSizePt}:${effSettings.essayAnswerLinesCount ?? ""}:${effSettings.answerSpaceLines ?? ""}:${measureStamp}:${effSettings.boldProseText ? 1 : 0}:${effSettings.boldMathExpressions !== false ? 1 : 0}:${effSettings.solutionStepsStyle ?? "numbered_badges"}:${effSettings.compactHeader ? 1 : 0}:${effSettings.headerShowStudentInfoBar ? 1 : 0}:${effSettings.headerShowFooter !== false ? 1 : 0}:${effSettings.headerShowDuration ? 1 : 0}:${effSettings.headerShowGradeBadge !== false ? 1 : 0}:${effSettings.headerCustomSubtitle ?? ""}`;
  const measured = useFlowStagingLiveMeasurer(stagingRef, stagingStamp, measureStamp);
  const pageBudgets = React.useMemo(
    () => resolveFlowPageBudgets(measured.chrome, baseOrientation),
    [measured.chrome, baseOrientation]
  );
  const landscapeBudgets = React.useMemo(
    () => resolveFlowPageBudgets(measured.chrome, "landscape"),
    [measured.chrome]
  );
  const densityProfile = React.useMemo(
    () => FLOW_DENSITY_PROFILES[effSettings.densityMode] ?? FLOW_DENSITY_PROFILES.ultra_compact,
    [effSettings.densityMode]
  );
  const canTrimLines =
    !isAnswerEdition &&
    effSettings.answerSpaceStyle !== "hidden" &&
    !hasManualLines &&
    (effSettings.answerSpaceLines ?? 2) >= 2;
  const packed = React.useMemo(() => {
    const result = packModernEditorialWithBestOrder(
      flowItems,
      measured.heights,
      {
        budgets: pageBudgets,
        landscapeBudgets,
        pageOrientation: baseOrientation,
        density: densityProfile,
        skipSolutionSplits: false,
        manualCompactHeader: effSettings.compactHeader,
        allowSubstantialCapsuleAtBottom: true,
        itemElasticTrimCapPx: canTrimLines ? 18 : 0,
      },
      rung
    );
    return {
      pages: dropTrailingAccreditationOnlyPage(result.pages),
      orderStrategy: result.orderStrategy,
    };
  }, [flowItems, measured.heights, pageBudgets, landscapeBudgets, baseOrientation, densityProfile, effSettings.compactHeader, canTrimLines, rung]);

  useEffect(() => {
    submitRungResult(measured.stamp, measured.fontsReady, packed.pages, measured.heights, packed.orderStrategy);
  }, [submitRungResult, measured.stamp, measured.fontsReady, packed, measured.heights]);

  const activePages = phase === "done" && selectedCandidate ? selectedCandidate.pages : packed.pages;
  const activeHeights = phase === "done" && selectedCandidate ? selectedCandidate.heights : measured.heights;

  useEffect(() => {
    if (!isSweepingOrPending) onPagesCountChange?.(activePages.length);
  }, [activePages.length, isSweepingOrPending, onPagesCountChange]);

  useEffect(() => {
    onSweepingChange?.(isSweepingOrPending);
    return () => onSweepingChange?.(false);
  }, [isSweepingOrPending, onSweepingChange]);

  const lastReportedKeyRef = useRef<string>("");
  useEffect(() => {
    if (phase === "done" && selectedCandidate) {
      const reportKey = `${inputSignature}|${selectedCandidate.id}`;
      if (lastReportedKeyRef.current !== reportKey) {
        lastReportedKeyRef.current = reportKey;
        if (!hasManualLines) onAutoFitResolvedLines?.(selectedCandidate.rung.answerLines);
        onAutoFitResolvedFontPt?.(selectedCandidate.rung.fontPt);
      }
    }
  }, [phase, selectedCandidate, inputSignature, hasManualLines, onAutoFitResolvedLines, onAutoFitResolvedFontPt]);

  const stableRef = useRef({ pages: activePages, settings: effSettings, heights: activeHeights });
  if (!isSweepingOrPending || stableRef.current.pages.length === 0) {
    stableRef.current = { pages: activePages, settings: effSettings, heights: activeHeights };
  }
  const viewPages = isSweepingOrPending ? stableRef.current.pages : activePages;
  const viewSettings = isSweepingOrPending ? stableRef.current.settings : effSettings;
  const viewHeights = isSweepingOrPending ? stableRef.current.heights : activeHeights;
  const viewIsSolvedMode = viewSettings.answerVisibilityMode !== "questions_only";

  const renderStagingItem = (item: FlowItem) => (
    <ModernEditorialItemRenderer key={item.id} item={item} settings={effSettings} palette={palette} identity={identity} questions={questions} />
  );
  const renderViewItem = React.useCallback(
    (item: FlowItem, extraStretchPx?: number, trimmedLinesCount?: number) => (
      <ModernEditorialItemRenderer key={item.id} item={item} settings={viewSettings} palette={palette} identity={identity} questions={questions} extraStretchPx={extraStretchPx} trimmedLinesCount={trimmedLinesCount} />
    ),
    [viewSettings, palette, identity, questions]
  );

  const effectiveIdentity = resolveEffectiveHeaderIdentitySSOT(identity, effSettings);
  const editorialFirstHeader = (
    <ModernEditorialPageHeader
      identity={effectiveIdentity}
      palette={palette}
      documentTitle={effSettings.customDocumentTitle}
      subtitleAr={subtitleAr}
      customSubtitle={effSettings.headerCustomSubtitle}
      durationText={effSettings.customDurationText}
      showDuration={effSettings.headerShowDuration}
      showGradeBadge={effSettings.headerShowGradeBadge !== false}
      showStudentInfoBar={Boolean(effSettings.headerShowStudentInfoBar)}
      isFirstPage={true}
      compact={effSettings.compactHeader}
      isSolvedMode={isAnswerEdition}
      numeralMode={effSettings.numeralMode}
    />
  );
  const editorialRunningHeader = (
    <ModernEditorialPageHeader
      identity={effectiveIdentity}
      palette={palette}
      documentTitle={effSettings.customDocumentTitle}
      subtitleAr={subtitleAr}
      customSubtitle={effSettings.headerCustomSubtitle}
      durationText={effSettings.customDurationText}
      showDuration={effSettings.headerShowDuration}
      showGradeBadge={effSettings.headerShowGradeBadge !== false}
      showStudentInfoBar={false}
      isFirstPage={false}
      compact={effSettings.compactHeader}
      isSolvedMode={isAnswerEdition}
      numeralMode={effSettings.numeralMode}
    />
  );

  return (
    <div ref={viewportWrapperRef} className="w-full shrink-0 overflow-hidden flex flex-col items-center bg-slate-200/70 dark:bg-slate-900/60 rounded-3xl p-2 sm:p-5 border border-slate-300/80 dark:border-slate-800 relative">
      {!hideTeacherDiagnostics && questions.length > 0 && (
        <div className="print:hidden mb-3 px-4 py-1.5 rounded-2xl bg-slate-900 text-white text-xs font-black flex flex-wrap items-center gap-3 shadow-md">
          <span>📘 القالب المدرسي الحديث (مستقل)</span>
          <span className="text-amber-300">إجمالي الورق: {formatNumeralsByModeSSOT(viewPages.length, viewSettings.numeralMode)} صفحة A4</span>
          <span className="text-emerald-300">المسائل: {formatNumeralsByModeSSOT(questions.length, viewSettings.numeralMode)}</span>
          <AutoFitStatusBadge sweep={compatSweep} fontPt={viewSettings.exactFontSizePt} targetMaxPages={settings.targetMaxPages} questionsCount={questions.length} numeralMode={viewSettings.numeralMode} />
          <PageFillReportChip pages={viewPages} heights={viewHeights} numeralMode={viewSettings.numeralMode} />
          <PreExportIngestionAuditPill questions={questions} numeralMode={viewSettings.numeralMode} />
          {viewPages.some((page) => page.overflowsBudget) && <span className="text-rose-300">⚠️ يوجد عنصر أطول من الصفحة (قد يُقصّ)</span>}
        </div>
      )}

      {!hideTeacherDiagnostics && phase === "done" && (
        <PDFAutoFitCandidatesPillBar candidates={candidates} selectedId={selectedCandidate?.id ?? null} onSelect={selectCandidate} numeralMode={viewSettings.numeralMode} />
      )}
      {!hideTeacherDiagnostics && phase !== "sweeping" && questions.length > 0 && (
        <PDFLowOccupancyQuickInspector pages={viewPages} heights={viewHeights} candidates={candidates} selectedCandidateId={selectedCandidate?.id ?? null} onSelectCandidate={selectCandidate} numeralMode={viewSettings.numeralMode} />
      )}

      {shouldMountStaging && (
        <FlowMeasurementStagingPlatform
          stagingRef={stagingRef}
          flowItems={flowItems}
          renderFlowItem={renderStagingItem}
          settings={effSettings}
          identity={identity}
          palette={palette}
          activeFont={activeFont}
          subtitleAr={subtitleAr}
          isSolvedMode={isAnswerEdition}
          totalIdeasCount={totalIdeasCount}
          totalQuestionsCount={questions.length}
          totalMarks={totalMarks}
          skipSplitVariants={false}
          customFirstHeader={editorialFirstHeader}
          customRunningHeader={editorialRunningHeader}
          customFooter={<ModernEditorialPageFooter identity={effectiveIdentity} palette={palette} pageNumber={88} numeralMode={effSettings.numeralMode} showFooter={effSettings.headerShowFooter !== false} />}
        />
      )}

      {phase === "sweeping" && (
        <div className="print:hidden mb-2 px-3 py-1 rounded-full bg-indigo-900/80 text-white text-xs font-black">⏳ جارٍ تقييم أفضل تنسيق للصفحات…</div>
      )}

      <div
        style={{
          width: `${pageDims.pageWidthPx}px`,
          transform: `scale(${mobileZoomScale})`,
          transformOrigin: "top center",
          marginBottom: mobileZoomScale < 1 ? `${Math.round((mobileZoomScale - 1) * pageDims.pageHeightPx * Math.max(1, viewPages.length))}px` : "0px",
        }}
        className="transition-transform duration-200"
      >
        <div ref={sheetContainerRef} dir="rtl" className="flex flex-col gap-5 print:gap-0">
          {questions.length === 0 ? (
            <div style={{ width: `${pageDims.pageWidthPx}px` }} className="min-h-[500px] bg-white rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300">
              <div className="text-3xl">📄</div>
              <div className="text-sm font-black text-slate-600">لا توجد أسئلة في الورقة بعد</div>
            </div>
          ) : (
            viewPages.map((page) => (
              <ModernEditorialDiscretePageSheet
                key={page.pageNumber}
                page={page}
                settings={viewSettings}
                identity={identity}
                palette={palette}
                activeFont={activeFont}
                subtitleAr={subtitleAr}
                isSolvedMode={viewIsSolvedMode}
                renderFlowItem={renderViewItem}
              />
            ))
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
