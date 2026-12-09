/**
 * @file remedial-worksheet-prompt-builder.ts
 * @description مولّد برومبت ورقة العمل العلاجية (مراجعة أخطاء الاختبارات الإلكترونية) لنوت بوك إل إم.
 * يُنتج القالب المتوافق ١٠٠٪ مع محلل تبويب ورقة العمل في الاستوديو (`parseNotebookLMWorksheetResponse`),
 * ويوجّه نوت بوك لبناء تدريبات متدرجة على الدروس الضعيفة تحديداً لتصحيح أخطاء الطلاب حتى إتقان المهارة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import { MATH_BRANCHES_SSOT } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import { buildSharedMathInvariantsPromptBlock } from "./shared-math-prompt-invariants";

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
  readonly mcqCount: number;
  readonly essayCount: number;
  readonly notationLanguage?: MathNotationLanguage;
}

export function buildRemedialWorksheetNotebookLMPrompt(
  config: RemedialWorksheetPromptConfig
): string {
  const notationLang = config.notationLanguage ?? "english";
  const primaryBranch: MathBranchId = config.lessons[0]?.branchId ?? "algebra";
  const branchSpec = MATH_BRANCHES_SSOT[primaryBranch];
  const lessonNames = config.lessons.map((l) => l.lessonTitleAr);
  const scopeText = lessonNames.length > 0 ? lessonNames.join("، ") : "الدروس المحتاجة لمراجعة";

  const lessonsDiagnosticLines = config.lessons.map((l, idx) => {
    const trap = l.topCommonMistakeAr ? ` | ${l.topCommonMistakeAr}` : "";
    return `- الدرس ${idx + 1}: «${l.lessonTitleAr}» (نسبة الخطأ في الاختبار: ${l.examineeErrorPct}٪${trap})`;
  });

  return [
    `ورقة عمل علاجية ومراجعة أخطاء (حتى إتقان المهارة): ${branchSpec.nameArabic} | ${config.gradeNameArabic}.`,
    `🎯 الدروس المستهدفة حصراً للمراجعة (ممنوع الخروج عنها): [${scopeText}].`,
    `📊 مطلوب بناء ورقة عمل يعالج فيها الطالب أخطاءه ويتدرب حتى يتقن المهارة: (${config.mcqCount}) اختيار من متعدد [MCQ] + (${config.essayCount}) مقالي [ESSAY] موزعة بإنصاف على الدروس المستهدفة.`,
    "🩺 بيانات الدروس التي تعثر فيها الطلاب في الاختبار الإلكتروني:",
    ...lessonsDiagnosticLines,
    "🧭 توجيهات المعالجة: ابدأ في جدول القوانين بتنبيه مركز على «الأخطاء الشائعة والفخاخ وكيفية تجنبها»، ثم تدرّج بالأسئلة من التثبيت التأسيسي المباشر إلى مسائل تصحيح الخطأ الشائع حتى يمتلك الطالب المهارة بالكامل.",
    buildSharedMathInvariantsPromptBlock({
      branchId: primaryBranch,
      notationLanguage: notationLang,
      lessonTitleArabic: scopeText,
      gradeId: config.gradeId,
    }),
    "📝 التزم بقالب الإخراج القياسي التالي حرفياً ليُصيّر في ورقة العمل بالموقع دون أخطاء (بلا \\color أو HTML عدا <br>):",
    "=== [WORKSHEET_CORE] ===",
    `اسم_الدرس: ورقة عمل علاجية — ${scopeText}`,
    "الفكرة_العامة: [سطران يوضحان هدف الورقة في معالجة الأخطاء وتثبيت المهارات المستهدفة]",
    "حصر_الأفكار:",
    "- الفكرة 1: [فكرة من الدروس المستهدفة] | عدد_الأسئلة: [n]",
    "=== [LAWS_TABLE: 1] | العنوان: ملخص القوانين وتنبيهات تجنب الخطأ | الأبعاد: [صفوف البيانات] × [الأعمدة] ===",
    "| الدرس / الفكرة | القانون والخطوات الصحيحة | الفخ الشائع وكيف تتجنبه |",
    "| --- | --- | --- |",
    "| 1 | [القانون]<br>$[المثال]$ | [تنبيه الخطأ] |",
    "=== [QUESTION: 1] | الفكرة: 1 | النوع: MCQ | الدرجة: 1 ===",
    "النص: ... | الرسم: [[شكل: {...}] بطاقة هوية الشكل كاملة إن لزم؛ ممنوع «في الشكل المقابل» بدونها]",
    "البدائل: (أ) ... | (ب) ... | (جـ) ... | (د) ... (لـ MCQ فقط)",
    "الإجابة_الصحيحة: ... | البرهان_والخطوات: [بـ |]",
  ].join("\n");
}
