/**
 * @file exam-forms-notebooklm-prompt-builder.ts
 * @description مولد برومبت النماذج الامتحانية المتعددة المتكافئة أو المتدرجة الموجه لـ NotebookLM
 * ضمن سقف الحجم الآمن لـ NotebookLM مع التوزيع الديموجرافي ومنع تكرار الأفكار بنسبة 100%.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 115 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { CurriculumUnitNode } from "../ssot/curriculum-hierarchy-ssot";
import type {
  ExamFormsDifficultyProfile,
  ExamFormsProgressionMode,
  ExamFormsScopeKind,
} from "./exam-forms-prompt-types";
import type { UnitFocusWeightItem } from "./unit-focus-weights-prompt-formatter";
import { normalizeMathDifficultyLevelSSOT } from "../ssot/math-difficulty-level-ssot";
import { buildSharedMathInvariantsPromptBlock } from "./shared-math-prompt-invariants";
import { resolveMultiUnitPromptContext } from "./multi-unit-scope-prompt-resolver";
import { getArabicFormLetter } from "../pdf-layout-engine/printable-exam-forms-model";
import {
  buildExamFormsDemographicAndDifficultyBlueprint,
  resolveTargetedLessonsForBlueprint,
} from "./exam-forms-demographic-blueprint-builder";

export const MODULE_ID_EXAM_FORMS_NOTEBOOKLM_PROMPT_BUILDER =
  "exam_forms_notebooklm_prompt_builder" as const;

export interface ExamFormsPromptBuilderConfig {
  readonly gradeId?: string;
  readonly gradeNameArabic: string;
  readonly termNumber: 1 | 2;
  readonly branchId: MathBranchId;
  readonly scopeKind: ExamFormsScopeKind;
  readonly scopeDescriptionArabic: string;
  readonly units?: readonly CurriculumUnitNode[];
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly unitFocusWeights?: readonly UnitFocusWeightItem[];
  readonly formsCount: number;
  readonly mcqQuestionsCount: number;
  readonly essayAndProofQuestionsCount: number;
  readonly totalMarksPerForm: number;
  readonly durationTextArabic: string;
  readonly difficultyProfile: ExamFormsDifficultyProfile;
  readonly progressionMode?: ExamFormsProgressionMode;
  readonly notationLanguage?: MathNotationLanguage;
  readonly includeMcqExplanations?: boolean;
  readonly customDirectivesArabic?: string;
}

export function buildExamFormsNotebookLMPrompt(
  config: ExamFormsPromptBuilderConfig
): string {
  const termLabel = config.termNumber === 1 ? "ترم ١" : "ترم ٢";
  const totalQPerForm = config.mcqQuestionsCount + config.essayAndProofQuestionsCount;
  const totalAllQuestions = config.formsCount * totalQPerForm;
  const multiUnitCtx = resolveMultiUnitPromptContext({
    units: config.units,
    selectedUnitIds: config.selectedUnitIds,
    selectedLessonIds: config.selectedLessonIds,
    fallbackBranchId: config.branchId,
    targetedScopeArabic: config.scopeDescriptionArabic,
    totalQuestionsCount: totalQPerForm,
  });
  const formLettersList =
    config.formsCount <= 8
      ? Array.from({ length: config.formsCount }, (_, i) => `النموذج (${getArabicFormLetter(i)})`).join(" ، ")
      : `من النموذج (${getArabicFormLetter(0)}) إلى النموذج (${getArabicFormLetter(config.formsCount - 1)}) — إجمالي ${config.formsCount} نماذج متتالية`;

  const scopeKindText =
    config.scopeKind === "end_of_term"
      ? "اختبار نهاية الترم"
      : config.scopeKind === "monthly_exam"
        ? "اختبار شهر"
        : "مراجعة بالنماذج";

  const scopeLabel = multiUnitCtx.explicitScopeArabic
    ? `${scopeKindText}: [${multiUnitCtx.explicitScopeArabic}]`
    : config.scopeDescriptionArabic?.trim()
      ? `${scopeKindText}: [${config.scopeDescriptionArabic.trim()}]`
      : config.scopeKind === "end_of_term"
        ? "اختبارات نهاية الترم (كامل المنهج)"
        : `${scopeKindText} على الدروس المقررة`;

  const blueprintParams = {
    units: config.units,
    selectedUnitIds: config.selectedUnitIds,
    selectedLessonIds: config.selectedLessonIds,
    scopeKind: config.scopeKind,
    scopeDescriptionArabic: config.scopeDescriptionArabic,
  };
  const blueprintBlock = buildExamFormsDemographicAndDifficultyBlueprint({
    ...blueprintParams,
    formsCount: config.formsCount,
    mcqCount: config.mcqQuestionsCount,
    essayCount: config.essayAndProofQuestionsCount,
    difficultyProfile: config.difficultyProfile,
    progressionMode: config.progressionMode,
    unitFocusWeights: config.unitFocusWeights,
  });
  const targetedLessons = resolveTargetedLessonsForBlueprint(blueprintParams);
  const combinedLessonsContext =
    targetedLessons.length > 0
      ? `${scopeLabel} | ${targetedLessons.map((l) => `${l.unitTitleArabic} ${l.lessonTitleArabic}`).join(" ، ")}`
      : scopeLabel;

  const customRule = config.customDirectivesArabic?.trim()
    ? `💡 توجيهات المعلم الخاصة: ${config.customDirectivesArabic.trim()}`
    : undefined;

  return [
    `مطلوب (${config.formsCount}) نماذج امتحانية رسمية بصيغة الاختبارات: [${formLettersList}] | ${multiUnitCtx.effectiveBranchHeaderAr} | ${config.gradeNameArabic} (${termLabel}) | ${config.durationTextArabic} | ${config.totalMarksPerForm} درجة.`,
    `🎯 النطاق: ${scopeLabel} | بكل نموذج ${totalQPerForm}س بالضبط: (${config.mcqQuestionsCount}) اختر [MCQ] + (${config.essayAndProofQuestionsCount}) مقالي/برهان [PROOF/ESSAY] (إجمالي ${totalAllQuestions}س) بصياغة موجزة لصفحتين A4.`,
    blueprintBlock,
    ...(!config.unitFocusWeights?.length && multiUnitCtx.mandatoryQuotaLineAr ? [multiUnitCtx.mandatoryQuotaLineAr] : []),
    `⚠️ ضوابط الأفكار: غطِّ الدروس بأكبر تنوع؛ امنع تكرار الفكرة عبر النماذج إلا للأفكار المهمة بالامتحانات (بأرقام وصياغة جديدة) | يُمنع المستثنى | التطابق التام مع المصادر.`,
    ...(customRule ? [customRule] : []),
    buildSharedMathInvariantsPromptBlock({
      branchId: config.branchId,
      coveredBranchIds: multiUnitCtx.coveredBranchIds,
      branchHeaderLabelAr: multiUnitCtx.isMultiBranch ? multiUnitCtx.effectiveBranchHeaderAr : undefined,
      notationLanguage: config.notationLanguage,
      lessonTitleArabic: combinedLessonsContext,
      gradeId: config.gradeId,
      difficultyLevel: normalizeMathDifficultyLevelSSOT(config.difficultyProfile),
    }),
    `📐 قالب الإخراج حرفياً:`,
    `=== [FORM: رقم] | النموذج: [أ، ب...] ===`,
    `=== [QUESTION: رقم] | النموذج: [رمز] | النوع: [MCQ|PROOF|ESSAY] | الدرس: [الدرس] | الدرجة: [رقم] ===`,
    `النص: [السؤال بـ $...$]`,
    `الرسم: [شكل: {...}] (إن لزم؛ ممنوع «في الشكل المقابل» بدونه)`,
    `البدائل: (أ) ... | (ب) ... | (جـ) ... | (د) ... (وزّع الإجابة الصحيحة عشوائياً بين أ، ب، جـ، د بالتساوي)`,
    `الإجابة_الصحيحة: [البديل/الناتج بالوحدة]`,
    config.includeMcqExplanations
      ? `البرهان_والخطوات: [الخطوات بـ | (إلزامي لأسئلة اختر والمقالي معاً)]`
      : `البرهان_والخطوات: [الخطوات بـ |]`,
  ].join("\n");
}
