/**
 * @file online-exam-prompt-builder.ts
 * @description مولد برومبت الاختبار الإلكتروني التفاعلي (مكثف وحازم في الأعداد والنطاق وتنوع الأفكار وترتيب المصادر).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 100 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import { MATH_BRANCHES_SSOT } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import { buildSharedMathInvariantsPromptBlock } from "./shared-math-prompt-invariants";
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
  readonly targetedLessonTitlesArabic: readonly string[];
  readonly targetedScopeArabic?: string;
  readonly unitFocusWeights?: readonly UnitFocusWeightItem[];
  readonly mcqQuestionsCount: number;
  readonly completionQuestionsCount?: number;
  readonly shortAnswerQuestionsCount: number;
  readonly totalMarks: number;
  readonly durationTextArabic: string;
  readonly difficultyProfile:
    | "standard_balanced"
    | "comprehensive_rigorous"
    | "olympiad_challenge";
  readonly notationLanguage?: MathNotationLanguage;
  readonly customDirectivesArabic?: string;
}

export function buildOnlineExamNotebookLMPrompt(
  config: OnlineExamPromptBuilderConfig
): string {
  const branchSpec = MATH_BRANCHES_SSOT[config.branchId];
  const termLabel = config.termNumber === 1 ? "ترم ١" : "ترم ٢";
  const totalQ = config.mcqQuestionsCount + config.shortAnswerQuestionsCount;

  const difficultyAr =
    config.difficultyProfile === "olympiad_challenge"
      ? "متفوقين ومستويات عليا (٤٠٪ تطبيقي، ٦٠٪ عليا)"
      : config.difficultyProfile === "comprehensive_rigorous"
        ? "شامل ودقيق (٥٠٪ تطبيقي، ٣٠٪ ربط، ٢٠٪ عليا)"
        : "متوازن قياسي (٣٠٪ مباشر، ٥٠٪ تطبيقي، ٢٠٪ تمييز)";

  const lessonsText =
    config.targetedScopeArabic?.trim() ||
    (config.targetedLessonTitlesArabic.length > 0
      ? config.targetedLessonTitlesArabic.join(" ، ")
      : "دروس الفرع بالمصادر");

  const focusBlock =
    config.unitFocusWeights && config.unitFocusWeights.length > 1
      ? formatUnitFocusWeightsForPrompt(config.unitFocusWeights)
      : undefined;

  const customRule = config.customDirectivesArabic?.trim()
    ? `💡 توجيهات المعلم الخاصة: ${config.customDirectivesArabic.trim()}`
    : undefined;

  return [
    `اختبار إلكتروني (تصحيح آلي): ${branchSpec.nameArabic} | ${config.gradeNameArabic} (${termLabel}) | الدرجة: ${config.totalMarks}.`,
    `🎯 النطاق الحصري (ممنوع الخروج عنه): [${lessonsText}] | المستوى: ${difficultyAr}.`,
    ...(focusBlock ? [focusBlock] : []),
    `📊 الأعداد (${totalQ} أسئلة، ممنوع أسئلة البرهان والمقالي): (${config.mcqQuestionsCount}) اختر [MCQ] + (${config.shortAnswerQuestionsCount}) إجابة قصيرة [SHORT] (عدد/كسر/فترة وحيدة).`,
    ...(customRule ? [customRule] : []),
    buildSharedMathInvariantsPromptBlock({
      branchId: config.branchId,
      notationLanguage: config.notationLanguage,
      lessonTitleArabic: lessonsText,
      gradeId: config.gradeId,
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
