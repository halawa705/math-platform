/**
 * @file worksheet-drill-prompt-builder.ts
 * @description مولد برومبت ورقة العمل المعتمد وفق المنهجية الموحدة:
 * 1. شرح مبسط وحصر أفكار الدرس وتأسيس اختياري للموضوعات الممتدة من صفوف سابقة
 * 2. جدول قوانين موحد (بأبعاد صريحة: صفوف × أعمدة)
 * 3. أمثلة محلولة توضيحية قبل التدريبات (قابلة لتحديد العدد بحرية)
 * 4. أسئلة تدريبية متتالية مرقمة بالفكرة.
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
  readonly workedExamplesCount?: number;
  readonly includeFoundationalIntro?: boolean;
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
  const workedExamplesCount = Math.max(0, config.workedExamplesCount ?? 0);
  const multiUnitCtx = resolveMultiUnitPromptContext({
    units: config.units,
    selectedUnitIds: config.selectedUnitIds,
    selectedLessonIds: config.selectedLessonIds,
    fallbackBranchId: config.branchId,
    targetedScopeArabic: config.targetedScopeArabic,
    totalQuestionsCount: config.quickMcqCount + config.quickEssayCount,
  });
  const scopeText =
    multiUnitCtx.explicitScopeArabic ||
    config.targetedScopeArabic?.trim() ||
    config.lessonTitleArabic;
  const pages = Math.max(2, config.targetPagesCount ?? 6);
  const sheetsCount = pages % 2 === 0 ? String(pages / 2) : (pages / 2).toFixed(1);
  const directiveBlock = buildHarmonizedTeacherDirectiveBlock(config.customDirectivesArabic);
  const difficultyPriorityLine = buildMathDifficultyPriorityPromptLineSSOT(
    config.difficultyLevel
  );

  const countsLine =
    workedExamplesCount > 0
      ? `🎯 النطاق: [${scopeText}] | المحتوى: (${workedExamplesCount}) أمثلة محلولة + (${config.quickMcqCount}) اختر + (${config.quickEssayCount}) مقالي.`
      : `🎯 النطاق: [${scopeText}] | التدريبات: (${config.quickMcqCount}) اختر + (${config.quickEssayCount}) مقالي.`;

  const methodologyLine =
    workedExamplesCount > 0
      ? `🧭 المنهجية: شرح مبسط ← حصر الأفكار وجدول قوانين واحد (كل قانون في سطر مستقل تماماً لوحده وبجواره بين قوسين في ماذا يُستخدم) ← (${workedExamplesCount}) أمثلة محلولة بخطوات واضحة ← أسئلة متتالية (الفكرة ١ ثم ٢…) بالتساوي تقريباً. بلا \\color أو HTML عدا <br>.`
      : "🧭 المنهجية: احصر الأفكار، اجمع القوانين بجدول واحد مرتب حسب الأفكار (كل قانون في سطر مستقل تماماً لوحده وبجواره بين قوسين في ماذا يُستخدم)، ورتب الأسئلة متتالية (الفكرة ١ ثم ٢…) بالتساوي تقريباً. بلا \\color أو HTML عدا <br>.";

  const exampleTemplateLines =
    workedExamplesCount > 0
      ? [
          "=== [EXAMPLE: 1] | الفكرة: 1 ===",
          "النص: [مسألة مثال محلول توضيحي] | الرسم: [[شكل: {...}] إن لزم]",
          "خطوات_الحل: [الخطوات مفصولة بـ |]",
          "الناتج_النهائي: [الناتج]",
        ]
      : [];

  return [
    `ورقة عمل (${config.durationMinutes} د): ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic}.`,
    countsLine,
    ...(multiUnitCtx.mandatoryQuotaLineAr ? [multiUnitCtx.mandatoryQuotaLineAr] : []),
    difficultyPriorityLine,
    ...(config.includeFoundationalIntro
      ? [
          "🌱 تأسيس مبسط: افتتح الفكرة العامة وجدول القوانين بتأسيس موجز جداً للمفهوم من البداية (بلا اعتذار أو توقف) ثم انتقل مباشرة لتطبيقات وتمارين الصف المحدد من المصادر.",
        ]
      : []),
    ...(directiveBlock ? [directiveBlock] : []),
    buildSharedMathInvariantsPromptBlock({
      branchId: config.branchId,
      coveredBranchIds: multiUnitCtx.coveredBranchIds,
      branchHeaderLabelAr: multiUnitCtx.isMultiBranch
        ? multiUnitCtx.effectiveBranchHeaderAr
        : undefined,
      notationLanguage: notationLang,
      lessonTitleArabic: scopeText,
      gradeId: config.gradeId,
      difficultyLevel: config.difficultyLevel,
    }),
    `📄 الطول: نحو (${pages}) ص A4 (${sheetsCount} ورقات وجه وظهر).`,
    methodologyLine,
    "=== [WORKSHEET_CORE] ===",
    `اسم_الدرس: ${scopeText}`,
    "الفكرة_العامة: [سطران]",
    "حصر_الأفكار:",
    "- الفكرة 1: [العنوان] | عدد_الأسئلة: [n]",
    "=== [LAWS_TABLE: 1] | العنوان: [العنوان] | الأبعاد: [صفوف البيانات] × 3 ===",
    "| الفكرة | اسم القانون | القانون (وفي ماذا يُستخدم) + مثال |",
    "| --- | --- | --- |",
    "| 1 | [اسم القانون] | $[القانون]$ (يُستخدم في: [وظيفة القانون باختصار])<br>مثال: [مثال عددي قصير محلول] |",
    "📌 قاعدة صارمة للقوانين: ممنوع دمج قانونين في سطر واحد أو صف واحد؛ اجعل كل قانون في صف/سطر مستقل لوحده تماماً، واكتب بجواره مباشرة بين قوسين (يُستخدم في: ...) وتحته بـ <br> سطر واحد «مثال: ...» لمثال عددي قصير محلول.",
    ...exampleTemplateLines,
    "=== [QUESTION: 1] | الفكرة: 1 | النوع: MCQ | الدرجة: 1 ===",
    "النص: ... | الرسم: [[شكل: {...}] بطاقة هوية الشكل كاملة إن لزم؛ ممنوع «في الشكل المقابل» بدونها]",
    "البدائل: (أ) ... | (ب) ... | (جـ) ... | (د) ... (لـ MCQ)",
    "الإجابة_الصحيحة: ... | البرهان_والخطوات: [بـ |]",
    ...(config.includeMcqExplanations
      ? ["📝 شرح الاختياري: اكتب خطوات الحل بوضوح داخل «البرهان_والخطوات:» لكل سؤال اختر أيضاً."]
      : []),
  ].join("\n");
}
