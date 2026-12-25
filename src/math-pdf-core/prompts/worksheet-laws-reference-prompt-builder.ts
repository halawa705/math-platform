/**
 * @file worksheet-laws-reference-prompt-builder.ts
 * @description مولّد برومبت «موسوعة القوانين» المضغوط والمتوافق مع مرحلة الطالب (ابتدائي/إعدادي/ثانوي):
 * - يبقي طول البرومبت مضغوطاً (< 1,500 حرف في وضع القوانين فقط) ليعمل بسلاسة حتى بعد انتهاء اشتراك Pro.
 * - يمنع الرموز الجامعية أو نظرية المجموعات تماماً عن طلاب الابتدائي، ويمنع الحشو والاسترسال المبالغ فيه.
 * - يتيح خيار «قوانين فقط» (افتراضي لملخص وحدة أو منهج كامل) أو «قوانين + تطبيق سريع» اختيارياً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 135 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { CurriculumUnitNode } from "../ssot/curriculum-hierarchy-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import { resolveMultiUnitPromptContext } from "./multi-unit-scope-prompt-resolver";
import { buildHarmonizedTeacherDirectiveBlock } from "./teacher-directive-structure-harmonizer";

export const MODULE_ID_WORKSHEET_LAWS_REFERENCE_PROMPT_BUILDER =
  "worksheet_laws_reference_prompt_builder" as const;

export interface WorksheetLawsReferencePromptConfig {
  readonly gradeId?: string;
  readonly gradeNameArabic: string;
  readonly branchId: MathBranchId;
  readonly units?: readonly CurriculumUnitNode[];
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly lessonTitleArabic: string;
  readonly targetedScopeArabic?: string;
  readonly customLessonsListArabic?: string;
  readonly targetPagesCount?: number;
  readonly notationLanguage?: MathNotationLanguage;
  readonly customDirectivesArabic?: string;
  readonly includeQuickPractice?: boolean;
  readonly workedExamplesCount?: number;
  readonly quickMcqCount?: number;
  readonly quickEssayCount?: number;
}

export function buildStagePedagogicalLawsRule(gradeId?: string): string {
  if (gradeId?.startsWith("prim-")) {
    return "🎯 مستوى ابتدائي: لغة عربية بسيطة ومباشرة مع مثال عددي صغير داخل القاعدة. يُمنع تماماً الرموز الجامعية أو نظرية المجموعات (∈، ℕ، ∩، ∖، ⇒، ⇔، ∀، min/max، p_1..p_k، a/k).";
  }
  if (gradeId?.startsWith("sec-")) {
    return "🎯 مستوى ثانوي: صياغة ورموز المنهج المصري الثانوي بدقة واختصار عملي بلا حشو.";
  }
  return "🎯 مستوى إعدادي: رموز وقوانين المنهج المصري الإعدادي فقط بوضوح عملي؛ يُمنع الرموز الجامعية أو الحشو النظري.";
}

export function buildWorksheetLawsEncyclopediaPrompt(
  config: WorksheetLawsReferencePromptConfig
): string {
  const notationLang = config.notationLanguage ?? "english";
  const multiUnitCtx = resolveMultiUnitPromptContext({
    units: config.units,
    selectedUnitIds: config.selectedUnitIds,
    selectedLessonIds: config.selectedLessonIds,
    fallbackBranchId: config.branchId,
    targetedScopeArabic: config.targetedScopeArabic,
    totalQuestionsCount: 0,
  });

  const scopeText =
    config.customLessonsListArabic?.trim() ||
    multiUnitCtx.explicitScopeArabic ||
    config.targetedScopeArabic?.trim() ||
    config.lessonTitleArabic;

  const pages = Math.max(1, config.targetPagesCount ?? 4);
  const includePractice = Boolean(config.includeQuickPractice);
  const exCount = includePractice ? Math.max(0, config.workedExamplesCount ?? 1) : 0;
  const mcqCount = includePractice ? Math.max(0, config.quickMcqCount ?? 4) : 0;
  const essayCount = includePractice ? Math.max(0, config.quickEssayCount ?? 2) : 0;
  const directiveBlock = buildHarmonizedTeacherDirectiveBlock(config.customDirectivesArabic);
  const symbolsRule =
    notationLang === "english"
      ? "الأرقام 0-9، والمتغيرات/الرؤوس إن وُجدت x, y, A, B, C، والوحدات عربية ($5$ سم)."
      : "رموز عربية (س، ص، أ، ب، جـ، جا، جتا، ظا) والوحدات عربية.";

  const modeHeader = includePractice
    ? `موسوعة القوانين + تطبيق سريع (~${pages} ص): ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic}.`
    : `موسوعة القوانين (قوانين فقط — بلا أسئلة، ~${pages} ص): ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic}.`;

  const practiceLines = includePractice
    ? [
        `✍️ التطبيق السريع بعد القوانين: (${exCount}) مثال محلول + (${mcqCount}) اختر [4 بدائل أ، ب، جـ، د بإجابة واحدة صحيحة] + (${essayCount}) مقالي.`,
        ...(exCount > 0
          ? [
              "=== [EXAMPLE: 1] | الفكرة: 1 ===",
              "النص: [مثال بسيط على أهم قانون]",
              "خطوات_الحل: [الخطوات مفصولة بـ |]",
              "الناتج_النهائي: [الناتج]",
            ]
          : []),
        ...(mcqCount + essayCount > 0
          ? [
              "=== [QUESTION: 1] | الفكرة: 1 | النوع: MCQ | الدرجة: 1 ===",
              "النص: ...",
              "البدائل: (أ) ... | (ب) ... | (جـ) ... | (د) ...",
              "الإجابة_الصحيحة: ...",
              "البرهان_والخطوات: [الخطوات مفصولة بـ |]",
            ]
          : []),
      ]
    : ["🚫 ممنوع إضافة أمثلة مطولة أو أسئلة أو تمارين — المحتوى قوانين عملية فقط."];

  return [
    modeHeader,
    `🎯 الدروس: [${scopeText}].`,
    buildStagePedagogicalLawsRule(config.gradeId),
    "⚖️ الانضباط: القوانين العملية المطلوبة لحل مسائل المنهج فقط (الأساسية + الفرعية المهمة)، بلا استرسال ولا تعريفات بديهية مكررة.",
    `📌 كل قانون في صف/سطر مستقل لوحده وبجواره (يُستخدم في: ...)، وتحت كل قانون (أساسي أو فرعي) سطر واحد بـ <br> لمثال عددي واحد فقط قصير ومحلول يفهمه الطالب العادي فوراً (ممنوع ترك أي قانون بلا مثال). ${symbolsRule} بلا \\color أو HTML عدا <br> وبلا [1].`,
    ...(directiveBlock ? [directiveBlock] : []),
    "📝 التزم حرفياً بالقالب (لكل درس جدول مستقل بفاصل واضح):",
    "=== [WORKSHEET_CORE] ===",
    "اسم_الدرس: موسوعة القوانين — [عنوان مختصر من 3 إلى 6 كلمات]",
    "الفكرة_العامة: [سطر واحد مختصر]",
    "حصر_الأفكار:",
    "- الفكرة 1: [اسم الدرس] | عدد_الأسئلة: 0",
    "=== [LAWS_TABLE: 1] | العنوان: الدرس 1: [اسم الدرس] | الأبعاد: [الصفوف] × 2 ===",
    "| اسم القانون | القاعدة (في ماذا يُستخدم) + مثال تحتها |",
    "| --- | --- |",
    "| أساسي — [الاسم] | $[القاعدة]$ (يُستخدم في: [وظيفة مختصرة])<br>مثال: [مثال عددي واحد محلول] |",
    "| فرعي — [الاسم] | $[القاعدة]$ (يُستخدم في: [وظيفة مختصرة])<br>مثال: [مثال عددي واحد محلول] |",
    "=== [LAWS_TABLE: 2] | العنوان: الدرس 2: [اسم الدرس] | الأبعاد: [الصفوف] × 2 ===",
    "| اسم القانون | القاعدة (في ماذا يُستخدم) + مثال تحتها |",
    "| --- | --- |",
    "| أساسي — [الاسم] | $[القاعدة]$ (يُستخدم في: [وظيفة مختصرة])<br>مثال: [مثال عددي واحد محلول] |",
    ...practiceLines,
  ].join("\n");
}
