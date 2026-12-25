/**
 * @file studio-state-persistence-ssot.ts
 * @description المصدر الوحيد لحفظ واسترجاع الحالة الأخيرة للاستوديو وتوجيهات المعلم عبر التخزين المحلي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 175 سطراً).
 */

import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { BookletPromptStageNumber } from "@math-pdf-core/prompts/booklet-three-stages-prompt-builder";
import type { FinalReviewScopeKind, FinalReviewStageNumber } from "@math-pdf-core/prompts/final-review-prompt-builder";
import {
  DEFAULT_MATH_DIFFICULTY_LEVEL,
  normalizeMathDifficultyLevelSSOT,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";

export const MODULE_ID_STUDIO_STATE_PERSISTENCE_SSOT = "studio_state_persistence_ssot" as const;

const KEYS = {
  GLOBAL: "math_platform_studio_global_context_v1",
  BOOKLET: "math_platform_studio_booklet_settings_v1",
  EXAM: "math_platform_studio_exam_settings_v1",
  EXAM_FORMS: "math_platform_studio_exam_forms_settings_v1",
  REVIEW: "math_platform_studio_review_settings_v1",
  WORKSHEET: "math_platform_studio_worksheet_settings_v1",
} as const;

const inMemoryFallback = new Map<string, string>();
const isBrowser = () => typeof window !== "undefined" && typeof window.localStorage !== "undefined";

function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = isBrowser() ? window.localStorage.getItem(key) : inMemoryFallback.get(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}

function safeSet<T>(key: string, value: T): void {
  try {
    const s = JSON.stringify(value);
    if (isBrowser()) window.localStorage.setItem(key, s);
    inMemoryFallback.set(key, s);
  } catch { /* quota error */ }
}

export function clearStudioStateStorageSSOT(): void {
  inMemoryFallback.clear();
  if (isBrowser()) {
    try { Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k)); } catch { /* ignore */ }
  }
}

export interface StudioGlobalContextState {
  readonly activeTabId: string;
  readonly activePane?: "builder" | "inspect" | "preview";
  readonly gradeId: string;
  readonly branchId: MathBranchId;
  readonly unitTitle: string;
  readonly lessonTitle: string;
  readonly lessonOrder: number;
  readonly sheetTitle: string;
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly targetedScopeText?: string;
  readonly essayAnswerLinesCount?: number;
  readonly hasManualEssayLinesLock?: boolean;
  readonly includeMcqExplanations?: boolean;
}

export const DEFAULT_STUDIO_GLOBAL_CONTEXT: StudioGlobalContextState = {
  activeTabId: "booklet", gradeId: "prep-3", branchId: "plane_geometry",
  unitTitle: "الوحدة الثالثة", lessonTitle: "تشابه المضلعات", lessonOrder: 15,
  sheetTitle: "15 - 3ع - الوحدة الثالثة - تشابه المضلعات",
  selectedUnitIds: [], selectedLessonIds: [], targetedScopeText: "",
  essayAnswerLinesCount: 3,
  includeMcqExplanations: false,
};

export const loadStudioGlobalContextSSOT = (): StudioGlobalContextState => safeGet(KEYS.GLOBAL, DEFAULT_STUDIO_GLOBAL_CONTEXT);
export const saveStudioGlobalContextSSOT = (updates: Partial<StudioGlobalContextState>): StudioGlobalContextState => {
  const next = { ...loadStudioGlobalContextSSOT(), ...updates };
  safeSet(KEYS.GLOBAL, next);
  return next;
};

export interface StudioBookletSettingsState {
  readonly activeStage: BookletPromptStageNumber;
  readonly examplesPerIdea: number;
  readonly examplesEnabled: boolean;
  readonly drillsPerIdea: number;
  readonly drillsEnabled: boolean;
  readonly hwMcq: number;
  readonly hwMcqEnabled: boolean;
  readonly hwEssay: number;
  readonly hwEssayEnabled: boolean;
  readonly customDirectives?: string;
  readonly customDirectivesGradeId?: string;
  readonly savedReplies?: Readonly<Record<BookletPromptStageNumber, string>>;
}

export const DEFAULT_STUDIO_BOOKLET_SETTINGS: StudioBookletSettingsState = {
  activeStage: 1, examplesPerIdea: 2, examplesEnabled: true, drillsPerIdea: 2,
  drillsEnabled: true, hwMcq: 4, hwMcqEnabled: true, hwEssay: 2, hwEssayEnabled: true, customDirectives: "",
  savedReplies: { 1: "", 2: "", 3: "" },
};

export const loadStudioBookletSettingsSSOT = (): StudioBookletSettingsState => safeGet(KEYS.BOOKLET, DEFAULT_STUDIO_BOOKLET_SETTINGS);
export const saveStudioBookletSettingsSSOT = (updates: Partial<StudioBookletSettingsState>): StudioBookletSettingsState => {
  const next = { ...loadStudioBookletSettingsSSOT(), ...updates };
  safeSet(KEYS.BOOKLET, next);
  return next;
};

export interface StudioExamSettingsState {
  readonly mcqCount: number;
  readonly mcqEnabled: boolean;
  readonly proofCount: number;
  readonly proofEnabled: boolean;
  readonly isOnlineMode: boolean;
  readonly difficulty: MathDifficultyLevel;
  readonly customDirectives?: string;
  readonly customDirectivesGradeId?: string;
  readonly unitFocusWeights?: Record<string, number>;
  readonly includeUnitFocusWeightsInPrompt?: boolean;
  readonly savedReply?: string;
}

export const DEFAULT_STUDIO_EXAM_SETTINGS: StudioExamSettingsState = {
  mcqCount: 6, mcqEnabled: true, proofCount: 3, proofEnabled: true, isOnlineMode: false, difficulty: DEFAULT_MATH_DIFFICULTY_LEVEL, customDirectives: "",
  unitFocusWeights: {},
  includeUnitFocusWeightsInPrompt: true,
  savedReply: "",
};

export const loadStudioExamSettingsSSOT = (): StudioExamSettingsState => {
  const loaded = safeGet(KEYS.EXAM, DEFAULT_STUDIO_EXAM_SETTINGS);
  return { ...loaded, difficulty: normalizeMathDifficultyLevelSSOT(loaded.difficulty) };
};
export const saveStudioExamSettingsSSOT = (updates: Partial<StudioExamSettingsState>): StudioExamSettingsState => {
  const next = { ...loadStudioExamSettingsSSOT(), ...updates };
  safeSet(KEYS.EXAM, next);
  return next;
};

export interface StudioReviewSettingsState {
  readonly scope: FinalReviewScopeKind;
  readonly activeStage: FinalReviewStageNumber;
  readonly mcqCount: number;
  readonly mcqEnabled: boolean;
  readonly essayCount: number;
  readonly essayEnabled: boolean;
  readonly difficulty?: MathDifficultyLevel;
  readonly customDirectives?: string;
  readonly customDirectivesGradeId?: string;
  readonly savedReplies?: Readonly<Record<FinalReviewStageNumber, string>>;
}

export const DEFAULT_STUDIO_REVIEW_SETTINGS: StudioReviewSettingsState = {
  scope: "final_exam_night_capsule", activeStage: 1, mcqCount: 15, mcqEnabled: true, essayCount: 8, essayEnabled: true, difficulty: DEFAULT_MATH_DIFFICULTY_LEVEL, customDirectives: "",
  savedReplies: { 1: "", 2: "", 3: "" },
};

export const loadStudioReviewSettingsSSOT = (): StudioReviewSettingsState => {
  const loaded = safeGet(KEYS.REVIEW, DEFAULT_STUDIO_REVIEW_SETTINGS);
  return { ...loaded, difficulty: normalizeMathDifficultyLevelSSOT(loaded.difficulty) };
};
export const saveStudioReviewSettingsSSOT = (updates: Partial<StudioReviewSettingsState>): StudioReviewSettingsState => {
  const next = { ...loadStudioReviewSettingsSSOT(), ...updates };
  safeSet(KEYS.REVIEW, next);
  return next;
};

export type WorksheetSubModeId =
  | "concept_and_drills"
  | "laws_encyclopedia"
  | "weakness_remediation";

export interface StudioWorksheetSettingsState {
  readonly activeWorksheetSubMode?: WorksheetSubModeId;
  readonly workedExamplesCount?: number;
  readonly workedExamplesEnabled?: boolean;
  readonly includeFoundationalIntro?: boolean;
  readonly mcqCount: number;
  readonly mcqEnabled: boolean;
  readonly essayCount: number;
  readonly essayEnabled: boolean;
  readonly durationMinutes: number;
  readonly targetPagesCount?: number;
  readonly lawsTargetPagesCount?: number;
  readonly lawsIncludeExamplesOfUsageNote?: boolean;
  readonly lawsIncludeQuickPractice?: boolean;
  readonly lawsWorkedExamplesCount?: number;
  readonly lawsQuickMcqCount?: number;
  readonly lawsQuickEssayCount?: number;
  readonly weaknessSelectedGradeId?: string;
  readonly weaknessSelectedTerm?: 1 | 2;
  readonly weaknessSelectedLessonKeys?: readonly string[];
  readonly weaknessCustomTopicsAr?: string;
  readonly weaknessWorkedExamplesCount?: number;
  readonly weaknessMcqCount?: number;
  readonly weaknessMcqEnabled?: boolean;
  readonly weaknessEssayCount?: number;
  readonly weaknessEssayEnabled?: boolean;
  readonly weaknessErrorThresholdPct?: number;
  readonly difficulty?: MathDifficultyLevel;
  readonly customDirectives?: string;
  readonly customDirectivesGradeId?: string;
  readonly includeAnswerLines?: boolean;
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly targetedUnitsOrLessons?: string;
  readonly savedReply?: string;
  readonly savedReplyLawsEncyclopedia?: string;
  readonly savedReplyWeaknessRemediation?: string;
}

export const DEFAULT_STUDIO_WORKSHEET_SETTINGS: StudioWorksheetSettingsState = {
  activeWorksheetSubMode: "concept_and_drills",
  workedExamplesCount: 2,
  workedExamplesEnabled: true,
  includeFoundationalIntro: false,
  mcqCount: 10,
  mcqEnabled: true,
  essayCount: 5,
  essayEnabled: true,
  durationMinutes: 25,
  targetPagesCount: 6,
  lawsTargetPagesCount: 4,
  lawsIncludeExamplesOfUsageNote: true,
  lawsIncludeQuickPractice: false,
  lawsWorkedExamplesCount: 1,
  lawsQuickMcqCount: 4,
  lawsQuickEssayCount: 2,
  weaknessWorkedExamplesCount: 2,
  weaknessMcqCount: 12,
  weaknessMcqEnabled: true,
  weaknessEssayCount: 6,
  weaknessEssayEnabled: true,
  weaknessErrorThresholdPct: 40,
  weaknessSelectedLessonKeys: [],
  weaknessCustomTopicsAr: "",
  difficulty: DEFAULT_MATH_DIFFICULTY_LEVEL,
  customDirectives: "",
  includeAnswerLines: true,
  selectedUnitIds: [],
  selectedLessonIds: [],
  targetedUnitsOrLessons: "",
  savedReply: "",
  savedReplyLawsEncyclopedia: "",
  savedReplyWeaknessRemediation: "",
};

export const loadStudioWorksheetSettingsSSOT = (): StudioWorksheetSettingsState => {
  const loaded = safeGet(KEYS.WORKSHEET, DEFAULT_STUDIO_WORKSHEET_SETTINGS);
  return { ...loaded, difficulty: normalizeMathDifficultyLevelSSOT(loaded.difficulty) };
};
export const saveStudioWorksheetSettingsSSOT = (updates: Partial<StudioWorksheetSettingsState>): StudioWorksheetSettingsState => {
  const next = { ...loadStudioWorksheetSettingsSSOT(), ...updates };
  safeSet(KEYS.WORKSHEET, next);
  return next;
};

import type {
  ExamFormsDifficultyProfile,
  ExamFormsProgressionMode,
  ExamFormsScopeKind,
} from "@math-pdf-core/prompts/exam-forms-prompt-types";

export type {
  ExamFormsDifficultyProfile,
  ExamFormsProgressionMode,
  ExamFormsScopeKind,
};

export interface StudioExamFormsSettingsState {
  readonly formsCount: number;
  readonly scopeKind: ExamFormsScopeKind;
  readonly targetedUnitsOrLessons: string;
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly mcqCount: number;
  readonly mcqEnabled: boolean;
  readonly proofCount: number;
  readonly proofEnabled: boolean;
  readonly difficulty: MathDifficultyLevel;
  readonly progressionMode?: ExamFormsProgressionMode;
  readonly unitFocusWeights?: Record<string, number>;
  readonly includeUnitFocusWeightsInPrompt?: boolean;
  readonly customDirectives?: string;
  readonly customDirectivesGradeId?: string;
  readonly savedReply?: string;
}

export const DEFAULT_STUDIO_EXAM_FORMS_SETTINGS: StudioExamFormsSettingsState = {
  formsCount: 3,
  scopeKind: "monthly_exam",
  targetedUnitsOrLessons: "",
  selectedUnitIds: [],
  selectedLessonIds: [],
  mcqCount: 9,
  mcqEnabled: true,
  proofCount: 8,
  proofEnabled: true,
  difficulty: DEFAULT_MATH_DIFFICULTY_LEVEL,
  progressionMode: "uniform_equivalent",
  unitFocusWeights: {},
  includeUnitFocusWeightsInPrompt: false,
  customDirectives: "",
  savedReply: "",
};

export const loadStudioExamFormsSettingsSSOT = (): StudioExamFormsSettingsState => {
  const loaded = safeGet(KEYS.EXAM_FORMS, DEFAULT_STUDIO_EXAM_FORMS_SETTINGS);
  return { ...loaded, difficulty: normalizeMathDifficultyLevelSSOT(loaded.difficulty) };
};

export const saveStudioExamFormsSettingsSSOT = (
  updates: Partial<StudioExamFormsSettingsState>
): StudioExamFormsSettingsState => {
  const next = { ...loadStudioExamFormsSettingsSSOT(), ...updates };
  safeSet(KEYS.EXAM_FORMS, next);
  return next;
};

