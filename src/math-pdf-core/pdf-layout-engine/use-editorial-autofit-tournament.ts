"use client";

/**
 * @file use-editorial-autofit-tournament.ts
 * @description منسّق البطولة متعددة الاستراتيجيات للقالب المدرسي الحديث:
 * ينتظر اكتمال تحميل الخطوط (`fontsReady`)، ثم يمسح كافة درجات السلم بانتظام من المحاولة الأولى،
 * ويخزّن أفضل 3 مرشحين متميزين لتبديل فوري (0ms) بدون تحديث الصفحة أو عشوائية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import { useCallback, useEffect, useMemo, useReducer } from "react";
import type { PDFPrintSettingsStateSSOT, PageOrientationMode } from "../ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import type { FlowPage } from "./flow-item-model";
import { buildScopedRungMeasureStamp, type AutoFitModeId, type AutoFitRung } from "./autofit-ladders";
import type { AutoFitSweepState } from "./autofit-sweep-reducer";
import type { EditorialOrderStrategyId } from "./modern-editorial-boundary-pack-optimizer";
import {
  scorePackedPagesOccupancy,
  selectTopEditorialTournamentCandidates,
  type EditorialTournamentCandidate,
  type EvaluatedTournamentEntry,
} from "./autofit-composite-quality-scorer";

export const MODULE_ID_USE_EDITORIAL_AUTOFIT_TOURNAMENT =
  "use_editorial_autofit_tournament" as const;

interface TournamentState {
  readonly phase: "idle" | "sweeping" | "done";
  readonly signature: string;
  readonly probeIndex: number;
  readonly entries: readonly EvaluatedTournamentEntry[];
  readonly candidates: readonly EditorialTournamentCandidate[];
  readonly selectedCandidateId: string | null;
}

type TournamentAction =
  | { readonly type: "RESET"; readonly phase: "idle" | "sweeping"; readonly signature: string }
  | {
      readonly type: "RECORD_RUNG";
      readonly signature: string;
      readonly entry: EvaluatedTournamentEntry;
      readonly rungCount: number;
    }
  | { readonly type: "SELECT_CANDIDATE"; readonly id: string };

const INITIAL_STATE: TournamentState = {
  phase: "idle",
  signature: "",
  probeIndex: 0,
  entries: [],
  candidates: [],
  selectedCandidateId: null,
};

function tournamentReducer(state: TournamentState, action: TournamentAction): TournamentState {
  if (action.type === "RESET") {
    return {
      phase: action.phase,
      signature: action.signature,
      probeIndex: 0,
      entries: [],
      candidates: [],
      selectedCandidateId: null,
    };
  }
  if (action.type === "SELECT_CANDIDATE") {
    if (state.phase !== "done") return state;
    if (!state.candidates.some((c) => c.id === action.id)) return state;
    return { ...state, selectedCandidateId: action.id };
  }
  if (state.phase !== "sweeping" || action.signature !== state.signature) return state;
  if (action.entry.rungIndex !== state.probeIndex) return state;

  const entries = [...state.entries, action.entry];
  if (state.probeIndex + 1 < action.rungCount) {
    return { ...state, entries, probeIndex: state.probeIndex + 1 };
  }

  const candidates = selectTopEditorialTournamentCandidates(entries);
  return {
    ...state,
    phase: "done",
    entries,
    candidates,
    selectedCandidateId: candidates[0]?.id ?? null,
  };
}

export function useEditorialAutoFitTournament(params: {
  readonly mode: AutoFitModeId;
  readonly ladder: readonly AutoFitRung[];
  readonly inputSignature: string;
}): {
  readonly phase: "idle" | "sweeping" | "done";
  readonly isPendingForSignature: boolean;
  readonly activeRungIndex: number;
  readonly candidates: readonly EditorialTournamentCandidate[];
  readonly selectedCandidate: EditorialTournamentCandidate | null;
  readonly selectCandidate: (id: string) => void;
  readonly submitRungResult: (
    measureStamp: string,
    fontsReady: boolean,
    pages: readonly FlowPage[],
    heights: ReadonlyMap<string, number>,
    orderStrategy: EditorialOrderStrategyId
  ) => void;
  readonly compatSweep: AutoFitSweepState;
} {
  const { mode, ladder, inputSignature } = params;
  const [state, dispatch] = useReducer(tournamentReducer, INITIAL_STATE);

  useEffect(() => {
    const nextPhase = mode === "off" || ladder.length === 0 ? "idle" : "sweeping";
    dispatch({ type: "RESET", phase: nextPhase, signature: inputSignature });
  }, [mode, ladder.length, inputSignature]);

  const submitRungResult = useCallback(
    (
      measureStamp: string,
      fontsReady: boolean,
      pages: readonly FlowPage[],
      heights: ReadonlyMap<string, number>,
      orderStrategy: EditorialOrderStrategyId
    ) => {
      if (!fontsReady || state.phase !== "sweeping" || pages.length === 0) return;
      if (state.signature !== inputSignature) return;
      if (measureStamp !== buildScopedRungMeasureStamp(inputSignature, state.probeIndex)) return;
      const rung = ladder[state.probeIndex];
      if (!rung) return;
      const metrics = scorePackedPagesOccupancy(pages, rung, heights);
      dispatch({
        type: "RECORD_RUNG",
        signature: inputSignature,
        entry: {
          rungIndex: state.probeIndex,
          rung,
          orderStrategy,
          pages,
          heights,
          metrics,
        },
        rungCount: ladder.length,
      });
    },
    [state.phase, state.signature, state.probeIndex, inputSignature, ladder]
  );

  const selectCandidate = useCallback((id: string) => {
    dispatch({ type: "SELECT_CANDIDATE", id });
  }, []);

  const isSignatureMatched = state.signature === inputSignature;

  const selectedCandidate = useMemo(() => {
    if (!isSignatureMatched || state.candidates.length === 0) return null;
    return (
      state.candidates.find((c) => c.id === state.selectedCandidateId) ?? state.candidates[0]
    );
  }, [isSignatureMatched, state.candidates, state.selectedCandidateId]);

  const isPendingForSignature =
    mode !== "off" &&
    ladder.length > 0 &&
    (!isSignatureMatched || state.phase === "sweeping");

  const activeRungIndex =
    mode === "off" || ladder.length === 0
      ? 0
      : isSignatureMatched && state.phase === "done" && selectedCandidate
        ? selectedCandidate.rungIndex
        : isSignatureMatched
          ? state.probeIndex
          : 0;

  const compatSweep = useMemo<AutoFitSweepState>(() => {
    const probes = state.entries.map((e) => ({
      rungIndex: e.rungIndex,
      pages: e.metrics.pagesCount,
      lastPageFill: e.metrics.lastPageFillRatio,
      avgFill: e.metrics.avgFillRatio,
      overflow: e.metrics.overflowCount > 0,
    }));
    const selected = selectedCandidate;
    return {
      phase: mode === "off" ? "idle" : state.phase,
      probeRungIndex: activeRungIndex,
      probes,
      decision:
        state.phase === "done" && selected
          ? {
              status: "fill",
              rungIndex: selected.rungIndex,
              pages: selected.metrics.pagesCount,
              overBy: 0,
            }
          : null,
    };
  }, [mode, state.phase, state.entries, activeRungIndex, selectedCandidate]);

  return {
    phase: mode === "off" ? "idle" : isPendingForSignature ? "sweeping" : state.phase,
    isPendingForSignature,
    activeRungIndex,
    candidates: isSignatureMatched ? state.candidates : [],
    selectedCandidate,
    selectCandidate,
    submitRungResult,
    compatSweep,
  };
}

export function buildEditorialInputSignature(
  questions: readonly PrintableMathQuestionItem[],
  settings: PDFPrintSettingsStateSSOT,
  baseOrientation: PageOrientationMode,
  mode: AutoFitModeId
): string {
  const hasManualLines = settings.hasManualEssayLinesLock === true;
  const qPart = questions
    .map((q) => `${q.id}:${hasManualLines || q.hasCustomAnswerLines ? (q.answerLinesCount ?? "") : ""}`)
    .join(",");
  return `${qPart}|modern_editorial|${baseOrientation}|${settings.densityMode}|${settings.fontFamilyId}|${settings.answerVisibilityMode}|${settings.answerSpaceStyle}|${hasManualLines ? (settings.essayAnswerLinesCount ?? "") : "auto"}|${settings.numeralMode}|${settings.notationLanguage}|${settings.boldProseText ? 1 : 0}|${settings.boldMathExpressions !== false ? 1 : 0}|${settings.solutionStepsStyle ?? "numbered_badges"}|${settings.headerShowStudentInfoBar ? 1 : 0}|${settings.headerShowFooter !== false ? 1 : 0}|${settings.headerShowDuration ? 1 : 0}|${settings.headerShowGradeBadge !== false ? 1 : 0}|${settings.headerShowPhone !== false ? 1 : 0}|${settings.compactHeader === undefined ? "auto" : settings.compactHeader ? 1 : 0}|${settings.hideAccreditation === undefined ? "auto" : settings.hideAccreditation ? 1 : 0}|${settings.customDocumentTitle}|${settings.headerCustomSubtitle ?? ""}|${settings.headerCustomBrandName ?? ""}|${settings.headerCustomTeacherName ?? ""}|${settings.headerCustomPhone ?? ""}|${settings.customDurationText}|${mode}|${settings.targetMaxPages ?? ""}`;
}

export function resolveEditorialRungSettings(
  settings: PDFPrintSettingsStateSSOT,
  rung: AutoFitRung | undefined,
  hasManualLines: boolean,
  forcedTemplateId?: PDFPrintSettingsStateSSOT["paperTemplateId"]
): PDFPrintSettingsStateSSOT {
  const paperTemplateId = forcedTemplateId ?? settings.paperTemplateId;
  if (!rung) return { ...settings, paperTemplateId };
  return {
    ...settings,
    paperTemplateId,
    exactFontSizePt: rung.fontPt as PDFPrintSettingsStateSSOT["exactFontSizePt"],
    figureScale: rung.figureScale,
    compactHeader: settings.compactHeader ?? rung.compactHeader,
    hideAccreditation: settings.hideAccreditation ?? rung.hideAccreditation,
    essayAnswerLinesCount:
      hasManualLines && settings.essayAnswerLinesCount !== undefined
        ? settings.essayAnswerLinesCount
        : rung.answerLines,
    answerSpaceLines: rung.answerLines,
  };
}
