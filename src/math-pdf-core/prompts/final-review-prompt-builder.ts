/**
 * @file final-review-prompt-builder.ts
 * @description مولد برومبتات المراجعة النهائية الشاملة ومراجعات الشهور لـ NotebookLM بالمراحل الثلاث (مكثف < 1550 حرفاً تحت سقف NotebookLM).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 130 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { CurriculumUnitNode } from "../ssot/curriculum-hierarchy-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import {
  buildMathDifficultyPriorityPromptLineSSOT,
  type MathDifficultyLevel,
} from "../ssot/math-difficulty-level-ssot";
import { buildSharedMathInvariantsPromptBlock } from "./shared-math-prompt-invariants";
import { resolveMultiUnitPromptContext } from "./multi-unit-scope-prompt-resolver";

export const MODULE_ID_FINAL_REVIEW_PROMPT_BUILDER =
  "final_review_prompt_builder" as const;

export const FINAL_REVIEW_STRICT_SOURCE_PRIORITY_RULE_AR =
  "📚 أولوية المصادر الصارمة (يُمنع الخروج عنها أو التأليف): (١) كتاب التقييمات المدرسي ← (٢) الكتاب المدرسي ← (٣) امتحانات الإدارات والمحافظات ← (٤) باقي التمارين الواردة بالمصادر فقط.";

export type FinalReviewScopeKind = "monthly_revision" | "final_exam_night_capsule";
export type FinalReviewStageNumber = 1 | 2 | 3;

export interface FinalReviewPromptConfig {
  readonly reviewScope: FinalReviewScopeKind;
  readonly stageNumber?: FinalReviewStageNumber;
  readonly gradeId?: string;
  readonly gradeNameArabic: string;
  readonly termNumber: 1 | 2;
  readonly branchId: MathBranchId;
  readonly units?: readonly CurriculumUnitNode[];
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly coveredBranchIds?: readonly MathBranchId[];
  readonly coveredUnitsTitlesArabic: readonly string[];
  readonly targetedScopeArabic?: string;
  readonly totalReviewQuestionsCount: number;
  readonly mcqCount?: number;
  readonly essayCount?: number;
  readonly difficultyLevel?: MathDifficultyLevel;
  readonly notationLanguage?: MathNotationLanguage;
  readonly extractedStage2EssayQuestions?: readonly string[];
  readonly customDirectivesArabic?: string;
}

export function extractEssayQuestionsFromReviewStage2Reply(
  stage2Raw: string
): readonly string[] {
  if (!stage2Raw || !stage2Raw.trim()) return [];
  const results: string[] = [];
  for (const line of stage2Raw.split(/\r?\n/)) {
    const clean = line.replace(/\*\*/g, "").trim();
    if (/^(?:#\d+(?:\b|(?=\[))|\[\d+\]|\d+[.)-]|السؤال\s+|===\s*\[QUESTION:\s*\d+\])/i.test(clean)) {
      results.push(clean.slice(0, 40));
    }
  }
  if (results.length === 0) {
    const paragraphs = stage2Raw
      .split(/(?:\r?\n)\s*(?:\r?\n)+/)
      .map((p) => p.replace(/\*\*/g, "").trim())
      .filter((p) => p.length > 12 && !/^(?:المرحلة|التعليمات|الهيكل|ملاحظات)/i.test(p));
    for (const p of paragraphs) {
      results.push(p.slice(0, 40));
    }
  }
  const sliced = results.slice(0, 120);
  return sliced.length > 20 ? sliced.map((s) => s.slice(0, 18)) : sliced;
}

export function buildFinalReviewNotebookLMPrompt(
  config: FinalReviewPromptConfig
): string {
  const stage = config.stageNumber ?? 1;
  const mcqCount = config.mcqCount ?? Math.ceil(config.totalReviewQuestionsCount * 0.6);
  const essayCount = config.essayCount ?? Math.floor(config.totalReviewQuestionsCount * 0.4);
  const stageQuestionsCount = stage === 1 ? mcqCount : essayCount;
  const scopeLabel =
    config.reviewScope === "final_exam_night_capsule" ? "مراجعة ليلة الامتحان الشاملة" : "مراجعة مقرر الشهر";
  const multiUnitCtx = resolveMultiUnitPromptContext({
    units: config.units,
    selectedUnitIds: config.selectedUnitIds,
    selectedLessonIds: config.selectedLessonIds,
    fallbackBranchId: config.branchId,
    targetedScopeArabic: config.targetedScopeArabic,
    totalQuestionsCount: stageQuestionsCount,
  });
  const effectiveCoveredBranches =
    config.coveredBranchIds && config.coveredBranchIds.length > 0
      ? config.coveredBranchIds
      : multiUnitCtx.coveredBranchIds;
  const unitsList =
    multiUnitCtx.explicitScopeArabic ||
    config.targetedScopeArabic?.trim() ||
    (config.coveredUnitsTitlesArabic.length > 0
      ? config.coveredUnitsTitlesArabic.join(" ، ")
      : "جميع وحدات المنهج المقررة");

  const customRule = config.customDirectivesArabic?.trim()
    ? `💡 توجيهات المعلم الخاصة: ${config.customDirectivesArabic.trim()}`
    : undefined;
  const difficultyPriorityLine = buildMathDifficultyPriorityPromptLineSSOT(
    config.difficultyLevel
  );

  const sharedRules = buildSharedMathInvariantsPromptBlock({
    branchId: config.branchId,
    coveredBranchIds: effectiveCoveredBranches,
    branchHeaderLabelAr: multiUnitCtx.isMultiBranch ? multiUnitCtx.effectiveBranchHeaderAr : undefined,
    notationLanguage: config.notationLanguage,
    unitTitleArabic: unitsList,
    gradeId: config.gradeId,
    sourcePriorityOverrideAr: FINAL_REVIEW_STRICT_SOURCE_PRIORITY_RULE_AR,
  });

  const isGeoBranch =
    config.branchId === "plane_geometry" ||
    config.branchId === "solid_geometry" ||
    config.branchId === "analytic_geometry" ||
    config.branchId === "trigonometry" ||
    effectiveCoveredBranches.some(
      (b) =>
        b === "plane_geometry" ||
        b === "solid_geometry" ||
        b === "analytic_geometry" ||
        b === "trigonometry"
    );
  const lessonCoverageRule = isGeoBranch
    ? "⚖️ شمول الدروس والأشكال: غطِّ كل درس بلا تجاهل (بأكثر أفكار التقييمات والمدرسي والمحافظات)، وأرفق [شكل: {...}] كاملاً بكل معطياته."
    : "⚖️ شمول الدروس: غطِّ كل درس بلا تجاهل؛ وإن ضاق العدد فانتقِ أكثر أفكار التقييمات والمدرسي والمحافظات تكراراً.";

  if (stage === 1) {
    return [
      `${scopeLabel} (المرحلة ١: اختر وإجابتها): ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic}.`,
      `🎯 النطاق: [${unitsList}] | العدد الإلزامي: (${mcqCount}) سؤال [اختر] بلا تكرار.`,
      ...(multiUnitCtx.mandatoryQuotaLineAr ? [multiUnitCtx.mandatoryQuotaLineAr] : []),
      difficultyPriorityLine,
      lessonCoverageRule,
      `🎲 التوزيع: وزّع الإجابة الصحيحة عشوائياً بين (أ، ب، جـ، د) ~25% لكل حرف؛ يُمنع حصر (أ) أو التكرار > سؤالين.`,
      `🔢 الترقيم والترتيب: ابدأ بـ #1 ثم #2 ... حتى #${mcqCount} (يُمنع [1])، مرتبةً بتسلسل الوحدات وتدرج الصعوبة.`,
      ...(customRule ? [customRule] : []),
      sharedRules,
      `📐 قالب الإخراج (من #1 حتى #${mcqCount}):`,
      "#1 [نص السؤال كاملاً، ومعه [شكل: {...}] إن لزم (ممنوع «في الشكل المقابل» بدونها)]",
      "(أ) [الخيار ١]",
      "(ب) [الخيار ٢]",
      "(جـ) [الخيار ٣]",
      "(د) [الخيار ٤]",
      "الإجابة الصحيحة: ([أ/ب/جـ/د عشوائياً]) [الإجابة المعتمدة]",
    ].join("\n");
  }

  if (stage === 2) {
    return [
      `${scopeLabel} (المرحلة ٢: المقالي والبرهان بلا حلول): ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic}.`,
      `🎯 النطاق: [${unitsList}] | العدد الإلزامي: (${essayCount}) مسائل مقالية وبراهين (الحلول في المرحلة ٣ فقط).`,
      ...(multiUnitCtx.mandatoryQuotaLineAr ? [multiUnitCtx.mandatoryQuotaLineAr] : []),
      difficultyPriorityLine,
      lessonCoverageRule,
      `🔢 الترقيم والترتيب: #1 ثم #2 ... حتى #${essayCount} (يُمنع [1] ويُمنع وضع عناوين #### بين الأسئلة)، مرتبةً بتسلسل الوحدات وتدرج الصعوبة.`,
      ...(customRule ? [customRule] : []),
      sharedRules,
      `📐 قالب الإخراج (من #1 حتى #${essayCount}):`,
      "#1 [نص المسألة بالمعطيات والمطلوب، ومعه [شكل: {...}] للرباعيات والمضلعات والهندسة]",
      "#2 [نص المسألة الثانية بالمعطيات والمطلوب]",
    ].join("\n");
  }

  const extractedEssays = config.extractedStage2EssayQuestions ?? [];
  const stage2Summary =
    extractedEssays.length > 40
      ? `📌 اكتب الحل النموذجي لجميع المسائل المقالية الـ (${extractedEssays.length}) الصادرة في المرحلة ٢ بالترتيب من #1 حتى #${extractedEssays.length}.`
      : extractedEssays.length > 0
        ? `📌 مسائل المرحلة ٢ المطلوب حلها: ${extractedEssays.join(" | ")}.`
        : `📌 اكتب الحل النموذجي للمسائل المقالية الـ (${essayCount}) الصادرة في المرحلة ٢ بالترتيب من #1 حتى #${essayCount}.`;

  return [
    `${scopeLabel} (المرحلة ٣: إجابات مقالي المرحلة ٢): ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic}.`,
    stage2Summary,
    `🔢 الترقيم الإلزامي: اكتب رقم المسألة بعلامة # في ترويسة كل حل بوضوح: حل السؤال #1: ثم حل السؤال #2: ... حتى #${essayCount} (يُمنع [1]).`,
    sharedRules,
    "📐 قالب الإخراج الإلزامي للمرحلة ٣:",
    "حل السؤال #1:",
    "خطوات الحل: - [الخطوة ١] | - [الخطوة ٢] (بشرطة - وبلا ترقيم 1. 2. داخلي)",
    "الناتج النهائي: [الناتج داخل $...$ بالوحدة]",
  ].join("\n");
}
