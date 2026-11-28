/**
 * @file worksheet-drill-prompt-builder.ts
 * @description مولد برومبت ورقة العمل المعتمد وفق المنهجية الموحدة:
 * 1. حصر أفكار الدرس وتوزيع الأسئلة عليها
 * 2. جدول قوانين موحد (بأبعاد صريحة: صفوف × أعمدة) مرتب حسب الأفكار
 * 3. أسئلة متتالية دون تقسيم حسب تسلسل الأفكار مع وسم كل سؤال برقم فكرته.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 120 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import { MATH_BRANCHES_SSOT } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import { buildSharedMathInvariantsPromptBlock } from "./shared-math-prompt-invariants";

export const MODULE_ID_WORKSHEET_DRILL_PROMPT_BUILDER =
  "worksheet_drill_prompt_builder" as const;

export interface WorksheetDrillPromptConfig {
  readonly gradeNameArabic: string;
  readonly branchId: MathBranchId;
  readonly lessonTitleArabic: string;
  readonly targetedScopeArabic?: string;
  readonly quickMcqCount: number;
  readonly quickEssayCount: number;
  readonly durationMinutes: number;
  readonly targetPagesCount?: number;
  readonly includeAnswerLines?: boolean;
  readonly notationLanguage?: MathNotationLanguage;
  readonly customDirectivesArabic?: string;
}

export function buildWorksheetDrillNotebookLMPrompt(
  config: WorksheetDrillPromptConfig
): string {
  const branchSpec = MATH_BRANCHES_SSOT[config.branchId];
  const notationLang = config.notationLanguage ?? "english";
  const scopeText = config.targetedScopeArabic?.trim() || config.lessonTitleArabic;
  const pages = Math.max(2, config.targetPagesCount ?? 6);
  const sheetsCount = pages % 2 === 0 ? String(pages / 2) : (pages / 2).toFixed(1);

  const customRule = config.customDirectivesArabic?.trim()
    ? `💡 توجيهات خاصة: ${config.customDirectivesArabic.trim()}`
    : undefined;

  return [
    `ورقة عمل وتطبيق (${config.durationMinutes} د): ${branchSpec.nameArabic} | ${config.gradeNameArabic}.`,
    `🎯 النطاق: [${scopeText}].`,
    `📊 التدريبات: (${config.quickMcqCount}) اختر + (${config.quickEssayCount}) مقالي.`,
    ...(customRule ? [customRule] : []),
    buildSharedMathInvariantsPromptBlock({
      branchId: config.branchId,
      notationLanguage: notationLang,
      lessonTitleArabic: config.lessonTitleArabic,
    }),
    `📄 الطول: نحو (${pages}) صفحات A4 (${sheetsCount} ورقات وجه وظهر).`,
    "🧭 المنهجية: احصر أفكار الدرس، اجمع القوانين في جدول واحد حسب الأفكار، ثم رتب الأسئلة متتالية (الفكرة ١ ثم ٢…) بالتساوي تقريباً.",
    "⚠️ التزم بـ === [...] === حرفياً بلا Markdown حر أو \\color أو HTML عدا <br> بالجدول.",
    "📐 الهيكل:",
    "=== [WORKSHEET_CORE] ===",
    `اسم_الدرس: ${scopeText}`,
    "الفكرة_العامة: [سطران]",
    "حصر_الأفكار:",
    "- الفكرة 1: [العنوان] | عدد_الأسئلة: [n]",
    "- الفكرة 2: ...",
    "=== [LAWS_TABLE: 1] | العنوان: [العنوان] | الأبعاد: [صفوف البيانات] × [الأعمدة] ===",
    "| الفكرة | البيان والقانون | [أعمدة الحالات اختيارياً] |",
    "| --- | --- | --- |",
    "| 1 | [البيان]<br>$[القانون]$ | [القيمة] |",
    "(العمود ١ رقم الفكرة، العمود ٢ البيان ثم <br> ثم القانون بين $...$؛ جدول واحد فقط إلا لاختلاف جذري في الأعمدة.)",
    "=== [QUESTION: 1] | الفكرة: 1 | النوع: MCQ | الدرجة: 1 ===",
    "النص: ...",
    "الرسم: [[رسم هندسي: ...] إن لزم وإلا فارغ]",
    "البدائل: (أ) ... | (ب) ... | (جـ) ... | (د) ... (لـ MCQ)",
    "الإجابة_الصحيحة: ... | البرهان_والخطوات: [بـ |]",
  ].join("\n");
}
