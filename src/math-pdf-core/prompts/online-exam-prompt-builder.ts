/**
 * @file online-exam-prompt-builder.ts
 * @description مولد برومبت الاختبار الإلكتروني التفاعلي (مكثف وحازم في الأعداد والنطاق وتنوع الأفكار وترتيب المصادر).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 100 سطراً).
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

export const MODULE_ID_ONLINE_EXAM_PROMPT_BUILDER =
  "online_exam_prompt_builder" as const;

export interface OnlineExamPromptBuilderConfig {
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
  readonly shortAnswerQuestionsCount: number;
  readonly totalMarks: number;
  readonly durationTextArabic: string;
  readonly difficultyProfile:
    | MathDifficultyLevel
    | "standard_balanced"
    | "comprehensive_rigorous"
    | "olympiad_challenge";
  readonly notationLanguage?: MathNotationLanguage;
  readonly customDirectivesArabic?: string;
}

export function buildOnlineExamNotebookLMPrompt(
  config: OnlineExamPromptBuilderConfig
): string {
  const termLabel = config.termNumber === 1 ? "ترم ١" : "ترم ٢";
  const totalQ = config.mcqQuestionsCount + config.shortAnswerQuestionsCount;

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
    `اختبار إلكتروني (تصحيح آلي): ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic} (${termLabel}) | الدرجة: ${config.totalMarks}.`,
    `🎯 النطاق الحصري (ممنوع الخروج عنه): [${lessonsText}].`,
    difficultyPriorityLine,
    ...(focusBlock ? [focusBlock] : []),
    `📊 الأعداد (${totalQ} أسئلة، ممنوع أسئلة البرهان والمقالي): (${config.mcqQuestionsCount}) اختر [MCQ] + (${config.shortAnswerQuestionsCount}) إجابة قصيرة [SHORT] (عدد/كسر/فترة وحيدة).`,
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
    "=== [QUESTION: رقم_السؤال] | النوع: [MCQ أو SHORT] | الدرس: [اسم_الدرس] | الدرجة: [الدرجة] ===",
    "النص: [نص السؤال بالمعادلات بـ $...$]",
    "الرسم: [[شكل: {...}] بطاقة هوية الشكل كاملة (هندسة/دوال/إحصاء/نماذج) إن لزم وإلا فارغ؛ ممنوع «في الشكل المقابل» بدونها]",
    "البدائل: (أ) ... | (ب) ... | (جـ) ... | (د) ... (وزّع الإجابات الصحيحة عشوائياً بين أ، ب، جـ، د ولا تحصرها في أ)",
    "الإجابة_الصحيحة: [حرف البديل في MCQ، أو القيمة في SHORT]",
    "الإجابات_المقبولة: [في SHORT: جميع الصيغ المكافئة بـ | مثل: 0.5 | 1/2 | \\frac{1}{2}، وللفترات استخدم [a, b] أو (a, b) مع ±∞، وللمجموعات {a, b} أو ∅، وللأزواج المرتبة (س, ص)]",
    "البرهان_والخطوات: [خطوات الحل بـ |]",
  ].join("\n");
}
