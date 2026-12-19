/**
 * @file smart-geometry-prompt-director.ts
 * @description المنسق الموحد للتوجيهات الذكية للرسوم والنماذج لـ NotebookLM (المرحلة 1.3):
 * يوجه البرومبت بحسب نوع المادة والصف مع دعم الاختبارات والنماذج الشاملة متعددة الفروع
 * (هندسة + إحصاء + دوال) دون أن يلغي أحدها الآخر.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 105 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import { buildPrimaryStageFigurePromptGuidance } from "./geometry-prompt-guidance-primary";
import { buildPrepStageFigurePromptGuidance } from "./geometry-prompt-guidance-prep";
import { buildStatisticsFigurePromptGuidance } from "./geometry-prompt-guidance-statistics";
import { buildCartesianFunctionsPromptGuidance } from "./geometry-prompt-guidance-functions";

export const MODULE_ID_SMART_GEOMETRY_PROMPT_DIRECTOR =
  "smart_geometry_prompt_director" as const;

export interface GeometryPromptDetectionParams {
  readonly branchId?: MathBranchId;
  readonly coveredBranchIds?: readonly MathBranchId[];
  readonly notationLanguage?: MathNotationLanguage;
  readonly lessonTitleArabic?: string;
  readonly unitTitleArabic?: string;
  readonly gradeId?: string;
  readonly stage?: "primary" | "preparatory" | "secondary";
}

const GEOMETRY_CONTEXT_CUES_REGEX =
  /هندسة|تشابه|تطابق|تمدد|متوسطات|مضلع|مثلث|مثلثية|نسب\s*مثلثية|حساب\s*المثلثات|جا|جتا|ظا|وتر|قائم|دائرة|دائرتان|متماستان|متقاطعتان|وتر\s*مشترك|خط\s*المركزين|رباعي\s*دائري|مماسان|شبه\s*منحرف|متوازي|معين|مستطيل|مربع|محيط|مساحة|مسقط|شكل\s*فن|فترات|منحنى\s*متجمع|انحراف\s*معياري|تشتت|أشكال\s*مركبة|تركيب\s*شكل|تطبيقات\s*الوحدات|طائرة\s*ورقية|سلم|برج|عمود|ظل|دالتون|أوتار|مماس|قاطع|إقليدس|فيثاغورس|طاليس|منصف|إحداثي|حجوم|مساحات|زوايا|زاوية|تقاطع|إحصاء|مدرج|صندوق|أعمدة|قطاع|دالة|منحنى|شبكة\s*تربيعية|شريطي|ساعة|نهاية\s*الترم|كامل\s*(?:وحدات|المنهج)/i;

const EXPLICIT_GEOMETRY_SHAPE_CUES_REGEX =
  /هندسة|تشابه|تطابق|تمدد|متوسطات|مضلع|مثلث|مثلثية|حساب\s*المثلثات|دائرة|دائرتان|متماستان|متقاطعتان|وتر\s*مشترك|خط\s*المركزين|رباعي\s*دائري|مماسان|مسقط|شبه\s*منحرف|متوازي|معين|مستطيل|مربع|محيط|مساحة|أشكال\s*مركبة|تركيب\s*شكل|تطبيقات\s*الوحدات|زوايا|زاوية|توازي|فيثاغورس|إقليدس|طاليس|حجوم|مساحات|نهاية\s*الترم|كامل\s*(?:وحدات|المنهج)/i;

const STATS_CUES_REGEX =
  /إحصاء|بيانات|مدرج|صندوق|أعمدة|قطاع|تكرار|ساق|أوراق|نقاط|وسيط|منوال|ربيع|وسط\s*حسابي|منحنى\s*متجمع|انحراف\s*معياري|تشتت|شكل\s*فن|تطبيقات\s*الوحدات|الوحدة\s*(?:الرابعة|4)/i;
const FUNCTIONS_CUES_REGEX = /دالة|تربيعية|خطية|مقياس|منحنى|رسم\s*بياني/i;

function isPrimaryStageContext(params: GeometryPromptDetectionParams): boolean {
  const combined = `${params.unitTitleArabic || ""} ${params.lessonTitleArabic || ""}`.trim();
  return (
    params.stage === "primary" ||
    Boolean(params.gradeId && params.gradeId.startsWith("prim")) ||
    /ابتدائي|شريط|ساعة|وحدات\s*مربعة/i.test(combined)
  );
}

export function isGeometryContext(params: GeometryPromptDetectionParams): boolean {
  if (isPrimaryStageContext(params)) {
    return true;
  }
  if (
    params.branchId === "plane_geometry" ||
    params.branchId === "solid_geometry" ||
    params.branchId === "analytic_geometry" ||
    params.branchId === "trigonometry" ||
    params.branchId === "statics" ||
    params.branchId === "dynamics" ||
    params.branchId === "statistics_probability" ||
    params.branchId === "functions"
  ) {
    return true;
  }
  const combined = `${params.unitTitleArabic || ""} ${params.lessonTitleArabic || ""}`.trim();
  if (!combined) return false;
  return GEOMETRY_CONTEXT_CUES_REGEX.test(combined);
}

export function buildSmartGeometryPromptGuidance(
  params: GeometryPromptDetectionParams
): string {
  if (!isGeometryContext(params)) return "";

  const combined = `${params.unitTitleArabic || ""} ${params.lessonTitleArabic || ""}`.trim();
  const notation: MathNotationLanguage = params.notationLanguage || "english";

  const coveredSet = new Set<MathBranchId>(
    params.coveredBranchIds && params.coveredBranchIds.length > 0
      ? params.coveredBranchIds
      : params.branchId
        ? [params.branchId]
        : []
  );
  const hasCoveredGeo =
    coveredSet.has("plane_geometry") ||
    coveredSet.has("solid_geometry") ||
    coveredSet.has("analytic_geometry") ||
    coveredSet.has("trigonometry") ||
    coveredSet.has("statics") ||
    coveredSet.has("dynamics");
  const hasCoveredStats = coveredSet.has("statistics_probability");
  const hasCoveredFunctions = coveredSet.has("functions") || coveredSet.has("algebra");
  const isMultiBranchCovered = coveredSet.size >= 2;

  const isGeoBranch =
    params.branchId === "plane_geometry" ||
    params.branchId === "solid_geometry" ||
    params.branchId === "analytic_geometry" ||
    params.branchId === "trigonometry" ||
    params.branchId === "statics" ||
    params.branchId === "dynamics";

  const hasGeoCue = hasCoveredGeo || isGeoBranch || EXPLICIT_GEOMETRY_SHAPE_CUES_REGEX.test(combined);
  const hasStatsCue = hasCoveredStats || params.branchId === "statistics_probability" || STATS_CUES_REGEX.test(combined);
  const hasFunctionsCue = hasCoveredFunctions || params.branchId === "functions" || FUNCTIONS_CUES_REGEX.test(combined);

  const unitMentionsCount = Array.from(combined.matchAll(/الوحدة\s+/g)).length;
  const isComprehensiveExam =
    isMultiBranchCovered ||
    unitMentionsCount >= 2 ||
    /نهاية\s*الترم|كامل\s*(?:وحدات|المنهج)|جميع\s+وحدات|وحدات\s+ودروس/i.test(combined);

  // 1. فرع الإحصاء والاحتمالات (ما لم يكن اختبار نهاية ترم شامل أو متعدد الفروع) يتوجه مباشرة لتوجيهات الإحصاء
  if (
    !isComprehensiveExam &&
    ((params.branchId === "statistics_probability" && !isMultiBranchCovered) ||
      (hasStatsCue && !hasGeoCue))
  ) {
    return buildStatisticsFigurePromptGuidance();
  }

  // 2. دروس/فرع الدوال البحت بدون هندسة أو شمول نهاية الترم
  if (!isComprehensiveExam && hasFunctionsCue && !hasGeoCue) {
    return buildCartesianFunctionsPromptGuidance(notation);
  }

  // 3. المرحلة الابتدائية أو الإعدادية للهندسة (مع إرفاق توجيه الإحصاء/الدوال في الاختبارات الشاملة)
  const isPrimary = isPrimaryStageContext(params);

  const primaryOrPrepGeo = isPrimary
    ? buildPrimaryStageFigurePromptGuidance(notation)
    : buildPrepStageFigurePromptGuidance(notation);

  if (hasStatsCue) {
    return `${primaryOrPrepGeo}\n📊📈 وللدوال/الإحصاء: \`[شكل: {...}]\` (cartesian_graph/box_plot/dot_plot/stem_and_leaf/bar_chart/pie_chart/histogram/frequency_table|null)، والقوائم نصاً \`"values":"1,2,3"\` \`"leaves":"0,1,4"\`.`;
  }

  if (hasFunctionsCue || isComprehensiveExam) {
    return `${primaryOrPrepGeo}\n📊📈 دالة/إحصاء: \`[شكل:{...}]\` (cartesian_graph/box_plot/stem_and_leaf/bar_chart) القوائم \`"1,2"\`.`;
  }

  return primaryOrPrepGeo;
}
