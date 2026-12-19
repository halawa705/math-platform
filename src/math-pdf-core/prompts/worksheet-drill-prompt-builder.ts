/**
 * @file worksheet-drill-prompt-builder.ts
 * @description مولد برومبت ورقة العمل المعتمد وفق المنهجية الموحدة:
 * 1. حصر أفكار الدرس وتوزيع الأسئلة عليها
 * 2. جدول قوانين موحد (بأبعاد صريحة: صفوف × أعمدة) مرتب حسب الأفكار (أو جدول ثانٍ لاختلاف الأعمدة جذرياً)
 * 3. أسئلة متتالية دون تقسيم حسب تسلسل الأفكار مع وسم كل سؤال برقم فكرته
 * 4. استقبال توجيهات المعلم الخاصة بطريقة احترافية منضبطة بالقالب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 90 سطراً).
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
import { buildHarmonizedTeacherDirectiveBlock } from "./teacher-directive-structure-harmonizer";

export const MODULE_ID_WORKSHEET_DRILL_PROMPT_BUILDER =
  "worksheet_drill_prompt_builder" as const;

export interface WorksheetDrillPromptConfig {
  readonly gradeId?: string;
  readonly gradeNameArabic: string;
  readonly branchId: MathBranchId;
  readonly units?: readonly CurriculumUnitNode[];
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly lessonTitleArabic: string;
  readonly targetedScopeArabic?: string;
  readonly quickMcqCount: number;
  readonly quickEssayCount: number;
  readonly durationMinutes: number;
  readonly targetPagesCount?: number;
  readonly includeAnswerLines?: boolean;
  readonly includeMcqExplanations?: boolean;
  readonly difficultyLevel?: MathDifficultyLevel;
  readonly notationLanguage?: MathNotationLanguage;
  readonly customDirectivesArabic?: string;
}

export function buildWorksheetDrillNotebookLMPrompt(
  config: WorksheetDrillPromptConfig
): string {
  const notationLang = config.notationLanguage ?? "english";
  const multiUnitCtx = resolveMultiUnitPromptContext({
    units: config.units,
    selectedUnitIds: config.selectedUnitIds,
    selectedLessonIds: config.selectedLessonIds,
    fallbackBranchId: config.branchId,
    targetedScopeArabic: config.targetedScopeArabic,
    totalQuestionsCount: config.quickMcqCount + config.quickEssayCount,
  });
  const scopeText = multiUnitCtx.explicitScopeArabic || config.targetedScopeArabic?.trim() || config.lessonTitleArabic;
  const pages = Math.max(2, config.targetPagesCount ?? 6);
  const sheetsCount = pages % 2 === 0 ? String(pages / 2) : (pages / 2).toFixed(1);
  const directiveBlock = buildHarmonizedTeacherDirectiveBlock(config.customDirectivesArabic);
  const difficultyPriorityLine = buildMathDifficultyPriorityPromptLineSSOT(
    config.difficultyLevel
  );

  return [
    `ورقة عمل (${config.durationMinutes} د): ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic}.`,
    `🎯 النطاق: [${scopeText}] | التدريبات: (${config.quickMcqCount}) اختر + (${config.quickEssayCount}) مقالي.`,
    ...(multiUnitCtx.mandatoryQuotaLineAr ? [multiUnitCtx.mandatoryQuotaLineAr] : []),
    difficultyPriorityLine,
    ...(directiveBlock ? [directiveBlock] : []),
    buildSharedMathInvariantsPromptBlock({
      branchId: config.branchId,
      coveredBranchIds: multiUnitCtx.coveredBranchIds,
      branchHeaderLabelAr: multiUnitCtx.isMultiBranch ? multiUnitCtx.effectiveBranchHeaderAr : undefined,
      notationLanguage: notationLang,
      lessonTitleArabic: scopeText,
      gradeId: config.gradeId,
      difficultyLevel: config.difficultyLevel,
    }),
    `📄 الطول: نحو (${pages}) ص A4 (${sheetsCount} ورقات وجه وظهر).`,
    "🧭 المنهجية: احصر الأفكار، اجمع القوانين بجدول واحد مرتب حسب الأفكار (أو جدول ثانٍ فقط لاختلاف الأعمدة جذرياً)، ورتب الأسئلة متتالية (الفكرة ١ ثم ٢…) بالتساوي تقريباً. بلا \\color أو HTML عدا <br>.",
    "=== [WORKSHEET_CORE] ===",
    `اسم_الدرس: ${scopeText}`,
    "الفكرة_العامة: [سطران]",
    "حصر_الأفكار:",
    "- الفكرة 1: [العنوان] | عدد_الأسئلة: [n]",
    "=== [LAWS_TABLE: 1] | العنوان: [العنوان] | الأبعاد: [صفوف البيانات] × [الأعمدة] ===",
    "| الفكرة | البيان والقانون | [أعمدة الحالات اختيارياً] |",
    "| --- | --- | --- |",
    "| 1 | [البيان]<br>$[القانون]$ | [القيمة] |",
    "=== [QUESTION: 1] | الفكرة: 1 | النوع: MCQ | الدرجة: 1 ===",
    "النص: ... | الرسم: [[شكل: {...}] بطاقة هوية الشكل كاملة إن لزم؛ ممنوع «في الشكل المقابل» بدونها]",
    "البدائل: (أ) ... | (ب) ... | (جـ) ... | (د) ... (لـ MCQ)",
    "الإجابة_الصحيحة: ... | البرهان_والخطوات: [بـ |]",
    ...(config.includeMcqExplanations
      ? ["📝 شرح الاختياري: اكتب خطوات الحل بوضوح داخل «البرهان_والخطوات:» لكل سؤال اختر أيضاً."]
      : []),
  ].join("\n");
}
