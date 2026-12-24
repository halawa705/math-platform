"use client";

/**
 * @file two-column-newspaper-packer.tsx
 * @description المحرك السيادي لصفحات A4 المنفصلة والمقاسة حياً مع مسح الملاءمة التلقائية (Auto-Fit Sweep).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import React, { useState, useEffect, useRef } from "react";
import { PRINT_FONT_FAMILIES_SSOT, type PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import { DEFAULT_OWNER_TEACHER_IDENTITY_SSOT, IDENTITY_UPDATED_EVENT_NAME, loadTeacherIdentitySSOT } from "../ssot/pdf-teacher-branding-contract";
import { formatNumeralsByModeSSOT } from "../ssot/numeral-and-unit-ssot";
import { resolvePrintThemePalette, type PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { buildScopedRungMeasureStamp, getLadderForMode } from "./autofit-ladders";
import { AutoFitStatusBadge } from "./autofit-status-badge";
import { buildFlowItems } from "./flow-items-builder";
import { FlowItemRenderer } from "./flow-item-renderer";
import { FlowMeasurementStagingPlatform } from "./flow-measurement-staging-platform";
import { resolveFlowPageBudgets } from "./flow-page-budget-resolver";
import {
  FLOW_DENSITY_PROFILES,
  resolveFlowPageDimensions,
} from "./flow-page-geometry-constants";
import { packFlowItemsWithBestPracticeOrder } from "./flow-practice-items-reorder-search";
import { dropTrailingAccreditationOnlyPage, type FlowItem } from "./flow-item-model";
import { PageFillReportChip } from "./page-fill-report-chip";
import { PreExportIngestionAuditPill } from "./pre-export-ingestion-audit-pill";
import { SovereignDiscretePageView } from "./sovereign-discrete-page-view";
import { useA4MobileZoomScale } from "./use-a4-mobile-zoom-scale";
import { useAutoFitSweepPhaseController } from "./use-autofit-sweep-controller";
import {
  resolveEditorialRungSettings,
  useEditorialAutoFitTournament,
} from "./use-editorial-autofit-tournament";
import { useFlowStagingLiveMeasurer } from "./use-flow-staging-live-measurer";
import { PDFAutoFitCandidatesPillBar } from "./pdf-autofit-candidates-pill-bar";
import { PDFLowOccupancyQuickInspector } from "./pdf-low-occupancy-quick-inspector";

export const MODULE_ID_TWO_COLUMN_NEWSPAPER_PACKER = "two_column_newspaper_packer" as const;

export interface TwoColumnNewspaperPackerProps {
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

export default function TwoColumnNewspaperPacker({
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
}: TwoColumnNewspaperPackerProps) {
  const [identity, setIdentity] = useState(DEFAULT_OWNER_TEACHER_IDENTITY_SSOT);
  const viewportWrapperRef = useRef<HTMLDivElement>(null);
  const stagingRef = useRef<HTMLDivElement>(null);
  const pageDims = resolveFlowPageDimensions(settings.pageOrientation);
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
  const inputSignature = `${questions.map((q) => `${q.id}:${hasManualLines || q.hasCustomAnswerLines ? (q.answerLinesCount ?? "") : ""}`).join(",")}|${settings.paperTemplateId}|${settings.columnsCount}|${settings.pageOrientation ?? "portrait"}|${settings.densityMode}|${settings.fontFamilyId}|${settings.answerVisibilityMode}|${settings.answerSpaceStyle}|${settings.solutionStepsStyle ?? "numbered_badges"}|${hasManualLines ? (settings.essayAnswerLinesCount ?? "") : "auto"}|${settings.numeralMode}|${settings.notationLanguage}|${settings.boldProseText ? 1 : 0}|${settings.boldMathExpressions !== false ? 1 : 0}|${settings.compactHeader ?? "auto"}|${settings.hideAccreditation ?? "auto"}|${settings.headerShowStudentInfoBar ?? "auto"}|${settings.headerShowFooter !== false ? 1 : 0}|${settings.headerShowDuration ?? "auto"}|${settings.headerShowGradeBadge !== false ? 1 : 0}|${settings.headerShowPhone !== false ? 1 : 0}|${settings.customDocumentTitle}|${settings.headerCustomSubtitle ?? ""}|${settings.headerCustomBrandName ?? ""}|${settings.headerCustomTeacherName ?? ""}|${settings.headerCustomPhone ?? ""}|${settings.customDurationText}|${mode}|${settings.targetMaxPages ?? ""}`;
  const isSchoolExam = settings.paperTemplateId === "official_school_exam";
  const isSchoolExamBooklet =
    isSchoolExam &&
    questions.some((q) =>
      Boolean(
        q.ideaBannerTitleAr ||
          q.conceptExplanationAr ||
          q.framedRuleAr ||
          q.isWorkedExample ||
          (q.id.startsWith("booklet-s1-") && !q.id.includes("-drill-"))
      )
    );
  const useTournamentMode = mode === "booklet_fill" && !isSchoolExam && settings.targetMaxPages === undefined;

  const tournament = useEditorialAutoFitTournament({ mode: useTournamentMode ? mode : "off", ladder, inputSignature });
  const { sweep, submitMeasuredPages } = useAutoFitSweepPhaseController({
    mode: useTournamentMode ? "off" : mode,
    rungCount: ladder.length,
    inputSignature,
  });
  const settledSigRef = useRef<string>("");
  if (sweep.phase === "done") settledSigRef.current = inputSignature;
  const activeRung = useTournamentMode
    ? tournament.activeRungIndex
    : mode === "off" || sweep.phase === "idle"
      ? 0
      : sweep.probeRungIndex;
  const rung = mode === "off" ? undefined : ladder[Math.min(activeRung, Math.max(0, ladder.length - 1))];
  const isSweepingOrPending = useTournamentMode
    ? tournament.isPendingForSignature
    : mode !== "off" &&
      ladder.length > 0 &&
      (sweep.phase === "sweeping" || (sweep.phase === "idle" && settledSigRef.current !== inputSignature));

  const effSettings = React.useMemo(
    () => resolveEditorialRungSettings(settings, rung, hasManualLines),
    [settings, rung, hasManualLines]
  );
  const measureStamp = buildScopedRungMeasureStamp(inputSignature, rung ? activeRung : null);

  const palette = resolvePrintThemePalette(effSettings.colorThemeId);
  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
  const isSolvedMode = effSettings.answerVisibilityMode !== "questions_only" || questions.some((q) => q.id.startsWith("booklet-s1-"));
  const effectiveColumnsCount = isSchoolExam && !isSchoolExamBooklet ? 1 : effSettings.columnsCount;

  const { items: flowItems, totalIdeasCount } = React.useMemo(
    () =>
      buildFlowItems({
        questions,
        columnsCount: effectiveColumnsCount,
        includeAnswerKey: isSolvedMode,
        includeAccreditation: !effSettings.hideAccreditation && (!isSchoolExam || isSchoolExamBooklet),
        paperTemplateId: effSettings.paperTemplateId,
        answerVisibilityMode: effSettings.answerVisibilityMode,
        pageOrientation: effSettings.pageOrientation,
      }),
    [questions, effectiveColumnsCount, isSolvedMode, effSettings.hideAccreditation, isSchoolExam, isSchoolExamBooklet, effSettings.paperTemplateId, effSettings.answerVisibilityMode, effSettings.pageOrientation]
  );

  const stagingStamp = `${flowItems.length}:${effSettings.paperTemplateId}:${effectiveColumnsCount}:${effSettings.pageOrientation ?? "portrait"}:${effSettings.exactFontSizePt}:${effSettings.essayAnswerLinesCount ?? ""}:${effSettings.answerSpaceLines ?? ""}:${effSettings.solutionStepsStyle ?? "numbered_badges"}:${measureStamp}:${effSettings.boldProseText ? 1 : 0}:${effSettings.boldMathExpressions !== false ? 1 : 0}:${effSettings.compactHeader ? 1 : 0}:${effSettings.headerShowStudentInfoBar ?? "auto"}:${effSettings.headerShowFooter !== false ? 1 : 0}:${effSettings.headerShowDuration ?? "auto"}:${effSettings.headerShowGradeBadge !== false ? 1 : 0}:${effSettings.customDocumentTitle}:${effSettings.headerCustomSubtitle ?? ""}`;
  const measured = useFlowStagingLiveMeasurer(stagingRef, stagingStamp, measureStamp);
  const pageBudgets = React.useMemo(
    () => resolveFlowPageBudgets(measured.chrome, effSettings.pageOrientation),
    [measured.chrome, effSettings.pageOrientation]
  );
  const landscapeBudgets = React.useMemo(
    () => resolveFlowPageBudgets(measured.chrome, "landscape"),
    [measured.chrome]
  );
  const densityProfile = React.useMemo(
    () =>
      isSchoolExamBooklet
        ? { gapMinPx: 5, gapMaxPx: 10, maxStretchPerItemPx: 0, maxStretchRatio: 0 }
        : isSchoolExam
          ? { gapMinPx: 1, gapMaxPx: 3, maxStretchPerItemPx: 0, maxStretchRatio: 0 }
          : (FLOW_DENSITY_PROFILES[effSettings.densityMode] ?? FLOW_DENSITY_PROFILES.ultra_compact),
    [isSchoolExam, isSchoolExamBooklet, effSettings.densityMode]
  );
  const discretePages = React.useMemo(
    () =>
      dropTrailingAccreditationOnlyPage(
        packFlowItemsWithBestPracticeOrder(flowItems, measured.heights, {
          budgets: pageBudgets,
          landscapeBudgets,
          pageOrientation: effSettings.pageOrientation ?? "portrait",
          density: densityProfile,
          skipSolutionSplits: false,
          manualCompactHeader: effSettings.compactHeader,
        })
      ),
    [flowItems, measured.heights, pageBudgets, landscapeBudgets, effSettings.pageOrientation, densityProfile, effSettings.compactHeader]
  );

  useEffect(() => {
    if (useTournamentMode) {
      tournament.submitRungResult(measured.stamp, measured.fontsReady, discretePages, measured.heights, "original");
    } else {
      submitMeasuredPages(measured.stamp, discretePages, settings.targetMaxPages, measured.fontsReady);
    }
  }, [useTournamentMode, tournament.submitRungResult, submitMeasuredPages, measured.stamp, discretePages, settings.targetMaxPages, measured.fontsReady, measured.heights]);

  const activePages = useTournamentMode && tournament.phase === "done" && tournament.selectedCandidate
    ? tournament.selectedCandidate.pages
    : discretePages;
  const activeHeights = useTournamentMode && tournament.phase === "done" && tournament.selectedCandidate
    ? tournament.selectedCandidate.heights
    : measured.heights;
  const activeSweep = useTournamentMode ? tournament.compatSweep : sweep;

  useEffect(() => { if (!isSweepingOrPending) onPagesCountChange?.(activePages.length); }, [activePages.length, isSweepingOrPending, onPagesCountChange]);
  useEffect(() => { onSweepingChange?.(isSweepingOrPending); return () => onSweepingChange?.(false); }, [isSweepingOrPending, onSweepingChange]);
  const sweepDoneReportedRef = useRef<string>("");
  useEffect(() => {
    if (useTournamentMode) {
      if (tournament.phase === "done" && tournament.selectedCandidate) {
        const key = `${inputSignature}|${tournament.selectedCandidate.id}`;
        if (sweepDoneReportedRef.current !== key) {
          sweepDoneReportedRef.current = key;
          if (!hasManualLines) onAutoFitResolvedLines?.(tournament.selectedCandidate.rung.answerLines);
          onAutoFitResolvedFontPt?.(tournament.selectedCandidate.rung.fontPt);
        }
      }
      return;
    }
    if (sweep.phase === "sweeping") {
      sweepDoneReportedRef.current = "";
    } else if (sweep.phase === "done" && rung && sweepDoneReportedRef.current !== inputSignature) {
      sweepDoneReportedRef.current = inputSignature;
      if (!hasManualLines) onAutoFitResolvedLines?.(rung.answerLines);
      onAutoFitResolvedFontPt?.(rung.fontPt);
    }
  }, [useTournamentMode, tournament.phase, tournament.selectedCandidate, sweep.phase, rung, inputSignature, hasManualLines, onAutoFitResolvedLines, onAutoFitResolvedFontPt]);

  const stableRef = useRef({ pages: activePages, settings: effSettings, heights: activeHeights });
  if (!isSweepingOrPending || stableRef.current.pages.length === 0) {
    stableRef.current = { pages: activePages, settings: effSettings, heights: activeHeights };
  }
  const viewPages = isSweepingOrPending ? stableRef.current.pages : activePages;
  const viewSettings = isSweepingOrPending ? stableRef.current.settings : effSettings;
  const viewHeights = isSweepingOrPending ? stableRef.current.heights : activeHeights;
  const viewIsSolvedMode =
    viewSettings.answerVisibilityMode !== "questions_only" ||
    questions.some((q) => q.id.startsWith("booklet-s1-"));

  const renderStagingItem = (item: FlowItem) => (
    <FlowItemRenderer key={item.id} item={item} settings={effSettings} palette={palette} identity={identity} questions={questions} />
  );
  const renderViewItem = React.useCallback(
    (item: FlowItem, extraStretchPx?: number, extraAutoFillLines?: number) => (
      <FlowItemRenderer
        key={item.id}
        item={item}
        settings={viewSettings}
        palette={palette}
        identity={identity}
        questions={questions}
        extraStretchPx={extraStretchPx}
        extraAutoFillLines={extraAutoFillLines}
      />
    ),
    [viewSettings, palette, identity, questions]
  );

  return (
    <div ref={viewportWrapperRef} className="w-full shrink-0 overflow-hidden flex flex-col items-center bg-slate-200/70 dark:bg-slate-900/60 rounded-3xl p-2 sm:p-5 border border-slate-300/80 dark:border-slate-800 relative">
      {!hideTeacherDiagnostics && questions.length > 0 && (
        <div className="print:hidden mb-3 px-4 py-1.5 rounded-2xl bg-slate-900 text-white text-xs font-black flex flex-wrap items-center gap-3 shadow-md">
          <span>📄 نظام إنتاج صفحات A4 السيادي المستقل</span>
          <span className="text-amber-300">إجمالي الورق: {formatNumeralsByModeSSOT(viewPages.length, viewSettings.numeralMode)} صفحة A4</span>
          <span className="text-emerald-300">المسائل: {formatNumeralsByModeSSOT(questions.length, viewSettings.numeralMode)}</span>
          <AutoFitStatusBadge sweep={activeSweep} fontPt={viewSettings.exactFontSizePt} targetMaxPages={settings.targetMaxPages} questionsCount={questions.length} numeralMode={viewSettings.numeralMode} />
          <PageFillReportChip pages={viewPages} heights={viewHeights} numeralMode={viewSettings.numeralMode} />
          <PreExportIngestionAuditPill questions={questions} numeralMode={viewSettings.numeralMode} />
          {viewPages.some((page) => page.overflowsBudget) && <span className="text-rose-300">⚠️ يوجد عنصر أطول من الصفحة (قد يُقصّ)</span>}
        </div>
      )}

      {!hideTeacherDiagnostics && useTournamentMode && tournament.phase === "done" && (
        <PDFAutoFitCandidatesPillBar candidates={tournament.candidates} selectedId={tournament.selectedCandidate?.id ?? null} onSelect={tournament.selectCandidate} numeralMode={viewSettings.numeralMode} />
      )}
      {!hideTeacherDiagnostics && !isSchoolExam && !isSweepingOrPending && questions.length > 0 && (
        <PDFLowOccupancyQuickInspector pages={viewPages} heights={viewHeights} candidates={useTournamentMode ? tournament.candidates : []} selectedCandidateId={tournament.selectedCandidate?.id ?? null} onSelectCandidate={useTournamentMode ? tournament.selectCandidate : undefined} numeralMode={viewSettings.numeralMode} />
      )}

      <FlowMeasurementStagingPlatform
        stagingRef={stagingRef} flowItems={flowItems} renderFlowItem={renderStagingItem} settings={effSettings}
        identity={identity} palette={palette} activeFont={activeFont} subtitleAr={subtitleAr} isSolvedMode={isSolvedMode}
        totalIdeasCount={totalIdeasCount} totalQuestionsCount={questions.length} totalMarks={totalMarks}
        skipSplitVariants={false} isBookletDocument={isSchoolExamBooklet}
      />

      {activeSweep.phase === "sweeping" && (
        <div className="print:hidden mb-2 px-3 py-1 rounded-full bg-indigo-900/80 text-white text-xs font-black">⏳ جارٍ ضبط الصفحات تلقائياً…</div>
      )}

      <div
        style={{
          width: `${pageDims.pageWidthPx}px`, transform: `scale(${mobileZoomScale})`, transformOrigin: "top center",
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
              <SovereignDiscretePageView
                key={page.pageNumber} page={page} totalPagesCount={viewPages.length} settings={viewSettings}
                identity={identity} palette={palette} activeFont={activeFont} subtitleAr={subtitleAr} isSolvedMode={viewIsSolvedMode}
                totalIdeasCount={totalIdeasCount} totalQuestionsCount={questions.length} totalMarks={totalMarks}
                isBookletDocument={isSchoolExamBooklet} renderFlowItem={renderViewItem}
              />
            ))
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
