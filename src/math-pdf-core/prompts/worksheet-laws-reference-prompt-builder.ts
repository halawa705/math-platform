/**
 * @file worksheet-laws-reference-prompt-builder.ts
 * @description مولّد برومبت «موسوعة القوانين» (الشكل الثاني من تبويب ورقة العمل):
 * يجمع جميع القوانين الأساسية والفرعية والصغيرة لدرس واحد أو مجموعة دروس،
 * مع فاصل بصري وعنوان مستقل لكل درس، ويلزم نوت بوك بوضع كل قانون في سطر مستقل لوحده
 * وبجواره بين قوسين `(يُستخدم في: ...)` بدون أسئلة تدريبية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 135 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { CurriculumUnitNode } from "../ssot/curriculum-hierarchy-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import { buildSharedMathInvariantsPromptBlock } from "./shared-math-prompt-invariants";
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

  const customScope = config.customLessonsListArabic?.trim();
  const scopeText =
    customScope ||
    multiUnitCtx.explicitScopeArabic ||
    config.targetedScopeArabic?.trim() ||
    config.lessonTitleArabic;

  const pages = Math.max(1, config.targetPagesCount ?? 4);
  const sheetsCount = pages % 2 === 0 ? String(pages / 2) : (pages / 2).toFixed(1);
  const directiveBlock = buildHarmonizedTeacherDirectiveBlock(config.customDirectivesArabic);

  return [
    `موسوعة القوانين الشاملة (قوانين فقط — بدون أسئلة أو تدريبات): ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic}.`,
    `🎯 الدروس المطلوب جمع جميع قوانينها حصراً: [${scopeText}].`,
    "📐 الهدف المنهجي: حوّل هذا الرد إلى مرجع قوانين كامل وشامل يضم:",
    "1) جميع القوانين الأساسية للدرس.",
    "2) جميع القوانين الصغيرة والفرعية والملاحظات الرياضية السريعة والحالات الخاصة المتعلقة بالدرس (مثال استرشادي فقط: في درس معادلة الخط المستقيم اكتب المعادلات الأساسية مثل $y=mx+b$ و $y-y_1=m(x-x_1)$، وأيضاً القوانين الصغيرة مثل: الميل $= -\\frac{\\text{معامل } x}{\\text{معامل } y}$، شرط التوازي، شرط التعامد، الجزء المقطوع من محور $y$، الجزء المقطوع من محور $x$... وهكذا لكل درس من دروس النطاق).",
    "3) لا تكتب أي أمثلة محلولة ولا أي أسئلة أو تمارين نهائياً — المحتوى قوانين فقط!",
    "📌 قاعدة تنسيق صارمة لا استثناء فيها:",
    "- يجب وضع كل قانون في صف/سطر مستقل تماماً لوحده (ممنوع منعاً باتاً كتابة قانونين في نفس السطر أو نفس الصف!).",
    "- اكتب بجوار كل قانون مباشرة بين قوسين وظيفته بوضوح: `(يُستخدم في: ...)`. ",
    "- عند وجود أكثر من درس: افصل كل درس بجدول مستقل `=== [LAWS_TABLE: k] | العنوان: الدرس k: [اسم الدرس] | الأبعاد: [عدد الصفوف] × 2 ===` ليكون هناك فاصل واضح وعنوان صريح بين كل درس والدرس التالي. بلا \\color أو HTML عدا <br>.",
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
    }),
    `📄 الطول المستهدف: نحو (${pages}) ص A4 (${sheetsCount} ورقات وجه وظهر).`,
    "📝 التزم بقالب الإخراج القياسي التالي حرفياً:",
    "=== [WORKSHEET_CORE] ===",
    `اسم_الدرس: موسوعة القوانين — ${scopeText}`,
    "الفكرة_العامة: مرجع شامل يضم كافة القوانين الأساسية والفرعية والصغيرة مع استخدام كل قانون لكل درس من الدروس المحددة.",
    "حصر_الأفكار:",
    "- الفكرة 1: [عنوان الدرس الأول] | عدد_الأسئلة: 0",
    "=== [LAWS_TABLE: 1] | العنوان: الدرس 1: [اسم الدرس الأول] | الأبعاد: [عدد صفوف القوانين] × 2 ===",
    "| نوع واسم القانون | القانون الرياضي (في ماذا يُستخدم) |",
    "| --- | --- |",
    "| أساسي — [اسم القانون] | $[القانون]$ (يُستخدم في: [وظيفة القانون بدقة]) |",
    "| فرعي — [اسم القانون الصغير] | $[القانون]$ (يُستخدم في: [وظيفة القانون بدقة]) |",
    "=== [LAWS_TABLE: 2] | العنوان: الدرس 2: [اسم الدرس الثاني] | الأبعاد: [عدد صفوف القوانين] × 2 ===",
    "| نوع واسم القانون | القانون الرياضي (في ماذا يُستخدم) |",
    "| --- | --- |",
    "| أساسي — [اسم القانون] | $[القانون]$ (يُستخدم في: [وظيفة القانون بدقة]) |",
  ].join("\n");
}
