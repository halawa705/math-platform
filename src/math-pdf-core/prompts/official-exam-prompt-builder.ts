/**
 * @file official-exam-prompt-builder.ts
 * @description مولد برومبت الاختبار التقييمي الرسمي الموجه لـ NotebookLM (مكثف < 1800 حرف وحازم في الأعداد والنطاق وتنوع الأفكار وترتيب المصادر).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 100 سطر).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { CurriculumUnitNode } from "../ssot/curriculum-hierarchy-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import {
  buildMathDifficultyPriorityPromptLineSSOT,
  normalizeMathDifficultyLevelSSOT,
  type MathDifficultyLevel,
} from "../ssot/math-difficulty-level-ssot";
import { buildSharedMathInvariantsPromptBlock } from "./shared-math-prompt-invariants";
import { resolveMultiUnitPromptContext } from "./multi-unit-scope-prompt-resolver";
import {
  formatUnitFocusWeightsForPrompt,
  type UnitFocusWeightItem,
} from "./unit-focus-weights-prompt-formatter";

export const MODULE_ID_OFFICIAL_EXAM_PROMPT_BUILDER =
  "official_exam_prompt_builder" as const;

export interface OfficialExamPromptBuilderConfig {
  readonly gradeId?: string;
  readonly gradeNameArabic: string;
  readonly termNumber: 1 | 2;
  readonly branchId: MathBranchId;
  readonly units?: readonly CurriculumUnitNode[];
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly targetedLessonTitlesArabic: readonly string[];
  readonly targetedScopeArabic?: string;
  readonly unitFocusWeights?: readonly UnitFocusWeightItem[];
  readonly mcqQuestionsCount: number;
  readonly completionQuestionsCount?: number;
  readonly essayAndProofQuestionsCount: number;
  readonly totalMarks: number;
  readonly durationTextArabic: string;
  readonly difficultyProfile:
    | MathDifficultyLevel
    | "standard_balanced"
    | "comprehensive_rigorous"
    | "olympiad_challenge";
  readonly notationLanguage?: MathNotationLanguage;
  readonly includeMcqExplanations?: boolean;
  readonly customDirectivesArabic?: string;
}

export function buildOfficialExamNotebookLMPrompt(
  config: OfficialExamPromptBuilderConfig
): string {
  const termLabel = config.termNumber === 1 ? "ترم ١" : "ترم ٢";
  const completionCount = config.completionQuestionsCount ?? 0;
  const totalQ = config.mcqQuestionsCount + completionCount + config.essayAndProofQuestionsCount;

  const difficultyPriorityLine = buildMathDifficultyPriorityPromptLineSSOT(
    config.difficultyProfile
  );

  const multiUnitCtx = resolveMultiUnitPromptContext({
    units: config.units,
    selectedUnitIds: config.selectedUnitIds,
    selectedLessonIds: config.selectedLessonIds,
    fallbackBranchId: config.branchId,
    targetedScopeArabic: config.targetedScopeArabic,
    totalQuestionsCount: totalQ,
  });

  const lessonsText =
    multiUnitCtx.explicitScopeArabic ||
    config.targetedScopeArabic?.trim() ||
    (config.targetedLessonTitlesArabic.length > 0
      ? config.targetedLessonTitlesArabic.join(" ، ")
      : "دروس الفرع بالمصادر");

  const focusBlock =
    config.unitFocusWeights && config.unitFocusWeights.length > 1
      ? formatUnitFocusWeightsForPrompt(config.unitFocusWeights)
      : multiUnitCtx.mandatoryQuotaLineAr || undefined;

  const customRule = config.customDirectivesArabic?.trim()
    ? `💡 توجيهات المعلم الخاصة: ${config.customDirectivesArabic.trim()}`
    : undefined;

  return [
    `اختبار رسمي: ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic} (${termLabel}) | الدرجة: ${config.totalMarks}.`,
    `🎯 النطاق الحصري (ممنوع الخروج عنه): [${lessonsText}].`,
    difficultyPriorityLine,
    `📌 توزيع الدروس ومنع التكرار: وزّع الأسئلة بالتساوي على الدروس المحددة بلا تكرار لأي فكرة.`,
    ...(focusBlock ? [focusBlock] : []),
    `📊 الأعداد الإلزامية الحرفية (إجمالي ${totalQ} أسئلة بلا زيادة أو نقصان): (${config.mcqQuestionsCount}) اختر [MCQ]${completionCount > 0 ? ` + (${completionCount}) أكمل` : ""} + (${config.essayAndProofQuestionsCount}) مقالي وبرهان [PROOF/ESSAY].`,
    ...(customRule ? [customRule] : []),
    buildSharedMathInvariantsPromptBlock({
      branchId: config.branchId,
      coveredBranchIds: multiUnitCtx.coveredBranchIds,
      branchHeaderLabelAr: multiUnitCtx.isMultiBranch ? multiUnitCtx.effectiveBranchHeaderAr : undefined,
      notationLanguage: config.notationLanguage,
      lessonTitleArabic: lessonsText,
      gradeId: config.gradeId,
      difficultyLevel: normalizeMathDifficultyLevelSSOT(config.difficultyProfile),
    }),
    "📐 قالب الإخراج الإلزامي لكل سؤال:",
    "=== [QUESTION: رقم_السؤال] | النوع: [MCQ أو PROOF أو ESSAY] | الدرس: [اسم_الدرس] | الدرجة: [الدرجة] ===",
    "النص: [نص السؤال بالمعادلات داخل $...$]",
    "الرسم: [[شكل: {...}] بطاقة هوية الشكل كاملة إن لزم أو اتركه فارغاً؛ ممنوع «في الشكل المقابل» بدونها]",
    "البدائل: (أ) ... | (ب) ... | (جـ) ... | (د) ... (ممنوع حصر الإجابة في أ؛ وزّع الإجابات الصحيحة عشوائياً بين أ، ب، جـ، د)",
    "الإجابة_الصحيحة: [البديل الصحيح أو الناتج النهائي بالوحدة]",
    config.includeMcqExplanations
      ? "البرهان_والخطوات: [خطوات الحل مفصولة بـ | (إلزامي لأسئلة اختر والمقالي معاً)]"
      : "البرهان_والخطوات: [خطوات الحل مفصولة بـ |]",
  ].join("\n");
}
