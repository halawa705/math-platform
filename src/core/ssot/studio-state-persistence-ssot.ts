/**
 * @file studio-state-persistence-ssot.ts
 * @description المصدر الوحيد لحفظ واسترجاع الحالة الأخيرة للاستوديو وتوجيهات المعلم عبر التخزين المحلي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 175 سطراً).
 */

import type { MathBranchId } from "./math-branches-ssot";
import type { BookletPromptStageNumber } from "../prompts/booklet-three-stages-prompt-builder";
import type { FinalReviewScopeKind, FinalReviewStageNumber } from "../prompts/final-review-prompt-builder";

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
}

export const DEFAULT_STUDIO_GLOBAL_CONTEXT: StudioGlobalContextState = {
  activeTabId: "booklet", gradeId: "prep-3", branchId: "plane_geometry",
  unitTitle: "الوحدة الثالثة", lessonTitle: "تشابه المضلعات", lessonOrder: 15,
  sheetTitle: "15 - 3ع - الوحدة الثالثة - تشابه المضلعات",
  selectedUnitIds: [], selectedLessonIds: [], targetedScopeText: "",
  essayAnswerLinesCount: 3,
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
  readonly difficulty: "standard_balanced" | "comprehensive_rigorous" | "olympiad_challenge";
  readonly customDirectives?: string;
  readonly unitFocusWeights?: Record<string, number>;
  readonly includeUnitFocusWeightsInPrompt?: boolean;
  readonly savedReply?: string;
}

export const DEFAULT_STUDIO_EXAM_SETTINGS: StudioExamSettingsState = {
  mcqCount: 6, mcqEnabled: true, proofCount: 3, proofEnabled: true, isOnlineMode: false, difficulty: "standard_balanced", customDirectives: "",
  unitFocusWeights: {},
  includeUnitFocusWeightsInPrompt: true,
  savedReply: "",
};

export const loadStudioExamSettingsSSOT = (): StudioExamSettingsState => safeGet(KEYS.EXAM, DEFAULT_STUDIO_EXAM_SETTINGS);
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
  readonly customDirectives?: string;
  readonly savedReplies?: Readonly<Record<FinalReviewStageNumber, string>>;
}

export const DEFAULT_STUDIO_REVIEW_SETTINGS: StudioReviewSettingsState = {
  scope: "final_exam_night_capsule", activeStage: 1, mcqCount: 15, mcqEnabled: true, essayCount: 8, essayEnabled: true, customDirectives: "",
  savedReplies: { 1: "", 2: "", 3: "" },
};

export const loadStudioReviewSettingsSSOT = (): StudioReviewSettingsState => safeGet(KEYS.REVIEW, DEFAULT_STUDIO_REVIEW_SETTINGS);
export const saveStudioReviewSettingsSSOT = (updates: Partial<StudioReviewSettingsState>): StudioReviewSettingsState => {
  const next = { ...loadStudioReviewSettingsSSOT(), ...updates };
  safeSet(KEYS.REVIEW, next);
  return next;
};

export interface StudioWorksheetSettingsState {
  readonly mcqCount: number;
  readonly mcqEnabled: boolean;
  readonly essayCount: number;
  readonly essayEnabled: boolean;
  readonly durationMinutes: number;
  readonly targetPagesCount?: number;
  readonly customDirectives?: string;
  readonly includeAnswerLines?: boolean;
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly targetedUnitsOrLessons?: string;
  readonly savedReply?: string;
}

export const DEFAULT_STUDIO_WORKSHEET_SETTINGS: StudioWorksheetSettingsState = {
  mcqCount: 10,
  mcqEnabled: true,
  essayCount: 5,
  essayEnabled: true,
  durationMinutes: 25,
  targetPagesCount: 6,
  customDirectives: "",
  includeAnswerLines: true,
  selectedUnitIds: [],
  selectedLessonIds: [],
  targetedUnitsOrLessons: "",
  savedReply: "",
};

export const loadStudioWorksheetSettingsSSOT = (): StudioWorksheetSettingsState => safeGet(KEYS.WORKSHEET, DEFAULT_STUDIO_WORKSHEET_SETTINGS);
export const saveStudioWorksheetSettingsSSOT = (updates: Partial<StudioWorksheetSettingsState>): StudioWorksheetSettingsState => {
  const next = { ...loadStudioWorksheetSettingsSSOT(), ...updates };
  safeSet(KEYS.WORKSHEET, next);
  return next;
};

export type ExamFormsScopeKind = "end_of_term" | "monthly_exam" | "custom_units_review";

export type ExamFormsDifficultyProfile =
  | "foundational_gradual"
  | "standard_balanced"
  | "comprehensive_rigorous"
  | "olympiad_challenge";

export type ExamFormsProgressionMode = "uniform_equivalent" | "progressive_escalating";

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
  readonly difficulty: ExamFormsDifficultyProfile;
  readonly progressionMode?: ExamFormsProgressionMode;
  readonly unitFocusWeights?: Record<string, number>;
  readonly includeUnitFocusWeightsInPrompt?: boolean;
  readonly customDirectives?: string;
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
  difficulty: "standard_balanced",
  progressionMode: "uniform_equivalent",
  unitFocusWeights: {},
  includeUnitFocusWeightsInPrompt: false,
  customDirectives: "",
  savedReply: "",
};

export const loadStudioExamFormsSettingsSSOT = (): StudioExamFormsSettingsState =>
  safeGet(KEYS.EXAM_FORMS, DEFAULT_STUDIO_EXAM_FORMS_SETTINGS);

export const saveStudioExamFormsSettingsSSOT = (
  updates: Partial<StudioExamFormsSettingsState>
): StudioExamFormsSettingsState => {
  const next = { ...loadStudioExamFormsSettingsSSOT(), ...updates };
  safeSet(KEYS.EXAM_FORMS, next);
  return next;
};

