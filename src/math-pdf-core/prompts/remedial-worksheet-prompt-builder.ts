/**
 * @file remedial-worksheet-prompt-builder.ts
 * @description مولّد برومبت ورقة العمل العلاجية الهجينة (الشكل الثالث — هجين بين شرح وتدريب وموسوعة القوانين):
 * 1. ملخص قوانين الدرس الأساسية والفرعية (كل قانون في سطر مستقل + `(يُستخدم في: ...)` + الفخ الشائع).
 * 2. مثال أو مثالان محلولان يستهدفان نقطة الضعف المرصودة مباشرةً.
 * 3. أسئلة تدريبية كثيرة ومتدرجة على نفس نقاط الضعف حتى إتقان الطالب للمهارة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import { MATH_BRANCHES_SSOT } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import {
  buildMathDifficultyPriorityPromptLineSSOT,
  type MathDifficultyLevel,
} from "../ssot/math-difficulty-level-ssot";
import { buildSharedMathInvariantsPromptBlock } from "./shared-math-prompt-invariants";
import { buildHarmonizedTeacherDirectiveBlock } from "./teacher-directive-structure-harmonizer";

export const MODULE_ID_REMEDIAL_WORKSHEET_PROMPT_BUILDER =
  "remedial_worksheet_prompt_builder" as const;

export interface RemedialLessonPromptTarget {
  readonly lessonTitleAr: string;
  readonly branchId: MathBranchId;
  readonly examineeErrorPct: number;
  readonly topCommonMistakeAr?: string;
}

export interface RemedialWorksheetPromptConfig {
  readonly gradeId: string;
  readonly gradeNameArabic: string;
  readonly lessons: readonly RemedialLessonPromptTarget[];
  readonly customWeaknessTopicsAr?: string;
  readonly workedExamplesCount?: number;
  readonly mcqCount: number;
  readonly essayCount: number;
  readonly targetPagesCount?: number;
  readonly difficultyLevel?: MathDifficultyLevel;
  readonly includeMcqExplanations?: boolean;
  readonly notationLanguage?: MathNotationLanguage;
  readonly customDirectivesArabic?: string;
}

export function buildRemedialWorksheetNotebookLMPrompt(
  config: RemedialWorksheetPromptConfig
): string {
  const notationLang = config.notationLanguage ?? "english";
  const primaryBranch: MathBranchId = config.lessons[0]?.branchId ?? "algebra";
  const branchSpec = MATH_BRANCHES_SSOT[primaryBranch];
  const lessonNames = config.lessons.map((l) => l.lessonTitleAr);
  const customExtra = config.customWeaknessTopicsAr?.trim();
  const combinedScopeParts = [...lessonNames, ...(customExtra ? [customExtra] : [])];
  const scopeText =
    combinedScopeParts.length > 0
      ? combinedScopeParts.join("، ")
      : "الدروس المحتاجة لمراجعة";

  const workedExamplesCount = Math.max(0, config.workedExamplesCount ?? 2);
  const pages = Math.max(2, config.targetPagesCount ?? 6);
  const sheetsCount = pages % 2 === 0 ? String(pages / 2) : (pages / 2).toFixed(1);
  const directiveBlock = buildHarmonizedTeacherDirectiveBlock(config.customDirectivesArabic);
  const difficultyLine = config.difficultyLevel
    ? buildMathDifficultyPriorityPromptLineSSOT(config.difficultyLevel)
    : null;

  const lessonsDiagnosticLines = config.lessons.map((l, idx) => {
    const trap = l.topCommonMistakeAr ? ` | ${l.topCommonMistakeAr}` : "";
    return `- الدرس ${idx + 1}: «${l.lessonTitleAr}» (نسبة الخطأ في الاختبار: ${l.examineeErrorPct}٪${trap})`;
  });

  const exampleTemplateLines =
    workedExamplesCount > 0
      ? [
          "=== [EXAMPLE: 1] | الفكرة: 1 ===",
          "النص: [مثال محلول يستهدف نقطة الضعف المرصودة مباشرة] | الرسم: [[شكل: {...}] إن لزم]",
          "خطوات_الحل: [الخطوات بالتفصيل مع توضيح مكان الخطأ الشائع مفصولة بـ |]",
          "الناتج_النهائي: [الناتج]",
        ]
      : [];

  return [
    `ورقة عمل علاجية ومراجعة أخطاء (حتى إتقان المهارة): ${branchSpec.nameArabic} | ${config.gradeNameArabic}.`,
    `🎯 الدروس المستهدفة حصراً للمراجعة (ممنوع الخروج عنها): [${scopeText}].`,
    `📊 مطلوب بناء ورقة عمل يعالج فيها الطالب أخطاءه ويتدرب حتى يتقن المهارة: (${config.mcqCount}) اختيار من متعدد [MCQ] + (${config.essayCount}) مقالي [ESSAY] موزعة بإنصاف على الدروس المستهدفة${workedExamplesCount > 0 ? `، تسبقها (${workedExamplesCount}) أمثلة محلولة مركزة على نقطة الضعف.` : "."}`,
    ...(difficultyLine ? [difficultyLine] : []),
    ...(directiveBlock ? [directiveBlock] : []),
    ...(lessonsDiagnosticLines.length > 0
      ? [
          "🩺 بيانات الدروس التي تعثر فيها الطلاب في الاختبار الإلكتروني:",
          ...lessonsDiagnosticLines,
        ]
      : []),
    ...(customExtra ? [`📝 ملاحظات إضافية من المعلم حول نقاط الضعف: ${customExtra}`] : []),
    `🧭 هيكلة الورقة العلاجية الهجينة: (1) جدول قوانين سريع وشامل للدرس (الأساسية + الصغيرة) بحيث يكون كل قانون في سطر/صف مستقل تماماً وبجواره بين قوسين \`(يُستخدم في: ...)\` + عمود الفخ الشائع وكيف تتجنبه ← (2) ${workedExamplesCount > 0 ? `(${workedExamplesCount}) أمثلة محلولة تشرح نقطة الضعف المرصودة خطوة بخطوة ← (3) ` : ""}أسئلة كثيرة ومتدرجة من التثبيت التأسيسي المباشر إلى مسائل تصحيح الخطأ الشائع حتى يمتلك الطالب المهارة بالكامل.`,
    "📌 قاعدة صارمة للقوانين: ممنوع دمج قانونين في سطر واحد أو صف واحد؛ اجعل كل قانون في صف/سطر مستقل لوحده تماماً، واكتب بجواره مباشرة بين قوسين (يُستخدم في: ...) وتحته بـ <br> سطر واحد «مثال: ...» لمثال عددي قصير محلول.",
    buildSharedMathInvariantsPromptBlock({
      branchId: primaryBranch,
      notationLanguage: notationLang,
      lessonTitleArabic: scopeText,
      gradeId: config.gradeId,
      difficultyLevel: config.difficultyLevel,
    }),
    `📄 الطول المستهدف: نحو (${pages}) ص A4 (${sheetsCount} ورقات وجه وظهر).`,
    "📝 التزم بقالب الإخراج القياسي التالي حرفياً ليُصيّر في ورقة العمل بالموقع دون أخطاء (بلا \\color أو HTML عدا <br>):",
    "=== [WORKSHEET_CORE] ===",
    `اسم_الدرس: ورقة عمل علاجية — ${scopeText}`,
    "الفكرة_العامة: [سطران يوضحان هدف الورقة في معالجة الأخطاء وتثبيت المهارات المستهدفة]",
    "حصر_الأفكار:",
    "- الفكرة 1: [فكرة من الدروس المستهدفة] | عدد_الأسئلة: [n]",
    "=== [LAWS_TABLE: 1] | العنوان: ملخص القوانين وتنبيهات تجنب الخطأ | الأبعاد: [صفوف البيانات] × 3 ===",
    "| الدرس / اسم القانون | القانون (وفي ماذا يُستخدم) + مثال | الفخ الشائع وكيف تتجنبه |",
    "| --- | --- | --- |",
    "| [الدرس — اسم القانون] | $[القانون]$ (يُستخدم في: [الوظيفة])<br>مثال: [مثال عددي قصير محلول] | [تنبيه الخطأ الشائع] |",
    ...exampleTemplateLines,
    "=== [QUESTION: 1] | الفكرة: 1 | النوع: MCQ | الدرجة: 1 ===",
    "النص: ... | الرسم: [[شكل: {...}] بطاقة هوية الشكل كاملة إن لزم؛ ممنوع «في الشكل المقابل» بدونها]",
    "البدائل: (أ) ... | (ب) ... | (جـ) ... | (د) ... (لـ MCQ فقط)",
    "الإجابة_الصحيحة: ... | البرهان_والخطوات: [بـ |]",
    ...(config.includeMcqExplanations
      ? ["📝 شرح الاختياري: اكتب خطوات الحل بوضوح داخل «البرهان_والخطوات:» لكل سؤال اختر أيضاً."]
      : []),
  ].join("\n");
}
