"use client";

/**
 * @file modern-editorial-template-packer.tsx
 * @description محرك بناء ومعاينة وقياس القالب المدرسي الحديث المعزول بالكامل (`modern_editorial_handout`):
 * يعمل مستقلاً تماماً عن القالب السيادي وقالب الامتحان الرسمي، يثبت الوضع الطولي افتراضياً،
 * ويدير التوزيع التكيفي (3 / 2 / 1 أعمدة) وتدوير ورقة الجدول الضخم المتعذر وحدها بالعرض.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 235 سطراً).
 */

import React, { useState, useEffect, useRef } from "react";
import { PRINT_FONT_FAMILIES_SSOT, type PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import { DEFAULT_OWNER_TEACHER_IDENTITY_SSOT, IDENTITY_UPDATED_EVENT_NAME, loadTeacherIdentitySSOT } from "../ssot/teacher-identity-ssot";
import { formatNumeralsByModeSSOT } from "../ssot/numeral-and-unit-ssot";
import { resolvePrintThemePalette, type PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { getLadderForMode } from "./autofit-ladders";
import { AutoFitStatusBadge } from "./autofit-status-badge";
import { buildModernEditorialFlowItems } from "./modern-editorial-flow-builder";
import { ModernEditorialItemRenderer } from "./modern-editorial-item-renderer";
import { ModernEditorialDiscretePageSheet } from "./modern-editorial-discrete-page-sheet";
import { ModernEditorialPageFooter, ModernEditorialPageHeader } from "./modern-editorial-page-chrome";
import { FlowMeasurementStagingPlatform } from "./flow-measurement-staging-platform";
import { resolveFlowPageBudgets } from "./flow-page-budget-resolver";
import { FLOW_DENSITY_PROFILES, resolveFlowPageDimensions } from "./flow-page-geometry-constants";
import { packFlowItemsIntoPages } from "./flow-page-packer";
import { dropTrailingAccreditationOnlyPage, type FlowItem } from "./flow-item-model";
import { PageFillReportChip } from "./page-fill-report-chip";
import { PreExportIngestionAuditPill } from "./pre-export-ingestion-audit-pill";
import { useA4MobileZoomScale } from "./use-a4-mobile-zoom-scale";
import { useAutoFitSweepPhaseController } from "./use-autofit-sweep-controller";
import { useFlowStagingLiveMeasurer } from "./use-flow-staging-live-measurer";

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
  const [activeRung, setActiveRung] = React.useState(0);
  const rung = mode === "off" ? undefined : ladder[Math.min(activeRung, Math.max(0, ladder.length - 1))];
  const hasManualLines = settings.hasManualEssayLinesLock === true;
  const inputSignature = `${questions.map((q) => `${q.id}:${hasManualLines || q.hasCustomAnswerLines ? (q.answerLinesCount ?? "") : ""}`).join(",")}|modern_editorial|${baseOrientation}|${settings.densityMode}|${settings.fontFamilyId}|${settings.answerVisibilityMode}|${settings.answerSpaceStyle}|${hasManualLines ? (settings.essayAnswerLinesCount ?? "") : "auto"}|${settings.numeralMode}|${settings.notationLanguage}|${settings.boldProseText ? 1 : 0}|${settings.boldMathExpressions !== false ? 1 : 0}|${settings.customDocumentTitle}|${mode}|${settings.targetMaxPages ?? ""}`;

  const { sweep, submitMeasuredPages } = useAutoFitSweepPhaseController({
    mode,
    rungCount: ladder.length,
    inputSignature,
  });
  const settledSigRef = useRef<string>("");
  if (sweep.phase === "done") settledSigRef.current = inputSignature;
  const isSweepingOrPending =
    mode !== "off" &&
    ladder.length > 0 &&
    (sweep.phase === "sweeping" || (sweep.phase === "idle" && settledSigRef.current !== inputSignature));

  const effSettings = React.useMemo<PDFPrintSettingsStateSSOT>(
    () =>
      rung
        ? {
            ...settings,
            paperTemplateId: "modern_editorial_handout",
            exactFontSizePt: rung.fontPt as PDFPrintSettingsStateSSOT["exactFontSizePt"],
            figureScale: rung.figureScale,
            compactHeader: rung.compactHeader,
            hideAccreditation: rung.hideAccreditation,
            essayAnswerLinesCount:
              hasManualLines && settings.essayAnswerLinesCount !== undefined
                ? settings.essayAnswerLinesCount
                : rung.answerLines,
            answerSpaceLines: rung.answerLines,
          }
        : { ...settings, paperTemplateId: "modern_editorial_handout" },
    [settings, rung, hasManualLines]
  );
  const measureStamp = rung ? `rung-${activeRung}` : "off";

  const palette = resolvePrintThemePalette(effSettings.colorThemeId);
  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
  const isSolvedMode =
    effSettings.answerVisibilityMode !== "questions_only" ||
    questions.some((q) => q.id.startsWith("booklet-s1-"));

  const { items: flowItems, totalIdeasCount } = React.useMemo(
    () =>
      buildModernEditorialFlowItems({
        questions,
        includeAnswerKey: isSolvedMode,
        includeAccreditation: !effSettings.hideAccreditation,
        answerVisibilityMode: effSettings.answerVisibilityMode,
        pageOrientation: baseOrientation,
      }),
    [questions, isSolvedMode, effSettings.hideAccreditation, effSettings.answerVisibilityMode, baseOrientation]
  );

  const stagingStamp = `${flowItems.length}:modern_editorial:${baseOrientation}:${effSettings.exactFontSizePt}:${effSettings.essayAnswerLinesCount ?? ""}:${effSettings.answerSpaceLines ?? ""}:${measureStamp}:${effSettings.boldProseText ? 1 : 0}:${effSettings.boldMathExpressions !== false ? 1 : 0}`;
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
  const discretePages = React.useMemo(
    () =>
      dropTrailingAccreditationOnlyPage(
        packFlowItemsIntoPages(flowItems, measured.heights, {
          budgets: pageBudgets,
          landscapeBudgets,
          pageOrientation: baseOrientation,
          density: densityProfile,
          skipSolutionSplits: false,
          manualCompactHeader: effSettings.compactHeader,
        })
      ),
    [flowItems, measured.heights, pageBudgets, landscapeBudgets, baseOrientation, densityProfile, effSettings.compactHeader]
  );

  useEffect(() => {
    submitMeasuredPages(measured.stamp, discretePages, settings.targetMaxPages);
  }, [submitMeasuredPages, measured.stamp, discretePages, settings.targetMaxPages]);

  useEffect(() => {
    setActiveRung(sweep.phase === "idle" ? 0 : sweep.probeRungIndex);
  }, [sweep.phase, sweep.probeRungIndex]);
  useEffect(() => {
    if (!isSweepingOrPending) onPagesCountChange?.(discretePages.length);
  }, [discretePages.length, isSweepingOrPending, onPagesCountChange]);

  const sweepDoneReportedRef = useRef<boolean>(false);
  useEffect(() => {
    if (sweep.phase === "sweeping") {
      sweepDoneReportedRef.current = false;
    } else if (sweep.phase === "done" && rung && !sweepDoneReportedRef.current) {
      sweepDoneReportedRef.current = true;
      if (!hasManualLines) onAutoFitResolvedLines?.(rung.answerLines);
      onAutoFitResolvedFontPt?.(rung.fontPt);
    }
  }, [sweep.phase, rung?.answerLines, rung?.fontPt, hasManualLines, onAutoFitResolvedLines, onAutoFitResolvedFontPt]);

  const stableRef = useRef({ pages: discretePages, settings: effSettings, heights: measured.heights });
  if (!isSweepingOrPending || stableRef.current.pages.length === 0) {
    stableRef.current = { pages: discretePages, settings: effSettings, heights: measured.heights };
  }
  const viewPages = isSweepingOrPending ? stableRef.current.pages : discretePages;
  const viewSettings = isSweepingOrPending ? stableRef.current.settings : effSettings;
  const viewHeights = isSweepingOrPending ? stableRef.current.heights : measured.heights;

  const renderStagingItem = (item: FlowItem) => (
    <ModernEditorialItemRenderer
      key={item.id}
      item={item}
      settings={effSettings}
      palette={palette}
      identity={identity}
      questions={questions}
    />
  );
  const renderViewItem = React.useCallback(
    (item: FlowItem, extraStretchPx?: number) => (
      <ModernEditorialItemRenderer
        key={item.id}
        item={item}
        settings={viewSettings}
        palette={palette}
        identity={identity}
        questions={questions}
        extraStretchPx={extraStretchPx}
      />
    ),
    [viewSettings, palette, identity, questions]
  );

  const editorialHeader = (
    <ModernEditorialPageHeader
      identity={identity}
      palette={palette}
      documentTitle={effSettings.customDocumentTitle}
      subtitleAr={subtitleAr}
      isSolvedMode={isSolvedMode}
      numeralMode={effSettings.numeralMode}
    />
  );

  return (
    <div ref={viewportWrapperRef} className="w-full overflow-hidden flex flex-col items-center bg-slate-200/70 dark:bg-slate-900/60 rounded-3xl p-2 sm:p-5 border border-slate-300/80 dark:border-slate-800 relative">
      {questions.length > 0 && (
        <div className="print:hidden mb-3 px-4 py-1.5 rounded-2xl bg-slate-900 text-white text-xs font-black flex flex-wrap items-center gap-3 shadow-md">
          <span>📘 القالب المدرسي الحديث (مستقل)</span>
          <span className="text-amber-300">إجمالي الورق: {formatNumeralsByModeSSOT(viewPages.length, viewSettings.numeralMode)} صفحة A4</span>
          <span className="text-emerald-300">المسائل: {formatNumeralsByModeSSOT(questions.length, viewSettings.numeralMode)}</span>
          <AutoFitStatusBadge sweep={sweep} fontPt={viewSettings.exactFontSizePt} targetMaxPages={settings.targetMaxPages} questionsCount={questions.length} numeralMode={viewSettings.numeralMode} />
          <PageFillReportChip pages={viewPages} heights={viewHeights} numeralMode={viewSettings.numeralMode} />
          <PreExportIngestionAuditPill questions={questions} numeralMode={viewSettings.numeralMode} />
          {viewPages.some((page) => page.overflowsBudget) && <span className="text-rose-300">⚠️ يوجد عنصر أطول من الصفحة (قد يُقصّ)</span>}
        </div>
      )}

      <FlowMeasurementStagingPlatform
        stagingRef={stagingRef}
        flowItems={flowItems}
        renderFlowItem={renderStagingItem}
        settings={effSettings}
        identity={identity}
        palette={palette}
        activeFont={activeFont}
        subtitleAr={subtitleAr}
        isSolvedMode={isSolvedMode}
        totalIdeasCount={totalIdeasCount}
        totalQuestionsCount={questions.length}
        totalMarks={totalMarks}
        skipSplitVariants={false}
        customFirstHeader={editorialHeader}
        customRunningHeader={editorialHeader}
        customFooter={<ModernEditorialPageFooter identity={identity} palette={palette} pageNumber={88} numeralMode={effSettings.numeralMode} />}
      />

      {sweep.phase === "sweeping" && (
        <div className="print:hidden mb-2 px-3 py-1 rounded-full bg-indigo-900/80 text-white text-xs font-black">⏳ جارٍ ضبط الصفحات تلقائياً…</div>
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
                isSolvedMode={isSolvedMode}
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
